import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClassificationRecord,
  ClassifierSettings,
  ModelStatus,
  WorkspaceTab,
} from './types/classification';
import {
  classifyElement,
  ensureMobileNetLoaded,
  subscribeModelStatus,
} from './services/classifier';
import {
  analyzeImageElement,
  fileToDataUrl,
  loadImageElement,
} from './utils/imageAnalysis';
import { SAMPLE_IMAGES } from './data/samples';
import { Header } from './components/Header';
import { StudioWorkspace } from './components/StudioWorkspace';
import { BatchWorkspace } from './components/BatchWorkspace';
import { LiveCameraWorkspace } from './components/LiveCameraWorkspace';
import { HistoryWorkspace } from './components/HistoryWorkspace';
import { ApiSettingsModal } from './components/ApiSettingsModal';

const SETTINGS_STORAGE_KEY = 'spectravision.settings.v1';

const DEFAULT_SETTINGS: ClassifierSettings = {
  engine: 'mobilenet',
  topK: 5,
  confidenceThreshold: 0.5,
  customApi: {
    endpointUrl: 'http://localhost:8000/predict',
    apiKey: '',
    fieldName: 'file',
    payloadFormat: 'multipart',
    timeoutMs: 10000,
  },
};

export const App: React.FC = () => {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('spectravision.theme.v2');
    return saved ? saved === 'dark' : false;
  });

  const [settings, setSettings] = useState<ClassifierSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          customApi: { ...DEFAULT_SETTINGS.customApi, ...(parsed.customApi || {}) },
        };
      }
    } catch {
      // ignore invalid storage
    }
    return DEFAULT_SETTINGS;
  });

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const [modelStatus, setModelStatus] = useState<ModelStatus>('idle');
  const [backendDetail, setBackendDetail] = useState<string>('MobileNet v2');

  const [currentRecord, setCurrentRecord] = useState<ClassificationRecord | null>(null);
  const [isClassifying, setIsClassifying] = useState(false);

  const [batchRecords, setBatchRecords] = useState<ClassificationRecord[]>([]);
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });

  const [history, setHistory] = useState<ClassificationRecord[]>([]);
  const didBootSampleRef = useRef(false);

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('spectravision.theme.v2', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('spectravision.theme.v2', 'light');
    }
  }, [darkMode]);

  // Persist classifier settings
  useEffect(() => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  }, [settings]);

  // Subscribe to TensorFlow.js MobileNet loading status and warm up on mount
  useEffect(() => {
    const unsub = subscribeModelStatus((status, detail) => {
      setModelStatus(status);
      setBackendDetail(detail);
    });
    if (settings.engine === 'mobilenet') {
      ensureMobileNetLoaded();
    }
    return unsub;
  }, [settings.engine]);

  const appendHistory = useCallback((rec: ClassificationRecord) => {
    if (rec.status !== 'done') return;
    setHistory((prev) => [rec, ...prev].slice(0, 100));
  }, []);

  const buildRecordFromSource = useCallback(
    async (params: {
      imageSrc: string;
      fileName: string;
      fileSize?: number;
      mimeType?: string;
      originalBlob?: Blob;
      includeHeatmap?: boolean;
      activeSettings: ClassifierSettings;
    }): Promise<ClassificationRecord> => {
      const {
        imageSrc,
        fileName,
        fileSize,
        mimeType,
        originalBlob,
        includeHeatmap = true,
        activeSettings,
      } = params;

      const img = await loadImageElement(imageSrc);
      const { metadata, thumbnailSrc } = analyzeImageElement(img, {
        fileSize,
        mimeType,
        includeHeatmap,
      });

      try {
        const result = await classifyElement(img, {
          engine: activeSettings.engine,
          topK: activeSettings.topK,
          customApi: activeSettings.customApi,
          hintName: fileName,
          originalBlob,
        });

        const top = result.predictions[0] || {
          label: 'Unclassified',
          rawLabel: 'unclassified',
          aliases: [],
          confidence: 0,
          rank: 1,
        };

        return {
          id: crypto.randomUUID(),
          fileName,
          imageSrc,
          thumbnailSrc,
          timestamp: Date.now(),
          latencyMs: result.latencyMs,
          engine: activeSettings.engine,
          engineDetail: result.engineDetail,
          predictions: result.predictions,
          topPrediction: top,
          passesThreshold: top.confidence >= activeSettings.confidenceThreshold,
          thresholdUsed: activeSettings.confidenceThreshold,
          metadata,
          status: 'done',
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown classification failure';
        return {
          id: crypto.randomUUID(),
          fileName,
          imageSrc,
          thumbnailSrc,
          timestamp: Date.now(),
          latencyMs: 0,
          engine: activeSettings.engine,
          engineDetail:
            activeSettings.engine === 'custom-api' ? 'Custom REST API' : backendDetail,
          predictions: [],
          topPrediction: {
            label: 'Error',
            rawLabel: 'error',
            aliases: [],
            confidence: 0,
            rank: 1,
          },
          passesThreshold: false,
          thresholdUsed: activeSettings.confidenceThreshold,
          metadata,
          status: 'error',
          errorMessage: msg,
        };
      }
    },
    [backendDetail]
  );

  const handleClassifyStudioFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (list.length === 0) return;

      // If user drops multiple files in Studio, route directly into Batch Queue!
      if (list.length > 1) {
        setActiveTab('batch');
        setIsProcessingBatch(true);
        setBatchProgress({ done: 0, total: list.length });
        const created: ClassificationRecord[] = [];
        for (let i = 0; i < list.length; i++) {
          const f = list[i];
          const dataUrl = await fileToDataUrl(f);
          const rec = await buildRecordFromSource({
            imageSrc: dataUrl,
            fileName: f.name,
            fileSize: f.size,
            mimeType: f.type,
            originalBlob: f,
            includeHeatmap: false,
            activeSettings: settings,
          });
          created.push(rec);
          appendHistory(rec);
          setBatchProgress({ done: i + 1, total: list.length });
        }
        setBatchRecords((prev) => [...created, ...prev]);
        setIsProcessingBatch(false);
        return;
      }

      const file = list[0];
      setIsClassifying(true);
      try {
        const dataUrl = await fileToDataUrl(file);
        const rec = await buildRecordFromSource({
          imageSrc: dataUrl,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          originalBlob: file,
          includeHeatmap: true,
          activeSettings: settings,
        });
        setCurrentRecord(rec);
        appendHistory(rec);
      } finally {
        setIsClassifying(false);
      }
    },
    [appendHistory, buildRecordFromSource, settings]
  );

  const handleClassifyUrl = useCallback(
    async (url: string, labelHint?: string) => {
      setIsClassifying(true);
      try {
        const cleanName =
          labelHint ||
          url.split('/').pop()?.split('?')[0] ||
          'remote-image.jpg';
        const rec = await buildRecordFromSource({
          imageSrc: url,
          fileName: cleanName,
          includeHeatmap: true,
          activeSettings: settings,
        });
        setCurrentRecord(rec);
        appendHistory(rec);
      } finally {
        setIsClassifying(false);
      }
    },
    [appendHistory, buildRecordFromSource, settings]
  );

  // Automatically classify the first benchmark sample on initial boot so the UI showcases live results immediately
  useEffect(() => {
    if (didBootSampleRef.current) return;
    didBootSampleRef.current = true;
    const first = SAMPLE_IMAGES[0];
    if (first) {
      handleClassifyUrl(first.url, `${first.title}.jpg`);
    }
  }, [handleClassifyUrl]);

  const handleReclassifyCurrent = useCallback(async () => {
    if (!currentRecord) return;
    setIsClassifying(true);
    try {
      const rec = await buildRecordFromSource({
        imageSrc: currentRecord.imageSrc,
        fileName: currentRecord.fileName,
        fileSize: currentRecord.metadata.fileSize,
        mimeType: currentRecord.metadata.mimeType,
        includeHeatmap: true,
        activeSettings: settings,
      });
      setCurrentRecord(rec);
      appendHistory(rec);
    } finally {
      setIsClassifying(false);
    }
  }, [appendHistory, buildRecordFromSource, currentRecord, settings]);

  const handleUpdateSettings = useCallback(
    (partial: Partial<ClassifierSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        // If Top-K or Engine changed while viewing an image, re-run automatically
        if (
          currentRecord &&
          (partial.topK !== undefined || partial.engine !== undefined)
        ) {
          setIsClassifying(true);
          buildRecordFromSource({
            imageSrc: currentRecord.imageSrc,
            fileName: currentRecord.fileName,
            fileSize: currentRecord.metadata.fileSize,
            mimeType: currentRecord.metadata.mimeType,
            includeHeatmap: true,
            activeSettings: next,
          })
            .then((rec) => {
              setCurrentRecord(rec);
              appendHistory(rec);
            })
            .finally(() => setIsClassifying(false));
        }
        return next;
      });
    },
    [appendHistory, buildRecordFromSource, currentRecord]
  );

  // Global clipboard paste handler (Ctrl+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (!e.clipboardData?.files?.length) return;
      const imageFiles = Array.from(e.clipboardData.files).filter((f) =>
        f.type.startsWith('image/')
      );
      if (imageFiles.length > 0) {
        setActiveTab('studio');
        handleClassifyStudioFiles(imageFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleClassifyStudioFiles]);

  // Batch Queue handlers
  const handleAddBatchFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (list.length === 0) return;
      setIsProcessingBatch(true);
      setBatchProgress({ done: 0, total: list.length });

      const newRecs: ClassificationRecord[] = [];
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        const dataUrl = await fileToDataUrl(f);
        const rec = await buildRecordFromSource({
          imageSrc: dataUrl,
          fileName: f.name,
          fileSize: f.size,
          mimeType: f.type,
          originalBlob: f,
          includeHeatmap: false,
          activeSettings: settings,
        });
        newRecs.push(rec);
        appendHistory(rec);
        setBatchProgress({ done: i + 1, total: list.length });
      }

      setBatchRecords((prev) => [...newRecs, ...prev]);
      setIsProcessingBatch(false);
    },
    [appendHistory, buildRecordFromSource, settings]
  );

  const handleRunSampleBatch = useCallback(async () => {
    setIsProcessingBatch(true);
    setBatchProgress({ done: 0, total: SAMPLE_IMAGES.length });
    const newRecs: ClassificationRecord[] = [];
    for (let i = 0; i < SAMPLE_IMAGES.length; i++) {
      const sample = SAMPLE_IMAGES[i];
      const rec = await buildRecordFromSource({
        imageSrc: sample.url,
        fileName: `${sample.title.toLowerCase().replace(/\s+/g, '-')}.jpg`,
        includeHeatmap: false,
        activeSettings: settings,
      });
      newRecs.push(rec);
      appendHistory(rec);
      setBatchProgress({ done: i + 1, total: SAMPLE_IMAGES.length });
    }
    setBatchRecords((prev) => [...newRecs, ...prev]);
    setIsProcessingBatch(false);
  }, [appendHistory, buildRecordFromSource, settings]);

  const handleInspectInStudio = useCallback(async (record: ClassificationRecord) => {
    // Ensure saliency heatmap exists when opening a batch item in Studio
    if (!record.metadata.heatmapUrl) {
      try {
        const img = await loadImageElement(record.imageSrc);
        const { metadata } = analyzeImageElement(img, {
          fileSize: record.metadata.fileSize,
          mimeType: record.metadata.mimeType,
          includeHeatmap: true,
        });
        setCurrentRecord({ ...record, metadata });
      } catch {
        setCurrentRecord(record);
      }
    } else {
      setCurrentRecord(record);
    }
    setActiveTab('studio');
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-bright-studio dark:bg-slate-900 dark:bg-none text-slate-900 dark:text-slate-100 transition-colors">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        engine={settings.engine}
        modelStatus={modelStatus}
        backendDetail={backendDetail}
        batchCount={batchRecords.length}
        historyCount={history.length}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onOpenSettings={() => setSettingsModalOpen(true)}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'studio' && (
          <StudioWorkspace
            currentRecord={currentRecord}
            isClassifying={isClassifying}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onClassifyFiles={handleClassifyStudioFiles}
            onClassifyUrl={handleClassifyUrl}
            onReclassifyCurrent={handleReclassifyCurrent}
            onClearCurrent={() => setCurrentRecord(null)}
          />
        )}

        {activeTab === 'batch' && (
          <BatchWorkspace
            batchRecords={batchRecords}
            isProcessingBatch={isProcessingBatch}
            batchProgress={batchProgress}
            settings={settings}
            onAddBatchFiles={handleAddBatchFiles}
            onRunSampleBatch={handleRunSampleBatch}
            onClearBatch={() => setBatchRecords([])}
            onInspectInStudio={handleInspectInStudio}
          />
        )}

        {activeTab === 'camera' && (
          <LiveCameraWorkspace
            settings={settings}
            onSnapshotClassified={(rec, openStudio) => {
              appendHistory(rec);
              if (openStudio) {
                setCurrentRecord(rec);
                setActiveTab('studio');
              }
            }}
          />
        )}

        {activeTab === 'history' && (
          <HistoryWorkspace
            history={history}
            confidenceThreshold={settings.confidenceThreshold}
            onInspectRecord={handleInspectInStudio}
            onDeleteRecord={(id) =>
              setHistory((prev) => prev.filter((item) => item.id !== id))
            }
            onClearHistory={() => setHistory([])}
          />
        )}
      </main>

      <ApiSettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        settings={settings}
        onSaveSettings={(next) => handleUpdateSettings(next)}
      />
    </div>
  );
};

export default App;

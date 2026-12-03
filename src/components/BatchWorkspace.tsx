import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderPlus,
  LayoutGrid,
  List,
  Loader2,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ClassificationRecord, ClassifierSettings } from '../types/classification';
import { exportRecordsToCsv, exportRecordsToJson } from '../utils/exportResults';

interface BatchWorkspaceProps {
  batchRecords: ClassificationRecord[];
  isProcessingBatch: boolean;
  batchProgress: { done: number; total: number };
  settings: ClassifierSettings;
  onAddBatchFiles: (files: FileList | File[]) => void;
  onRunSampleBatch: () => void;
  onClearBatch: () => void;
  onInspectInStudio: (record: ClassificationRecord) => void;
}

export const BatchWorkspace: React.FC<BatchWorkspaceProps> = ({
  batchRecords,
  isProcessingBatch,
  batchProgress,
  settings,
  onAddBatchFiles,
  onRunSampleBatch,
  onClearBatch,
  onInspectInStudio,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'passed' | 'flagged'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const completedRecords = useMemo(
    () => batchRecords.filter((r) => r.status === 'done'),
    [batchRecords]
  );

  const filteredRecords = useMemo(() => {
    return batchRecords.filter((rec) => {
      const passes = rec.topPrediction.confidence >= settings.confidenceThreshold;
      if (filterMode === 'passed' && !passes) return false;
      if (filterMode === 'flagged' && passes) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = rec.fileName.toLowerCase().includes(q);
        const matchesLabel = rec.predictions.some((p) =>
          p.rawLabel.toLowerCase().includes(q)
        );
        return matchesName || matchesLabel;
      }
      return true;
    });
  }, [batchRecords, filterMode, searchQuery, settings.confidenceThreshold]);

  const stats = useMemo(() => {
    if (completedRecords.length === 0) {
      return { avgConf: 0, avgLatency: 0, passed: 0, flagged: 0 };
    }
    let confSum = 0;
    let latSum = 0;
    let passed = 0;
    for (const r of completedRecords) {
      confSum += r.topPrediction.confidence;
      latSum += r.latencyMs;
      if (r.topPrediction.confidence >= settings.confidenceThreshold) passed++;
    }
    return {
      avgConf: (confSum / completedRecords.length) * 100,
      avgLatency: latSum / completedRecords.length,
      passed,
      flagged: completedRecords.length - passed,
    };
  }, [completedRecords, settings.confidenceThreshold]);

  return (
    <div className="space-y-6">
      {/* Top Batch Dropzone & Quick Actions */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files?.length) {
            onAddBatchFiles(e.dataTransfer.files);
          }
        }}
        className={`rounded-2xl border-2 border-dashed p-6 transition-all bg-gradient-to-r from-sky-50/70 via-white to-indigo-50/60 dark:from-slate-800 dark:to-slate-800 shadow-sm shadow-sky-500/5 ${
          isDragging
            ? 'border-sky-500 bg-sky-50'
            : 'border-sky-300/80 dark:border-slate-700 hover:border-sky-400'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            if (e.target.files?.length) {
              onAddBatchFiles(e.target.files);
              e.target.value = '';
            }
          }}
          className="hidden"
        />

        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-center md:text-left flex-col md:flex-row">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-500 shrink-0">
              <FolderPlus className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Batch Dataset Classification Queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Drop multiple images at once to classify in sequence, flag low-confidence outliers
                (&lt;{Math.round(settings.confidenceThreshold * 100)}%), and export structured CSV /
                JSON reports.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => inputRef.current?.click()}
              disabled={isProcessingBatch}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Select Multiple Images</span>
            </button>

            <button
              onClick={onRunSampleBatch}
              disabled={isProcessingBatch}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-indigo-500" />
              <span>Run 6-Sample Demo Batch</span>
            </button>
          </div>
        </div>

        {/* Live Progress Bar */}
        {isProcessingBatch && batchProgress.total > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-indigo-600 dark:text-indigo-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Classifying batch queue…
              </span>
              <span className="font-mono text-slate-600 dark:text-slate-300">
                {batchProgress.done} / {batchProgress.total} processed
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-300"
                style={{
                  width: `${Math.round((batchProgress.done / batchProgress.total) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Results Toolbar & Summary Strip */}
      {batchRecords.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">Total Queued</div>
              <div className="text-xl font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {batchRecords.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">
                Passed (&ge;{Math.round(settings.confidenceThreshold * 100)}%)
              </div>
              <div className="text-xl font-mono font-bold text-emerald-500 mt-0.5">
                {stats.passed}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">
                Flagged Review
              </div>
              <div className="text-xl font-mono font-bold text-amber-500 mt-0.5">
                {stats.flagged}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] text-slate-400 uppercase font-semibold">
                Avg Score / Speed
              </div>
              <div className="text-xl font-mono font-bold text-indigo-500 mt-0.5">
                {stats.avgConf.toFixed(1)}%{' '}
                <span className="text-xs font-normal text-slate-400">
                  ({stats.avgLatency.toFixed(0)}ms)
                </span>
              </div>
            </div>
          </div>

          {/* Filter, Search & Export Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900/70 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'passed', 'flagged'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setFilterMode(mode)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize transition-colors cursor-pointer ${
                    filterMode === mode
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {mode === 'all'
                    ? `All (${batchRecords.length})`
                    : mode === 'passed'
                      ? `Passed (${stats.passed})`
                      : `Flagged (${stats.flagged})`}
                </button>
              ))}

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by class or filename…"
                  className="pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-white dark:bg-slate-700 text-indigo-500 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                  title="Grid View"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-white dark:bg-slate-700 text-indigo-500 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                  title="Table View"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                onClick={() => exportRecordsToCsv(completedRecords, 'batch-predictions')}
                disabled={completedRecords.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-40"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
                <span>Export CSV</span>
              </button>

              <button
                onClick={() => exportRecordsToJson(completedRecords, 'batch-predictions')}
                disabled={completedRecords.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5 text-indigo-500" />
                <span>Export JSON</span>
              </button>

              <button
                onClick={onClearBatch}
                disabled={isProcessingBatch}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {/* Grid View */}
          {viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredRecords.map((rec) => {
                const passes = rec.topPrediction.confidence >= settings.confidenceThreshold;
                return (
                  <div
                    key={rec.id}
                    onClick={() => onInspectInStudio(rec)}
                    className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden hover:border-indigo-500/70 transition-all shadow-xs cursor-pointer flex flex-col"
                  >
                    <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                      <img
                        src={rec.thumbnailSrc || rec.imageSrc}
                        alt={rec.fileName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute top-2 right-2">
                        {passes ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/90 text-white shadow-sm">
                            <CheckCircle2 className="w-3 h-3" />
                            {(rec.topPrediction.confidence * 100).toFixed(1)}%
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/90 text-slate-950 shadow-sm">
                            <AlertTriangle className="w-3 h-3" />
                            {(rec.topPrediction.confidence * 100).toFixed(1)}%
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {rec.topPrediction.label}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {rec.fileName}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{rec.latencyMs} ms</span>
                        <span className="inline-flex items-center gap-1 text-indigo-500 font-medium">
                          Inspect <ExternalLink className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Table View */
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-400 bg-slate-50/70 dark:bg-slate-900">
                  <tr>
                    <th className="py-3 px-4">Image</th>
                    <th className="py-3 px-4">Predicted Class</th>
                    <th className="py-3 px-4">Top-1 Confidence</th>
                    <th className="py-3 px-4">Runner-Up</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Latency</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredRecords.map((rec) => {
                    const passes = rec.topPrediction.confidence >= settings.confidenceThreshold;
                    const second = rec.predictions[1];
                    return (
                      <tr
                        key={rec.id}
                        onClick={() => onInspectInStudio(rec)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={rec.thumbnailSrc || rec.imageSrc}
                              alt={rec.fileName}
                              className="w-9 h-9 rounded-lg object-cover shrink-0"
                            />
                            <span className="font-medium text-slate-700 dark:text-slate-200 truncate max-w-[160px]">
                              {rec.fileName}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                          {rec.topPrediction.label}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                          {(rec.topPrediction.confidence * 100).toFixed(2)}%
                        </td>
                        <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">
                          {second
                            ? `${second.label} (${(second.confidence * 100).toFixed(1)}%)`
                            : '—'}
                        </td>
                        <td className="py-2.5 px-4">
                          {passes ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-500">
                              PASS
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-500">
                              REVIEW
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-500">{rec.latencyMs} ms</td>
                        <td className="py-2.5 px-4 text-right">
                          <span className="text-indigo-500 font-medium">Inspect →</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};

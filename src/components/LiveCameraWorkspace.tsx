import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Aperture,
  Camera,
  CameraOff,
  FlipHorizontal,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  ClassificationRecord,
  ClassifierSettings,
  PredictionItem,
} from '../types/classification';
import { classifyElement } from '../services/classifier';
import { analyzeImageElement } from '../utils/imageAnalysis';

interface LiveCameraWorkspaceProps {
  settings: ClassifierSettings;
  onSnapshotClassified: (record: ClassificationRecord, openInStudio?: boolean) => void;
}

export const LiveCameraWorkspace: React.FC<LiveCameraWorkspaceProps> = ({
  settings,
  onSnapshotClassified,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [mirrored, setMirrored] = useState(true);
  const [intervalMs, setIntervalMs] = useState(250);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [livePredictions, setLivePredictions] = useState<PredictionItem[]>([]);
  const [liveLatency, setLiveLatency] = useState<number>(0);
  const [engineLabel, setEngineLabel] = useState<string>('');

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
    setIsPaused(false);
  }, []);

  const startCamera = useCallback(async (deviceId?: string) => {
    setCameraError(null);
    stopCamera();
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Browser camera API (getUserMedia) is unavailable in this context.');
      }

      const constraints: MediaStreamConstraints = {
        video: deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const cams = allDevices.filter((d) => d.kind === 'videoinput');
      setDevices(cams);
      if (!deviceId && cams.length > 0) {
        const activeTrack = stream.getVideoTracks()[0];
        const activeId = activeTrack?.getSettings().deviceId;
        if (activeId) setSelectedDeviceId(activeId);
      }

      setIsStreaming(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to access camera. Check browser permissions or connect a webcam.';
      setCameraError(msg);
      setIsStreaming(false);
    }
  }, [stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Continuous live inference loop
  useEffect(() => {
    if (!isStreaming || isPaused) return;

    let cancelled = false;
    let busy = false;

    const timer = setInterval(async () => {
      const video = videoRef.current;
      if (cancelled || busy || !video || video.readyState < 2) return;
      busy = true;
      try {
        const res = await classifyElement(video, {
          engine: settings.engine,
          topK: settings.topK,
          customApi: settings.customApi,
        });
        if (!cancelled) {
          setLivePredictions(res.predictions);
          setLiveLatency(res.latencyMs);
          setEngineLabel(res.engineDetail);
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('Live frame classification error:', err);
        }
      } finally {
        busy = false;
      }
    }, intervalMs);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isStreaming, isPaused, intervalMs, settings]);

  const handleCaptureSnapshot = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (mirrored) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const img = new Image();
    img.src = dataUrl;
    await new Promise((res) => {
      img.onload = res;
    });

    const { metadata, thumbnailSrc } = analyzeImageElement(img, {
      mimeType: 'image/jpeg',
      includeHeatmap: true,
    });
    const res = await classifyElement(img, {
      engine: settings.engine,
      topK: settings.topK,
      customApi: settings.customApi,
    });

    const top = res.predictions[0] || {
      label: 'Unknown',
      rawLabel: 'unknown',
      aliases: [],
      confidence: 0,
      rank: 1,
    };

    const record: ClassificationRecord = {
      id: crypto.randomUUID(),
      fileName: `webcam-capture-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.jpg`,
      imageSrc: dataUrl,
      thumbnailSrc,
      timestamp: Date.now(),
      latencyMs: res.latencyMs,
      engine: settings.engine,
      engineDetail: res.engineDetail,
      predictions: res.predictions,
      topPrediction: top,
      passesThreshold: top.confidence >= settings.confidenceThreshold,
      thresholdUsed: settings.confidenceThreshold,
      metadata,
      status: 'done',
    };

    onSnapshotClassified(record, true);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Video Feed Stage */}
      <div className="lg:col-span-7 xl:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-indigo-500" />
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Real-Time Stream Classifier
            </span>
            {isStreaming && !isPaused && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-rose-500/15 text-rose-500">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                LIVE
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {devices.length > 1 && (
              <select
                value={selectedDeviceId}
                onChange={(e) => {
                  setSelectedDeviceId(e.target.value);
                  startCamera(e.target.value);
                }}
                className="px-2.5 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                {devices.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Camera ${i + 1}`}
                  </option>
                ))}
              </select>
            )}

            <select
              value={intervalMs}
              onChange={(e) => setIntervalMs(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              title="Inference cadence"
            >
              <option value={120}>High (~8 FPS)</option>
              <option value={250}>Balanced (4 FPS)</option>
              <option value={600}>Eco (1.5 FPS)</option>
            </select>

            <button
              onClick={() => setMirrored((m) => !m)}
              title="Mirror video horizontally"
              className={`p-1.5 rounded-xl border cursor-pointer ${
                mirrored
                  ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-500'
                  : 'border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              <FlipHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Video Element Container */}
        <div
          className={`relative min-h-[380px] sm:min-h-[450px] flex items-center justify-center overflow-hidden ${
            isStreaming
              ? 'bg-slate-900'
              : 'bg-gradient-to-br from-sky-50/80 via-white to-indigo-50/70 dark:from-slate-800 dark:to-slate-900'
          }`}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            className={`max-h-[460px] w-full object-contain ${
              mirrored ? 'scale-x-[-1]' : ''
            } ${isStreaming ? 'block' : 'hidden'}`}
          />

          {!isStreaming && (
            <div className="p-8 text-center max-w-md space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-sky-100/80 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 flex items-center justify-center mx-auto text-sky-600 dark:text-sky-400 shadow-sm">
                {cameraError ? (
                  <CameraOff className="w-7 h-7 text-rose-500" />
                ) : (
                  <Camera className="w-7 h-7" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Start Live Webcam Inference
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Stream frames directly from your camera to TensorFlow.js WebGL or your custom API
                  endpoint with zero server uploads required.
                </p>
              </div>
              {cameraError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
                  {cameraError}
                </div>
              )}
              <button
                onClick={() => startCamera(selectedDeviceId || undefined)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white shadow-md shadow-sky-500/25 transition-all cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Enable Camera Stream</span>
              </button>
            </div>
          )}

          {/* Live HUD Overlay */}
          {isStreaming && livePredictions[0] && (
            <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-slate-800 text-white">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span className="font-bold text-sm">{livePredictions[0].label}</span>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-indigo-500/25 text-indigo-200">
                  {(livePredictions[0].confidence * 100).toFixed(1)}%
                </span>
              </div>
              <div className="font-mono text-[11px] text-slate-400">
                {liveLatency} ms · {engineLabel}
              </div>
            </div>
          )}
        </div>

        {/* Stream Footer Action Bar */}
        {isStreaming && (
          <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (videoRef.current) {
                    if (isPaused) videoRef.current.play();
                    else videoRef.current.pause();
                  }
                  setIsPaused((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>

              <button
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <CameraOff className="w-3.5 h-3.5" />
                <span>Stop Stream</span>
              </button>
            </div>

            <button
              onClick={handleCaptureSnapshot}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm cursor-pointer"
            >
              <Aperture className="w-4 h-4" />
              <span>Capture & Inspect in Studio</span>
            </button>
          </div>
        )}
      </div>

      {/* Live Probability Readout Panel */}
      <div className="lg:col-span-5 xl:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Live Softmax Probabilities
          </h3>
          <span className="font-mono text-xs text-slate-400">
            {liveLatency ? `${liveLatency} ms` : 'Idle'}
          </span>
        </div>

        {livePredictions.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
            Start the camera stream to observe real-time Top-{settings.topK} class predictions.
          </p>
        ) : (
          <div className="space-y-3">
            {livePredictions.map((pred) => {
              const pct = Math.max(0, Math.min(100, pred.confidence * 100));
              return (
                <div key={pred.rank}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      #{pred.rank} {pred.label}
                    </span>
                    <span className="font-mono font-semibold text-indigo-500">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-200"
                      style={{ width: `${Math.max(pct, 1.5)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

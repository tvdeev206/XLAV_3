import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileSpreadsheet,
  Sliders,
  Sparkles,
  Tag,
} from 'lucide-react';
import { ClassificationRecord, ClassifierSettings } from '../types/classification';
import { formatBytes } from '../utils/imageAnalysis';
import { exportRecordsToCsv, exportRecordsToJson } from '../utils/exportResults';

interface ConfidenceResultsPanelProps {
  record: ClassificationRecord | null;
  isClassifying: boolean;
  settings: ClassifierSettings;
  onUpdateSettings: (partial: Partial<ClassifierSettings>) => void;
}

export const ConfidenceResultsPanel: React.FC<ConfidenceResultsPanelProps> = ({
  record,
  isClassifying,
  settings,
  onUpdateSettings,
}) => {
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const handleCopyJson = () => {
    if (!record) return;
    const summary = {
      fileName: record.fileName,
      engine: record.engineDetail,
      latencyMs: record.latencyMs,
      topPrediction: record.topPrediction,
      predictions: record.predictions,
    };
    navigator.clipboard.writeText(JSON.stringify(summary, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleCopyHex = (hex: string) => {
    navigator.clipboard.writeText(hex);
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1400);
  };

  const getBarColor = (conf: number, rank: number) => {
    if (rank === 1 && conf >= settings.confidenceThreshold) {
      return 'from-sky-400 via-blue-500 to-indigo-500';
    }
    if (conf >= 0.65) return 'from-emerald-400 to-teal-500';
    if (conf >= 0.35) return 'from-amber-400 to-orange-500';
    return 'from-sky-300 to-blue-400';
  };

  const passesNow = record
    ? record.topPrediction.confidence >= settings.confidenceThreshold
    : false;

  return (
    <aside className="flex flex-col gap-4">
      {/* Threshold & Top-K Controls Card */}
      <div className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-4 shadow-md shadow-sky-500/5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            <Sliders className="w-3.5 h-3.5 text-sky-500" />
            <span>Inference Parameters</span>
          </div>
          <div className="flex items-center gap-1">
            {[3, 5, 8].map((k) => (
              <button
                key={k}
                onClick={() => onUpdateSettings({ topK: k })}
                className={`px-2.5 py-0.5 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
                  settings.topK === k
                    ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-xs shadow-sky-500/30'
                    : 'bg-sky-50 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-sky-100 dark:hover:bg-slate-600'
                }`}
              >
                Top-{k}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              Acceptance Confidence Threshold
            </span>
            <span className="font-mono font-bold text-blue-600 dark:text-sky-400">
              {Math.round(settings.confidenceThreshold * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={95}
            step={5}
            value={Math.round(settings.confidenceThreshold * 100)}
            onChange={(e) =>
              onUpdateSettings({ confidenceThreshold: Number(e.target.value) / 100 })
            }
            className="w-full accent-sky-500 h-1.5 bg-sky-100 dark:bg-slate-700 rounded-lg cursor-pointer"
          />
        </div>
      </div>

      {/* Primary Classification Verdict Card */}
      <div className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-5 shadow-md shadow-sky-500/5 relative overflow-hidden">
        {isClassifying ? (
          <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/12 border border-sky-400/30 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-sky-500 animate-pulse" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Running Neural Forward Pass…
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Extracting feature maps & computing Top-{settings.topK} softmax probabilities
              </p>
            </div>
          </div>
        ) : !record ? (
          <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-slate-700 border border-sky-100 dark:border-slate-600 flex items-center justify-center text-sky-500">
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Ready to Classify
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Drop an image, paste from clipboard (<kbd className="font-mono">Ctrl+V</kbd>), or
                pick a sample photo to view class probabilities.
              </p>
            </div>
          </div>
        ) : record.status === 'error' ? (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Classification Error</span>
            </div>
            <p className="leading-relaxed">{record.errorMessage}</p>
          </div>
        ) : (
          <>
            {/* Top-1 Hero Header */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-sky-100 dark:border-slate-700/80">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      passesNow
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-300/70 dark:border-emerald-500/30'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/30'
                    }`}
                  >
                    {passesNow ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>High Confidence</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3 h-3" />
                        <span>Below Threshold ({Math.round(settings.confidenceThreshold * 100)}%)</span>
                      </>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <Clock className="w-3 h-3 text-sky-500" />
                    {record.latencyMs} ms
                  </span>
                </div>

                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                  {record.topPrediction.label}
                </h2>

                {record.topPrediction.aliases.length > 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    Synsets: {record.topPrediction.aliases.join(' · ')}
                  </p>
                )}
              </div>

              <div className="text-right shrink-0">
                <div className="text-2xl font-mono font-bold bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 dark:from-sky-400 dark:to-cyan-300 bg-clip-text text-transparent">
                  {(record.topPrediction.confidence * 100).toFixed(1)}%
                </div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Top-1 Score
                </div>
              </div>
            </div>

            {/* Top-K Probability Bars */}
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <span>Class Distribution (Top-{record.predictions.length})</span>
                <span>Probability</span>
              </div>

              <div className="space-y-2.5">
                {record.predictions.map((pred) => {
                  const pct = Math.max(0, Math.min(100, pred.confidence * 100));
                  return (
                    <div key={`${pred.rank}-${pred.rawLabel}`} className="group">
                      <div className="flex items-baseline justify-between text-xs mb-1 gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] text-sky-600/80 dark:text-slate-400 font-semibold w-4 shrink-0">
                            #{pred.rank}
                          </span>
                          <span
                            className={`truncate ${
                              pred.rank === 1
                                ? 'font-bold text-slate-900 dark:text-white'
                                : 'font-medium text-slate-700 dark:text-slate-200'
                            }`}
                            title={pred.rawLabel}
                          >
                            {pred.label}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                          {pct.toFixed(2)}%
                        </span>
                      </div>

                      <div className="relative h-2.5 w-full rounded-full bg-sky-50 dark:bg-slate-700/80 border border-sky-100/80 dark:border-transparent overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${getBarColor(
                            pred.confidence,
                            pred.rank
                          )} transition-all duration-500 ease-out`}
                          style={{ width: `${Math.max(pct, 1.5)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Export & Copy Action Strip */}
            <div className="mt-5 pt-4 border-t border-sky-100 dark:border-slate-700/80 flex flex-wrap items-center gap-2">
              <button
                onClick={handleCopyJson}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-50 hover:bg-sky-100 dark:bg-slate-700 dark:hover:bg-slate-600 text-sky-800 dark:text-slate-100 border border-sky-200/70 dark:border-slate-600 transition-colors cursor-pointer"
              >
                {copiedJson ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Copied JSON</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>

              <button
                onClick={() => exportRecordsToCsv([record], `prediction-${record.id.slice(0, 6)}`)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-slate-700 dark:hover:bg-slate-600 text-emerald-700 dark:text-slate-100 border border-emerald-200/70 dark:border-slate-600 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>CSV</span>
              </button>

              <button
                onClick={() => exportRecordsToJson([record], `prediction-${record.id.slice(0, 6)}`)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 dark:bg-slate-700 dark:hover:bg-slate-600 text-indigo-700 dark:text-slate-100 border border-indigo-200/70 dark:border-slate-600 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>JSON</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Tensor Preprocessing & Visual Telemetry Card */}
      {record && (
        <div className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-4 shadow-md shadow-sky-500/5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Input Tensor & Image Telemetry
            </span>
            <span className="text-[11px] font-mono font-semibold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-slate-700 px-2 py-0.5 rounded-md">
              224×224 RGB
            </span>
          </div>

          <div className="flex items-center gap-3.5">
            {record.metadata.centerCropUrl && (
              <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-sky-200 dark:border-slate-600 shrink-0 shadow-xs">
                <img
                  src={record.metadata.centerCropUrl}
                  alt="224x224 center crop input"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-sky-600/90 text-[9px] font-mono font-semibold text-center text-white py-0.5">
                  Crop 224²
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-x-4 gap-y-2 flex-1 text-xs">
              <div>
                <div className="text-[11px] text-slate-400">Resolution</div>
                <div className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                  {record.metadata.width} × {record.metadata.height}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Aspect / Size</div>
                <div className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                  {record.metadata.aspectRatio} · {formatBytes(record.metadata.fileSize)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Brightness</div>
                <div className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                  {record.metadata.brightness}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Contrast</div>
                <div className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                  {record.metadata.contrast}%
                </div>
              </div>
            </div>
          </div>

          {/* Dominant Palette */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
              <span>Dominant Chromatic Palette</span>
              {copiedHex && (
                <span className="font-mono font-semibold text-emerald-600">Copied {copiedHex}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {record.metadata.dominantColors.map((hex, i) => (
                <button
                  key={`${hex}-${i}`}
                  onClick={() => handleCopyHex(hex)}
                  title={`Copy ${hex}`}
                  className="flex-1 flex items-center gap-1.5 p-1.5 rounded-lg bg-sky-50/70 dark:bg-slate-700/80 border border-sky-200/70 dark:border-slate-600 hover:border-sky-400 transition-colors cursor-pointer"
                >
                  <span
                    className="w-4 h-4 rounded-md shrink-0 border border-black/10 shadow-2xs"
                    style={{ backgroundColor: hex }}
                  />
                  <span className="font-mono text-[10px] font-medium text-slate-700 dark:text-slate-200 truncate">
                    {hex}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};

import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Percent,
  Search,
  Trash2,
} from 'lucide-react';
import { ClassificationRecord } from '../types/classification';
import { exportRecordsToCsv, exportRecordsToJson } from '../utils/exportResults';

interface HistoryWorkspaceProps {
  history: ClassificationRecord[];
  confidenceThreshold: number;
  onInspectRecord: (record: ClassificationRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearHistory: () => void;
}

export const HistoryWorkspace: React.FC<HistoryWorkspaceProps> = ({
  history,
  confidenceThreshold,
  onInspectRecord,
  onDeleteRecord,
  onClearHistory,
}) => {
  const [query, setQuery] = useState('');

  const metrics = useMemo(() => {
    if (history.length === 0) {
      return {
        total: 0,
        passRate: 0,
        avgConfidence: 0,
        avgLatency: 0,
        classCounts: [] as Array<{ label: string; count: number }>,
      };
    }

    let passed = 0;
    let confSum = 0;
    let latSum = 0;
    const freq = new Map<string, number>();

    for (const item of history) {
      if (item.topPrediction.confidence >= confidenceThreshold) passed++;
      confSum += item.topPrediction.confidence;
      latSum += item.latencyMs;
      const lbl = item.topPrediction.label;
      freq.set(lbl, (freq.get(lbl) || 0) + 1);
    }

    const classCounts = Array.from(freq.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      total: history.length,
      passRate: (passed / history.length) * 100,
      avgConfidence: (confSum / history.length) * 100,
      avgLatency: latSum / history.length,
      classCounts,
    };
  }, [history, confidenceThreshold]);

  const filtered = useMemo(() => {
    if (!query.trim()) return history;
    const q = query.toLowerCase();
    return history.filter(
      (r) =>
        r.fileName.toLowerCase().includes(q) ||
        r.topPrediction.rawLabel.toLowerCase().includes(q)
    );
  }, [history, query]);

  if (history.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-12 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
          <BarChart3 className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          No Session Classifications Yet
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Classify images in Studio, Batch Queue, or Live Camera to populate telemetry charts and
          your session audit trail.
        </p>
      </div>
    );
  }

  const maxClassCount = Math.max(1, ...metrics.classCounts.map((c) => c.count));

  return (
    <div className="space-y-6">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Total Classified</div>
            <div className="text-xl font-mono font-bold text-slate-900 dark:text-white">
              {metrics.total}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Threshold Pass Rate</div>
            <div className="text-xl font-mono font-bold text-emerald-500">
              {metrics.passRate.toFixed(1)}%
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center shrink-0">
            <Percent className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Mean Top-1 Confidence</div>
            <div className="text-xl font-mono font-bold text-slate-900 dark:text-white">
              {metrics.avgConfidence.toFixed(1)}%
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Mean Inference Time</div>
            <div className="text-xl font-mono font-bold text-slate-900 dark:text-white">
              {metrics.avgLatency.toFixed(1)} ms
            </div>
          </div>
        </div>
      </div>

      {/* Class Distribution Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4">
          Most Frequent Predicted Classes
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {metrics.classCounts.map((item) => (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {item.label}
                </span>
                <span className="font-mono text-slate-500">
                  {item.count} {item.count === 1 ? 'image' : 'images'}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400"
                  style={{ width: `${Math.round((item.count / maxClassCount) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search audit history…"
              className="pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => exportRecordsToCsv(history, 'session-history')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => exportRecordsToJson(history, 'session-history')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-indigo-500" />
              <span>Export JSON</span>
            </button>
            <button
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 dark:bg-slate-900 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">Sample</th>
                <th className="py-3 px-4">Top Prediction</th>
                <th className="py-3 px-4">Confidence</th>
                <th className="py-3 px-4">Engine</th>
                <th className="py-3 px-4">Latency</th>
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {filtered.map((rec) => (
                <tr
                  key={rec.id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={rec.thumbnailSrc || rec.imageSrc}
                        alt={rec.fileName}
                        className="w-9 h-9 rounded-lg object-cover shrink-0"
                      />
                      <div>
                        <div className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                          {rec.fileName}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {rec.metadata.width}×{rec.metadata.height}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                    {rec.topPrediction.label}
                  </td>
                  <td className="py-2.5 px-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                    {(rec.topPrediction.confidence * 100).toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                    {rec.engineDetail}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-500">{rec.latencyMs} ms</td>
                  <td className="py-2.5 px-4 text-slate-400">
                    {new Date(rec.timestamp).toLocaleTimeString()}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => onInspectRecord(rec)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 font-medium cursor-pointer"
                      >
                        <span>Inspect</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => onDeleteRecord(rec.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Remove entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import { ClassificationRecord } from '../types/classification';

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportRecordsToJson(records: ClassificationRecord[], filenamePrefix = 'classifications') {
  const cleanPayload = records.map((rec) => ({
    id: rec.id,
    fileName: rec.fileName,
    timestamp: new Date(rec.timestamp).toISOString(),
    engine: rec.engineDetail,
    latencyMs: rec.latencyMs,
    passesThreshold: rec.passesThreshold,
    thresholdUsed: rec.thresholdUsed,
    topClass: rec.topPrediction.label,
    topConfidence: Number(rec.topPrediction.confidence.toFixed(4)),
    dimensions: `${rec.metadata.width}x${rec.metadata.height}`,
    predictions: rec.predictions.map((p) => ({
      rank: p.rank,
      label: p.label,
      rawSynset: p.rawLabel,
      confidence: Number(p.confidence.toFixed(4)),
    })),
  }));

  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  triggerDownload(
    JSON.stringify(cleanPayload, null, 2),
    `${filenamePrefix}-${stamp}.json`,
    'application/json;charset=utf-8'
  );
}

export function exportRecordsToCsv(records: ClassificationRecord[], filenamePrefix = 'classifications') {
  const headers = [
    'ID',
    'File Name',
    'Timestamp',
    'Top-1 Label',
    'Top-1 Confidence (%)',
    'Status',
    'Threshold (%)',
    'Runner-Up Label',
    'Runner-Up Confidence (%)',
    'Latency (ms)',
    'Engine',
    'Width',
    'Height',
  ];

  const escapeCsv = (val: string | number | boolean) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((rec) => {
    const second = rec.predictions[1];
    return [
      rec.id,
      rec.fileName,
      new Date(rec.timestamp).toISOString(),
      rec.topPrediction.label,
      (rec.topPrediction.confidence * 100).toFixed(2),
      rec.passesThreshold ? 'PASS' : 'REVIEW',
      Math.round(rec.thresholdUsed * 100),
      second ? second.label : '',
      second ? (second.confidence * 100).toFixed(2) : '',
      rec.latencyMs,
      rec.engineDetail,
      rec.metadata.width,
      rec.metadata.height,
    ].map(escapeCsv);
  });

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  triggerDownload(csv, `${filenamePrefix}-${stamp}.csv`, 'text/csv;charset=utf-8');
}

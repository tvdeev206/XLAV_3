export type EngineMode = 'mobilenet' | 'custom-api';

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'fallback' | 'error';

export type WorkspaceTab = 'studio' | 'batch' | 'camera' | 'history';

export interface PredictionItem {
  label: string;
  rawLabel: string;
  aliases: string[];
  confidence: number; // 0.0 to 1.0
  rank: number;
}

export interface ImageMetadata {
  width: number;
  height: number;
  fileSize?: number;
  mimeType: string;
  aspectRatio: string;
  dominantColors: string[];
  brightness: number; // 0 - 100
  contrast: number; // 0 - 100
  centerCropUrl?: string;
  heatmapUrl?: string;
}

export interface ClassificationRecord {
  id: string;
  fileName: string;
  imageSrc: string;
  thumbnailSrc: string;
  timestamp: number;
  latencyMs: number;
  engine: EngineMode;
  engineDetail: string;
  predictions: PredictionItem[];
  topPrediction: PredictionItem;
  passesThreshold: boolean;
  thresholdUsed: number;
  metadata: ImageMetadata;
  status: 'queued' | 'processing' | 'done' | 'error';
  errorMessage?: string;
}

export interface CustomApiConfig {
  endpointUrl: string;
  apiKey: string;
  fieldName: string;
  payloadFormat: 'multipart' | 'json-base64';
  timeoutMs: number;
}

export interface ClassifierSettings {
  engine: EngineMode;
  topK: number;
  confidenceThreshold: number; // 0.0 to 1.0
  customApi: CustomApiConfig;
}

export interface SampleImage {
  id: string;
  title: string;
  category: string;
  url: string;
  description: string;
}

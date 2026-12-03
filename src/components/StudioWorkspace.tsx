import React, { useRef, useState } from 'react';
import {
  Crop,
  Flame,
  Image as ImageIcon,
  Link2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ClassificationRecord,
  ClassifierSettings,
  SampleImage,
} from '../types/classification';
import { SAMPLE_IMAGES } from '../data/samples';
import { ConfidenceResultsPanel } from './ConfidenceResultsPanel';

interface StudioWorkspaceProps {
  currentRecord: ClassificationRecord | null;
  isClassifying: boolean;
  settings: ClassifierSettings;
  onUpdateSettings: (partial: Partial<ClassifierSettings>) => void;
  onClassifyFiles: (files: FileList | File[]) => void;
  onClassifyUrl: (url: string, labelHint?: string) => void;
  onReclassifyCurrent: () => void;
  onClearCurrent: () => void;
}

export const StudioWorkspace: React.FC<StudioWorkspaceProps> = ({
  currentRecord,
  isClassifying,
  settings,
  onUpdateSettings,
  onClassifyFiles,
  onClassifyUrl,
  onReclassifyCurrent,
  onClearCurrent,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlBar, setShowUrlBar] = useState(false);

  // Viewport inspection controls
  const [zoom, setZoom] = useState(1);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.65);
  const [showCropGuide, setShowCropGuide] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onClassifyFiles(e.dataTransfer.files);
    }
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onClassifyUrl(urlInput.trim());
    setUrlInput('');
    setShowUrlBar(false);
  };

  const handleSelectSample = (sample: SampleImage) => {
    setZoom(1);
    onClassifyUrl(sample.url, sample.title);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left / Main Viewport Column */}
      <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-5">
        {/* Main Image Stage & Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border transition-all overflow-hidden bg-white dark:bg-slate-800/90 shadow-md shadow-sky-500/5 ${
            isDragging
              ? 'border-sky-400 ring-4 ring-sky-400/25 bg-sky-50/40'
              : 'border-sky-200/80 dark:border-slate-700'
          }`}
        >
          {/* Top Stage Action Bar */}
          <div className="px-4 py-3 border-b border-sky-100 dark:border-slate-700/80 bg-gradient-to-r from-white via-sky-50/50 to-indigo-50/40 dark:from-slate-800 dark:to-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ImageIcon className="w-4 h-4 text-sky-500 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                {currentRecord ? currentRecord.fileName : 'Image Inspection Stage'}
              </span>
              {currentRecord && (
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[11px] font-mono bg-sky-100/80 dark:bg-slate-700 text-sky-700 dark:text-sky-300 border border-sky-200/70 dark:border-slate-600">
                  {currentRecord.engineDetail}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    setZoom(1);
                    onClassifyFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
                className="hidden"
              />

              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white shadow-sm shadow-sky-500/25 transition-all cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Image</span>
              </button>

              <button
                onClick={() => setShowUrlBar((v) => !v)}
                title="Classify from Image URL"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  showUrlBar
                    ? 'border-sky-400 bg-sky-50 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300'
                    : 'border-sky-200/80 dark:border-slate-700 bg-white dark:bg-slate-700/70 text-slate-600 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-700'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">URL</span>
              </button>

              {currentRecord && (
                <>
                  <button
                    onClick={onReclassifyCurrent}
                    disabled={isClassifying}
                    title="Re-run classification with current engine settings"
                    className="p-1.5 rounded-xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-slate-700/70 text-slate-600 dark:text-slate-200 hover:text-sky-600 hover:bg-sky-50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isClassifying ? 'animate-spin' : ''}`}
                    />
                  </button>
                  <button
                    onClick={() => {
                      setZoom(1);
                      onClearCurrent();
                    }}
                    title="Clear current image"
                    className="p-1.5 rounded-xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-slate-700/70 text-slate-600 dark:text-slate-200 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Optional Collapsible Image URL Input Bar */}
          {showUrlBar && (
            <form
              onSubmit={handleUrlSubmit}
              className="px-4 py-2.5 bg-sky-50/70 dark:bg-slate-800 border-b border-sky-200/70 dark:border-slate-700 flex items-center gap-2"
            >
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Paste direct image URL (https://example.com/photo.jpg)…"
                className="flex-1 px-3 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-white transition-colors cursor-pointer"
              >
                Classify URL
              </button>
            </form>
          )}

          {/* Center Visual Canvas / Empty Drop Area */}
          {!currentRecord ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[380px] sm:min-h-[430px] p-8 bg-gradient-to-b from-sky-50/40 via-white to-indigo-50/40 dark:from-slate-800 dark:to-slate-900 flex flex-col items-center justify-center text-center cursor-pointer group"
            >
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-400/20 to-indigo-500/20 border border-sky-300/60 dark:border-sky-500/30 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform shadow-sm shadow-sky-500/10">
                <Upload className="w-7 h-7 text-sky-600 dark:text-sky-400" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Drop an image here, or click to browse
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-md">
                Supports JPEG, PNG, WebP, AVIF, or GIF. You can also press{' '}
                <kbd className="px-1.5 py-0.5 text-[11px] font-mono rounded bg-sky-100/80 dark:bg-slate-700 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-slate-600">
                  Ctrl + V
                </kbd>{' '}
                anywhere to classify an image from your clipboard.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono text-sky-700 dark:text-sky-300">
                <span className="px-3 py-1 rounded-full bg-sky-100/80 dark:bg-slate-800 border border-sky-200/70 dark:border-slate-700">
                  1,000 ImageNet Synsets
                </span>
                <span className="px-3 py-1 rounded-full bg-indigo-100/70 dark:bg-slate-800 border border-indigo-200/70 dark:border-slate-700 text-indigo-700 dark:text-indigo-300">
                  Saliency Focus Map
                </span>
                <span className="px-3 py-1 rounded-full bg-teal-100/70 dark:bg-slate-800 border border-teal-200/70 dark:border-slate-700 text-teal-700 dark:text-teal-300">
                  WebGL Hardware Accelerated
                </span>
              </div>
            </div>
          ) : (
            <div className="relative">
              {/* Image Display Viewport */}
              <div className="relative h-[380px] sm:h-[460px] bg-checkerboard flex items-center justify-center overflow-hidden select-none p-4">
                <div
                  className="relative inline-flex items-center justify-center transition-transform duration-200 ease-out"
                  style={{ transform: `scale(${zoom})` }}
                >
                  <img
                    src={currentRecord.imageSrc}
                    alt={currentRecord.fileName}
                    className="max-h-[350px] sm:max-h-[420px] max-w-full w-auto h-auto rounded-xl shadow-lg shadow-slate-300/70 dark:shadow-black/50 ring-1 ring-black/5 object-contain bg-white"
                  />

                  {/* Saliency / Focus Heatmap Layer */}
                  {showHeatmap && currentRecord.metadata.heatmapUrl && (
                    <img
                      src={currentRecord.metadata.heatmapUrl}
                      alt="Visual Saliency Heatmap"
                      style={{ opacity: heatmapOpacity }}
                      className="absolute inset-0 w-full h-full object-fill rounded-xl pointer-events-none mix-blend-multiply dark:mix-blend-screen"
                    />
                  )}

                  {/* 224x224 Center-Crop Bounding Box Guide */}
                  {showCropGuide && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div
                        style={{
                          aspectRatio: '1 / 1',
                          height:
                            currentRecord.metadata.width >= currentRecord.metadata.height
                              ? '100%'
                              : 'auto',
                          width:
                            currentRecord.metadata.width < currentRecord.metadata.height
                              ? '100%'
                              : 'auto',
                        }}
                        className="border-2 border-dashed border-sky-500 shadow-[0_0_0_9999px_rgba(255,255,255,0.52)] dark:shadow-[0_0_0_9999px_rgba(15,23,42,0.55)] rounded-md flex items-end justify-end p-1.5"
                      >
                        <span className="px-2 py-0.5 rounded bg-sky-500 text-white font-mono text-[10px] font-bold shadow-sm">
                          224×224 Center Crop
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Neural Scanline Overlay During Inference */}
                {isClassifying && (
                  <div className="absolute inset-0 bg-white/35 dark:bg-slate-900/35 backdrop-blur-[1px] pointer-events-none overflow-hidden">
                    <div className="w-full h-24 bg-gradient-to-b from-transparent via-sky-400/35 to-blue-500/45 border-b-2 border-sky-500 animate-scanline" />
                  </div>
                )}
              </div>

              {/* Bottom Viewport Inspection Toolbar */}
              <div className="px-4 py-2.5 bg-sky-50/60 dark:bg-slate-800/95 border-t border-sky-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
                {/* Zoom Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                    className="p-1.5 rounded-lg bg-white dark:bg-slate-700 border border-sky-200/70 dark:border-slate-600 hover:bg-sky-100/70 text-slate-700 dark:text-slate-200 cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-[11px] font-semibold w-12 text-center text-slate-700 dark:text-slate-200">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                    className="p-1.5 rounded-lg bg-white dark:bg-slate-700 border border-sky-200/70 dark:border-slate-600 hover:bg-sky-100/70 text-slate-700 dark:text-slate-200 cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  {zoom !== 1 && (
                    <button
                      onClick={() => setZoom(1)}
                      className="p-1.5 rounded-lg hover:bg-sky-100 dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
                      title="Reset Zoom"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Saliency Heatmap & Crop Frame Toggles */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setShowHeatmap((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                      showHeatmap
                        ? 'bg-orange-500 text-white shadow-xs shadow-orange-500/30'
                        : 'bg-white dark:bg-slate-700 border border-sky-200/80 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-sky-50'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>Focus Heatmap</span>
                  </button>

                  {showHeatmap && (
                    <input
                      type="range"
                      min={20}
                      max={95}
                      value={Math.round(heatmapOpacity * 100)}
                      onChange={(e) => setHeatmapOpacity(Number(e.target.value) / 100)}
                      title="Heatmap Overlay Opacity"
                      className="w-20 accent-orange-500 h-1.5 cursor-pointer"
                    />
                  )}

                  <button
                    onClick={() => setShowCropGuide((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                      showCropGuide
                        ? 'bg-sky-500 text-white shadow-xs shadow-sky-500/30'
                        : 'bg-white dark:bg-slate-700 border border-sky-200/80 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-sky-50'
                    }`}
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>224² Crop Frame</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sample Gallery Strip */}
        <div className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-4 shadow-md shadow-sky-500/5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Instant Benchmark Samples
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Click any photo to run live inference
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {SAMPLE_IMAGES.map((sample) => {
              const isSelected = currentRecord?.imageSrc === sample.url;
              return (
                <button
                  key={sample.id}
                  onClick={() => handleSelectSample(sample)}
                  className={`group text-left rounded-xl overflow-hidden border transition-all cursor-pointer bg-white dark:bg-slate-800 ${
                    isSelected
                      ? 'border-sky-500 ring-2 ring-sky-400/40 shadow-md shadow-sky-500/15'
                      : 'border-sky-100 dark:border-slate-700 hover:border-sky-400 hover:shadow-md hover:shadow-sky-500/10'
                  }`}
                >
                  <div className="aspect-[4/3] overflow-hidden bg-sky-50 dark:bg-slate-700 relative">
                    <img
                      src={sample.url}
                      alt={sample.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-2 bg-white dark:bg-slate-800">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {sample.title}
                    </div>
                    <div className="text-[10px] text-sky-600/80 dark:text-slate-400 truncate font-medium">
                      {sample.category}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Predictions, Confidence Distribution & Telemetry */}
      <div className="lg:col-span-5 xl:col-span-4">
        <ConfidenceResultsPanel
          record={currentRecord}
          isClassifying={isClassifying}
          settings={settings}
          onUpdateSettings={onUpdateSettings}
        />
      </div>
    </div>
  );
};

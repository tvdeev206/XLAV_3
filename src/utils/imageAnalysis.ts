import { ImageMetadata } from '../types/classification';

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function formatAspectRatio(width: number, height: number): string {
  if (!width || !height) return '1:1';
  const divisor = gcd(width, height);
  const rw = Math.round(width / divisor);
  const rh = Math.round(height / divisor);
  if (rw > 32 || rh > 32) {
    return `${(width / height).toFixed(2)}:1`;
  }
  return `${rw}:${rh}`;
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = src;
  });
}

export function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Generates a thermal/jet colormap RGB tuple from normalized intensity [0, 1]
 */
function jetColormap(t: number): [number, number, number] {
  const v = Math.max(0, Math.min(1, t));
  const r = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * v - 3)));
  const g = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * v - 2)));
  const b = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * v - 1)));
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

/**
 * Computes visual saliency heatmap (Sobel gradient energy + color saturation + spatial center prior)
 * so users can inspect salient regions on top of the image.
 */
export function generateSaliencyHeatmap(img: HTMLImageElement): string {
  const size = 96;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = size;
  srcCanvas.height = size;
  const ctx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const gray = new Float32Array(size * size);
  const sat = new Float32Array(size * size);

  for (let i = 0; i < size * size; i++) {
    const r = data[i * 4] / 255;
    const g = data[i * 4 + 1] / 255;
    const b = data[i * 4 + 2] / 255;
    gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    sat[i] = maxC > 0 ? (maxC - minC) / maxC : 0;
  }

  const energy = new Float32Array(size * size);
  let maxEnergy = 0.001;

  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = y * size + x;
      const gx =
        -gray[(y - 1) * size + (x - 1)] +
        gray[(y - 1) * size + (x + 1)] -
        2 * gray[y * size + (x - 1)] +
        2 * gray[y * size + (x + 1)] -
        gray[(y + 1) * size + (x - 1)] +
        gray[(y + 1) * size + (x + 1)];

      const gy =
        -gray[(y - 1) * size + (x - 1)] -
        2 * gray[(y - 1) * size + x] -
        gray[(y - 1) * size + (x + 1)] +
        gray[(y + 1) * size + (x - 1)] +
        2 * gray[(y + 1) * size + x] +
        gray[(y + 1) * size + (x + 1)];

      const mag = Math.sqrt(gx * gx + gy * gy);
      // Center-weighted Gaussian prior mimicking CNN spatial receptive field focus
      const nx = (x / size - 0.5) * 2;
      const ny = (y / size - 0.5) * 2;
      const centerWeight = Math.exp(-(nx * nx + ny * ny) * 1.15);

      const val = (mag * 0.72 + sat[idx] * 0.35) * (0.45 + 0.55 * centerWeight);
      energy[idx] = val;
      if (val > maxEnergy) maxEnergy = val;
    }
  }

  // Smooth 5x5 box blur pass for organic CAM-like contours
  const blurred = new Float32Array(size * size);
  let maxBlur = 0.001;
  const radius = 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      let count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const yy = y + dy;
          const xx = x + dx;
          if (yy >= 0 && yy < size && xx >= 0 && xx < size) {
            sum += energy[yy * size + xx];
            count++;
          }
        }
      }
      const avg = sum / count;
      blurred[y * size + x] = avg;
      if (avg > maxBlur) maxBlur = avg;
    }
  }

  const outData = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const norm = Math.pow(blurred[i] / maxBlur, 0.85);
    const [r, g, b] = jetColormap(norm);
    outData.data[i * 4] = r;
    outData.data[i * 4 + 1] = g;
    outData.data[i * 4 + 2] = b;
    outData.data[i * 4 + 3] = norm < 0.15 ? Math.round(norm * 500) : Math.round(115 + norm * 125);
  }
  ctx.putImageData(outData, 0, 0);

  // Upscale smoothly for display
  const hiCanvas = document.createElement('canvas');
  hiCanvas.width = 256;
  hiCanvas.height = 256;
  const hiCtx = hiCanvas.getContext('2d');
  if (!hiCtx) return srcCanvas.toDataURL('image/png');
  hiCtx.imageSmoothingEnabled = true;
  hiCtx.imageSmoothingQuality = 'high';
  hiCtx.filter = 'blur(8px)';
  hiCtx.drawImage(srcCanvas, 0, 0, 256, 256);
  return hiCanvas.toDataURL('image/png');
}

/**
 * Generates a 224x224 center-cropped preview matching standard vision backbone preprocessing,
 * plus thumbnail and image statistics (brightness, contrast, dominant colors).
 */
export function analyzeImageElement(
  img: HTMLImageElement,
  options?: { fileSize?: number; mimeType?: string; includeHeatmap?: boolean }
): { metadata: ImageMetadata; thumbnailSrc: string } {
  const width = img.naturalWidth || img.width || 224;
  const height = img.naturalHeight || img.height || 224;

  // 1. 224x224 Center Crop Preview (standard ImageNet input crop)
  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = 224;
  cropCanvas.height = 224;
  const cropCtx = cropCanvas.getContext('2d', { willReadFrequently: true });

  const minSide = Math.min(width, height);
  const sx = (width - minSide) / 2;
  const sy = (height - minSide) / 2;

  let brightness = 50;
  let contrast = 50;
  let dominantColors: string[] = ['#6366F1', '#06B6D4', '#10B981', '#F59E0B'];

  if (cropCtx) {
    cropCtx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 224, 224);
    const { data } = cropCtx.getImageData(0, 0, 224, 224);

    let lumSum = 0;
    const lumValues: number[] = [];
    const colorBuckets = new Map<string, { count: number; r: number; g: number; b: number }>();

    // Sample every 4th pixel for fast stats
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 64) continue;

      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      lumSum += lum;
      lumValues.push(lum);

      // Quantize RGB into 32-step bins
      const qr = Math.floor(r / 42);
      const qg = Math.floor(g / 42);
      const qb = Math.floor(b / 42);
      const key = `${qr}-${qg}-${qb}`;
      const existing = colorBuckets.get(key);
      if (existing) {
        existing.count += 1;
        existing.r += r;
        existing.g += g;
        existing.b += b;
      } else {
        colorBuckets.set(key, { count: 1, r, g, b });
      }
    }

    if (lumValues.length > 0) {
      const mean = lumSum / lumValues.length;
      brightness = Math.round((mean / 255) * 100);
      let sqDiff = 0;
      for (const l of lumValues) {
        sqDiff += (l - mean) * (l - mean);
      }
      const stdDev = Math.sqrt(sqDiff / lumValues.length);
      contrast = Math.min(100, Math.round((stdDev / 95) * 100));
    }

    const sortedBuckets = Array.from(colorBuckets.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    if (sortedBuckets.length > 0) {
      dominantColors = sortedBuckets.map((b) =>
        rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count)
      );
    }
  }

  const centerCropUrl = cropCanvas.toDataURL('image/jpeg', 0.85);

  // 2. Compact thumbnail preserving aspect ratio
  const thumbCanvas = document.createElement('canvas');
  const maxThumb = 180;
  const scale = Math.min(1, maxThumb / Math.max(width, height));
  thumbCanvas.width = Math.max(1, Math.round(width * scale));
  thumbCanvas.height = Math.max(1, Math.round(height * scale));
  const thumbCtx = thumbCanvas.getContext('2d');
  if (thumbCtx) {
    thumbCtx.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);
  }
  const thumbnailSrc = thumbCanvas.toDataURL('image/jpeg', 0.8);

  const heatmapUrl = options?.includeHeatmap !== false ? generateSaliencyHeatmap(img) : undefined;

  return {
    thumbnailSrc,
    metadata: {
      width,
      height,
      fileSize: options?.fileSize,
      mimeType: options?.mimeType || 'image/jpeg',
      aspectRatio: formatAspectRatio(width, height),
      dominantColors,
      brightness,
      contrast,
      centerCropUrl,
      heatmapUrl,
    },
  };
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

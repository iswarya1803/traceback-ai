const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB before client-side compression

/**
 * Compresses an uploaded image file in-browser via HTML5 Canvas to keep
 * payloads fast, efficient, and well below backend upload limits.
 */
export async function compressImageFile(file: File, maxDimension = 1024, quality = 0.82): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Only JPEG, PNG, and WebP images are supported.');
  }
  if (file.size > MAX_RAW_UPLOAD_BYTES) {
    throw new Error('Selected image exceeds 10 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode uploaded image.'));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return dataUrl;
  }

  ctx.drawImage(img, 0, 0, width, height);
  const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  return canvas.toDataURL(outputMime, quality);
}

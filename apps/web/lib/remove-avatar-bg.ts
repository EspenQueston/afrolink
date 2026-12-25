'use client';

/**
 * Automatic client-side background removal for uploaded profile photos & logos.
 * Uses corner/perimeter-seeded flood fill with soft edge feathering + tight crop,
 * returning a crisp transparent PNG (File or data URI) with zero external API latency.
 */

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

async function renderTransparentCanvas(file: File, targetSize = 256): Promise<HTMLCanvasElement> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onerror = () => reject(new Error('Invalid image file'));
    el.onload = () => resolve(el);
    el.src = dataUrl;
  });

  const w = targetSize;
  const h = targetSize;
  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas unavailable');

  // Fit entire logo/photo inside canvas without clipping edges
  const scale = Math.min(w / img.width, h / img.height);
  const dw = Math.max(1, Math.round(img.width * scale));
  const dh = Math.max(1, Math.round(img.height * scale));
  const dx = Math.floor((w - dw) / 2);
  const dy = Math.floor((h - dh) / 2);
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, dx, dy, dw, dh);

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Sample the 4 corners of the drawn image area to estimate solid background color
  const sampleCoords: Array<[number, number]> = [
    [dx, dy],
    [dx + dw - 1, dy],
    [dx, dy + dh - 1],
    [dx + dw - 1, dy + dh - 1],
    [dx + Math.floor(dw / 2), dy],
    [dx + Math.floor(dw / 2), dy + dh - 1],
    [dx, dy + Math.floor(dh / 2)],
    [dx + dw - 1, dy + Math.floor(dh / 2)]
  ];

  const opaqueSamples: Array<[number, number, number]> = [];
  for (const [sx, sy] of sampleCoords) {
    const cx = Math.max(0, Math.min(w - 1, sx));
    const cy = Math.max(0, Math.min(h - 1, sy));
    const off = (cy * w + cx) * 4;
    if ((data[off + 3] ?? 0) > 200) {
      opaqueSamples.push([data[off]!, data[off + 1]!, data[off + 2]!]);
    }
  }

  // Only run background removal if corners share a consistent solid background
  if (opaqueSamples.length >= 3) {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (const [r, g, b] of opaqueSamples) {
      sumR += r;
      sumG += g;
      sumB += b;
    }
    const bgR = Math.round(sumR / opaqueSamples.length);
    const bgG = Math.round(sumG / opaqueSamples.length);
    const bgB = Math.round(sumB / opaqueSamples.length);

    const matchingCorners = opaqueSamples.filter(
      ([r, g, b]) => colorDist(r, g, b, bgR, bgG, bgB) <= 55
    ).length;

    if (matchingCorners >= 3) {
      const tolerance = 54;
      const featherMax = 76;
      const visited = new Uint8Array(w * h);
      const removed = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const trySeed = (x: number, y: number) => {
        const idx = y * w + x;
        if (visited[idx]) return;
        const off = idx * 4;
        const a = data[off + 3] ?? 0;
        if (a < 25 || colorDist(data[off]!, data[off + 1]!, data[off + 2]!, bgR, bgG, bgB) <= tolerance) {
          visited[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < w; x++) {
        trySeed(x, 0);
        trySeed(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        trySeed(0, y);
        trySeed(w - 1, y);
      }

      while (head < tail) {
        const idx = queue[head++]!;
        removed[idx] = 1;
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0) trySeed(x - 1, y);
        if (x + 1 < w) trySeed(x + 1, y);
        if (y > 0) trySeed(x, y - 1);
        if (y + 1 < h) trySeed(x, y + 1);
      }

      // Apply transparency & 1px anti-aliased edge feathering
      for (let i = 0; i < w * h; i++) {
        const off = i * 4;
        if (removed[i]) {
          data[off + 3] = 0;
          continue;
        }
        const x = i % w;
        const y = (i - x) / w;
        const touchesRemoved =
          (x > 0 && removed[i - 1]) ||
          (x + 1 < w && removed[i + 1]) ||
          (y > 0 && removed[i - w]) ||
          (y + 1 < h && removed[i + w]);
        if (touchesRemoved) {
          const d = colorDist(data[off]!, data[off + 1]!, data[off + 2]!, bgR, bgG, bgB);
          if (d < featherMax) {
            const ratio = Math.max(0, Math.min(1, (d - tolerance * 0.6) / (featherMax - tolerance * 0.6)));
            data[off + 3] = Math.round((data[off + 3] ?? 255) * ratio);
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
    }
  }

  // Tight-crop non-transparent pixels so the subject fills the avatar neatly
  const trimmedData = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((trimmedData[(y * w + x) * 4 + 3] ?? 0) > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX > minX + 10 && maxY > minY + 10) {
    const out = document.createElement('canvas');
    out.width = targetSize;
    out.height = targetSize;
    const outCtx = out.getContext('2d');
    if (outCtx) {
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const pad = Math.round(targetSize * 0.03);
      const avail = targetSize - pad * 2;
      const sc = Math.min(avail / bw, avail / bh);
      const rw = Math.round(bw * sc);
      const rh = Math.round(bh * sc);
      outCtx.clearRect(0, 0, targetSize, targetSize);
      outCtx.drawImage(
        work,
        minX,
        minY,
        bw,
        bh,
        Math.floor((targetSize - rw) / 2),
        Math.floor((targetSize - rh) / 2),
        rw,
        rh
      );
      return out;
    }
  }

  return work;
}

export async function processAvatarWithoutBgAsDataUri(file: File): Promise<string> {
  const canvas = await renderTransparentCanvas(file, 256);
  const pngUri = canvas.toDataURL('image/png');
  // Keep within schema 250KB data-URI limit cleanly
  if (pngUri.length > 320_000) {
    const smaller = await renderTransparentCanvas(file, 180);
    return smaller.toDataURL('image/png');
  }
  return pngUri;
}

export async function processAvatarWithoutBgAsFile(file: File): Promise<File> {
  const canvas = await renderTransparentCanvas(file, 320);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return file;
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'avatar';
  return new File([blob], `${baseName}.png`, { type: 'image/png' });
}

export const LOGO_CACHE_KEY = 'duytanschool_logo_cache';

export interface GeneratedIconPack {
  favicon64: string;
  ios180: string;
  android192: string;
  android512: string;
  androidMaskable512: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể đọc file hình ảnh đã chọn.'));
    img.src = src;
  });
}

function renderSquareCanvas(
  img: HTMLImageElement,
  size: number,
  options: { fillBackground?: string; paddingRatio?: number } = {},
): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (options.fillBackground) {
    ctx.fillStyle = options.fillBackground;
    ctx.fillRect(0, 0, size, size);
  } else {
    ctx.clearRect(0, 0, size, size);
  }

  const pad = size * (options.paddingRatio ?? 0);
  const avail = size - pad * 2;
  const scale = Math.min(avail / img.width, avail / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = (size - drawW) / 2;
  const dy = (size - drawH) / 2;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, drawW, drawH);

  return canvas.toDataURL('image/png');
}

/**
 * Resize and optimize an uploaded image file into a compact PNG Data URL
 * suitable for storing in Firestore (< 200 KB) and rendering crisp icons.
 */
export async function processUploadedLogoFile(
  file: File,
  padWithWhiteBg = true,
): Promise<string> {
  const readerUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Không thể đọc tệp logo.'));
    reader.readAsDataURL(file);
  });

  const img = await loadImage(readerUrl);
  const bg = padWithWhiteBg ? '#FFFFFF' : undefined;
  const padding = padWithWhiteBg ? 0.08 : 0.02;

  let dataUrl = renderSquareCanvas(img, 256, {
    fillBackground: bg,
    paddingRatio: padding,
  });

  if (dataUrl.length > 185000) {
    dataUrl = renderSquareCanvas(img, 192, {
      fillBackground: bg,
      paddingRatio: padding,
    });
  }
  if (dataUrl.length > 185000) {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 192, 192);
      const scale = Math.min(176 / img.width, 176 / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (192 - w) / 2, (192 - h) / 2, w, h);
      dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    }
  }

  return dataUrl;
}

export async function generateIconVariantsFromLogo(
  logoDataUrl: string,
): Promise<GeneratedIconPack> {
  const img = await loadImage(logoDataUrl);
  return {
    favicon64: renderSquareCanvas(img, 64, { paddingRatio: 0.04 }),
    // iOS requires opaque PNGs; transparent corners render black on iOS SpringBoard
    ios180: renderSquareCanvas(img, 180, { fillBackground: '#FFFFFF', paddingRatio: 0.08 }),
    android192: renderSquareCanvas(img, 192, { fillBackground: '#FFFFFF', paddingRatio: 0.06 }),
    android512: renderSquareCanvas(img, 512, { fillBackground: '#FFFFFF', paddingRatio: 0.06 }),
    // Android adaptive/maskable icons require >= 14% safe zone padding
    androidMaskable512: renderSquareCanvas(img, 512, {
      fillBackground: '#FFFFFF',
      paddingRatio: 0.16,
    }),
  };
}

let activeManifestBlobUrl: string | null = null;

export async function applyDynamicBrandingIcons(
  logoDataUrl: string,
  schoolName = 'DUYTANSCHOOL - THCS',
): Promise<void> {
  try {
    if (logoDataUrl) {
      localStorage.setItem(LOGO_CACHE_KEY, logoDataUrl);
    } else {
      localStorage.removeItem(LOGO_CACHE_KEY);
    }
  } catch {
    // Ignore storage quota issues
  }

  const faviconLink = document.getElementById('app-favicon-link') as HTMLLinkElement | null;
  const appleLink = document.getElementById('apple-touch-icon-link') as HTMLLinkElement | null;
  let manifestLink = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;

  if (!logoDataUrl) {
    if (faviconLink) {
      faviconLink.type = 'image/svg+xml';
      faviconLink.href = '/icon.svg';
    }
    if (appleLink) {
      appleLink.href = '/apple-touch-icon.png';
    }
    if (manifestLink) {
      manifestLink.href = '/manifest.webmanifest';
    }
    return;
  }

  try {
    const pack = await generateIconVariantsFromLogo(logoDataUrl);

    if (faviconLink && pack.favicon64) {
      faviconLink.type = 'image/png';
      faviconLink.href = pack.favicon64;
    }

    if (appleLink && pack.ios180) {
      appleLink.href = pack.ios180;
    }

    const origin = window.location.origin;
    const manifestObj = {
      id: '/',
      name: schoolName || 'DUYTANSCHOOL - THCS',
      short_name: 'DUYTANSCHOOL',
      description: `Hệ thống quản lý tiến trình dạy học và sổ đầu bài ${schoolName}`,
      start_url: `${origin}/`,
      scope: `${origin}/`,
      display: 'standalone',
      theme_color: '#ffffff',
      background_color: '#f8fafc',
      icons: [
        {
          src: pack.android192,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: pack.android512,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: pack.androidMaskable512,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    };

    const blob = new Blob([JSON.stringify(manifestObj)], {
      type: 'application/manifest+json',
    });
    if (activeManifestBlobUrl) {
      URL.revokeObjectURL(activeManifestBlobUrl);
    }
    activeManifestBlobUrl = URL.createObjectURL(blob);

    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }
    manifestLink.href = activeManifestBlobUrl;
  } catch (err) {
    console.error('Không thể áp dụng logo động cho PWA:', err);
  }
}

export function getCachedLogoDataUrl(): string {
  try {
    return localStorage.getItem(LOGO_CACHE_KEY) ?? '';
  } catch {
    return '';
  }
}

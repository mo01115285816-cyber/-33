import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';

const CACHE_NAME = 'sakeenah-azan-cache-v1';

export async function isMuezzinDownloaded(id: string, fileName: string): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Filesystem.stat({
        path: `muezzins/${fileName}`,
        directory: Directory.Data,
      });
      return true;
    } catch {
      return false;
    }
  } else {
    // Web Cache API
    try {
      const cache = await caches.open(CACHE_NAME);
      const matched = await cache.match(id);
      return !!matched;
    } catch {
      return false;
    }
  }
}

export async function downloadMuezzin(
  id: string,
  url: string,
  fileName: string
): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    try {
      // Ensure muezzins directory exists
      try {
        await Filesystem.mkdir({
          path: 'muezzins',
          directory: Directory.Data,
          recursive: true,
        });
      } catch (e) {
        // Ignored if directory already exists
      }

      // Download file using Capacitor Filesystem
      const result = await Filesystem.downloadFile({
        url,
        path: `muezzins/${fileName}`,
        directory: Directory.Data,
      });

      return result.path || '';
    } catch (e) {
      console.error('Filesystem download failed, attempting fallback:', e);
      throw e;
    }
  } else {
    // Web/PWA Cache API
    const response = await fetch(url);
    if (!response.ok) throw new Error('Network response was not ok');
    const cache = await caches.open(CACHE_NAME);
    // Put key as the 'id' (or the url itself, but id is safer)
    await cache.put(id, response);
    return url;
  }
}

export async function getMuezzinAudioUrl(id: string, fileName: string, fallbackUrl: string): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    try {
      const result = await Filesystem.getUri({
        path: `muezzins/${fileName}`,
        directory: Directory.Data,
      });
      // Convert file:// to WebView accessible URL
      return Capacitor.convertFileSrc(result.uri);
    } catch {
      return fallbackUrl;
    }
  } else {
    try {
      const cache = await caches.open(CACHE_NAME);
      const matched = await cache.match(id);
      if (matched) {
        const blob = await matched.blob();
        return URL.createObjectURL(blob);
      }
    } catch (e) {
      console.warn('Failed to retrieve from Web cache:', e);
    }
    return fallbackUrl;
  }
}

export async function deleteMuezzin(id: string, fileName: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Filesystem.deleteFile({
        path: `muezzins/${fileName}`,
        directory: Directory.Data,
      });
    } catch (e) {
      console.warn('Filesystem delete failed:', e);
    }
  } else {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.delete(id);
    } catch (e) {
      console.warn('Web Cache delete failed:', e);
    }
  }
}

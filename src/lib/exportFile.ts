import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { dispatchToast } from '../context/ToastContext';

export interface SaveAndShareOptions {
  filename: string;
  mimeType: string;
  data: string | Blob;
  title?: string;
  dialogTitle?: string;
  successMessage?: string;
}

export interface ShareTextOptions {
  title?: string;
  text: string;
  url?: string;
  dialogTitle?: string;
}

/**
 * Converts a Blob to a base64 string (without the data URL header).
 */
export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Robust cross-platform file exporter and sharing helper.
 * - On Native Android (Capacitor WebView): writes the file to the Cache directory and invokes
 *   the system Share Sheet so the user can save to Files/Drive, print, or share.
 * - On Web: uses standard Blob + <a download> (or navigator.share with files if supported).
 */
export async function saveAndShareFile(options: SaveAndShareOptions): Promise<{ success: boolean; uri?: string }> {
  const { filename, mimeType, data, title, dialogTitle, successMessage } = options;

  try {
    if (Capacitor.isNativePlatform()) {
      let fileUri = '';

      if (data instanceof Blob) {
        // Binary blob (e.g. image/png) converted to base64
        const base64 = await blobToBase64(data);
        const result = await Filesystem.writeFile({
          path: filename,
          data: base64,
          directory: Directory.Cache
        });
        fileUri = result.uri;
      } else if (typeof data === 'string') {
        const isDataUrl = data.startsWith('data:');
        if (isDataUrl) {
          const rawBase64 = data.split(',')[1] || data;
          const result = await Filesystem.writeFile({
            path: filename,
            data: rawBase64,
            directory: Directory.Cache
          });
          fileUri = result.uri;
        } else {
          // Standard text / JSON / CSV content
          const result = await Filesystem.writeFile({
            path: filename,
            data,
            directory: Directory.Cache,
            encoding: Encoding.UTF8
          });
          fileUri = result.uri;
        }
      }

      if (!fileUri) {
        const uriResult = await Filesystem.getUri({
          path: filename,
          directory: Directory.Cache
        });
        fileUri = uriResult.uri;
      }

      // Open Android system share sheet
      await Share.share({
        title: title || filename,
        files: [fileUri],
        dialogTitle: dialogTitle || 'Export & Share File'
      });

      // Schedule cleanup of the temporary cache file after 60s
      setTimeout(() => {
        Filesystem.deleteFile({
          path: filename,
          directory: Directory.Cache
        }).catch(() => {});
      }, 60000);

      dispatchToast(successMessage || 'File ready to save or share!', 'success');
      return { success: true, uri: fileUri };
    }

    // Web / Desktop / PWA Browser Environment
    const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType });

    // If mobile web supports sharing files via Web Share API
    const canWebShareFile =
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      typeof File !== 'undefined' &&
      navigator.canShare({ files: [new File([blob], filename, { type: mimeType })] });

    if (canWebShareFile) {
      try {
        const file = new File([blob], filename, { type: mimeType });
        await navigator.share({
          title: title || filename,
          files: [file]
        });
        dispatchToast(successMessage || 'Shared successfully!', 'success');
        return { success: true };
      } catch (err: any) {
        if (err.name === 'AbortError' || String(err.message).toLowerCase().includes('cancel')) {
          return { success: false };
        }
        // Fall back to standard browser anchor download
      }
    }

    // Standard Browser Download fallback
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);

    dispatchToast(successMessage || 'File downloaded successfully!', 'success');
    return { success: true };
  } catch (err: any) {
    const isCancelled =
      err?.name === 'AbortError' ||
      String(err?.message || '').toLowerCase().includes('cancel') ||
      String(err?.message || '').toLowerCase().includes('dismiss');

    if (isCancelled) {
      return { success: false };
    }

    console.error('File export error:', err);
    dispatchToast(`Export failed: ${err.message || 'Unknown error'}`, 'error');
    return { success: false };
  }
}

/**
 * Text sharing helper.
 * - On Native Android: uses native Share plugin to share text / report summary.
 * - On Web: uses navigator.share with fallback to clipboard.
 */
export async function shareText(options: ShareTextOptions): Promise<boolean> {
  const { title, text, url, dialogTitle } = options;

  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({
        title: title || 'Zippo Fuel Tracker',
        text,
        url,
        dialogTitle: dialogTitle || 'Share Insights'
      });
      return true;
    }

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: title || 'Zippo Fuel Tracker',
          text,
          url
        });
        dispatchToast('Insights shared!', 'success');
        return true;
      } catch (err: any) {
        if (err.name === 'AbortError' || String(err.message).toLowerCase().includes('cancel')) {
          return false;
        }
      }
    }

    // Clipboard fallback for browsers without Web Share
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      dispatchToast('Insights copied to clipboard!', 'success');
      return true;
    }

    return false;
  } catch (err: any) {
    const isCancelled =
      err?.name === 'AbortError' ||
      String(err?.message || '').toLowerCase().includes('cancel') ||
      String(err?.message || '').toLowerCase().includes('dismiss');

    if (!isCancelled) {
      console.error('Share text error:', err);
      dispatchToast(`Unable to share: ${err.message || 'Error'}`, 'error');
    }
    return false;
  }
}

/**
 * Utility to compress and resize image files client-side before sending to Gemini API.
 * Resizes image so its maximum dimension is at most 1280px and outputs a compressed JPEG base64 string.
 */
export async function compressImageToJpeg(file: File | Blob, maxDimension: number = 1280, quality: number = 0.82): Promise<{
  base64: string;
  mimeType: string;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to decode image data.'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return reject(new Error('Unable to create canvas context for image compression.'));
        }

        // Draw image onto canvas
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] || '';

        resolve({
          base64,
          mimeType: 'image/jpeg',
          width,
          height
        });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

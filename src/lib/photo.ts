const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_FILE_BYTES = 5 * 1024 * 1024; // 5 MB raw upload limit
const TARGET_WIDTH = 180;
const TARGET_HEIGHT = 225; // 4:5 passport ratio
const MAX_DATA_URL_LENGTH = 39_000;

export async function processPassportPhoto(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP photograph.');
  }

  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Photograph file must be smaller than 5 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read the selected image file.'));
      image.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = TARGET_WIDTH;
    canvas.height = TARGET_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to process photograph in this browser.');
    }

    // Fill clean light background in case of transparent PNG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

    // Center-crop to 4:5 passport portrait framing
    const targetAspect = TARGET_WIDTH / TARGET_HEIGHT;
    const sourceAspect = img.naturalWidth / img.naturalHeight;

    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (sourceAspect > targetAspect) {
      sw = img.naturalHeight * targetAspect;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / targetAspect;
      // Slightly bias crop upward so faces stay centered
      sy = Math.max(0, (img.naturalHeight - sh) * 0.25);
    }

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);

    for (const quality of [0.78, 0.65, 0.52, 0.4]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
        return dataUrl;
      }
    }

    throw new Error('Photograph is too complex to compress. Please try a simpler passport photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

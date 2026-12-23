const SIZE = 360;

/** Shrinks a photo to a small square-ish JPEG so it can be stored with the product. */
export async function fileToThumbnail(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, SIZE / Math.min(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    // Crop to a centred square: every place that shows a product photo is square or close to it.
    const side = Math.round(Math.min(img.naturalWidth, img.naturalHeight) * scale);
    canvas.width = side;
    canvas.height = side;
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, side, side);
    ctx.drawImage(img, (side - w) / 2, (side - h) / 2, w, h);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

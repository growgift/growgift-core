// Shrinks a chosen photo before it is sent. Re-drawing it also leaves behind the hidden data a camera adds,
// including where it was taken. The server strips that again, whatever it is sent.

export const PHOTO_MAX_SIDE = 1600;

export function fitWithin(width: number, height: number, max: number = PHOTO_MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export async function toUploadJpeg(file: File, maxSide: number = PHOTO_MAX_SIDE): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const size = fitWithin(image.width, image.height, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no canvas");
  context.fillStyle = "#ffffff"; // JPEG has no transparency
  context.fillRect(0, 0, size.width, size.height);
  context.drawImage(image, 0, 0, size.width, size.height);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no image"))), "image/jpeg", 0.85),
  );
}

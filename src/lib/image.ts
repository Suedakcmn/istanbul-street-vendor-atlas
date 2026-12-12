// Tezgâh fotoğrafı: tarayıcıda küçültülüp JPEG data URL olarak satıcı kaydına yazılır
// (ayrı bir dosya deposu gerekmez). Keşfet listesi bu kaydı okuduğu için boyut küçük tutulur.
const MAX_SIDE = 720;
const MAX_LENGTH = 240_000; // firestore.rules ile aynı sınır (karakter)

export async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Lütfen bir fotoğraf seç.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Fotoğraf okunamadı. JPEG veya PNG dene.");
  });
  let side = MAX_SIDE;
  for (let attempt = 0; attempt < 6; attempt++) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", attempt < 3 ? 0.72 : 0.6);
    if (url.length <= MAX_LENGTH) return url;
    side = Math.round(side * 0.8);
  }
  throw new Error("Fotoğraf çok büyük. Daha küçük bir fotoğraf dene.");
}

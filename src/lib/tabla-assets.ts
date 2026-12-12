import simitCart from "@/assets/tabla-simit-cart.jpg.asset.json";
import simitArabasi from "@/assets/tabla-simit-arabasi.jpg.asset.json";
import kestane from "@/assets/tabla-kestane.jpg.asset.json";
import misir from "@/assets/tabla-misir.jpg.asset.json";
import kahve from "@/assets/tabla-kahve.jpg.asset.json";
import meyve from "@/assets/tabla-meyve.jpg.asset.json";
import pilav from "@/assets/tabla-pilav.jpg.asset.json";
import cicek from "@/assets/tabla-cicek.jpg.asset.json";
import bardakMisir from "@/assets/tabla-bardak-misir.jpg.asset.json";
import cay from "@/assets/tabla-cay.jpg.asset.json";
import simit from "@/assets/tabla-simit.jpg.asset.json";
import pogaca from "@/assets/tabla-pogaca.jpg.asset.json";

const images: Record<string, string> = {
  "tabla-simit-cart.jpg": simitCart.url,
  "tabla-simit-arabasi.jpg": simitArabasi.url,
  "tabla-kestane.jpg": kestane.url,
  "tabla-misir.jpg": misir.url,
  "tabla-kahve.jpg": kahve.url,
  "tabla-meyve.jpg": meyve.url,
  "tabla-pilav.jpg": pilav.url,
  "tabla-cicek.jpg": cicek.url,
  "tabla-bardak-misir.jpg": bardakMisir.url,
  "tabla-cay.jpg": cay.url,
  "tabla-simit.jpg": simit.url,
  "tabla-pogaca.jpg": pogaca.url,
};

const categoryImages: Record<string, string> = {
  simit: simitCart.url,
  kestane: kestane.url,
  misir: misir.url,
  sebze: meyve.url,
  sokak_lezzetleri: pilav.url,
  kahve_icecek: kahve.url,
  cicek: cicek.url,
};

/** Görseli olmayan satıcıya (ör. Tabla'dan gelen kayıt) kategorisinin fotoğrafı gösterilir. */
export function tablaImage(path: string | null, category?: string) {
  if (!path) return (category && categoryImages[category]) || simitCart.url;
  const filename = path.split("/").pop();
  return (filename && images[filename]) || path;
}

export const heroImage = simitCart.url;

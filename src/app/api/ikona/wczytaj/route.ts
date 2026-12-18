import sharp from "sharp";
import { wlasciciel } from "@/lib/icon-keys";
import { ikonaPng } from "@/lib/pixel/obraz";
import PixelWczytaj from "@/lib/pixel/wczytaj.js";

// Wrzucona ikona (plik w treści zapytania) → mapa 16×16 i jej obrazek. Pliku nigdzie nie zapisujemy.
const blad = (tekst: string, status: number) => Response.json({ blad: tekst }, { status });
const ZLY = "Nie udało się otworzyć tego pliku. Wrzuć PNG, WebP, GIF albo JPG.";

export async function POST(req: Request) {
  if (!(await wlasciciel(req, "ikony"))) return blad("Generowanie z AI wymaga kodu dostępu", 401);
  if (Number(req.headers.get("content-length")) > 4e6) return blad("Za duży plik, najwyżej 4 MB.", 413);
  try {
    const plik = sharp(await req.arrayBuffer(), { limitInputPixels: 2048 * 2048 });
    if (!["png", "webp", "gif", "jpeg"].includes((await plik.metadata()).format ?? "")) return blad(ZLY, 415);
    const { data, info } = await plik.autoOrient().toColourspace("srgb").ensureAlpha().raw({ depth: "uchar" }).toBuffer({ resolveWithObject: true });
    const mapa: string[] | null = PixelWczytaj({ data, width: info.width, height: info.height });
    return mapa ? Response.json({ mapa, obraz: await ikonaPng(mapa) }) : blad("Ten obrazek jest pusty, wrzuć inny.", 422);
  } catch {
    return blad(ZLY, 415);
  }
}

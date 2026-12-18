import sharp from "sharp";
import PixelMalowane from "./malowane.js";
import PixelStyl from "./styl.js";

// film z silnika: klatki jedna pod drugą
export type Film = { data: Uint8ClampedArray; W: number; H: number; klatek: number };

// piksele RGBA z silnika → PNG w prawdziwym rozmiarze; powiększa dopiero przeglądarka
export const png = (data: Uint8ClampedArray, width: number, height: number) => sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();

// klatki → animowany GIF, powiększony co do piksela; ms to czas jednej klatki
export const gif = async ({ data, W, H, klatek }: Film, skala: number, ms: number) =>
  sharp(await sharp(data, { raw: { width: W, height: H * klatek, channels: 4 } }).resize(W * skala, H * klatek * skala, { kernel: "nearest" }).raw().toBuffer(), {
    raw: { width: W * skala, height: H * klatek * skala, channels: 4, pageHeight: H * skala },
  })
    .gif({ delay: Array(klatek).fill(ms), loop: 0, dither: 0, effort: 7 })
    .toBuffer();

// ikona → obrazek wpisany w adres (data:), żeby strona mogła go zapamiętać; sama mapa to styl afto, obiekt to ikona malowana
export async function ikonaPng(ikona: string[] | { styl: string; kolory: object; mapa: string[] }) {
  const { data, width, height } = Array.isArray(ikona) ? PixelStyl.rysuj(ikona) : PixelMalowane.rysuj(ikona);
  return `data:image/png;base64,${(await png(data, width, height)).toString("base64")}`;
}

import sharp from "sharp";
import PixelStyl from "./styl.js";

// piksele RGBA z silnika → PNG w prawdziwym rozmiarze; powiększa dopiero przeglądarka
export const png = (data: Uint8ClampedArray, width: number, height: number) => sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();

// mapa ikony → obrazek 16×16 wpisany w adres (data:), żeby strona mogła go zapamiętać
export async function ikonaPng(mapa: string[]) {
  const { data, width, height } = PixelStyl.rysuj(mapa);
  return `data:image/png;base64,${(await png(data, width, height)).toString("base64")}`;
}

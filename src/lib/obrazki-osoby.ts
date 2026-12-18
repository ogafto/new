import sharp from "sharp";

/*
 * Obrazki, które osoba dołącza do opisu w generatorach (screeny, inne ikony, ramki, modele): AI widzi je jako wzór.
 * Przeglądarka wysyła je jako data URL; tu sprawdzamy, zmniejszamy i zamieniamy na bloki obrazków dla Claude.
 * Nigdzie ich nie zapisujemy.
 */
export const OBRAZKOW = 3;
const BOK = 1024, MALY = 256, ZNAKOW = 3_000_000; // ok. 2,2 MB po zdekodowaniu

export class ZlyObrazek extends Error {}
type Blok = { type: "image"; source: { type: "base64"; media_type: "image/png" | "image/jpeg"; data: string } };

export async function obrazkiOsoby(v: unknown): Promise<Blok[]> {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > OBRAZKOW) throw new ZlyObrazek(`Najwyżej ${OBRAZKOW} obrazki`);
  return Promise.all(
    v.map(async (u) => {
      const m = typeof u === "string" && u.length < ZNAKOW ? /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(u) : null;
      if (!m) throw new ZlyObrazek("Nie da się odczytać obrazka, wrzuć PNG albo JPG");
      try {
        const o = sharp(Buffer.from(m[2], "base64"), { limitInputPixels: 40_000_000 }), { width = 0, height = 0, hasAlpha } = await o.metadata();
        const bok = Math.max(width, height);
        // mała grafika pikselowa: powiększamy bez rozmywania, żeby AI widziało piksele
        const zmiana = bok < MALY ? o.resize({ width: width * Math.ceil(MALY / bok), kernel: "nearest" }) : o.resize({ width: BOK, height: BOK, fit: "inside", withoutEnlargement: true });
        const png = hasAlpha || bok < MALY, dane = await (png ? zmiana.png() : zmiana.jpeg({ quality: 88 })).toBuffer();
        return { type: "image" as const, source: { type: "base64" as const, media_type: png ? ("image/png" as const) : ("image/jpeg" as const), data: dane.toString("base64") } };
      } catch {
        throw new ZlyObrazek("Nie da się odczytać obrazka, wrzuć PNG albo JPG");
      }
    }),
  );
}

// tekst pod obrazkami osoby; co = „ikonę”, „ramkę”
export const oObrazkach = (co: string) =>
  `Obrazki wyżej dołączyła ta osoba: to wzór tego, co chce dostać. Weź z nich kształt, kolory i klimat i zrób ${co} w tym duchu, według swoich zasad. Nie przepisuj z nich napisów, logo ani znaków firm.`;

// treść wiadomości: obrazki osoby przed tekstem, bez obrazków sam tekst
export const zObrazkami = (obrazki: Blok[], tekst: string, co: string) => (obrazki.length ? [...obrazki, { type: "text" as const, text: `${tekst}\n\n${oObrazkach(co)}` }] : tekst);

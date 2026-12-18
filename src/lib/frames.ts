import sharp from "sharp";
import gotowe from "./pixel/ramki.json";
import { gif, png } from "./pixel/obraz";
import PixelRamka from "./pixel/ramka.js";
import { all, one, run } from "./db";
import { id } from "./auth/crypto";

/*
 * Pixel ramki: projekt ramki i silnik zostają na serwerze. Strona zna tylko id, nazwę i kolory,
 * a obrazek pobiera z /api/ramka?r=id&f=format&k=kolory, z &ruch= animację: klatki jedna pod drugą albo GIF.
 * id gotowej ramki to jej numer w ramki.json, wygenerowanej: losowe id z tabeli frames.
 */

export type Spec = ReturnType<typeof PixelRamka.popraw>;
export type Format = keyof typeof PixelRamka.FORMATY;
export const isFormat = (v: unknown): v is Format => typeof v === "string" && Object.hasOwn(PixelRamka.FORMATY, v);

const dlaStrony = (ramka: string, s: Spec) => ({ id: ramka, nazwa: s.nazwa, kolory: s.materialy.map((m) => m.kolor) });
const GOTOWE = gotowe.map((g) => PixelRamka.popraw(g));
export const gotoweRamki = () => GOTOWE.map((s, i) => dlaStrony(String(i), s));

export async function zapiszRamke(s: Spec) {
  const nowa = id();
  await run("INSERT INTO frames (id, spec, created_at) VALUES (?, ?, ?)", [nowa, JSON.stringify(s), Date.now()]);
  return dlaStrony(nowa, s);
}

// id wygenerowanej ramki jest losowe i zna je tylko osoba, która ją zrobiła, więc samo id wystarczy, żeby ją zmienić
export async function projektRamki(ramka: string, kolory: string[]): Promise<Spec | null> {
  const r = GOTOWE[Number(ramka)] ? null : await one<{ spec: string }>("SELECT spec FROM frames WHERE id = ?", [ramka]);
  const s: Spec | null = GOTOWE[Number(ramka)] ?? (r && PixelRamka.popraw(JSON.parse(r.spec)));
  return s && { ...s, materialy: s.materialy.map((m, i) => ({ ...m, kolor: kolory[i] ?? m.kolor })) };
}
export const wygenerowana = (ramka: string) => !GOTOWE[Number(ramka)];

const KLATKA = 100; // ms, tyle samo co w podglądzie na stronie
// obrazek ramki; z ruchem klatki jedna pod drugą, a ze skalą animowany GIF do pobrania
export async function obrazRamki(ramka: string, format: Format, kolory: string[], ruch: string | null, skala: number) {
  const s = await projektRamki(ramka, kolory);
  if (!s || (skala && !wygenerowana(ramka))) return null;
  const film = PixelRamka.film(s, format, ruch);
  if (skala) return gif(film, skala, KLATKA);
  const obraz = await png(film.data, film.W, film.H * film.klatek);
  // gotowe ramki są tylko na pokaz: wychodzą na tle strony, bez przezroczystego środka, więc zapisany podgląd nie nadaje się na ramkę
  return wygenerowana(ramka) ? obraz : sharp(obraz).flatten({ background: "#07070a" }).png().toBuffer();
}
// to, co AI ogląda przed poprawką
export const podgladRamki = async (s: Spec) => {
  const { W, H, dane } = PixelRamka.piksel(s, "embed");
  return sharp(await png(dane, W, H)).resize(W * 2, H * 2, { kernel: "nearest" }).flatten({ background: "#2b2d31" }).png().toBuffer();
};

// co już wymyśliła AI dla wszystkich osób (poprawka ma ten sam pomysł, więc liczy się raz): następna ramka ma być o czym innym
export const pomysly = async () =>
  (await all<{ p: string }>("SELECT json_extract(spec, '$.nazwa') || ': ' || substr(json_extract(spec, '$.pomysl'), 1, 120) AS p FROM frames WHERE json_extract(spec, '$.pomysl') <> '' GROUP BY json_extract(spec, '$.pomysl') ORDER BY max(created_at) DESC LIMIT 24")).map((r) => r.p);

// z czego składały się ostatnie ramki tej osoby: AI ma ułożyć następną inaczej
export async function skroty(ids: string[]) {
  if (!ids.length) return [];
  const rows = await all<{ spec: string }>(`SELECT spec FROM frames WHERE id IN (${ids.map(() => "?").join(", ")}) ORDER BY created_at DESC`, ids);
  return rows.map(({ spec }) => {
    const r = JSON.parse(spec) as Spec;
    return [r.naroznik.typ, r.naroznik.dol, r.podklad.typ, r.prog?.typ || "brak", r.opaski.typ, ...r.listwa.pasy.map((p) => p.wzor), ...r.srodek.map((s) => s.typ), ...new Set(r.ozdoby.map((o) => o.typ))].join(" ");
  });
}

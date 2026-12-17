import sharp from "sharp";
import gotowe from "./pixel/ramki.json";
import { png } from "./pixel/obraz";
import PixelRamka from "./pixel/ramka.js";
import { all, one, run } from "./db";
import { id } from "./auth/crypto";

/*
 * Pixel ramki: projekt ramki i silnik zostają na serwerze. Strona zna tylko id, nazwę i kolory,
 * a obrazek pobiera z /api/ramka?r=id&f=format&k=kolory.
 * id gotowej ramki to jej numer w ramki.json, wygenerowanej: losowe id z tabeli frames.
 */

type Spec = ReturnType<typeof PixelRamka.popraw>;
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

export async function ramkaPng(ramka: string, format: Format, kolory: string[]) {
  const zapisana = GOTOWE[Number(ramka)] ? null : await one<{ spec: string }>("SELECT spec FROM frames WHERE id = ?", [ramka]);
  const s: Spec | null = GOTOWE[Number(ramka)] ?? (zapisana && JSON.parse(zapisana.spec));
  if (!s) return null;
  const { W, H, dane } = PixelRamka.piksel({ ...s, materialy: s.materialy.map((m, i) => ({ ...m, kolor: kolory[i] ?? m.kolor })) }, format);
  const obraz = await png(dane, W, H);
  // gotowe ramki są tylko na pokaz: wychodzą na tle strony, bez przezroczystego środka, więc zapisany podgląd nie nadaje się na ramkę
  return GOTOWE[Number(ramka)] ? sharp(obraz).flatten({ background: "#07070a" }).png().toBuffer() : obraz;
}

// z czego składały się ostatnie ramki tej osoby: AI ma ułożyć następną inaczej
export async function skroty(ids: string[]) {
  if (!ids.length) return [];
  const rows = await all<{ spec: string }>(`SELECT spec FROM frames WHERE id IN (${ids.map(() => "?").join(", ")}) ORDER BY created_at DESC`, ids);
  return rows.map(({ spec }) => {
    const r = JSON.parse(spec) as Spec;
    return [r.naroznik.typ, r.naroznik.dol, r.podklad.typ, r.prog?.typ || "brak", r.opaski.typ, ...r.listwa.pasy.map((p) => p.wzor), ...r.srodek.map((s) => s.typ), ...new Set(r.ozdoby.map((o) => o.typ))].join(" ");
  });
}

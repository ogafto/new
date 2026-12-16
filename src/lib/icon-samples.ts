import { ikonaPng } from "./pixel/obraz";
import PixelStyl from "./pixel/styl.js";
import { all, run } from "./db";
import { id } from "./auth/crypto";

/*
 * Pixel icon: wrzucone ikony i ich przeróbki. Samego Claude nie da się trenować, ale uczy się z przykładów w poleceniu:
 * ikony zaznaczone w panelu jako wzorzec (wrzucona albo przeróbka) trafiają do każdego następnego zapytania.
 * Zapisujemy mapy 16×16, nigdy sam wrzucony plik.
 */

type Row = { id: string; nazwa: string; wzor: string; mapa: string; wzor_on: number; mapa_on: number; created_at: number };
export type SampleSide = "wzor" | "mapa";

// każdy wzorzec wydłuża polecenie, więc do AI idą tylko najnowsze
const MAX_EXAMPLES = 24;

export const saveSample = (nazwa: string, wzor: string[], mapa: string[]) =>
  run("INSERT INTO icon_samples (id, nazwa, wzor, mapa, created_at) VALUES (?, ?, ?, ?, ?)", [id(), nazwa, wzor.join("\n"), mapa.join("\n"), Date.now()]);

// stała kolejność, żeby polecenie było identyczne między zapytaniami (cache)
export async function examples() {
  const rows = await all<Row>("SELECT * FROM icon_samples WHERE wzor_on = 1 OR mapa_on = 1 ORDER BY created_at DESC, id LIMIT ?", [MAX_EXAMPLES]);
  return rows
    .reverse()
    .flatMap((r) => [r.wzor_on && { nazwa: r.nazwa, mapa: r.wzor }, r.mapa_on && { nazwa: r.nazwa, mapa: r.mapa }].filter((x) => !!x))
    .slice(-MAX_EXAMPLES);
}

export async function panelSamples() {
  const rows = await all<Row>("SELECT * FROM icon_samples ORDER BY (wzor_on + mapa_on > 0) DESC, created_at DESC LIMIT 60");
  return Promise.all(rows.map(async (r) => ({
    id: r.id,
    nazwa: r.nazwa,
    wzor: await ikonaPng(r.wzor.split("\n")),
    mapa: await ikonaPng(r.mapa.split("\n")),
    wzorOn: !!r.wzor_on,
    mapaOn: !!r.mapa_on,
    wzorOk: PixelStyl.sprawdz(r.wzor.split("\n")).ok, // wrzucona ikona łamiąca zasady stylu uczyłaby AI błędów
    at: Number(r.created_at),
  })));
}

export const setSample = (sampleId: string, side: SampleSide, on: boolean) =>
  run(`UPDATE icon_samples SET ${side === "wzor" ? "wzor_on" : "mapa_on"} = ? WHERE id = ?`, [on ? 1 : 0, sampleId]);

export const deleteSample = (sampleId: string) => run("DELETE FROM icon_samples WHERE id = ?", [sampleId]);

import { randomUUID } from "node:crypto";

// Model 3D jako projekt Blockbencha (.bbmodel), do dalszej edycji. Tekstura ma tę samą ścieżkę co w paczce zasobów, ItemsAdder i Nexo (id:item/id),
// więc model wyeksportowany z Blockbencha można tam wkleić w miejsce starego.
const SCIANY = ["north", "east", "south", "west", "up", "down"] as const;
type Sciana = (typeof SCIANY)[number];
export type Klocek = { from: number[]; to: number[]; rotation?: { origin: number[]; axis: string; angle: number }; wieko?: boolean; czesc?: string; faces: { [s in Sciana]?: { uv: number[] } } };
// ruch części z projektu: obrót wokół osi przez punkt i przesunięcie, klatki [chwila 0–1, kąt, [dx, dy, dz]]
export type Czesc = { c: string; os: "x" | "y" | "z"; punkt: number[]; klatki: [number, number, number[]][] };

const kostka = (S: number) => (e: Klocek) => ({
  type: "cube",
  uuid: randomUUID(),
  name: e.czesc ?? (e.wieko ? "wieko" : "klocek"),
  from: e.from,
  to: e.to,
  autouv: 0,
  origin: e.rotation?.origin ?? [8, 8, 8],
  rotation: ["x", "y", "z"].map((o) => (o === e.rotation?.axis ? e.rotation.angle : 0)),
  // ścianka zasłonięta przez sąsiada musi mieć null, bez tego Blockbench narysuje ją bez tekstury
  faces: Object.fromEntries(SCIANY.map((f) => [f, { uv: (e.faces[f]?.uv ?? [0, 0, 0, 0]).map((v) => (v * S) / 16), texture: e.faces[f] ? 0 : null }])),
});
const obrazek = (id: string, folder: string, png: Buffer) => ({ name: `${id}.png`, folder, namespace: id, id: "0", particle: true, uuid: randomUUID(), mode: "bitmap", internal: true, saved: false, source: `data:image/png;base64,${png.toString("base64")}` });

export function bbmodel(nazwa: string, id: string, elements: Klocek[], display: unknown, png: Buffer, S: number, folder = "item") {
  const kostki = elements.map(kostka(S));
  return JSON.stringify({
    meta: { format_version: "4.10", model_format: "java_block", box_uv: false }, // 4.10 otworzy też starszy Blockbench, nowszy zapis już nie
    name: nazwa,
    java_block_version: "1.9.0", // pilnuje kątów, które wczyta też Minecraft 1.21.4; domyślnie Blockbench pozwala na dowolne
    front_gui_light: folder === "item",
    resolution: { width: S, height: S },
    elements: kostki,
    outliner: kostki.map((k) => k.uuid),
    textures: [obrazek(id, folder, png)],
    display,
  });
}

// Model z ruchomymi częściami do ModelEngine i BetterModel: kość na część, która się rusza, i gotowe animacje.
// Skrzynka ma kość wieka na zawiasie i animacje open, close; ruch części z projektu to idle.
// elements mają już przód na północ, zawias to [y, z] w tym samym układzie, a czesci są w układzie projektu (przód na południe). Tu środek modelu jest w zerze, a nie w 8, 8.
// shortcut: znaki kątów i przesunięć jak przy wieku skrzynki (x i y odwrócone), przesunięcia nie sprawdzone w ModelEngine; sprawdzić, gdy ktoś zgłosi ruch w złą stronę
export function bbmodelRuchomy(nazwa: string, id: string, elements: Klocek[], zawias: [number, number] | null, czesci: Czesc[], czas: number, png: Buffer, S: number) {
  const os = (p: number[]) => [p[0] - 8, p[1], p[2] - 8];
  const czesc = (e: Klocek) => czesci.find((c) => c.c === e.czesc) ?? (e.wieko ? (czesci.find((c) => c.c === "wieko") ?? (zawias ? "wieko" : null)) : null);
  const kostki = elements.map((e) => ({ c: czesc(e), k: kostka(S)({ ...e, from: os(e.from), to: os(e.to), ...(e.rotation && { rotation: { ...e.rotation, origin: os(e.rotation.origin) } }) }) }));
  const kosc = (name: string, origin: number[], tych: (c: Czesc | string | null) => boolean) => ({ name, origin, rotation: [0, 0, 0], uuid: randomUUID(), export: true, isOpen: false, visibility: true, autouv: 0, children: kostki.filter((q) => tych(q.c)).map((q) => q.k.uuid) });
  const wieko = zawias && os([8, ...zawias]), pierwsza = kosc("model", [0, 0, 0], (c) => c === null);
  // część wieka obraca się na zawiasie, żeby open i close dalej pasowały; punkt części przechodzi na przód na północ tak jak klocki
  const kosci = czesci.map((c) => ({ c, k: kosc(c.c, c.c === "wieko" && wieko ? wieko : os([16 - c.punkt[0], c.punkt[1], 16 - c.punkt[2]]), (q) => q === c) }));
  const gora = wieko && !kosci.some((q) => q.c.c === "wieko") ? kosc("wieko", wieko, (q) => q === "wieko") : null, kostkaWieka = gora ?? kosci.find((q) => q.c.c === "wieko")?.k;
  const klatka = (time: number, channel: string, [x, y, z]: number[]) => ({ channel, data_points: [{ x: String(x), y: String(y), z: String(z) }], uuid: randomUUID(), time, color: -1, interpolation: "catmullrom" });
  const animacja = (name: string, loop: string, length: number, animators: Record<string, object>) => ({ uuid: randomUUID(), name, loop, override: false, length, snapping: 20, selected: false, anim_time_update: "", blend_weight: "", start_delay: "", loop_delay: "", animators });
  // klatki wieka: [sekunda, kąt otwarcia]; lekki przelot i powrót, żeby wieko miało ciężar
  const ruch = (name: string, loop: string, klatki: [number, number][]) => animacja(name, loop, klatki.at(-1)![0], { [kostkaWieka!.uuid]: { name: "wieko", type: "bone", keyframes: klatki.map(([time, kat]) => klatka(time, "rotation", [-kat, 0, 0])) } });
  // ruch z projektu: pętla czas sekund; brakującą pierwszą i ostatnią klatkę bierzemy z drugiego końca, żeby pętla się domykała
  const ruchCzesci = () => animacja("idle", "loop", czas, Object.fromEntries(kosci.map(({ c, k }) => {
    const K = c.klatki, start = K[0][0] > 0 ? [[0, K.at(-1)![1], K.at(-1)![2]] as const] : [], koniec = K.at(-1)![0] < 1 ? [[1, (start.length ? K.at(-1)! : K[0])[1], (start.length ? K.at(-1)! : K[0])[2]] as const] : [];
    const L = [...start, ...K, ...koniec], obrot = (kat: number) => (c.os === "x" ? [kat, 0, 0] : c.os === "y" ? [0, -kat, 0] : [0, 0, -kat]);
    return [k.uuid, { name: c.c, type: "bone", keyframes: L.flatMap(([t, kat, d]) => [klatka(+(t * czas).toFixed(3), "rotation", obrot(kat)), klatka(+(t * czas).toFixed(3), "position", [-d[0], d[1], -d[2]])]) }];
  })));
  return JSON.stringify({
    meta: { format_version: "4.10", model_format: "free", box_uv: false },
    name: id,
    model_identifier: "",
    resolution: { width: S, height: S },
    elements: kostki.map((q) => q.k),
    outliner: [pierwsza, ...kosci.map((q) => q.k), ...(gora ? [gora] : [])],
    textures: [obrazek(id, "", png)],
    animations: [
      czesci.length ? ruchCzesci() : ruch("idle", "loop", [[0, 0], [1.4, 0], [1.6, 5], [1.75, 0], [1.9, 3], [2, 0], [3, 0]]), // bez ruchu z projektu wieko co chwilę drży, jakby coś chciało wyjść
      ...(kostkaWieka ? [ruch("open", "hold", [[0, 0], [0.1, -2], [0.45, 92], [0.6, 76], [0.75, 80]]), ruch("close", "once", [[0, 80], [0.3, 0], [0.4, 7], [0.5, 0]])] : []),
    ],
  });
}
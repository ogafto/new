import { randomUUID } from "node:crypto";

// Model 3D jako projekt Blockbencha (.bbmodel), do dalszej edycji. Tekstura ma tę samą ścieżkę co w paczce zasobów, ItemsAdder i Nexo (id:item/id),
// więc model wyeksportowany z Blockbencha można tam wkleić w miejsce starego.
const SCIANY = ["north", "east", "south", "west", "up", "down"] as const;
type Sciana = (typeof SCIANY)[number];
type Klocek = { from: number[]; to: number[]; rotation?: { origin: number[]; axis: string; angle: number }; faces: { [s in Sciana]?: { uv: number[] } } };

export function bbmodel(nazwa: string, id: string, elements: Klocek[], display: unknown, png: Buffer, S: number) {
  const kostki = elements.map((e) => ({
    type: "cube",
    uuid: randomUUID(),
    name: "klocek",
    from: e.from,
    to: e.to,
    autouv: 0,
    origin: e.rotation?.origin ?? [8, 8, 8],
    rotation: ["x", "y", "z"].map((o) => (o === e.rotation?.axis ? e.rotation.angle : 0)),
    // ścianka zasłonięta przez sąsiada musi mieć null, bez tego Blockbench narysuje ją bez tekstury
    faces: Object.fromEntries(SCIANY.map((f) => [f, { uv: (e.faces[f]?.uv ?? [0, 0, 0, 0]).map((v) => (v * S) / 16), texture: e.faces[f] ? 0 : null }])),
  }));
  return JSON.stringify({
    meta: { format_version: "4.10", model_format: "java_block", box_uv: false }, // 4.10 otworzy też starszy Blockbench, nowszy zapis już nie
    name: nazwa,
    java_block_version: "1.9.0", // pilnuje kątów, które wczyta też Minecraft 1.21.4; domyślnie Blockbench pozwala na dowolne
    front_gui_light: true,
    resolution: { width: S, height: S },
    elements: kostki,
    outliner: kostki.map((k) => k.uuid),
    textures: [{ name: `${id}.png`, folder: "item", namespace: id, id: "0", particle: true, uuid: randomUUID(), mode: "bitmap", internal: true, saved: false, source: `data:image/png;base64,${png.toString("base64")}` }],
    display,
  });
}

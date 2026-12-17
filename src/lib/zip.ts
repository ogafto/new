// Najprostszy ZIP bez kompresji (paczki z modelami mają kilkadziesiąt KB, a PNG i tak jest już skompresowany).
const TAB = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = TAB[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const pola = (...p: [number, 2 | 4][]) => Buffer.concat(p.map(([v, n]) => { const b = Buffer.alloc(n); if (n === 2) b.writeUInt16LE(v); else b.writeUInt32LE(v); return b; }));

export function zip(pliki: Record<string, Buffer | string>) {
  const tresc: Buffer[] = [], spis: Buffer[] = [];
  let poz = 0;
  for (const [nazwa, dane] of Object.entries(pliki)) {
    const n = Buffer.from(nazwa), d = Buffer.from(dane as string);
    // wersja 2.0, nazwy w UTF-8, bez kompresji, data 1 stycznia 2026
    const wspolne = pola([20, 2], [0x0800, 2], [0, 2], [0, 2], [((2026 - 1980) << 9) | (1 << 5) | 1, 2], [crc(d), 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]);
    const wpis = Buffer.concat([pola([0x04034b50, 4]), wspolne, n, d]);
    spis.push(pola([0x02014b50, 4], [20, 2]), wspolne, pola([0, 2], [0, 2], [0, 2], [0, 4], [poz, 4]), n);
    tresc.push(wpis);
    poz += wpis.length;
  }
  const s = Buffer.concat(spis), ile = Object.keys(pliki).length;
  return Buffer.concat([...tresc, s, pola([0x06054b50, 4], [0, 2], [0, 2], [ile, 2], [ile, 2], [s.length, 4], [poz, 4], [0, 2])]);
}

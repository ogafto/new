// Tylko na serwerze: przeglądarka dostaje gotowy obrazek, żeby nikt nie skopiował silnika ze strony.
// Silnik pixel ramek: projekt ramki (JSON od AI albo od człowieka) → ramka pixel art z przezroczystym środkiem.
// Projekt mówi tylko, z czego ramka jest złożona. Światło, odcienie i obrys liczy zawsze ten sam kod.
// Każdy bok rysujemy tak samo, jakby był górą: x wzdłuż od narożnika, y w głąb od zewnętrznego brzegu listwy (minus = na zewnątrz).
// Dół to odbicie góry, boki to góra obrócona po przekątnej, prawa połowa to odbicie lewej. Dzięki temu światło układa się jednakowo dookoła.
const PixelRamka = (() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- ten sam zapis co w wczytaj.js, żeby działał też skrypt sprawdzający
  const { kolorowy, teczowy } = require('./ruch.js');
  const h = k => [1, 3, 5].map(i => parseInt(k.slice(i, i + 2), 16)); // #rrggbb → [r, g, b]
  const FORMATY = { embed: ['Embed', 420, 170], szeroka: ['16:9', 384, 216], kwadrat: ['Kwadrat', 220, 220] };
  const MARGINES = 26; // miejsce na ozdoby dookoła listwy
  const RODZAJE = ['metal', 'drewno', 'kamien', 'krysztal', 'tkanina', 'lisc'];
  const WZORY = ['gladki', 'deski', 'cegly', 'plytki', 'meander', 'nity', 'paski', 'obwod', 'lina', 'luski', 'romby', 'pekniecia'];
  const RELIEFY = ['rurka', 'walec', 'fazka', 'rowek', 'plaski'];
  const PODKLADY = ['brak', 'deski', 'plyty', 'segmenty', 'bloki', 'schodki', 'listwa', 'luski', 'zeby', 'fale', 'mur', 'mieszanka', 'cegielki'];
  const PROGI = ['brak', 'listwa', 'kolumna', 'plyty', 'skrzydla'];
  const KORONY = ['brak', 'kolce', 'liscie', 'plomienie'];
  const OPASKI = ['brak', 'prosta', 'skosna', 'blacha', 'klamra', 'cwiek'];
  const NAROZNIKI = ['okucie', 'krysztal', 'plyta', 'zlocenie', 'belki', 'strzala', 'kostka', 'klejnot', 'rysunek'];
  const SZLIFY = ['brak', 'poduszka', 'kwadrat', 'szmaragd', 'okragly', 'owal', 'romb', 'markiza', 'szesciokat', 'lza'];
  const OPRAWY = ['gladka', 'cienka', 'lapki', 'skrzydelka'];
  const SRODKI = ['tabliczka', 'szyld', 'klejnot', 'medal', 'tarcza', 'grot'];
  const OZDOBY = ['kolec', 'kolce', 'krysztaly', 'lisc', 'liscie', 'pnacze', 'plomien', 'kula', 'planeta', 'moneta', 'wstega', 'skrzydlo', 'rog', 'sople', 'gwiazda', 'zebatka', 'chmura', 'blok', 'kamyki', 'grot', 'lancuch', 'koral', 'brylka', 'kolek', 'kly'];
  const BOKI = ['gora', 'dol', 'boki'];
  const RUCHY = ['ruch', 'blysk', 'obieg', 'tecza'], KLATEK = 16; // animacje całej ramki
  const RUCHY_RYSUNKU = ['brak', 'kolysze', 'unosi', 'podskakuje'];
  // miękkie i wiszące ozdoby falują, lekkie się unoszą, twarde (kolce, bloki, kryształy) stoją
  const FALUJE = ['plomien', 'lisc', 'liscie', 'pnacze', 'wstega', 'skrzydlo', 'lancuch', 'koral'], UNOSI = ['planeta', 'chmura', 'gwiazda'];

  // ---------- kolory: rampa odcieni z jednego koloru, w OKLCH, prawie na granicy nasycenia ekranu ----------
  const naLin = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const naHex = v => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))).toString(16).padStart(2, '0');
  function oklch(hex) {
    const [r, g, b] = [1, 3, 5].map(i => naLin(parseInt(hex.slice(i, i + 2), 16)));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
  }
  function rgb([L, C, h]) {
    const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  }
  const hex = k => '#' + rgb(k).map(naHex).join('');
  function maxC(L, h) { let a = 0, b = 0.4; for (let i = 0; i < 14; i++) { const c = (a + b) / 2; if (rgb([L, c, h]).some(v => v < -0.0005 || v > 1.0005)) b = c; else a = c; } return a; }
  const krzywa = (x, P) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const [a, b] = P[i - 1], [c, d] = P[i]; return b + (d - b) * (x - a) / (c - a); } return P[P.length - 1][1]; };
  // ciepłe kolory: im ciemniej, tym bardziej w czerwień, im jaśniej, tym bardziej w żółty
  const CIEPLE = [[0.17, 33], [0.4, 38], [0.62, 40], [0.69, 47], [0.74, 58], [0.8, 71], [0.88, 91], [0.94, 99]];
  const SILA = { metal: 1, drewno: 0.95, kamien: 0.85, krysztal: 1, tkanina: 0.8, lisc: 1 };
  const w = (a, b) => ((b - a + 540) % 360) - 180; // najkrótsza droga po kole barw
  function odcien(h, L, L0) {
    if (h > 12 && h < 112) { const b = krzywa(L, CIEPLE), d = h - krzywa(L0, CIEPLE); return d > 0 && h > 45 && h < 92 ? b + d * Math.max(0, 1 - Math.abs(L - L0) / 0.1) : h + (b - krzywa(L0, CIEPLE)) * (h < 36 ? 0.6 : h >= 92 ? 0.5 : 1); } // złoto zostaje złote, nie robi się cytrynowe
    const t = Math.min(1, Math.abs(L - L0) / 0.26), j = L > L0;
    if (h >= 112 && h < 175) return h + w(h, j ? 113 : 148) * t * (j ? 0.75 : 0.5);
    if (j && h >= 195 && h < 240) return h + w(h, 200) * Math.min(1, (L - L0) / 0.07) * 0.9; // lód i woda świecą na turkusowo
    if (h >= 175 && h < 285) return h + w(h, j ? 206 : 266) * t * (j ? (h < 250 ? 0.8 : Math.max(0.2, 0.8 - (h - 250) * 0.05)) : 0.45);
    if (h >= 285 && h < 345) return h + w(h, j ? 326 : 287) * t * (j ? 0.85 : 0.6);
    return h + w(h, j ? 350 : 325) * t * 0.35;
  }
  // 0 błysk, 1 jasny, 2 półjasny, 3 baza, 4 cień, 5 głęboki cień, 6 kreska między częściami, 7 obrys całej ramki
  function rampa(kolor, rodzaj) {
    let [L, C, h] = oklch(kolor); const f = SILA[rodzaj] || 1, szary = C < 0.04, biel = szary && L > 0.9;
    const L1 = L; const zolty = !szary && h > 78 && h < 125; L = Math.min(biel ? 0.95 : szary ? 0.88 : zolty ? 0.92 : 0.84, Math.max(0.27, L)); // czarny zostaje czarny, żółty żółty, ale zawsze jest miejsce na światło i cień
    const s0 = Math.min(1, C / maxC(L, h)), sat = s0 < 0.35 || (rodzaj === 'kamien' && s0 < 0.6) ? s0 : 0.5 + 0.5 * s0; // przygaszone kolory robimy żywsze, ale szary kamień zostaje kamieniem
    const czerwien = !szary && (h < 36 || h > 350), luz = Math.min(czerwien ? 0.2 : 0.3, 0.15 + 0.5 * L, (biel ? 0.995 : zolty ? Math.max(0.935, L + 0.055) : Math.max(0.935, L + 0.11)) - L) * f, kr = Math.min(0.17 + 0.34 * L, 0.72 * L);
    const ton = (l, n = 1) => { const b = szary ? h : (odcien(h, l, L) + 360) % 360; return hex([l, szary ? Math.min(C * 1.15, maxC(l, b)) : maxC(l, b) * sat * n, b]); };
    return [ton(L + luz), ton(L + luz * (czerwien ? 0.45 : 0.68)), ton(L + luz * (czerwien ? 0.15 : 0.34)), // rozjaśniona czerwień robi się łososiowa
      L === L1 ? kolor : ton(L), // baza to dokładnie wybrany kolor
      ton(L - (L - kr) * 0.3 * f), ton(L - (L - kr) * 0.64 * f), ton(kr, 0.95), hex([0.17, szary ? 0.02 : 0.045, szary ? h : (odcien(h, 0.17, L) + 360) % 360])];
  }

  // ---------- losowość z nazwy projektu: ta sama ramka zawsze wygląda tak samo ----------
  const los = nasiono => { let a = [...nasiono].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // ---------- kształty ----------
  const klucz = (x, y) => (y + 1024) * 4096 + x + 1024, zKlucza = k => [k % 4096 - 1024, Math.floor(k / 4096) - 1024];
  const P = () => new Map();
  let SW = [-0.4, -0.92]; // skąd pada światło w układzie rysowanego boku; na ekranie zawsze z góry, lekko z lewej
  const zNormalnej = (nx, ny, sila = 2) => Math.min(5, Math.max(1, Math.round(3 - sila * (nx * SW[0] + ny * SW[1]))));
  const wSrodku = (w, x, y) => { let c = false; for (let i = 0, j = w.length - 1; i < w.length; j = i++) { const [a, b] = w[i], [p, q] = w[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; };
  const pole = w => w.reduce((s, [x, y], i) => { const [a, b] = w[(i + 1) % w.length]; return s + x * b - a * y; }, 0);
  const kolo = (x, y, r, n = 20, ry = r) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 2 * Math.PI; return [x + r * Math.cos(a), y + ry * Math.sin(a)]; });
  function* piksele(w) {
    const xs = w.map(p => p[0]), ys = w.map(p => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) if (wSrodku(w, x + 0.5, y + 0.5)) yield [x, y];
  }
  function krawedz(w, zn, x, y) { // najbliższa krawędź wielokąta: odległość i kierunek na zewnątrz
    let best = [1e9, 0, 0];
    for (let i = 0; i < w.length; i++) {
      const [a, b] = w[i], [p, q] = w[(i + 1) % w.length], dx = p - a, dy = q - b, dl = Math.hypot(dx, dy) || 1;
      const t = Math.min(1, Math.max(0, ((x - a) * dx + (y - b) * dy) / (dl * dl))), d = Math.hypot(x - a - t * dx, y - b - t * dy);
      if (d < best[0] - 0.01) best = [d, zn * dy / dl, -zn * dx / dl];
    }
    return best;
  }
  // bryła ze ściętymi krawędziami; b = szerokość ścięcia, t = odcień środka
  function bryla(c, w, m, { b = 1.4, t = 3, wklesla = false } = {}) {
    const zn = pole(w) > 0 ? 1 : -1, s = wklesla ? -1 : 1;
    for (const [x, y] of piksele(w)) { const [d, nx, ny] = krawedz(w, zn, x + 0.5, y + 0.5); c.set(klucz(x, y), [m, d < b ? zNormalnej(nx * s, ny * s) : t]); }
    return c;
  }
  // pierścienie: odcień zależy od odległości od brzegu, osobno dla jasnej i ciemnej strony
  function pierscienie(c, w, m, jasne, ciemne, t) {
    const zn = pole(w) > 0 ? 1 : -1;
    for (const [x, y] of piksele(w)) { const [d, nx, ny] = krawedz(w, zn, x + 0.5, y + 0.5), i = Math.floor(d), L = nx * SW[0] + ny * SW[1] > 0 ? jasne : ciemne; c.set(klucz(x, y), [m, i < L.length ? L[i] : t]); }
    return c;
  }
  const plaska = (c, w, m, t) => { for (const [x, y] of piksele(w)) c.set(klucz(x, y), [m, t]); return c; };
  const scianka = (c, w, m, nx, ny) => { const d = Math.hypot(nx, ny) || 1; return plaska(c, w, m, zNormalnej(nx / d, ny / d)); };
  const prost = (c, x0, y0, x1, y1, m, f) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) c.set(klucz(x, y), [m, typeof f === 'function' ? f(x - x0, y - y0, x1 - x0, y1 - y0) : f]); return c; };
  const kasowanie = (c, L) => { for (const [x, y] of L) c.delete(klucz(x, y)); return c; };
  // oszlifowany kamień: każda krawędź daje jedną równą ściankę, w środku jaśniejszy stół i mały błysk
  const KSZTALT = { // w = obrys, f = krawędzie ścianek (gdy inne niż obrys); a = ile razy szerszy niż wyższy
    poduszka: { a: 1.35, w: [[-1, -0.62], [-0.78, -1], [0.78, -1], [1, -0.62], [1, 0.62], [0.78, 1], [-0.78, 1], [-1, 0.62]], f: [[-1, -1], [1, -1], [1, 1], [-1, 1]] },
    kwadrat: { a: 1, w: [[-1, -1], [1, -1], [1, 1], [-1, 1]] },
    szmaragd: { a: 1.5, w: [[-1, -0.5], [-0.7, -1], [0.7, -1], [1, -0.5], [1, 0.5], [0.7, 1], [-0.7, 1], [-1, 0.5]] },
    okragly: { a: 1, w: kolo(0, 0, 1.04, 24), f: kolo(0, 0, 1.08, 8) },
    owal: { a: 1.45, w: kolo(0, 0, 1.04, 24), f: kolo(0, 0, 1.08, 8) },
    romb: { a: 0.9, w: [[0, -1.2], [1.2, 0], [0, 1.2], [-1.2, 0]] },
    markiza: { a: 1.8, w: [[-1.1, 0], [-0.62, -0.7], [0, -1], [0.62, -0.7], [1.1, 0], [0.62, 0.7], [0, 1], [-0.62, 0.7]], f: [[-1.1, 0], [-0.4, -1], [0.4, -1], [1.1, 0], [0.4, 1], [-0.4, 1]] },
    szesciokat: { a: 1.15, w: [[-1.05, 0], [-0.55, -1], [0.55, -1], [1.05, 0], [0.55, 1], [-0.55, 1]] },
    lza: { a: 0.85, w: [[0, -1.3], [0.55, -0.45], [0.95, 0.15], [0.9, 0.6], [0.5, 1], [-0.5, 1], [-0.9, 0.6], [-0.95, 0.15], [-0.55, -0.45]], f: [[0, -1.3], [0.95, 0.15], [0.7, 1], [-0.7, 1], [-0.95, 0.15]] },
  };
  function kamien(c, szlif, x, y, a, b, m) {
    const K = typeof szlif === 'string' ? KSZTALT[szlif] : { w: szlif }, na = P => P.map(([u, v]) => [x + u * a, y + v * b]), w = na(K.w), f = na(K.f || K.w), zn = pole(f) > 0 ? 1 : -1;
    const cx = f.reduce((s, p) => s + p[0], 0) / f.length, cy = f.reduce((s, p) => s + p[1], 0) / f.length;
    const E = f.map(([p, q], i) => { const [u, v] = f[(i + 1) % f.length], dl = Math.hypot(u - p, v - q) || 1, nx = zn * (v - q) / dl, ny = -zn * (u - p) / dl; return [nx, ny, (p - cx) * nx + (q - cy) * ny]; });
    const maly = Math.min(a, b), stol = maly >= 6.5 ? 0.42 : maly >= 4 ? 0.34 : 0;
    const ton = ([nx, ny]) => { const l = nx * SW[0] + ny * SW[1]; return l > 0.75 ? 1 : l > 0.2 ? 2 : l > -0.3 ? 3 : l > -0.8 ? 4 : 5; };
    for (const [p, q] of piksele(w)) {
      const u = p + 0.5 - cx, v = q + 0.5 - cy; let t = 9, e = E[0]; for (const k of E) { const d = 1 - (u * k[0] + v * k[1]) / k[2]; if (d < t - 0.001) { t = d; e = k; } }
      let o = ton(e); if (t > 1 - stol) o = 2; else if (szlif === 'szmaragd' && t > 0.34) o = o > 3 ? o - 1 : o === 3 ? 2 : o;
      c.set(klucz(p, q), [m, o]);
    }
    // błysk: mały kącik po jasnej stronie stołu
    const bx = Math.floor(cx + SW[0] * maly * 0.36), by = Math.floor(cy + SW[1] * maly * 0.3), p1 = SW[0] > 0 ? -1 : 1, p2 = SW[1] > 0 ? -1 : 1;
    for (const [i, j] of maly >= 4 ? [[0, 0], [p1, 0], [0, p2]] : [[0, 0]]) if (c.has(klucz(bx + i, by + j))) c.set(klucz(bx + i, by + j), [m, 0]);
    return c;
  }
  // kamień w oprawie: kolejne kawałki leżą na sobie, więc między nimi zostaje ciemna kreska
  function wOprawie(c, szlif, oprawa, x, y, b, mO, mK, a) {
    const K = typeof szlif === 'string' ? KSZTALT[szlif] : { w: szlif, a: 1 }, A = a || b * K.a, g = oprawa === 'gladka' ? 4 : oprawa === 'skrzydelka' ? 3 : 2, kroki = [() => {}];
    if (oprawa === 'skrzydelka') kroki.push(() => { const s = A + g, h = b * 0.72; bryla(c, [[x - s - 8, y], [x - s - 3, y - h], [x + s + 3, y - h], [x + s + 8, y], [x + s + 3, y + h], [x - s - 3, y + h]], mO, { b: 1.6, t: 4 }); });
    kroki.push(() => bryla(c, K.w.map(([u, v]) => [x + u * (A + g), y + v * (b + g)]), mO, { b: 1.2, blysk: false }), () => kamien(c, szlif, x, y, A, b, mK));
    if (oprawa === 'lapki') kroki.push(() => { for (const u of [-1, 1]) for (const v of [-1, 1]) { const X = Math.round(x + u * A * 0.72) - 1, Y = Math.round(y + v * (b + 0.6)) - 1; prost(c, X, Y, X + 3, Y + 3, mO, (i, j) => i + j < 2 ? 1 : 3); } });
    return kroki;
  }
  function sfera(c, x, y, r, m) {
    for (const [a, b] of piksele(kolo(x, y, r, 28))) {
      const d = Math.hypot(a + 0.5 - x - SW[0] * r * 0.5, b + 0.5 - y - SW[1] * r * 0.5) / r;
      c.set(klucz(a, b), [m, d < 0.24 ? 0 : d < 0.52 ? 1 : d < 0.8 ? 2 : d < 1.05 ? 3 : d < 1.28 ? 4 : 5]);
    }
    return c;
  }
  // ostrze: od podstawy do czubka, jasny pas pośrodku, ciemniejsze brzegi; k = wygięcie
  function ostrze(c, [x0, y0], [x1, y1], sz, m, k = 0) {
    const dx = x1 - x0, dy = y1 - y0, dl = Math.hypot(dx, dy), nx = -dy / dl, ny = dx / dl, R = Math.ceil(dl + sz);
    for (let y = Math.floor(Math.min(y0, y1) - R * 0.4); y <= Math.max(y0, y1) + R * 0.4; y++) for (let x = Math.floor(Math.min(x0, x1) - R * 0.4); x <= Math.max(x0, x1) + R * 0.4; x++) {
      const a = x + 0.5 - x0, b = y + 0.5 - y0, t = (a * dx + b * dy) / (dl * dl); if (t < -0.12 || t > 1) continue;
      const sr = k * 4 * t * (1 - t), pol = sz / 2 * (t < 0.3 ? 0.86 + t * 0.46 : (1 - t) ** 0.8 * 1.33), s = ((a * nx + b * ny) - sr) / Math.max(pol, 0.35);
      if (Math.abs(s) > 1) continue;
      const q = s * Math.sign(nx || 1); // lewa strona jaśniejsza
      c.set(klucz(x, y), [m, q < -0.62 ? 3 : q < -0.12 ? 1 : q < 0.3 ? 2 : q < 0.68 ? 3 : 4]);
    }
    return c;
  }
  function listek(c, [x0, y0], kat, dl, sz, m) { // kat 0 = prosto na zewnątrz
    const dx = Math.sin(kat), dy = -Math.cos(kat);
    for (let y = Math.floor(y0 - dl - 2); y <= y0 + dl + 2; y++) for (let x = Math.floor(x0 - dl - 2); x <= x0 + dl + 2; x++) {
      const a = x + 0.5 - x0, b = y + 0.5 - y0, t = (a * dx + b * dy) / dl, s = (a * -dy + b * dx) / (sz / 2); if (t < -0.08 || t > 1) continue;
      const pol = Math.sin(Math.PI * Math.min(1, Math.max(0.05, t)) ** 0.72) ** 0.7; if (Math.abs(s) > pol) continue;
      const q = s * 0.55 + (0.62 - t) * 0.9; // jaśniej przy czubku i po lewej
      c.set(klucz(x, y), [m, Math.abs(s) < 0.16 && t > 0.15 && t < 0.72 ? 4 : q < -0.42 ? 0 : q < -0.05 ? 1 : q < 0.34 ? 2 : q < 0.66 ? 3 : 4]);
    }
    return c;
  }
  // samorodek: zaokrąglona kostka, jaśniejsza do środka
  const samorodek = (c, x0, y0, sz, wy, m) => kasowanie(prost(c, x0, y0, x0 + sz, y0 + wy, m, (x, y, a, b) => { const d = Math.min(x, y, a - 1 - x, b - 1 - y), j = x + y < (a + b) / 2 - 1; return d === 0 ? (j ? 2 : 4) : d === 1 ? (j ? 1 : 3) : d === 2 ? (j ? 0 : 2) : 1; }), sz > 5 ? [[x0, y0], [x0 + sz - 1, y0], [x0, y0 + wy - 1], [x0 + sz - 1, y0 + wy - 1]] : []);

  // ---------- własne rysunki (mapa liter materiałów): światło jak w Pixel icon ----------
  function rysunek(c, mapa, x0, y0) {
    const z = (x, y) => mapa[y]?.[x] ?? '.';
    const lit = (x, y) => /[a-f]/.test(z(x, y));
    const bieg = (x, y, a, b) => { let n = 0; while (z(x + a * (n + 1), y + b * (n + 1)) === z(x, y)) n++; return n; };
    const v = mapa.map((r, y) => [...r].map((ch, x) => lit(x, y) ? 0.45 * (bieg(x, y, -1, 0) + 0.5) / (bieg(x, y, -1, 0) + bieg(x, y, 1, 0) + 1) + 0.55 * (bieg(x, y, 0, -1) + 0.5) / (bieg(x, y, 0, -1) + bieg(x, y, 0, 1) + 1) : null));
    const g = v.map((r, y) => r.map((q, x) => { if (q === null) return null; let s = q * 2, n = 2; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && z(x + a, y + b) === z(x, y)) { s += v[y + b][x + a]; n++; } return s / n; }));
    mapa.forEach((r, y) => [...r].forEach((ch, x) => {
      if (ch === '.') return;
      const X = x0 + x, Y = y0 + y;
      if (ch === '*') return c.set(klucz(X, Y), ['#', 0]);
      const obok = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([a, b]) => z(x + a, y + b)).find(q => /[a-f]/.test(q)) || 'a';
      if (ch === '#') return c.set(klucz(X, Y), [obok, 7]);
      const q = g[y][x]; let o = q < 0.2 ? 0 : q < 0.36 ? 1 : q < 0.52 ? 2 : q < 0.7 ? 3 : q < 0.84 ? 4 : 5;
      if (z(x, y - 1) === '.') o = Math.max(0, o - 1);
      if (z(x, y + 1) === '.' && bieg(x, y, 0, -1) > 1) o = Math.min(5, o + 1);
      c.set(klucz(X, Y), [ch, o]);
    }));
    return c;
  }

  const OKRAGLE = ['kwadrat', 'okragly', 'szesciokat', 'szmaragd']; // szlify, które pasują do okrągłej oprawy

  // ---------- ozdoby: u wzdłuż listwy, v na zewnątrz; T przekłada to na układ boku ----------
  const OZDOBA = {
    kolec(c, T, r, m) { const [[x, y], [a, b]] = T([[0, -2], [0, r]]), s = r * 0.5; for (const [p, q] of piksele([[x - s, y], [x - s * 0.92, y + (b - y) * 0.36], [x - 0.6, b], [a + 0.6, b], [x + s * 0.92, y + (b - y) * 0.36], [x + s, y]])) { const u = (p + 0.5 - x) / s; c.set(klucz(p, q), [m, u < -0.5 ? 4 : u < -0.1 ? 3 : u < 0.55 ? 1 : 2]); } },
    kolce(c, T, r, m) { // dwa duże rozchylone ostrza i dwa małe z boku
      const o = (u0, u1, v1, sz, k) => () => { const [a, b] = T([[u0, -2], [u1, v1]]); ostrze(c, a, b, sz, m, k); };
      return [o(-r * 0.62, -r * 1.5, r * 0.46, r * 0.34, -1), o(r * 0.62, r * 1.5, r * 0.46, r * 0.34, 1), o(-r * 0.2, -r * 0.88, r * 1.02, r * 0.6, -1.2), o(r * 0.2, r * 0.88, r * 1.02, r * 0.6, 1.2)];
    },
    krysztaly(c, T, r, m, m2) {
      const jeden = (u, k, h, w, mat) => { // pochylony słup: jasna i ciemna ściana, ścięty czubek
        const g = (a, b) => [u + a + k * b, b];
        scianka(c, T([g(-w, -2), g(-w, h * 0.68), g(-w * 0.1, h), g(-w * 0.1, -2)]), mat, ...T.n(-1, 0.6));
        scianka(c, T([g(-w * 0.1, -2), g(-w * 0.1, h), g(w, h * 0.6), g(w, -2)]), mat, ...T.n(1, 0));
        scianka(c, T([g(-w, h * 0.68), g(-w * 0.1, h), g(w * 0.2, h * 0.62)]), mat, ...T.n(-0.3, 1));
      };
      return [() => { jeden(-r * 0.42, -0.42, r * 0.66, r * 0.17, m2); jeden(r * 0.42, 0.42, r * 0.6, r * 0.17, m2); }, () => jeden(0, 0.03, r, r * 0.24, m)];
    },
    lisc(c, T, r, m, m2, p = 0) { const [a] = T([[0, -2]]); listek(c, a, p * 0.9, r + 1, r * 0.82, m); },
    liscie(c, T, r, m, m2) { const [a, b, d] = T([[-r * 0.2, -1], [r * 0.22, -1], [0, -2]]); return [() => listek(c, a, -1.15, r * 0.86, r * 0.56, m2), () => listek(c, b, 1.2, r * 0.78, r * 0.52, m2), () => listek(c, d, SW[0] && SW[1] ? -0.14 : 0, r, r * 0.76, m)]; },
    pnacze(c, T, r, m, m2) {
      const L = r * 1.6, fala = u => 2.2 + 1.6 * Math.sin(u / 5);
      const kroki = [() => { for (let u = -L; u < L; u += 0.5) plaska(c, T([[u - 1, fala(u) - 1], [u + 1, fala(u) - 1], [u + 1, fala(u) + 1], [u - 1, fala(u) + 1]]), m, u % 6 < 3 ? 3 : 4); }];
      for (let i = 0, u = -L + 3; u < L; u += 8, i++) kroki.push(() => { const [a] = T([[u, fala(u) - 1]]); listek(c, a, i % 2 ? 0.7 : -0.6, r * (0.5 + (i % 3) * 0.08), r * 0.42, m); });
      return kroki;
    },
    plomien(c, T, r, m, m2) {
      const j = k => [[-0.32, -0.12], [-0.46, 0.16], [-0.42, 0.4], [-0.5, 0.72], [-0.27, 0.52], [-0.2, 0.74], [0.02, 1.12], [0.06, 0.78], [0.2, 0.56], [0.36, 0.86], [0.37, 0.46], [0.47, 0.2], [0.34, -0.12]].map(([a, b]) => [a * r * k, b * r * k]);
      plaska(c, T(j(1)), m, 4); plaska(c, T(j(0.84)), m, 3); plaska(c, T(j(0.64)), m2, 3); plaska(c, T(j(0.44)), m2, 1); plaska(c, T(j(0.2)), m2, 0);
    },
    kula(c, T, r, m) { const [[x, y]] = T([[0, r * 0.4]]); sfera(c, x, y, r * 0.48, m); },
    planeta(c, T, r, m, m2) {
      const [[x, y]] = T([[0, r * 0.48]]), pier = (gora) => { for (let i = 0; i < 90; i++) { const a = i / 90 * 2 * Math.PI; if ((Math.sin(a) < 0) !== gora) continue; const u = r * 0.74 * Math.cos(a), v = r * 0.2 * Math.sin(a); plaska(c, [[x + u - 1, y - u * 0.35 + v - 1], [x + u + 1, y - u * 0.35 + v - 1], [x + u + 1, y - u * 0.35 + v + 1], [x + u - 1, y - u * 0.35 + v + 1]], m2, gora ? 4 : u > 0 ? 1 : 2); } };
      return [() => pier(true), () => sfera(c, x, y, r * 0.46, m), () => pier(false)];
    },
    moneta(c, T, r, m) { // gruby brzeg i wybity środek z tego samego kruszcu
      const [[x, y]] = T([[0, r * 0.4]]), k = r * 0.52;
      return [() => {}, () => bryla(c, kolo(x, y, k, 14), m, { b: 1.6, t: 3 }), () => bryla(c, [[x - k * 0.22, y - k * 0.5], [x + k * 0.22, y - k * 0.5], [x + k * 0.22, y + k * 0.5], [x - k * 0.22, y + k * 0.5]], m, { b: 1, t: 1 })];
    },
    wstega(c, T, r, m, m2) {
      const ogon = s => { const q = pts => T(pts.map(([a, b]) => [s * a, b])); plaska(c, q([[1, 0], [r * 0.6, r * 0.44], [r * 1.3, r * 0.6], [r * 1.5, r * 0.36], [r * 1.34, r * 0.28], [r * 1.48, -2], [r * 0.4, -2]]), m, 4); plaska(c, q([[3, 0], [r * 0.6, r * 0.34], [r * 1.22, r * 0.5], [r * 1.18, r * 0.24], [r * 0.6, r * 0.12]]), m, 3); plaska(c, q([[r * 0.3, r * 0.16], [r * 0.62, r * 0.4], [r * 1.24, r * 0.56], [r * 1.22, r * 0.44], [r * 0.62, r * 0.27]]), m, 2); };
      return [() => ogon(-1), () => ogon(1), () => { const [[x, y]] = T([[0, 0]]); prost(c, Math.round(x) - 2, Math.round(y) - 4, Math.round(x) + 2, Math.round(y) + 2, m2, (a, b) => b < 2 ? 0 : b < 4 ? 1 : 3); }];
    },
    skrzydlo(c, T, r, m, m2) {
      return [0, 1, 2, 3].map(i => () => { const kat = 0.25 + i * 0.34, d = r * (1.25 - i * 0.16), o = (a, b) => [r * 0.45 - a * Math.cos(kat) - b * Math.sin(kat), a * Math.sin(kat) - b * Math.cos(kat) + r * 0.12]; const w = r * 0.17; plaska(c, T([o(0, -w), o(d * 0.7, -w), o(d, w * 0.6), o(d * 0.55, w), o(0, w)]), i % 2 ? m2 : m, i > 1 ? 2 : 1); plaska(c, T([o(0, w * 0.2), o(d * 0.8, w * 0.3), o(d, w * 0.6), o(d * 0.55, w), o(0, w)]), i % 2 ? m2 : m, i > 1 ? 4 : 3); }).concat(() => { const [[x, y]] = T([[r * 0.42, r * 0.06]]); sfera(c, x, y, r * 0.2, m2); });
    },
    rog(c, T, r, m) {
      const os = t => [r * (0.25 - 0.95 * t ** 1.6), r * (1.08 * t ** 0.85) - 2], sz = t => r * 0.22 * (1 - t) + 0.5;
      for (let i = 0; i <= 60; i++) { const t = i / 60, [a, b] = os(t), w = sz(t); for (let s = -1; s <= 1; s += 0.12) { const [[x, y]] = T([[a + s * w, b + s * w * 0.35]]); c.set(klucz(Math.floor(x), Math.floor(y)), [m, i % 13 > 10 && t < 0.75 ? 5 : s < -0.5 ? 2 : s < 0 ? 1 : s < 0.5 ? 3 : 4]); } }
    },
    sople(c, T, r, m) { [[-1.3, 0.55, 5], [-0.8, 1, 6], [-0.35, 0.6, 5], [0.1, 0.85, 6], [0.55, 0.5, 5], [0.95, 0.75, 5], [1.35, 0.4, 4]].forEach(([u, h, w]) => { const [a, b] = T([[u * r, -2], [u * r, h * r]]); ostrze(c, a, b, w, m); }); },
    gwiazda(c, T, r, m) {
      const n = i => { const a = i * Math.PI / 5, d = i % 2 ? r * 0.25 : r * 0.58; return [d * Math.sin(a), d * Math.cos(a) + r * 0.42]; };
      for (let i = 0; i < 10; i++) { const s = i % 2 ? -1 : 1, kat = (i + 0.5) * Math.PI / 5; scianka(c, T([n(i), n(i + 1), [0, r * 0.42]]), m, ...T.n(Math.sin(kat + s * 0.9), Math.cos(kat + s * 0.9))); }
    },
    zebatka(c, T, r, m, m2) {
      const w = []; for (let i = 0; i < 32; i++) { const a = (i + 0.5) / 32 * 2 * Math.PI, d = i % 4 < 2 ? r * 0.56 : r * 0.42; w.push([d * Math.cos(a), d * Math.sin(a) + r * 0.38]); }
      const [[x, y]] = T([[0, r * 0.38]]); pierscienie(c, T(w), m, [1, 2], [4, 3], 2);
      return [() => {}, () => bryla(c, kolo(x, y, r * 0.2, 12), m2, { b: 1, t: 4, wklesla: true })];
    },
    chmura(c, T, r, m) {
      for (const [u, v, k] of [[-1.1, 0.1, 0.34], [-0.6, 0.26, 0.42], [0, 0.36, 0.5], [0.62, 0.24, 0.4], [1.1, 0.08, 0.32]]) { const [[x, y]] = T([[u * r, v * r]]); for (const [a, b] of piksele(kolo(x, y, k * r))) { const d = (b + 0.5 - y) / (k * r) + (a + 0.5 - x) / (k * r) * 0.3, o = d < -0.5 ? 0 : d < -0.1 ? 1 : d < 0.3 ? 2 : d < 0.7 ? 3 : 4, j = c.get(klucz(a, b)); c.set(klucz(a, b), [m, j ? Math.min(j[1], o) : o]); } }
    },
    blok(c, T, r, m, m2) { const [[x, y]] = T([[0, r * 0.4]]), k = Math.max(6, Math.round(r * 0.85)); samorodek(c, Math.round(x - k / 2), Math.round(y - k / 2), k, k, m); if (r > 12 && m2 !== m) return [() => {}, () => prost(c, Math.round(x) - 2, Math.round(y) - 2, Math.round(x) + 2, Math.round(y) + 2, m2, (a, b) => b < 1 ? 1 : b < 3 ? 2 : 4)]; },
    kamyki(c, T, r, m, m2) { return [[-0.75, 0.16, 0.3, m2], [0.72, 0.12, 0.28, m2], [0.02, 0.26, 0.4, m]].map(([u, v, k, mat]) => () => { const [[x, y]] = T([[u * r, v * r]]); for (const [a, b] of piksele(kolo(x, y, k * r * 1.15, 9, k * r))) { const d = (a + 0.5 - x) / (k * r) * 0.5 + (b + 0.5 - y) / (k * r); c.set(klucz(a, b), [mat, d < -0.6 ? 0 : d < -0.15 ? 1 : d < 0.35 ? 2 : 4]); } }); },
    grot(c, T, r, m, m2) { // piramida z szewronów i schodki po bokach
      const k = Math.round(r * 0.72), [[x, y]] = T([[0, 0]]), X = Math.round(x), Y = Math.round(y);
      const kroki = [() => { for (const s of [-1, 1]) for (const [u, h] of [[k + 3, 3], [k - 1, 6]]) prost(c, X + (s < 0 ? -u - 1 : u - 4), Y - h, X + (s < 0 ? -u + 4 : u + 1), Y + 2, m, (a, b) => b === 0 ? 1 : b < 3 ? 3 : 4); }];
      kroki.push(() => { for (let b = 0; b < k + 2; b++) for (let a = -k - 1; a <= k; a++) { const d = k - Math.abs(a + 0.5) - b; if (d >= -0.5) c.set(klucz(X + a, Y - b + 1), [d < 4.5 ? m : m2, d < 1 ? 2 : d < 3.5 ? (a < 0 ? 3 : 4) : d < 4.5 ? 6 : d < 6.5 ? 0 : d < 8.5 ? 2 : 3]); } });
      return kroki;
    },
    lancuch(c, T, r, m, m2) {
      const ile = Math.max(2, Math.round(r / 6)), kroki = [];
      for (let i = 0; i < ile; i++) kroki.push(() => { const v = i * 5; if (i % 2) bryla(c, T([[-1, v - 1], [1, v - 1], [1, v + 6], [-1, v + 6]]), m, { b: 1 }); else for (const [a, b] of [[-3, -1.4], [1.4, 3]]) { bryla(c, T([[a, v], [b, v], [b, v + 5], [a, v + 5]]), m, { b: 1 }); plaska(c, T([[-2, v - 1], [2, v - 1], [2, v + 0.4], [-2, v + 0.4]]), m, 2); plaska(c, T([[-2, v + 4.6], [2, v + 4.6], [2, v + 6], [-2, v + 6]]), m, 4); } });
      kroki.push(() => { const [[x, y]] = T([[0, ile * 5 + 3]]); sfera(c, x, y, 3.6, m2); }); return kroki;
    },
    brylka(c, T, r, m) { const [[x, y]] = T([[0, r * 0.3]]); kamien(c, [[-0.95, 0.5], [-0.9, -0.4], [-0.4, -1], [0.45, -0.95], [1, -0.2], [0.9, 0.5], [0.3, 1], [-0.5, 1]].map(([a, b]) => [a, b]), x, y, r * 0.66, r * 0.5, m); }, // nieregularny kamień leżący na listwie
    kolek(c, T, r, m, m2) { // toczony kołek: szyjka z jednego materiału, główka z drugiego
      const k = Math.max(2, Math.round(r * 0.24)), wal = (a, b, v0, v1, mat) => { for (let u = a; u < b; u++) plaska(c, T([[u, v0], [u + 1, v0], [u + 1, v1], [u, v1]]), mat, u === a ? 3 : (u - a) / (b - a) < 0.45 ? (u === a + 1 ? 0 : 1) : u === b - 1 ? 4 : 2); };
      return [() => wal(-k + 1, k - 1, -1, r * 0.5, m), () => wal(-k - 1, k + 1, -1, r * 0.2, m), () => wal(-k, k, r * 0.42, r * 0.95, m2)];
    },
    kly(c, T, r, m) { return [[-0.42, -0.16, 1], [0.42, 0.16, 0.8]].map(([u, e, h]) => () => { const [a, b] = T([[u * r, -2], [(u + e * 2) * r, h * r]]); ostrze(c, a, b, r * 0.62, m, Math.sign(e) * r * 0.16); }); },
    koral(c, T, r, m, m2) {
      const gal = (u, k, h, w, mat) => () => { for (let i = 0; i <= 8; i++) { const [[x, y]] = T([[u + k * (i / 8) ** 1.4 * h, i / 8 * h - 2]]); for (const [X, Y] of piksele(kolo(x, y, w, 12))) { const d = (X + 0.5 - x) * 0.8 + (Y + 0.5 - y) * 0.5, o = d < -w * 0.45 ? 1 : d < w * 0.1 ? 2 : d < w * 0.6 ? 3 : 4, j = c.get(klucz(X, Y)); c.set(klucz(X, Y), [mat, j && j[0] === mat ? Math.min(j[1], o) : o]); } } };
      return [gal(-r * 0.36, -0.55, r * 0.62, r * 0.13, m2), gal(r * 0.4, 0.5, r * 0.56, r * 0.13, m2), gal(r * 0.18, 0.35, r * 0.78, r * 0.12, m), gal(-r * 0.08, -0.12, r * 0.95, r * 0.15, m)];
    },
  };

  // ---------- składanie ramki ----------
  const RELIEF = {
    rurka: n => Array.from({ length: n }, (_, i) => i === 0 ? 0 : i === n - 1 ? 5 : i / (n - 1) < 0.3 ? 2 : i / (n - 1) < 0.5 ? 3 : 4), // ostra jasna linia u góry, ciemny spód
    walec: n => Array.from({ length: n }, (_, i) => { const p = n < 2 ? 0 : i / (n - 1); return n < 4 ? [1, 2, 4][i] : p < 0.1 ? 2 : p < 0.34 ? 1 : p < 0.5 ? 2 : p < 0.72 ? 3 : p < 0.93 ? 4 : 5; }),
    fazka: n => Array.from({ length: n }, (_, i) => i === n - 1 ? 1 : i === 0 ? 5 : i === 1 && n > 5 ? 4 : 3), // jasna linia od strony środka ramki
    rowek: n => Array.from({ length: n }, (_, i) => i === 0 ? 1 : i === n - 1 ? 1 : i === 1 ? 5 : 3),
    plaski: n => Array.from({ length: n }, (_, i) => i === n - 1 && n > 2 ? 4 : 3),
  };
  const jasniej = o => Math.max(0, o - 1), ciemniej = o => Math.min(5, o + 1);
  function pas(p, R) { // zwraca odcień piksela: q w głąb, t wzdłuż (od środka boku)
    const n = p.px, baza = RELIEF[p.relief](n), zlacza = new Map(), kreski = [], slad = [];
    let t = 8 + R() * 14; while (t < 400) { zlacza.set(Math.round(t), R() < 0.5); t += p.wzor === 'plytki' ? 15 : p.wzor === 'meander' ? 12 + R() * 8 : 28 + R() * 30; }
    for (let i = 0; i < 40; i++) kreski.push([Math.round(R() * 260), 1 + (R() * (n - 2) | 0), 8 + (R() * 30 | 0), R() < 0.5 ? -1 : 1]);
    let a = 4, r = 1; while (a < 400) { const d = 16 + Math.round(R() * 20); slad.push([a, a + d, r]); a += d + n - 4; r = r === 1 ? n - 3 : 1; }
    const sladY = t => { for (let i = 0; i < slad.length; i++) { const [x, y, r] = slad[i]; if (t >= x && t <= y) return r; if (t > y && slad[i + 1] && t < slad[i + 1][0]) return r + (slad[i + 1][2] - r) * (t - y) / (slad[i + 1][0] - y); } return -9; };
    const blokOd = []; { let x0 = 0; for (const x of [...zlacza.keys(), 999]) { blokOd.push([x0, x]); x0 = x; } }
    return (q, t) => {
      let o = baza[q], m = p.m; const w = n >= 4;
      if (w && /gladki|deski|plytki|obwod|nity/.test(p.wzor) && q > 0 && q < n - 1) for (const [x, y, d, z] of p.wzor === 'deski' ? kreski : kreski.slice(0, 12)) if (y === q && t >= x && t < x + d) { o = Math.min(5, Math.max(1, o + z)); break; }
      if (p.wzor === 'deski' && w && zlacza.has(t)) o = zlacza.get(t) ? 6 : q > 0 && q < n - 2 ? Math.max(0, o - 2) : o;
      if (p.wzor === 'deski' && w && zlacza.get(t - 1)) o = jasniej(o);
      if (p.wzor === 'plytki' && w) { if (zlacza.has(t)) o = 6; else if (zlacza.has(t + 1)) o = jasniej(o); else if (zlacza.has(t - 1)) o = ciemniej(o); }
      if (p.wzor === 'cegly' && w) { const h = Math.max(3, n >> 1), rz = q / h | 0, x = t + rz * 6; if (x % 12 === 0 || (q % h === h - 1 && q < n - 1)) o = 5; else if (x % 12 === 11 || q % h === 0) o = jasniej(o); }
      if (p.wzor === 'meander' && n >= 6 && q > 0 && q < n - 1) { // bloki z wyrytą spiralą, jasne łączenia
        if (zlacza.has(t)) return [m, zlacza.get(t) ? 1 : 2];
        const [x0, x1] = blokOd.find(([a, b]) => t > a && t < b) || [0, 0], x = t - x0 - 2, sz = x1 - x0 - 4, y = q - 2, wy = n - 4;
        if (x >= 0 && x < sz && y >= 0 && y < wy) { const d = Math.min(x, y, sz - 1 - x, wy - 1 - y); if (d === 0 && !(x === sz - 1 && y > 1)) o = 4; else if (d === 2 || (y === wy - 3 && x > 2 && x < sz - 2)) o = 2; }
      }
      if (p.wzor === 'nity' && w) { const x = t % 13, c = (n - 2) / 2 | 0; if (x >= 5 && x < 7 && q >= c && q < c + 2) { m = p.m2; o = q === c ? 0 : 2; } else if (x >= 5 && x < 8 && q === c + 2) o = Math.min(6, o + 2); }
      if (p.wzor === 'paski' && (t + q) % 12 < 6) m = p.m2;
      if (p.wzor === 'obwod' && n >= 7) { const y = Math.round(sladY(t)); if (q === y || q === y + 1) { m = p.m2; o = q === y ? 0 : 2; } else if (q === y + 2 || q === y - 1) o = 5; else if (Math.abs(q - y) > 3 && t % 47 > 14 && q === (y < n / 2 ? n - 3 : 2)) o = 5; }
      if (p.wzor === 'lina' && w) { const x = (t + q) % 7; o = x === 0 ? 6 : x === 1 ? jasniej(o) : x === 6 ? ciemniej(o) : o; }
      if (p.wzor === 'luski' && w) { const h = 4, rz = q / h | 0, x = (t + rz * 4) % 8, g = Math.abs(x - 3.5); if (q % h === 3 - (g > 2.4 ? 2 : g > 1.4 ? 1 : 0)) o = 5; else if (q % h === 0 && g < 1.5) o = jasniej(o); }
      if (p.wzor === 'romby' && n >= 5) { const c = (n - 1) / 2, g = Math.abs((t % 16) - 8) * 0.8 + Math.abs(q - c); if (g < c - 0.4) { m = p.m2; o = q < c ? 0 : 2; } else if (g < c + 0.6) o = 5; }
      if (p.wzor === 'pekniecia' && w) for (const [x, , d, z] of kreski.slice(0, 9)) { const k = t - x, wys = Math.abs(q - (z < 0 ? 0 : n - 1)), zyg = [0, 1, 1, 2, 3, 3, 2, 3, 4, 4][k]; if (k >= 0 && k < d && wys === zyg) o = 5; else if (k > 0 && k < d && wys - 1 === zyg) o = jasniej(o); }
      return [m, o];
    };
  }

  // czas: ułamek pętli 0–1 albo null, gdy nic się nie rusza
  function zbuduj(wej, format = 'embed', czas = null) {
    const s = popraw(wej), [, W, H] = FORMATY[format] || FORMATY.embed, R = los(s.ziarno + JSON.stringify(s.listwa));
    const M = MARGINES, G = s.listwa.pasy.reduce((a, p) => a + p.px, 0), Y1 = H - M, N = W / 2 - M, NB = H / 2 - M, px = new Array(W * H).fill(null);
    const gora = (x, y) => [M + x, M + y], dol = (x, y) => [M + x, Y1 - 1 - y];
    const MAPY = { gora: [[gora, -0.4, -0.92]], dol: [[dol, -0.4, 0.92]], boki: [[(x, y) => [M + y, M + x], -0.92, -0.4], [(x, y) => [M + y, Y1 - 1 - x], 0.92, -0.4]], ekran: [[(x, y) => [x, y], -0.4, -0.92]] }; // sposób układania boku i skąd na nim pada światło
    MAPY.rog = [MAPY.gora[0], MAPY.dol[0]];
    let mapy, pol, prosto = false; const na = (b, i) => { mapy = i === undefined ? MAPY[b] : [MAPY[b][i]]; pol = b === 'boki' ? NB : b === 'ekran' ? W : N; };
    const swiatlo = ([, a, b]) => { SW = prosto ? (Math.abs(a) > Math.abs(b) ? [Math.sign(a), 0] : [0, Math.sign(b)]) : [a, b]; }; // prosto = na środku boku, żeby obie połówki pasowały do siebie
    // część: piksele lecą na wierzch, a na tym, co pod spodem, zostaje ciemna kreska w kolorze części
    let rusz = null; // ruch w tej klatce: (x, y) → o ile przesunąć piksel części; zawsze całe piksele
    const czesc = (c, kr = 6, gdzie = mapy) => {
      if (rusz) c = new Map([...c].map(([k, v]) => { const [x, y] = zKlucza(k), [a, b] = rusz(x, y); return [klucz(x + a, y + b), v]; }));
      for (const [f] of gdzie) {
        const idx = (x, y) => { if (x >= pol) return -1; const [X, Y] = f(x, y); return X < 0 || Y < 0 || X >= W || Y >= H ? -1 : Y * W + X; };
        for (const [k, [m]] of c) { const [x, y] = zKlucza(k); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (kr >= 0 && !c.has(klucz(x + a, y + b))) { const i = idx(x + a, y + b); if (i >= 0 && px[i]) px[i] = [m, kr]; } }
        for (const [k, v] of c) { const i = idx(...zKlucza(k)); if (i >= 0) px[i] = v; }
      }
    };
    const jedna = (f, kr) => { for (const q of mapy) { swiatlo(q); const c = P(); f(c); if (c.size) czesc(c, kr, [q]); } };
    // ozdoba z kilku kawałków: każdy kolejny leży na poprzednim
    const kladz = rysuj => { for (const mp of mapy) { swiatlo(mp); let c = P(); const bufor = { set: (k, v) => c.set(k, v), get: k => c.get(k), has: k => c.has(k), delete: k => c.delete(k) }, kroki = rysuj(bufor); if (c.size) czesc(c, 6, [mp]); for (const k of kroki || []) { c = P(); k(); if (c.size) czesc(c, 6, [mp]); } } };

    // 1. podkład: drugi, niższy rząd wystający spod listwy
    function podklad(d, bok) {
      na(bok); const h = d.wys; let x = 14 + Math.round(R() * 6);
      if (d.typ === 'listwa') { jedna(c => prost(c, 4, -h, pol, 1, d.m, (a, y) => y === 0 ? 2 : y < h * 0.5 ? ((a * 7 + y * 3) % 97 < 60 ? 3 : 2) : 4)); for (x = pol - 14; x > 24; x -= 34) { const X = x; jedna(c => prost(c, X, -h - 1, X + 4, 1, d.m2, (a, y) => y === 0 ? 2 : a === 0 ? 1 : a < 3 ? (a === 1 ? 0 : 2) : 4)); } return; }
      if (d.typ === 'cegielki') { // osobne, wypukłe cegiełki różnej szerokości i wysokości
        for (let i = 0, u = 6; u < pol + 4; i++) { const U = u, a = 8 + Math.round(R() * 14), hh = Math.max(3, h - [0, 3, 1, 4][i % 4]), mat = i % 5 === 3 ? d.m2 : d.m; jedna(c => bryla(c, [[U, 3], [U, -hh], [U + a, -hh], [U + a, 3]], mat, { b: 1.6, t: 2 })); u += a + 1 + Math.round(R() * 3); } return;
      }
      while (x < pol + 4) {
        const X = x, los1 = R();
        if (d.typ === 'deski') { // deska ze skośną opaską, potem niższy, pokruszony kawałek
          const a = 16 + Math.round(los1 * 18), b = 10 + Math.round(R() * 10);
          jedna(c => prost(c, X, -h, X + a, 1, d.m, (u, y) => y === 0 ? 2 : y < h * 0.55 ? ((u + y * 5) % 23 < 15 ? 3 : 2) : 4));
          jedna(c => plaska(c, [[X + 1, 1], [X + 4, -h], [X + 8, -h], [X + 5, 1]], d.m2, 1));
          for (let u = X + a; u < X + a + b; u += 5) { const U = u, hh = 2 + Math.round(R() * (h - 3)); jedna(c => prost(c, U, -hh, U + 5, 1, d.m, (p, y) => y === 0 ? 3 : p === 4 ? 2 : 5)); }
          x += a + b;
        } else if (d.typ === 'plyty') { // kamienne płyty: niski pas i wyższy środek, ciemne żebra
          const a = 40 + Math.round(los1 * 12), w = [[X, 1], [X + 2, -h * 0.55], [X + a * 0.2, -h * 0.55], [X + a * 0.3, -h], [X + a * 0.7, -h], [X + a * 0.8, -h * 0.55], [X + a - 2, -h * 0.55], [X + a, 1]];
          jedna(c => { plaska(c, w, d.m, 3); for (const [k, v] of c) { const [u, y] = zKlucza(k); v[1] = !c.has(klucz(u, y - 1)) ? 2 : y === -2 || y === -Math.round(h * 0.75) ? 1 : y > -2 ? 4 : 3; const z = [0.12, 0.34, 0.66, 0.88].some(p => Math.floor(X + a * p + (p < 0.5 ? -1 : 1) * y * 0.25) === u); if (z) v[1] = 6; } }); x += a + 1;
        } else if (d.typ === 'segmenty') { // rząd ściętych płytek, co trzecia wyższa
          const i = Math.round((X - 14) / 13) % 4, hh = i === 2 ? h : Math.max(3, h * 0.5), a = 12 + (i === 2 ? 2 : 0);
          jedna(c => { plaska(c, [[X, 1], [X + hh * 0.6, -hh], [X + a - hh * 0.6, -hh], [X + a, 1]], d.m, 2); for (const [k, v] of c) { const [u, y] = zKlucza(k); v[1] = y === 0 ? 3 : u < X + a * 0.35 ? 0 : 1; } }); x += a;
        } else if (d.typ === 'bloki') { // para dużych klocków, między nimi pochylone słupki, potem długi niski rząd ściętych płytek
          const blok = X2 => jedna(c => { const a = 14, hh = h + 3; prost(c, X2, -hh, X2 + a, 1, d.m, (u, y, A) => u >= A - 4 ? (u === A - 4 ? 5 : 4) : u === 0 || y === 0 ? 1 : u < 3 ? 0 : 1); kasowanie(c, [[X2, -hh], [X2 + a - 1, -hh], [X2 + a - 1, -hh + 1], [X2 + a - 2, -hh]]); });
          const przerwa = 26 + Math.round(los1 * 8), rzad = 4 + Math.round(R() * 2);
          jedna(c => prost(c, X + 14, -Math.round(h * 0.6), X + 14 + przerwa, 1, d.m, (u, y) => y === 0 ? 3 : (u * 3 + y * 5) % 17 < 6 ? 5 : 4));
          for (const p of [0.3, 0.7]) { const U = X + 14 + przerwa * p, s = p < 0.5 ? 1 : -1; jedna(c => { plaska(c, [[U - 3 - 4 * s, 1], [U - 3 + 3 * s, -h - 1], [U + 3 + 3 * s, -h - 1], [U + 3 - 4 * s, 1]], d.m2, 1); for (const [k, v] of c) if (zKlucza(k)[1] > -3) v[1] = 3; }); }
          blok(X); blok(X + 14 + przerwa); x += 28 + przerwa;
          for (let i = 0; i < rzad; i++) { const U = x, hh = i % 3 === 1 ? Math.max(5, h - 1) : 3; jedna(c => { plaska(c, [[U, 1], [U + hh * 0.7, -hh], [U + 13 - hh * 0.7, -hh], [U + 13, 1]], d.m, 1); for (const [k, v] of c) { const [u, y] = zKlucza(k); v[1] = y === 0 ? 3 : u > U + 9 ? 2 : 1; } }); x += 13; }
        } else if (d.typ === 'mieszanka') { // różne kawałki obok siebie: deska, kostka, kamień, ścięta płytka
          const i = Math.floor(los1 * 5), kam = s.materialy.find(q => q.rodzaj === 'kamien' && q.id !== d.m)?.id || d.m, a = [22, h + 5, 14, 12, 16][i];
          if (i === 0) { jedna(c => prost(c, X, -h, X + a, 1, d.m, (u, y) => y === 0 ? 1 : y < h * 0.5 ? ((u + y * 5) % 19 < 13 ? 3 : 2) : 4)); jedna(c => prost(c, X + 5, -h - 1, X + 8, 1, d.m2, (u, y) => y === 0 ? 2 : u === 0 ? 0 : u === 1 ? 1 : 4)); }
          else if (i === 1) { jedna(c => prost(c, X - 1, -3, X + a + 1, 1, d.m, 4)); jedna(c => samorodek(c, X, -h - 3, a, h + 4, d.m2)); }
          else if (i === 2) jedna(c => { for (const [u, y] of piksele(kolo(X + a / 2, 0, a / 2 + 0.5, 9, h * 0.85))) if (y <= 0) c.set(klucz(u, y), [kam, y < -h * 0.6 ? 0 : y < -h * 0.35 ? 1 : u < X + a * 0.6 ? 2 : 4]); });
          else if (i === 3) jedna(c => prost(c, X, -Math.round(h * 0.6), X + a, 1, d.m, (u, y) => y === 0 ? 2 : u % 6 === 5 ? 5 : u % 6 === 0 ? 2 : 4));
          else jedna(c => { plaska(c, [[X, 1], [X + 3, -h + 1], [X + a - 3, -h + 1], [X + a, 1]], d.m2, 2); for (const [k, v] of c) { const [u, y] = zKlucza(k); v[1] = y === -h + 1 ? 0 : y > -2 ? 4 : u < X + a / 2 ? 1 : 2; } });
          x += a;
        } else if (d.typ === 'schodki') { // złote schodki: piramidka z klocków
          [[0, 3], [5, 5], [9, 8], [14, h + 2], [20, 8], [25, 5], [29, 3]].forEach(([u, y0], i) => { const hh = Math.min(h + 2, y0), sz = i === 3 ? 7 : 6; jedna(c => prost(c, X + u, -hh, X + u + sz, 1, d.m, (p, y) => y === 0 ? 1 : p === 0 && i < 4 ? 2 : y < hh * 0.5 ? 3 : 4)); }); x += 38 + Math.round(los1 * 8);
        } else {
          const a = { luski: 10, zeby: 8, fale: 16, mur: 11 }[d.typ], w = { luski: [[0, 1], [0, -2], [a * 0.15, -h * 0.75], [a * 0.5, -h], [a * 0.85, -h * 0.75], [a, -2], [a, 1]], zeby: [[0, 1], [a * 0.42, -h], [a * 0.58, -h], [a, 1]], fale: [[0, 1], [0, -h * 0.2], [a * 0.2, -h * 0.75], [a * 0.5, -h], [a * 0.82, -h * 0.82], [a * 0.62, -h * 0.6], [a * 0.7, -h * 0.3], [a, -h * 0.2], [a, 1]], mur: [[0, 1], [0, -h], [a, -h], [a, 1]] }[d.typ];
          jedna(c => { plaska(c, w.map(([u, y]) => [X + u, y]), d.m, 3); for (const [k, v] of c) { const [u, y] = zKlucza(k), p = (u - X) / a, q = -y / h; v[1] = d.typ === 'zeby' ? (p < 0.45 ? (q > 0.5 ? 1 : 2) : 4) : d.typ === 'mur' ? (u === X || !c.has(klucz(u, y - 1)) ? 1 : p > 0.8 ? 4 : 2 + ((u + y * 3) % 7 < 2 ? 1 : 0)) : !c.has(klucz(u, y - 1)) ? 1 : q > 0.5 ? 2 : q > 0.2 ? 3 : 4; } }); x += a + (d.typ === 'mur' ? 7 : 0);
        }
      }
    }

    // 2. listwa
    function listwa(bok) {
      na(bok); const c = P(); let d = 0;
      for (const p of bok === 'boki' ? s.listwa.boki : s.listwa.pasy) { const f = pas(p, los(s.ziarno + p.m + p.wzor)); for (let q = 0; q < p.px; q++) for (let x = d + q + (bok === 'boki' ? 1 : 0); x < pol; x++) c.set(klucz(x, d + q), f(q, pol - 1 - x)); d += p.px; }
      czesc(c);
    }

    // 3. próg: coś niższego od strony środka ramki
    function prog(d, bok) {
      na(bok); const A = zasieg - 4, dl = pol - A, n = d.px;
      if (d.typ === 'listwa') for (const [a, b] of bok === 'boki' ? [[0.1, 0.75]] : [[0.04, 0.34], [0.36, 0.66], [0.7, 0.92]]) jedna(c => { const x0 = Math.round(A + dl * a), x1 = Math.round(A + dl * b); for (let y = 0; y < n; y++) for (let x = x0 + y; x < x1 - y; x++) c.set(klucz(x, G + y), [d.m, y === 0 ? 5 : y === n - 1 ? (n > 3 ? 4 : 3) : y === 1 ? 2 : 3]); });
      else if (d.typ === 'plyty') for (const [a, b] of bok === 'boki' ? [[0.05, 0.62]] : [[0.02, 0.3], [0.52, 0.78]]) jedna(c => { const x0 = Math.round(A + dl * a), x1 = Math.round(A + dl * b); for (let y = 0; y < n; y++) for (let x = x0 + (y > n - 3 ? y - n + 3 : 0); x < x1 - (y > n - 3 ? y - n + 3 : 0); x++) c.set(klucz(x, G + y), [d.m, y === 0 ? 5 : Math.abs((x - x0) % 16 - 8 + (y >> 1)) < 1 ? 5 : y === n - 1 ? 1 : y === 1 ? 3 : 2]); });
      else if (d.typ === 'kolumna' && bok === 'boki') { // pionowa kolumna z podstawą i obręczami
        jedna(c => prost(c, G, G, pol, G + n + 2, d.m, (x, y, a, b) => y === 0 ? 5 : y === 1 ? 1 : y === b - 1 ? 1 : y < b * 0.45 ? 3 : y < b * 0.7 ? 4 : 3));
        jedna(c => prost(c, G, G, G + 9, G + n + 6, d.m2, (x, y, a, b) => x === a - 1 ? 4 : y === b - 1 ? 1 : y > b - 4 ? 2 : 3));
        for (const x of [G + 18, G + 23]) jedna(c => prost(c, x, G, x + 3, G + n + 3, d.m2, (u, y) => u === 0 ? 0 : u === 1 ? 1 : 4));
      } else if (d.typ === 'skrzydla' && bok === 'gora') { // ciemniejsze blachy wychodzące z górnych rogów do środka
        for (const obrot of [0, 1]) jedna(c => { const L = obrot ? 28 : 34, q = P(); prost(q, G - 1, G - 1, G + L, G + n + 5, d.m, (x, y, a, b) => x > a - 3 ? (x === a - 1 ? 3 : 1) : y === b - 1 ? 2 : y === b - 2 ? 3 : x < 7 ? 2 : x === 7 ? 5 : y < b * 0.6 ? 4 : 5); kasowanie(q, [[G + L - 1, G + n + 4], [G + L - 2, G + n + 4], [G + L - 1, G + n + 3]]); for (const [k, v] of q) { const [x, y] = zKlucza(k); c.set(obrot ? klucz(y, x) : k, v); } });
        jedna(c => prost(c, G, G, G + n + 7, G + n + 7, d.m, (x, y, a) => x === a - 1 || y === a - 1 ? 4 : x + y < a ? 1 : 2));
      }
    }

    // 4. opaski co kawałek listwy
    const kam = s.kamien, g0 = G / 2;
    function opaski(d, bok) {
      na(bok); const srodek = s.srodek.find(q => q.gdzie === bok), A = zasieg + 2, B = pol - (srodek ? szerSrodka(srodek, pol) + 4 : bok === 'boki' && s.ozdoby.some(o => o.gdzie === 'boki' && o.strona === 'na' && o.poz < 12) ? 16 : 5), k = B - A;
      const zajmuje = { prosta: 18, skosna: 20, blacha: 44, klamra: 2 * (Math.max(4, g0 - 0.5) * (KSZTALT[kam.szlif]?.a || 1) + (kam.oprawa === 'skrzydelka' ? 11 : 3)) + 8, cwiek: 14 }[d.typ], ile = Math.min(bok === 'boki' ? Math.max(1, Math.round(d.ile * k / (N - zasieg) * 1.3)) : d.ile, Math.floor((k + 6) / zajmuje));
      for (let i = 0; i < ile; i++) {
        const x = Math.round(A + k * (i + 0.5) / ile), z = i % 2 ? -1 : 1, g = G / 2;
        if (d.typ === 'skosna') jedna(c => { plaska(c, [[x - 6 * z - 3, G + 1.5], [x + 5 * z - 3, -2], [x + 5 * z + 4, -2], [x - 6 * z + 4, G + 1.5]], d.m, 1); for (const [k2, v] of c) { const y = (zKlucza(k2)[1] + 2) / (G + 3); v[1] = y < 0.14 ? 4 : y < 0.36 ? 3 : y < 0.52 ? 2 : y < 0.86 ? 1 : 0; } });
        else if (d.typ === 'prosta') { for (const [a, b, m] of [[-5, 0, d.m], [0, 5, d.m2]]) jedna(c => prost(c, x + a, -1, x + b, G + 1, m, (u, y, A2, B2) => y === 0 ? 2 : y === B2 - 1 ? 4 : u === 0 ? 2 : u === 1 ? 0 : u === 2 ? 1 : u === A2 - 1 ? 4 : 2)); }
        else if (d.typ === 'blacha') { jedna(c => { const hh = Math.max(4, Math.round(G * 0.62)); for (let y = 0; y < hh; y++) for (let u = -19 + (y >> 1); u < 19 - (y >> 1); u++) c.set(klucz(x + u, y - 1), [d.m, u === 0 ? 3 : y < hh * 0.3 ? 0 : y < hh * 0.5 ? 1 : y < hh * 0.8 ? 3 : 4]); }); }
        else if (d.typ === 'cwiek') jedna(c => kamien(c, 'kwadrat', x, Math.round(g), Math.min(5, g - 1), Math.min(5, g - 1), d.m)); // metalowa piramidka
        else kladz(c => wOprawie(c, kam.szlif, kam.oprawa, x, g, Math.max(4, g - 0.5), d.m, d.m2));
      }
    }

    // 5. narożnik: kątowniki o stałym profilu: ciemniejszy brzeg, jasny grzbiet od strony środka
    const r = s.naroznik.rozmiar / 26, wlasny = Math.max(0, ...s.rysunki.filter(q => q.miejsca.some(p => p.gdzie === 'naroznik')).map(q => Math.max(q.mapa.length, q.mapa[0].length)));
    const siega = typ => Math.round({ okucie: 34 * r + 5, krysztal: 25 * r + 6, plyta: 27 * r, zlocenie: 18 * r + 14, belki: 13, strzala: 36 * r, kostka: 19 * r + 9, klejnot: 26 * r, rysunek: g0 + wlasny / 2 + 1 }[typ]), zasieg = Math.max(siega(s.naroznik.typ), siega(s.naroznik.dol));
    function kat(m, o, gr, dl, profil, { koniec = 'prosto', szew = true, r: ciete = 0, cap = 0 } = {}) {
      dl = Math.round(dl);
      jedna(c => {
        for (let v = 0; v < dl; v++) for (let u = 0; u < dl; u++) {
          const poz = v < gr && u >= v; if (!poz && !(u < gr && v > u)) continue;
          const d = poz ? v : u, t = poz ? u : v, lim = koniec === 'skos' ? dl - d : koniec === 'skosW' ? dl - (gr - 1 - d) : koniec === 'strzala' ? dl - Math.round(Math.abs(d - (gr - 1) / 2)) : dl;
          if (t >= lim || u + v < ciete) continue;
          let q = profil[Math.min(profil.length - 1, Math.floor(d / gr * profil.length))]; if (!poz && d < gr * 0.5) q = ciemniej(q); // pion odrobinę ciemniejszy
          if (szew && u === v && d > 0) q = jasniej(q);
          if (cap && t >= lim - cap) q = t === lim - cap ? 1 : 0;
          c.set(klucz(o + u, o + v), [m, q]);
        }
      });
    }
    function korona(d) { // kolce, liście albo płomienie wystające zza narożnika, po równo na obu ramionach
      na('rog'); const r = d.rozmiar / 26, K = [[7, -1, 0, -17, 10], [17, -1, 17, -9, 8], [26, -1, 35, -14, 11]].map(q => q.map(v => v * r));
      if (czas !== null && d.korona !== 'kolce') rusz = (x, y) => { const h = Math.max(0, -Math.min(x, y)), o = Math.round(Math.min(1, h / 7) * 1.4 * fala(-h / 12, d.korona === 'plomienie' ? 2 : 1)); return y < x ? [o, 0] : [0, o]; };
      for (const [x0, y0, x1, y1, sz] of K) for (const t of [0, 1]) { const A = t ? [y0, x0] : [x0, y0], B = t ? [y1, x1] : [x1, y1], skret = (x1 > x0 ? 1 : -1) * (t ? -1 : 1);
        if (d.korona === 'liscie') jedna(c => listek(c, A, Math.atan2(B[0] - A[0], A[1] - B[1]), Math.hypot(B[0] - A[0], B[1] - A[1]) * 0.95, sz * 1.15, d.m3));
        else { jedna(c => ostrze(c, A, B, sz * 0.82, d.m3, d.korona === 'plomienie' ? 2.6 * skret : 0.8 * skret)); if (d.korona === 'plomienie') jedna(c => ostrze(c, A, [A[0] + (B[0] - A[0]) * 0.62, A[1] + (B[1] - A[1]) * 0.62], sz * 0.55, d.m2, 1.4 * skret), 4); } }
      rusz = null;
    }
    const ZLOTY = [3, 3, 2, 2, 2, 1, 0, 0, 1, 3];
    function naroznik(d, nr) {
      const kamienny = kam.szlif !== 'brak', nit = (...P) => jedna(c => { for (const [x, y] of P) { prost(c, x, y, x + 2, y + 2, d.m, (i, j) => i + j === 0 ? 0 : i + j === 1 ? 2 : 5); } }, 5);
      na('rog', nr); const g8 = Math.min(9, Math.max(7, G - 1));
      const dwa = f => { jedna(c => f(c, (x, y) => [x, y])); jedna(c => f(c, (x, y) => [y, x])); }; // ten sam kawałek na obu ramionach
      const ramka = (x0, y0, x1, y1, m, f) => dwa((c, T) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) c.set(klucz(...T(x, y)), [m, f(x - x0, y - y0, x1 - x0, y1 - y0)]); });
      const obrecz = (x0, sz, m) => ramka(x0, -1, x0 + sz, G + 1, m, (u, y, A, B) => y === 0 ? 2 : y === B - 1 ? 4 : u === 0 ? 2 : u === 1 ? 0 : u === A - 1 ? 4 : u === 2 ? 1 : 2);
      if (d.typ === 'okucie') {
        kat(d.m, 3, G - 1, 36 * r, [4, 3, 3, 4, 4, 3, 3, 2], { cap: 3 }); // dolne, ciemniejsze ramię
        kat(d.m, G + 1, 6, 12, [3, 2, 1, 2], {});
        kat(d.m, -3, 10, 27 * r, ZLOTY);
        if (!kamienny) nit([1, 1], [18, 1], [1, 18]); else jedna(c => bryla(c, [[6, 9], [9, 6], [17, 12], [17, 15], [15, 17], [12, 17]], d.m2, { b: 2, t: 1 }));
      } else if (d.typ === 'krysztal') { // surowa bryła z równymi ścianami, osadzona na obręczach
        const z = 25 * r, Z = p => p.map(([a, b]) => [a < 0 ? a : a * z, b < 0 ? b : b * z]);
        ramka(Math.round(z) - 3, -1, Math.round(z) + 6, G + 1, d.m2, (u, y, A, B) => y === 0 ? 1 : y === B - 1 ? 4 : u === A - 1 ? 4 : y === 1 ? 2 : 3);
        jedna(c => kamien(c, Z([[-6, -6], [0.52, -5], [0.97, 0.16], [0.9, 0.55], [0.62, 0.92], [0.2, 0.97], [-5, 0.52]]), 0, 0, 1, 1, d.m));
        jedna(c => { const S = Z([[0.2, 0.14], [0.54, 0.2], [0.52, 0.58], [0.22, 0.52]]), j = SW[1] < 0; plaska(c, S, d.m, 1); plaska(c, j ? [S[0], S[1], S[3]] : [S[3], S[2], S[0]], d.m, 0); }, -1);
      } else if (d.typ === 'plyta') {
        ramka(G - 1, G, Math.round(26 * r), G + 5, d.m, (x, y, A) => x > A - 8 ? (x % 4 < 2 ? 4 : 3) : y === 0 ? 3 : y < 3 ? 1 : 2);
        kat(d.m, -2, g8, 27 * r, [2, 1, 0, 0, 1, 2, 2, 3], { koniec: 'skos', r: 4, szew: false });
        if (!kamienny) nit([2, 2]); else kladz(c => wOprawie(c, OKRAGLE.includes(kam.szlif) ? kam.szlif : 'kwadrat', 'cienka', g8 / 2 - 1, g8 / 2 - 1, g8 / 2 - 0.5, d.m, d.m2, g8 / 2 - 0.5));
      } else if (d.typ === 'zlocenie') {
        const a = Math.round(15 * r); ramka(a, -1, a + 15, G - 1, d.m2, (x, y, A, B) => y === 0 ? 2 : y < B * 0.45 ? (x > 2 && x < A - 3 ? 0 : 1) : y < B * 0.75 ? 2 : 4);
        obrecz(a + 14, 5, d.m); kat(d.m, -3, g8, 19 * r, [1, 0, 3, 3, 1, 0, 2, 4], { koniec: 'skos', szew: true });
      } else if (d.typ === 'belki') {
        for (const bok of ['boki', nr ? 'dol' : 'gora']) { na(bok, bok === 'boki' ? nr : 0); jedna(c => prost(c, -7, 0, 9, G, s.listwa.pasy[0].m, (x, y, A, B) => y === 0 ? 4 : y === B - 1 ? 1 : 3)); }
        na('rog', nr); const boks = (x0, x1, y0, y1) => ramka(x0, y0, x1, y1, d.m, (x, y, A, B) => { const q = Math.min(x, y, A - 1 - x, B - 1 - y); return q === 0 ? (y === 0 || x === 0 ? 2 : 3) : q === 1 ? 0 : q === 2 ? 1 : 2; });
        boks(G - 4, G + 3, -1, G + 1); boks(-9, 0, -1, G);
        jedna(c => bryla(c, [[0, 0], [G, 0], [G, G], [0, G]], s.listwa.pasy[0].m, { b: 1, t: 3 })); if (!kamienny) nit([Math.round(g0) - 1, Math.round(g0) - 1]); else jedna(c => kamien(c, 'kwadrat', G / 2, G / 2, Math.max(3, G / 2 - 2), Math.max(3, G / 2 - 2), d.m2));
      } else if (d.typ === 'strzala') {
        kat(d.m, -2, 9, 38 * r, [3, 2, 1, 2, 3, 2, 1], { koniec: 'strzala' });
        jedna(c => { const k = Math.round(13 * r); for (let y = 0; y < k; y++) for (let x = 0; x + y < k; x++) c.set(klucz(G - 2 + x, G - 2 + y), [d.m2, x + y > k - 3 ? (SW[1] < 0 ? 4 : 1) : x + y > k - 5 ? 2 : 3]); });
        kat(d.m, -3, 10, 30 * r, [2, 4, 2, 3, 2, 2, 3, 2, 1, 1], { koniec: 'strzala' });
      } else if (d.typ === 'kostka') {
        const k = Math.round(17 * r); obrecz(k - 1, 4, d.m); obrecz(k + 3, 4, d.m2);
        jedna(c => prost(c, -4, -4, k, k, d.m, (x, y, A) => { const q = Math.min(x, y, A - 1 - x, A - 1 - y), j = Math.min(x, y) === q; return q === 0 ? (j ? 2 : 4) : q === 1 ? (j ? 1 : 3) : q === 2 ? (j ? 0 : 1) : 3; }));
        jedna(c => prost(c, 0, 0, k - 4, k - 4, d.m2, (x, y) => y === 0 || x === 0 ? 5 : 4)); if (!kamienny) nit([-2, -2], [k - 4, -2], [-2, k - 4], [k - 4, k - 4]); else jedna(c => kamien(c, OKRAGLE.includes(kam.szlif) ? kam.szlif : 'romb', (k - 4) / 2, (k - 4) / 2, (k - 4) / 2 - 2.5, (k - 4) / 2 - 2.5, d.m));
      } else {
        kat(d.m, -2, g8, 28 * r, [3, 2, 1, 1, 2, 3, 2, 1], { koniec: 'skosW' }); const c0 = g8 / 2 - 1;
        kladz(c => wOprawie(c, OKRAGLE.includes(kam.szlif) ? kam.szlif : 'okragly', 'gladka', c0, c0, 6.4, d.m, d.m2, 6.4));
      }
    }

    // 6. środek boku
    function szerSrodka(d, pol2) { return Math.min(pol2 - zasieg - 4, { tabliczka: d.szer / 2, szyld: d.szer / 2, klejnot: 34, medal: 38, tarcza: 13, grot: 26 }[d.typ]); }
    function srodek(d) {
      na(d.gdzie); const x = pol, w = Math.round(szerSrodka(d, pol)), g = G / 2, waski = w < 30; // rysujemy lewą połowę, druga powstaje z odbicia
      if (d.typ === 'tabliczka' || d.typ === 'szyld') {
        const y0 = -4, y1 = G + 4;
        if (w > 34) jedna(c => { for (let y = 0; y < 5; y++) for (let u = x - 17 + (4 - y); u < x; u++) c.set(klucz(u, y0 - 5 + y), [d.m, y === 0 ? 1 : y < 3 ? 2 : 3]); });
        jedna(c => { prost(c, x - w, y0, x, y1, d.m, (u, y, A, B) => { const q = Math.min(u, y, B - 1 - y); return q === 0 ? (y === 0 ? 1 : u === 0 ? 2 : 4) : q === 1 ? 0 : q === 2 ? (y === 2 ? 1 : 3) : 3; }); kasowanie(c, [[x - w, y0], [x - w, y1 - 1], [x - w + 1, y0], [x - w, y0 + 1], [x - w + 1, y1 - 1], [x - w, y1 - 2]]); });
        const e = d.typ === 'szyld' ? 13 : 4;
        jedna(c => { prost(c, x - w + e, y0 + 4, x, y1 - 4, d.m2, (u, y, A, B) => (y === 0 ? 3 : y === B - 1 ? 5 : u === 0 ? 5 : 4) + (e > 4 ? 1 : 0)); kasowanie(c, [[x - w + e, y0 + 4], [x - w + e, y1 - 5]]); });
        if (e > 4) jedna(c => { const k = Math.min(7, y1 - y0 - 8), X = x - w + 4, Y = Math.round((y0 + y1 - k) / 2); prost(c, X, Y, X + k, Y + k, d.m2, (u, y) => { const q = Math.min(u, y, k - 1 - u, k - 1 - y); return q === 0 ? 5 : q === 1 ? 1 : 0; }); });
      } else if (d.typ === 'klejnot') { // spokojna płytka ze skrzydłami i jeden porządny kamień
        const szl = kam.szlif === 'lza' ? 'romb' : kam.szlif, b = szl === 'romb' ? g + 4 : g + 2, A = Math.min(b * KSZTALT[szl].a, w - 8), s1 = A * (szl === 'romb' ? 1.2 : 1) + 3;
        jedna(c => { const k = Math.min(w, s1 + 14); bryla(c, [[x - k, g], [x - k + 7, -1], [x + k - 7, -1], [x + k, g], [x + k - 7, G + 1], [x - k + 7, G + 1]], d.m, { b: 2, t: 4 }); });
        kladz(c => wOprawie(c, szl, kam.oprawa === 'skrzydelka' ? 'gladka' : kam.oprawa, x, g, b, d.m, d.m2, A));
      } else if (d.typ === 'medal') {
        if (!waski) { jedna(c => prost(c, x - w, -3, x, G, d.m, (u, y, A, B) => y === 0 ? 2 : y === B - 1 ? 3 : 5)); jedna(c => prost(c, x - w + 10, 0, x - 8, Math.max(4, G - 4), d.m2, (u, y) => y === 0 ? 5 : y === 1 ? 3 : 4)); jedna(c => { for (let y = -4; y < G + 1; y++) for (let u = 0; u < 5; u++) c.set(klucz(x - w + u + Math.max(0, -y - 1), y), [d.m, u === 0 ? 2 : u < 3 ? 0 : 2]); }); }
        kladz(c => wOprawie(c, OKRAGLE.includes(kam.szlif) ? kam.szlif : 'okragly', 'gladka', x, g, g + 2, d.m, d.m2));
      } else if (d.typ === 'tarcza') {
        const k = g + 6, O = z2 => [[-0.82, -0.95], [0, -1.1], [0.82, -0.95], [0.84, 0.1], [0.5, 0.7], [0, 1.1], [-0.5, 0.7], [-0.84, 0.1]].map(([a, b]) => [x + a * k * z2, g + b * k * z2]);
        jedna(c => bryla(c, O(1), d.m, { b: 1.2, blysk: false })); jedna(c => bryla(c, O(0.62), d.m2, { b: 1.5 }));
      } else for (const [z2, m, p] of [[1, d.m, [2, 3, 3, 4, 4]], [0.62, d.m2, [0, 1, 2, 3, 3]]]) jedna(c => { const k = (G + 12) * z2; for (let u = 0; u < k * 1.35; u++) for (let j = 0; j < 5; j++) { const y = Math.round(-6 * z2 + u * 0.74 + (z2 < 1 ? 5 : 0)) + j; if (y < G + (z2 < 1 ? 1 : 3)) c.set(klucz(x - 1 - u, y), [m, p[j]]); } });
    }

    // sąsiednie rzeczy ruszają się z przesunięciem, żeby ramka nie falowała jak jeden kawałek
    const fala = (faza, ile = 1) => Math.sin(2 * Math.PI * (czas * ile + faza));
    function ruchOzdoby(d, y0) {
      if (czas === null || d.strona === 'na' || d.poz < 3 && !['plomien', ...UNOSI].includes(d.typ)) return null; // na środku boku odbicie ściskałoby liść zamiast nim kołysać
      const f = d.poz / 37;
      if (UNOSI.includes(d.typ)) return () => [0, Math.round(1.3 * fala(f))];
      if (!FALUJE.includes(d.typ)) return null;
      const ogien = d.typ === 'plomien'; // przy listwie stoi, im dalej od niej, tym mocniej faluje
      return (x, y) => { const h = Math.abs(y - y0); return [Math.round(Math.min(1, h / 7) * (ogien ? 1.5 : 1.3) * fala(f - h / (ogien ? 11 : 26), ogien ? 2 : 1)), 0]; };
    }
    // wiszące i rosnące rysunki się kołyszą, latające unoszą, żywe podskakują; gdy projekt tego nie mówi, kołysze się tylko to, co wisi pod ramką
    function ruchRysunku(ruch, q, y0, h) {
      if (czas === null || q.gdzie === 'naroznik') return null;
      const jak = ruch || (q.gdzie === 'dol' && q.strona === 'zewn' ? 'kolysze' : 'brak'), f = q.poz / 61;
      if (jak === 'unosi') return () => [0, Math.round(1.4 * fala(f))];
      if (jak === 'podskakuje') { const t = (czas * 2 + f) % 1, gora = t < 0.5 ? Math.round(3 * Math.sin(t * 2 * Math.PI)) : 0; return () => [0, -gora]; }
      if (jak === 'kolysze') { const odGory = q.gdzie === 'dol' && q.strona === 'zewn' || q.gdzie === 'gora' && q.strona === 'wewn'; return (x, y) => [Math.round(2 * fala(f) * Math.min(1, Math.max(0, odGory ? y - y0 : y0 + h - y) / h)), 0]; }
      return null;
    }

    // ozdoby: poz 0 = środek boku, 100 = narożnik
    const ozdoba = d => {
      na(d.gdzie); const x = d.poz < 3 ? pol : Math.round(pol - pol * d.poz / 100), y = d.strona === 'wewn' ? G : d.strona === 'na' ? Math.round(G / 2) : 0, z2 = d.strona === 'wewn' ? -1 : 1;
      const T = pts => pts.map(([u, v]) => [x + u, y - v * z2]); T.n = (u, v) => [u, -v * z2]; prosto = d.poz < 3; rusz = ruchOzdoby(d, y); kladz(c => OZDOBA[d.typ](c, T, d.rozmiar, d.m, d.m2, d.skos)); prosto = false; rusz = null;
    };
    // od spodu: podkład i ozdoby za listwą, potem listwa, opaski, narożniki, środki
    if (s.podklad.typ !== 'brak') for (const b of { wszedzie: BOKI, gora: ['gora'], dol: ['dol'], 'gora-dol': ['gora', 'dol'], boki: ['boki'] }[s.podklad.gdzie]) podklad(s.podklad, b);
    if (s.naroznik.korona !== 'brak') korona(s.naroznik);
    s.ozdoby.filter(d => d.strona !== 'na').forEach(ozdoba);
    for (const b of ['boki', 'gora', 'dol']) listwa(b);
    if (s.prog) for (const b of BOKI) prog(s.prog, b);
    if (s.opaski.typ !== 'brak') for (const b of BOKI) opaski(s.opaski, b);
    naroznik(s.naroznik, 0); naroznik({ ...s.naroznik, typ: s.naroznik.dol }, 1);
    prosto = true; s.srodek.forEach(srodek); prosto = false;
    s.ozdoby.filter(d => d.strona === 'na').forEach(ozdoba);
    // rysunki leżą zawsze górą do góry; środkowe rysujemy po odbiciu, bo mogą być niesymetryczne
    const potem = []; na('ekran');
    for (const { mapa: M1, ruch, miejsca } of s.rysunki) for (const q0 of miejsca) {
      const d = { ...q0, mapa: M1 }, h = d.mapa.length, sz = d.mapa[0].length, osadz = (cx, cy) => c => { const y0 = Math.round(cy - h / 2); rusz = ruchRysunku(ruch, d, y0, h); rysunek(c, d.mapa, Math.round(cx - sz / 2), y0); };
      if (d.gdzie === 'naroznik') { const q = s.naroznik.typ === 'kostka' ? 6 : G / 2; jedna(osadz(M + q, M + q), 7); jedna(osadz(M + q, Y1 - q), 7); rusz = null; continue; }
      const bok = d.gdzie === 'boki', wym = bok ? sz : h, v = d.strona === 'na' ? G / 2 : d.strona === 'wewn' ? G + wym / 2 - 2 : 3 - wym / 2, p = (bok ? NB : N) * d.poz / 100;
      if (bok) { for (const y of d.poz < 3 ? [H / 2] : [H / 2 - p, H / 2 + p]) jedna(osadz(M + v, y), 7); rusz = null; continue; }
      const y = d.gdzie === 'gora' ? M + v : Y1 - v; if (d.poz < 3) potem.push(osadz(W / 2, y)); else jedna(osadz(W / 2 - p, y), 7);
      rusz = null;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) px[y * W + W - 1 - x] = px[y * W + x];
    potem.forEach(f => jedna(f, 7)); rusz = null;
    // na końcu jeden ciemny obrys dookoła całości
    const obrys = []; px.forEach((p, i) => { if (p) return; const x = i % W, o = (x > 0 && px[i - 1]) || (x < W - 1 && px[i + 1]) || px[i - W] || px[i + W]; if (o) obrys.push([i, [o[0], 7]]); });
    for (const [i, v] of obrys) px[i] = v;
    return { W, H, px, spec: s };
  }

  // ---------- poprawianie projektu: nieznane nazwy i zbyt duże liczby zamieniamy na bezpieczne ----------
  const z = (v, lista, d) => lista.includes(v) ? v : d;
  const licz = (v, a, b, d) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(b, Math.max(a, +v)) : d;
  const tab = (v, ile) => Array.isArray(v) ? v.slice(0, ile) : [];
  function popraw(w) {
    w = w && typeof w === 'object' ? w : {};
    const mat = tab(w.materialy, 6).filter(m => /^#[0-9a-f]{6}$/i.test(m?.kolor)).map((m, i) => ({ id: /^[a-f]$/.test(m.id) ? m.id : 'abcdef'[i], kolor: m.kolor.toLowerCase(), rodzaj: z(m.rodzaj, RODZAJE, 'metal') }));
    for (let i = mat.length; i--;) if (mat.findIndex(m => m.id === mat[i].id) < i) mat.splice(i, 1);
    if (!mat.length) mat.push({ id: 'a', kolor: '#e8a020', rodzaj: 'metal' });
    const M = (v, d = 0) => mat.some(m => m.id === v) ? v : mat[Math.min(d, mat.length - 1)].id;
    const pasek = p => ({ m: M(p?.m), m2: M(p?.m2, 1), px: Math.round(licz(p?.px, 1, 13, 6)), relief: z(p?.relief, RELIEFY, 'walec'), wzor: z(p?.wzor, WZORY, 'gladki') }), pasy = tab(w.listwa?.pasy, 3).map(pasek);
    if (!pasy.length) pasy.push({ m: mat[0].id, m2: M('b', 1), px: 9, relief: 'walec', wzor: 'gladki' });
    while (pasy.reduce((a, p) => a + p.px, 0) > 15) { const g = pasy.reduce((a, p) => p.px > a.px ? p : a); g.px--; }
    while (pasy.reduce((a, p) => a + p.px, 0) < 7) pasy[0].px++;
    // boki mogą mieć inną listwę, ale tej samej grubości, bo rogi muszą się zejść
    const suma = t => t.reduce((a, p) => a + p.px, 0), boki = tab(w.listwa?.boki, 3).map(pasek);
    if (!boki.length) boki.push(...pasy.map(p => ({ ...p })));
    while (suma(boki) > suma(pasy)) boki.reduce((a, p) => p.px > a.px ? p : a).px--;
    boki.reduce((a, p) => p.px > a.px ? p : a).px += suma(pasy) - suma(boki);
    const n = w.naroznik || {}, o = w.opaski || {}, d = w.podklad || {}, rysunki = tab(w.rysunki, 5).map(s => ({ mapa: mapa(s?.mapa, mat), ruch: z(s?.ruch, RUCHY_RYSUNKU, ''), miejsca: tab(s?.miejsca, 4).map(q => ({ gdzie: z(q?.gdzie, [...BOKI, 'naroznik'], 'gora'), strona: z(q?.strona, ['zewn', 'wewn', 'na'], 'na'), poz: licz(q?.poz, 0, 100, 0) })) })).filter(s => s.mapa.length && s.miejsca.length);
    const szlif = z(w.kamien?.szlif, SZLIFY, 'brak'), bez = szlif === 'brak'; // bez kamieni wszystko, co je trzyma, zamienia się w zwykły metal
    const rog = (t, d) => { const x = z(t, NAROZNIKI, d); if (bez && x === 'klejnot') return 'okucie'; return x === 'rysunek' && !rysunki.some(s => s.miejsca.some(q => q.gdzie === 'naroznik')) ? 'plyta' : x; };
    return { // ziarno trzyma ten sam układ desek i pęknięć, nawet po zmianie nazwy
      nazwa: String(w.nazwa || 'Ramka').slice(0, 40), ziarno: String(w.ziarno || w.nazwa || 'Ramka').slice(0, 40), pomysl: String(w.pomysl || '').slice(0, 300), materialy: mat, listwa: { pasy, boki },
      podklad: { typ: z(d.typ, PODKLADY, 'brak'), m: M(d.m, 1), m2: M(d.m2, 0), wys: Math.round(licz(d.wys, 3, 10, 6)), gdzie: z(d.gdzie, ['wszedzie', 'gora', 'dol', 'gora-dol', 'boki'], 'wszedzie') },
      prog: w.prog && z(w.prog.typ, PROGI, 'brak') !== 'brak' ? { typ: w.prog.typ, m: M(w.prog.m, 1), m2: M(w.prog.m2, 0), px: Math.round(licz(w.prog.px, 2, 7, 4)) } : null,
      opaski: { typ: bez && o.typ === 'klamra' ? 'prosta' : z(o.typ, OPASKI, 'brak'), m: M(o.m), m2: M(o.m2, 1), ile: Math.round(licz(o.ile, 1, 6, 3)) },
      kamien: { szlif: szlif, oprawa: z(w.kamien?.oprawa, OPRAWY, 'gladka') },
      naroznik: { typ: rog(n.typ, 'okucie'), dol: rog(n.dol, rog(n.typ, 'okucie')), m: M(n.m), m2: M(n.m2, 1), rozmiar: licz(n.rozmiar, 20, 32, 26), korona: z(n.korona, KORONY, 'brak'), m3: M(n.m3, 0) },
      srodek: tab(w.srodek, 3).filter(s => SRODKI.includes(s?.typ) && !(bez && ['klejnot', 'medal'].includes(s.typ)) && !rysunki.some(p => p.miejsca.some(q => q.gdzie === s.gdzie && q.strona === 'na' && q.poz < 3))).map(s => ({ typ: s.typ, gdzie: z(s.gdzie, BOKI, 'gora'), m: M(s.m), m2: M(s.m2, 1), szer: licz(s.szer, 24, 130, 80) })),
      ozdoby: tab(w.ozdoby, 20).filter(s => OZDOBY.includes(s?.typ)).map(s => ({ typ: s.typ, gdzie: z(s.gdzie, BOKI, 'gora'), strona: z(s.strona, ['zewn', 'wewn', 'na'], 'zewn'), poz: licz(s.poz, 0, 100, 50), m: M(s.m), m2: M(s.m2, 1), rozmiar: licz(s.rozmiar, 6, 23, 14), skos: licz(s.skos, -1, 1, 0) })),
      rysunki,
    };
  }
  // odpowiedź AI: JSON, czasem z blokiem kodu albo zdaniem dookoła
  // przy poprawce ma tylko zmienione pola, reszta zostaje ze starej ramki; materiał, którego AI nie odesłało, też zostaje
  function zTekstu(t, stara) {
    const w = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)), nowe = Array.isArray(w?.materialy) ? w.materialy : null;
    const materialy = stara && nowe ? [...nowe, ...stara.materialy.filter(m => !nowe.some(n => n?.id === m.id))].sort((a, b) => String(a?.id).localeCompare(String(b?.id))) : w.materialy;
    return popraw({ ...stara, ...w, materialy, ziarno: stara?.ziarno });
  }
  // mapa rysunku: najwyżej 32×24, tylko znane litery, bez pustych brzegów
  function mapa(v, mat) {
    const id = mat.map(m => m.id).join(''); let m = tab(v, 24).map(r => [...String(r)].slice(0, 32).map(c => c === '#' || c === '*' || id.includes(c) ? c : '.').join(''));
    const w = Math.max(0, ...m.map(r => r.length)); m = m.map(r => r.padStart((w + r.length) >> 1, '.').padEnd(w, '.')); // AI czasem myli długość wiersza: krótszy ląduje na środku
    while (m.length && /^\.*$/.test(m[0])) m.shift(); while (m.length && /^\.*$/.test(m[m.length - 1])) m.pop();
    while (m.length && m[0].length && m.every(r => r[0] === '.')) m = m.map(r => r.slice(1)); while (m.length && m[0].length && m.every(r => r.endsWith('.'))) m = m.map(r => r.slice(0, -1));
    return m.length > 3 ? m : [];
  }

  // o ile tonów jaśniej: smuga idzie po skosie przez całą ramkę (blysk) albo cztery światła biegną po obwodzie (obieg)
  const SWIATLO = {
    blysk: (x, y, W, H, t) => { const d = x + y - (t * 1.6 * (W + H + 34) - 34); return d >= 6 && d < 28 ? 2 : d >= 0 && d < 34 ? 1 : 0; },
    obieg: (x, y, W, H, t) => {
      const L = 2 * (W + H), [bok, ile] = [y, W - 1 - x, H - 1 - y, x].reduce((a, v, i) => v < a[1] ? [i, v] : a, [0, Infinity]);
      if (ile > 60) return 0;
      const s = [x, W + y, W + H + W - x, 2 * W + H + H - y][bok], d = (((t * L / 4 - s) % (L / 4)) + L / 4) % (L / 4); // za światłem ciągnie się krótki ogon
      return d < 12 ? 2 : d < 44 ? 1 : 0;
    },
    ruch: (x, y, W, H, t) => Math.min(1, SWIATLO.blysk(x, y, W, H, t)),
  };

  // projekt → piksele RGBA w prawdziwym rozmiarze; ruch i czas (0–1) to jedna klatka animacji
  function piksel(spec, format, ruch, czas = 0) {
    const { W, H, px, spec: s } = zbuduj(spec, format, ruch === 'ruch' ? czas : null), K = Object.fromEntries(s.materialy.map(m => [m.id, rampa(m.kolor, m.rodzaj)])), out = new Uint8ClampedArray(W * H * 4);
    K['#'] = ['#ffffff'];
    const swiatlo = SWIATLO[ruch], teczowa = ruch === 'tecza' && s.materialy.some(m => kolorowy(h(m.kolor)));
    px.forEach((p, i) => {
      if (!p) return;
      const x = i % W, y = Math.floor(i / W), ton = swiatlo && p[1] < 6 ? Math.max(0, p[1] - swiatlo(x, y, W, H, czas)) : p[1];
      let k = h(K[p[0]][ton] || '#ffffff');
      if (ruch === 'tecza' && (!teczowa || kolorowy(k))) k = teczowy(k, Math.round((x + y) * 24 / (W + H)) * 15 - czas * 360);
      out.set([...k, 255], i * 4);
    });
    return { W, H, dane: out };
  }

  // animacja całej ramki: klatki jedna pod drugą; bez ruchu albo z nieznanym jest jedna klatka
  function film(spec, format, ruch) {
    const klatek = RUCHY.includes(ruch) ? KLATEK : 1, klatki = Array.from({ length: klatek }, (_, i) => piksel(spec, format, klatek > 1 ? ruch : null, i / KLATEK));
    const { W, H, dane } = klatki[0], data = new Uint8ClampedArray(dane.length * klatek);
    klatki.forEach((k, i) => data.set(k.dane, i * dane.length));
    return { data, W, H, klatek };
  }
  return { FORMATY, RODZAJE, WZORY, RELIEFY, PODKLADY, PROGI, KORONY, OPASKI, NAROZNIKI, SZLIFY, OPRAWY, SRODKI, OZDOBY, BOKI, RUCHY, RUCHY_RYSUNKU, rampa, popraw, zTekstu, piksel, film };
})();
module.exports = PixelRamka;

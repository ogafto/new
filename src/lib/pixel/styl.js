// Tylko na serwerze: przeglądarka dostaje gotowy obrazek, żeby nikt nie skopiował silnika ze strony.
// Silnik stylu ikon: mapa materiałów 16×16 → ikona pixel art.
// AI (albo człowiek) rysuje tylko kształt i materiały; obrys, światło i cienie nakłada zawsze ten sam kod.
const PixelStyl = (() => {
  // rampa: błysk, jasny, baza, cień, głęboki cień, obrys, otwór; cienie idą w nasycony, cieplejszy albo chłodniejszy odcień, nie w szary
  const MATERIALY = {
    w: ['bialy', '#ffffff', '#f2faff', '#c9ebff', '#8fd2fb', '#57a8ea', '#12408f', '#0c2358'],
    k: ['kosc', '#ffffff', '#fdf8ea', '#ece2cc', '#cbb896', '#9c8462', '#463229', '#2c1d1b'],
    r: ['czerwony', '#ff9a86', '#ff4a33', '#e01b1b', '#ab0710', '#7c030f', '#560008', '#350008'],
    o: ['pomaranczowy', '#ffd98a', '#ffa632', '#fb7a00', '#cf5200', '#973400', '#571d00', '#361000'],
    y: ['zloty', '#fffcb8', '#ffe732', '#ffc800', '#f5920a', '#cf6200', '#6e2d00', '#431900'],
    g: ['zielony', '#c4f97c', '#58e826', '#1fbf2e', '#0a9128', '#05602a', '#003a18', '#00240f'],
    b: ['niebieski', '#c4ffff', '#62f0ff', '#0fc6f7', '#0090e6', '#0062b8', '#002f6b', '#001c45'],
    p: ['fioletowy', '#f0c4ff', '#c274ff', '#963cf0', '#6a1fc0', '#471290', '#28064f', '#180433'],
    m: ['rozowy', '#ffd8f2', '#ff8cdb', '#f64cb6', '#c82490', '#921468', '#52083c', '#330426'],
    n: ['brazowy', '#ffc878', '#e28f3e', '#c46a2a', '#9c4a22', '#73321a', '#45190c', '#2a0e07'],
    c: ['skora', '#ffe6c8', '#ffcf9f', '#f5ab74', '#d17c4c', '#a35634', '#5c2a1a', '#38170f'],
    s: ['metal', '#ffffff', '#dde6f3', '#a9b7d0', '#74859f', '#4e5b7a', '#232a49', '#151930'],
    d: ['ciemny', '#8488ac', '#565a80', '#3a3d5e', '#272944', '#1a1b30', '#0a0a16', '#06060d'],
  };
  // płaskie piksele bez cieniowania: świecące punkty i otwór (oczodół, szpara), który bierze najciemniejszy odcień materiału obok
  const PLASKIE = { '#': null, '*': '#ffffff', 1: '#ff3b3b', 2: '#fff35a', 3: '#7ffcff', 4: '#7dff6a' };
  const N = 16, ZNAKI = new Set(['.', ...Object.keys(MATERIALY), ...Object.keys(PLASKIE)]);

  // mieszanka stylów: wspólne światło i kolory, różne wykończenie
  const STYLE = [
    {},
    { krawedz: true }, // jasna linia od strony światła
    { odcienie: true }, // dwa razy więcej tonów
    { polysk: true }, // ukośny błysk
    { obrys: true }, // obrys jaśniejszy od strony światła
    { krawedz: true, odcienie: true, obrys: true },
  ];
  // styl wynika z kształtu, więc ta sama ikona wszędzie wygląda tak samo
  const styl = m => ([...m.join('')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) >>> 16) % STYLE.length;

  const odSwiatla = (x, y) => x + y < 14; // lewa górna część pola; dalej jasna krawędź i obrys robiłyby łaty

  const mieszaj = (a, b, ile) => '#' + [1, 3, 5].map(i => { const [p, q] = [a, b].map(h => parseInt(h.slice(i, i + 2), 16)); return Math.round(p + (q - p) * ile).toString(16).padStart(2, '0'); }).join('');
  const ton = (r, o) => o % 1 ? mieszaj(r[1 + Math.floor(o)], r[1 + Math.ceil(o)], 0.5) : r[1 + o];

  const pusty = (m, x, y) => x < 0 || y < 0 || x >= N || y >= N || m[y][x] === '.';

  const BOKI = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const najwiecej = t => { const n = {}; for (const v of t) n[v] = (n[v] || 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1])[0]; };
  // materiał, którego jest najwięcej przy bokach piksela
  const obok = (w, x, y) => najwiecej(BOKI.map(([a, b]) => w[y + b]?.[x + a]).filter(c => c in MATERIALY))?.[0];

  // oczy i punkty liczą się do światła jak materiał, na którym leżą, inaczej robią dookoła siebie plamy
  function bezDetali(m) {
    let w = m.map(r => [...r]);
    for (let i = 0; i < N / 2; i++) w = w.map((r, y) => r.map((c, x) => c in PLASKIE ? obok(w, x, y) || c : c));
    return w;
  }

  // światło z lewej góry: położenie w plamie materiału, wygładzone między sąsiadami, wybiera odcień (0 błysk … 4 głęboki cień)
  function odcienie(w, s) {
    const z = (x, y) => w[y]?.[x] ?? '.', ten = (x, y, a, b) => z(x + a, y + b) === z(x, y), pusto = (x, y) => z(x, y) === '.';
    const bieg = (x, y, a, b) => { let n = 0; while (z(x + a * (n + 1), y + b * (n + 1)) === z(x, y)) n++; return n; };
    const kazdy = (t, f) => t.map((r, y) => r.map((v, x) => pusto(x, y) ? null : f(v, x, y)));
    let t = kazdy(w, (_, x, y) => {
      const l = bieg(x, y, -1, 0), p = bieg(x, y, 1, 0), g = bieg(x, y, 0, -1), d = bieg(x, y, 0, 1);
      return 0.45 * (l + 0.5) / (l + p + 1) + 0.55 * (g + 0.5) / (g + d + 1);
    });
    for (let i = 0; i < (s.odcienie ? 3 : 2); i++) t = kazdy(t, (v, x, y) => {
      let suma = v * 2, n = 2;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && ten(x, y, a, b)) { const g = a && b ? 0.5 : 1; suma += t[y + b][x + a] * g; n += g; }
      return suma / n;
    });
    const boki = kazdy(w, (_, x, y) => [bieg(x, y, -1, 0) + bieg(x, y, 1, 0) + 1, bieg(x, y, 0, -1) + bieg(x, y, 0, 1) + 1]);
    const wokol = (x, y) => [-1, 0, 1].flatMap(b => [-1, 0, 1].filter(a => ten(x, y, a, b)).map(a => boki[y + b][x + a])); // razem z samym pikselem, także po skosie
    const k = kazdy(t, (v, x, y) => {
      let o = s.odcienie ? Math.min(4, Math.max(0, Math.round((v - 0.16) * 11.2) / 2)) : [0.3, 0.46, 0.64, 0.78].filter(g => v >= g).length;
      const grubosc = Math.min(...boki[y][x]);
      const swiatlo = pusto(x - 1, y) || pusto(x, y - 1), cien = pusto(x + 1, y) || pusto(x, y + 1);
      if (o < 1 && (!ten(x, y, -1, 0) || !ten(x, y, 0, -1))) o = 1; // błysk nigdy na samej krawędzi
      const linia = wokol(x, y);
      if (!swiatlo && !cien && linia.every(b => Math.min(...b) === 1)) return Math.max(...linia.flat()) > 2 ? 3 : 1; // na innym materiale: cienka linia ciemna, mały klejnot jasny
      if (cien && grubosc > 1) return Math.max(o, 3);
      if (s.krawedz && swiatlo && !cien && grubosc > 2 && v < 0.5 && odSwiatla(x, y)) return 0;
      if (grubosc > 2 && (!ten(x, y, 1, 0) || !ten(x, y, 0, 1))) o = Math.max(o, 2);
      if (swiatlo && !cien && o > 1) o--;
      if (s.polysk) return grubosc > 4 && x + y > 10 && x + y < 14 ? Math.max(0, o - 1) : Math.max(1, o);
      return o;
    });
    // samotny odcień wśród innych wygląda jak brud: bierze ten, którego jest więcej dookoła
    return kazdy(k, (v, x, y) => {
      const obokK = BOKI.filter(([a, b]) => ten(x, y, a, b)).map(([a, b]) => k[y + b][x + a]), m = najwiecej(obokK);
      return v && obokK.length >= 3 && !obokK.includes(v) && m[1] >= 2 ? +m[0] : v;
    });
  }

  // prostokąt zajęty przez rysunek i liczba pikseli
  function ramka(m) {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1, ile = 0;
    m.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') { ile++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }));
    return { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1, ile };
  }
  // wielkości osobnych części; stykanie się samym rogiem nie łączy
  function kawalki(m) {
    const byl = m.map(r => [...r].map(() => false)), czesci = [], pelny = (x, y) => (m[y]?.[x] ?? '.') !== '.';
    m.forEach((r, y) => [...r].forEach((c, x) => {
      if (c === '.' || byl[y][x]) return;
      let n = 0; const stos = [[x, y]]; byl[y][x] = true;
      while (stos.length) { const [a, b] = stos.pop(); n++; for (const [dx, dy] of BOKI) { const q = a + dx, s = b + dy; if (pelny(q, s) && !byl[s][q]) { byl[s][q] = true; stos.push([q, s]); } } }
      czesci.push(n);
    }));
    return czesci;
  }

  // kontrola mapy przed rysowaniem; zwraca mapę wyśrodkowaną albo listę błędów
  function sprawdz(wejscie) {
    const bledy = [], m = (Array.isArray(wejscie) ? wejscie : String(wejscie).trim().split('\n')).map(r => r.trim());
    if (m.length !== N || m.some(r => r.length !== N)) return { ok: false, bledy: ['mapa musi mieć 16 wierszy po 16 znaków'] };
    const zle = new Set([...m.join('')].filter(c => !ZNAKI.has(c)));
    if (zle.size) bledy.push('nieznane znaki: ' + [...zle].join(' '));
    const { x0, y0, w, h, ile } = ramka(m);
    if (ile < 40) bledy.push('za mało pikseli: ' + ile);
    if (Math.max(w, h) < 10) bledy.push(`za mały kształt: ${w}×${h}, potrzeba co najmniej 10 w jedną stronę`);
    if (w > 14 || h > 14) bledy.push(`za duży kształt: ${w}×${h}, obrys potrzebuje 1 px wolnego z każdej strony`);
    const czesci = kawalki(m); // luźne pojedyncze piksele psują sylwetkę
    if (czesci.some(n => n < 3)) bledy.push('luźne pojedyncze piksele');
    if (czesci.length > 3) bledy.push('za dużo osobnych kawałków: ' + czesci.length);
    const mat = new Set([...m.join('')].filter(c => c in MATERIALY));
    if (mat.size > 5) bledy.push('za dużo materiałów: ' + mat.size);
    if (bledy.length) return { ok: false, bledy };
    // wyśrodkowanie: AI często przesuwa rysunek o piksel albo dwa
    const sx = Math.floor((N - w) / 2) - x0, sy = Math.floor((N - h) / 2) - y0;
    const wys = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (m[y - sy] || '')[x - sx] || '.').join(''));
    return { ok: true, bledy: [], mapa: wys };
  }

  // obrys tylko przy bokach, rogi zostają lekkie
  function obrys(w, x, y, s) {
    const r = MATERIALY[obok(w, x, y)]; if (!r) return null;
    return s.obrys && odSwiatla(x, y) && pusty(w, x, y - 1) && pusty(w, x - 1, y) ? mieszaj(r[6], r[5], 0.75) : r[6];
  }

  // mapa (po sprawdz) → piksele RGBA 16×16; ta sama mapa zawsze daje ten sam obraz
  function rysuj(m, nr = styl(m)) {
    const data = new Uint8ClampedArray(N * N * 4), w = bezDetali(m), s = STYLE[nr], o = odcienie(w, s);
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const ch = m[py][px];
      const kolor = ch === '.' ? obrys(w, px, py, s)
        : ch === '#' ? (MATERIALY[w[py][px]] || MATERIALY.d)[7] : PLASKIE[ch] || ton(MATERIALY[ch], o[py][px]);
      if (kolor) data.set([...[1, 3, 5].map(i => parseInt(kolor.slice(i, i + 2), 16)), 255], (py * N + px) * 4);
    }
    return { data, width: N, height: N };
  }

  return { MATERIALY, PLASKIE, STYLE, styl, sprawdz, rysuj, kawalki, ramka };
})();
module.exports = PixelStyl;

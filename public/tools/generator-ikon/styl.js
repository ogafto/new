// Silnik stylu ikon: mapa materiałów 16×16 → ikona 32×32 w stylu paczki afto.
// AI (albo człowiek) rysuje tylko kształt i materiały; obrys, światło, cienie i szum nakłada zawsze ten sam kod.
const PixelStyl = (() => {
  // rampy wyjęte z paczki: blask, jasny, baza, cień, głęboki cień, obrys
  const MATERIALY = {
    w: ['bialy', '#ffffff', '#f0f8ff', '#c8ecff', '#8cddfd', '#4bbcf4', '#003487'],
    k: ['kosc', '#ffffff', '#eeeef8', '#d2d0e6', '#a39fc8', '#6d669c', '#2b1d5c'],
    r: ['czerwony', '#ff8f80', '#f8432a', '#d81c1c', '#a50606', '#7a0a0a', '#560000'],
    o: ['pomaranczowy', '#ffd08a', '#ffa040', '#f07800', '#c85400', '#933a00', '#4e1c00'],
    y: ['zloty', '#fffbb0', '#ffe23a', '#fcc800', '#f08a0c', '#d06000', '#6a2a00'],
    g: ['zielony', '#b0f07a', '#4ee21c', '#1fb52a', '#0b8a1a', '#04561a', '#00380f'],
    b: ['niebieski', '#b4fcfc', '#6cf6fc', '#10c8f2', '#0090dc', '#005fa8', '#002a5c'],
    p: ['fioletowy', '#e6b4ff', '#b86cf8', '#8f3ce0', '#6420b0', '#44137e', '#260648'],
    m: ['rozowy', '#ffd0f0', '#ff8ad8', '#f052b4', '#c02a8a', '#8a1662', '#4e0838'],
    n: ['brazowy', '#fcc46c', '#e08a3a', '#c86a2c', '#a5522a', '#7e3a22', '#4e2012'],
    s: ['metal', '#ffffff', '#dfe4ea', '#b5bcc8', '#858ea0', '#586078', '#262a3e'],
    d: ['ciemny', '#6a6a8a', '#48486a', '#34344e', '#24243a', '#18182a', '#08080f'],
  };
  // płaskie piksele bez cieniowania: otwór (oczodół, szpara) i świecące punkty
  const PLASKIE = { '#': '#170f2e', '*': '#ffffff', 1: '#ff3b3b', 2: '#fff35a', 3: '#7ffcff', 4: '#7dff6a' };
  const N = 16, ZNAKI = new Set(['.', ...Object.keys(MATERIALY), ...Object.keys(PLASKIE)]);

  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const pusty = (m, x, y) => x < 0 || y < 0 || x >= N || y >= N || m[y][x] === '.';

  // ile pikseli tego samego materiału ciągnie się w danym kierunku (bez samego piksela)
  const bieg = (m, x, y, dx, dy) => { let n = 0; while (!pusty(m, x + dx * (n + 1), y + dy * (n + 1)) && m[y + dy * (n + 1)][x + dx * (n + 1)] === m[y][x]) n++; return n; };

  // światło z lewej góry: położenie w bryle materiału wybiera ton z rampy (0 blask … 4 głęboki cień)
  function ton(m, x, y) {
    const l = bieg(m, x, y, -1, 0), r = bieg(m, x, y, 1, 0), u = bieg(m, x, y, 0, -1), d = bieg(m, x, y, 0, 1);
    const t = 0.45 * (l + 0.5) / (l + r + 1) + 0.55 * (u + 0.5) / (u + d + 1);
    let k = t < 0.22 ? 0 : t < 0.42 ? 1 : t < 0.68 ? 2 : t < 0.85 ? 3 : 4;
    if (k === 0 && (l === 0 || u === 0)) k = 1; // blask nigdy na samej krawędzi
    if ((r === 0 || d === 0) && k < 3 && l + r + u + d > 2) k = 3; // prawa i dolna krawędź w cieniu
    return k;
  }

  // obrys: puste piksele stykające się bokiem z bryłą, w kolorze obrysu sąsiedniego materiału
  function obrys(m, x, y) {
    const zliczone = {};
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      if (pusty(m, x + dx, y + dy)) continue;
      const c = m[y + dy][x + dx];
      zliczone[c in MATERIALY ? c : 'd'] = (zliczone[c in MATERIALY ? c : 'd'] || 0) + 1;
    }
    const naj = Object.entries(zliczone).sort((a, b) => b[1] - a[1])[0];
    return naj && MATERIALY[naj[0]][6];
  }

  // kontrola mapy przed rysowaniem; zwraca mapę wyśrodkowaną albo listę błędów
  function sprawdz(wejscie) {
    const bledy = [], m = (Array.isArray(wejscie) ? wejscie : String(wejscie).trim().split('\n')).map(r => r.trim());
    if (m.length !== N || m.some(r => r.length !== N)) return { ok: false, bledy: ['mapa musi mieć 16 wierszy po 16 znaków'] };
    const zle = new Set([...m.join('')].filter(c => !ZNAKI.has(c)));
    if (zle.size) bledy.push('nieznane znaki: ' + [...zle].join(' '));
    let x0 = N, y0 = N, x1 = -1, y1 = -1, ile = 0;
    m.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') { ile++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }));
    if (ile < 40) bledy.push('za mało pikseli: ' + ile);
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (Math.max(w, h) < 10) bledy.push(`za mały kształt: ${w}×${h}, potrzeba co najmniej 10 w jedną stronę`);
    if (w > 14 || h > 14) bledy.push(`za duży kształt: ${w}×${h}, obrys potrzebuje 1 px wolnego z każdej strony`);
    // luźne pojedyncze piksele psują sylwetkę
    const byl = m.map(r => [...r].map(() => false)), czesci = [];
    m.forEach((r, y) => [...r].forEach((c, x) => {
      if (c === '.' || byl[y][x]) return;
      let n = 0; const stos = [[x, y]]; byl[y][x] = true;
      while (stos.length) { const [a, b] = stos.pop(); n++; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = a + dx, s = b + dy; if (!pusty(m, q, s) && !byl[s][q]) { byl[s][q] = true; stos.push([q, s]); } } }
      czesci.push(n);
    }));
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

  // mapa (po sprawdz) → płótno 16×skala; ta sama mapa zawsze daje ten sam obraz
  function rysuj(m, skala = 2) {
    let z = [...m.join('')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 7;
    const los = () => (z = (z * 16807) % 2147483647) / 2147483647;
    const c = document.createElement('canvas'); c.width = c.height = N * skala;
    const x = c.getContext('2d');
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const ch = m[py][px];
      const kolor = ch === '.' ? obrys(m, px, py) : ch in PLASKIE ? PLASKIE[ch] : MATERIALY[ch][1 + ton(m, px, py)];
      if (!kolor) continue;
      const [R, G, B] = hex(kolor).map(v => Math.max(0, Math.min(255, v + Math.round((los() - 0.5) * 6)))); // lekki szum jak w paczce
      x.fillStyle = `rgb(${R},${G},${B})`; x.fillRect(px * skala, py * skala, skala, skala);
    }
    return c;
  }

  return { MATERIALY, PLASKIE, sprawdz, rysuj };
})();
if (typeof module !== 'undefined') module.exports = PixelStyl;

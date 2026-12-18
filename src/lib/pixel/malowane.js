// Tylko na serwerze, jak styl.js: przeglądarka dostaje gotowy obrazek.
// Ikony malowane: AI ma własną paletę i samo stawia tony piksel po pikselu. Silnik dorysowuje obrys danego stylu i pilnuje jakości.
const PixelMalowane = (() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- ten sam zapis co w wczytaj.js, żeby działał też skrypt sprawdzający
  const { kawalki, ramka } = require('./styl.js');

  // n: bok obrazka; obrys: jasność obrysu względem piksela obok, od strony światła i od strony cienia (0 = czarny, #rrggbb = zawsze ten kolor); kawalki: ile osobnych części;
  // plama: największy udział jednego koloru, powyżej ikona jest płaska
  const STYLE = {
    mini: { n: 12, obrys: [0, 0], kawalki: 3, plama: 0.5 },
    przedmiot: { n: 16, obrys: [0.46, 0.4], kawalki: 3, plama: 0.45 },
    gra: { n: 16, obrys: [0.66, 0.46], kawalki: 3, plama: 0.45 },
    emotka: { n: 24, obrys: [0.17, 0.17], kawalki: 5, plama: 0.75 },
    menu: { n: 16, obrys: ['#0e1216', '#0e1216'], kawalki: 3, plama: 0.55 },
    rpg: { n: 16, obrys: [0.4, 0.32], kawalki: 3, plama: 0.45 },
  };
  const ZNAK = /^[a-zA-Z0-9]$/, KOLOR = /^#[0-9a-f]{6}$/i;

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function hsl(h) {
    const [r, g, b] = rgb(h).map(v => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
    const o = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [o * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
  }
  const zHsl = (h, s, l) => [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); });

  // obrys to ciemny odcień koloru obok: barwa ucieka w stronę fioletu, szarości i biele dostają chłodny granat
  function obrys(kolor, ile) {
    if (typeof ile === 'string') return rgb(ile);
    if (!ile) return [0, 0, 0];
    const [h, s, l] = hsl(kolor), k = rgb(kolor), barwa = (Math.max(...k) - Math.min(...k)) / 255; // nasycenie w HSL zawyża kremy i beże
    if (barwa < 0.05 || (barwa < 0.17 && l > 0.5)) return zHsl(228, 0.18, Math.min(0.42, l * ile));
    const doFioletu = ((260 - h + 540) % 360) - 180;
    return zHsl((h + Math.sign(doFioletu) * Math.min(18, Math.abs(doFioletu)) + 360) % 360, Math.min(0.75, s), l * ile);
  }

  // ikona { styl, kolory: { znak: '#rrggbb' }, mapa } z odpowiedzi AI → ta sama ikona wyśrodkowana albo lista błędów
  function sprawdz(x) {
    const s = STYLE[x?.styl]; if (!s) return { ok: false, bledy: ['nieznany styl'] };
    const N = s.n, bledy = [], m = (Array.isArray(x.mapa) ? x.mapa : []).map(r => String(r).trim());
    if (m.length !== N || m.some(r => r.length !== N)) return { ok: false, bledy: [`mapa w stylu ${x.styl} musi mieć ${N} wierszy po ${N} znaków`] };
    const uzyte = new Set(m.join('').replaceAll('.', '')), kolory = {};
    for (const z of uzyte) { const k = x.kolory?.[z]; if (ZNAK.test(z) && KOLOR.test(k)) kolory[z] = k.toLowerCase(); else bledy.push(`znak ${z} nie ma koloru`); }
    if (bledy.length) return { ok: false, bledy: bledy.slice(0, 6) };
    const { x0, y0, w, h, ile } = ramka(m);
    if (Math.max(w, h) < N * 0.6) bledy.push(`za mały kształt: ${w}×${h}, wypełnij pole`);
    if (w > N - 2 || h > N - 2) bledy.push(`za duży kształt: ${w}×${h}, obrys potrzebuje 1 px wolnego z każdej strony`);
    const k = kawalki(m);
    if (k.some(n => n < 2)) bledy.push('luźne pojedyncze piksele');
    if (k.length > s.kawalki) bledy.push('za dużo osobnych kawałków: ' + k.length);
    const ilePx = {}; for (const z of m.join('')) if (z !== '.') ilePx[z] = (ilePx[z] || 0) + 1;
    if (Math.max(...Object.values(ilePx)) > ile * s.plama) bledy.push('płaska plama jednego koloru, rozbij ją na 2–3 tony');
    const jasnosci = Object.values(kolory).map(c => hsl(c)[2]);
    if (uzyte.size < 5 || Math.max(...jasnosci) - Math.min(...jasnosci) < 0.35) bledy.push('za mały kontrast, dodaj ciemniejsze cienie i jaśniejsze światła');
    if (bledy.length) return { ok: false, bledy };
    const sx = Math.floor((N - w) / 2) - x0, sy = Math.floor((N - h) / 2) - y0;
    return { ok: true, bledy: [], ikona: { styl: x.styl, kolory, mapa: Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, i) => m[y - sy]?.[i - sx] ?? '.').join('')) } };
  }

  // sprawdzona ikona → piksele RGBA
  function rysuj({ styl, kolory, mapa }) {
    const { n, obrys: [jasny, ciemny] } = STYLE[styl], data = new Uint8ClampedArray(n * n * 4), z = (x, y) => kolory[mapa[y]?.[x]];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      // sąsiad po prawej lub na dole znaczy, że to krawędź od strony światła (lewa góra)
      const jasna = z(x, y + 1) || z(x + 1, y), k = z(x, y) ? rgb(z(x, y)) : jasna ? obrys(jasna, jasny) : z(x - 1, y) || z(x, y - 1) ? obrys(z(x, y - 1) || z(x - 1, y), ciemny) : null;
      if (k) data.set([...k, 255], (y * n + x) * 4);
    }
    return { data, width: n, height: n };
  }

  return { STYLE, sprawdz, rysuj };
})();
module.exports = PixelMalowane;

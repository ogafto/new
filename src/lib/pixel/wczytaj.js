// Wrzucona ikona (piksele RGBA) → mapa materiałów 16×16, taka sama, jaką rysuje AI.
// Wynik to wskazówka dla AI, nie wierna kopia: kolory trafiają do najbliższego materiału, obrys i poświata odpadają.
const PixelWczytaj = (() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- ten sam zapis co w styl.js, żeby działał też skrypt sprawdzający
  const Styl = require('./styl.js');
  const N = 16, POLE = 14; // 1 px z każdej strony zostaje na obrys
  const OTWOR = [0, 0, 0]; // piksel w środku ikony w kolorze obrysu: oko, dziura, szpara
  const BOKI = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // OKLab: odległość kolorów zbliżona do tego, co widzi oko
  function lab(r, g, b) {
    const [R, G, B] = [r, g, b].map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const l = Math.cbrt(0.4122 * R + 0.5363 * G + 0.0515 * B), m = Math.cbrt(0.2119 * R + 0.6807 * G + 0.1074 * B), s = Math.cbrt(0.0883 * R + 0.2817 * G + 0.63 * B);
    return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
  }
  const odl = (a, b) => Math.hypot((a[0] - b[0]) * 0.6, (a[1] - b[1]) * 1.6, (a[2] - b[2]) * 1.6); // odcień ważniejszy niż jasność, bo cienie to ten sam materiał
  // które tony z rampy rozpoznają materiał; rampy zachodzą na siebie (cień bieli jest niebieski, cień złota pomarańczowy), kość czytamy jako biel, a cerę jako pomarańcz
  const TONY = { w: [1, 4], s: [2, 5], y: [1, 4], n: [3, 6] };
  const tony = (z, od, dokad) => Styl.MATERIALY[z].slice(od, dokad).map(h => lab(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))));
  const RAMPY = Object.keys(Styl.MATERIALY).filter(z => !'kc'.includes(z)).map(z => [z, tony(z, ...(TONY[z] || [1, 6]))]);
  const ZLOTO = tony('y', 1, 6);

  // największe k, przy którym obraz składa się z jednolitych bloków k×k (ikona 16×16 zapisana jako 512×512 ma k = 32)
  function krata({ data, width: w, height: h }) {
    for (let k = Math.floor(Math.max(w, h) / 8); k > 1; k--) {
      if (w % k || h % k) continue;
      let pelne = 0, rowne = 0;
      for (let y = 0; y < h; y += k) for (let x = 0; x < w; x += k) {
        const mi = [255, 255, 255, 255], ma = [0, 0, 0, 0];
        for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) for (let c = 0, p = ((y + j) * w + x + i) * 4; c < 4; c++) { mi[c] = Math.min(mi[c], data[p + c]); ma[c] = Math.max(ma[c], data[p + c]); }
        if (ma[3] < 128) continue;
        pelne++; if (ma.every((v, c) => v - mi[c] <= 40)) rowne++;
      }
      if (pelne && rowne / pelne >= 0.97) return k;
    }
    return 1;
  }

  // piksele bez skali: [r, g, b] albo null, gdy tło
  function piksele(obraz) {
    // zdjęcie bez kratki ma miliony pikseli: bierzemy co któryś, najwyżej 256 w dłuższym boku
    const k = Math.max(krata(obraz), Math.ceil(Math.max(obraz.width, obraz.height) / 256)), w = Math.max(1, Math.floor(obraz.width / k)), h = Math.max(1, Math.floor(obraz.height / k)), s = Math.min(k, obraz.width, obraz.height) >> 1;
    const p = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
      const i = ((y * k + s) * obraz.width + x * k + s) * 4, d = obraz.data;
      return d[i + 3] >= 200 ? [d[i], d[i + 1], d[i + 2]] : null; // poświata jest półprzezroczysta, więc odpada
    }));
    // obrazek bez przezroczystości: tło to kolor rogów, wycinane od krawędzi
    const rogi = [p[0][0], p[0][w - 1], p[h - 1][0], p[h - 1][w - 1]];
    const bliski = (a, b) => a && b && Math.max(...a.map((v, i) => Math.abs(v - b[i]))) <= 24;
    if (rogi.every(r => bliski(r, rogi[0]))) {
      const tlo = rogi[0], stos = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
      while (stos.length) { const [x, y] = stos.pop(); if (!bliski(p[y]?.[x], tlo)) continue; p[y][x] = null; for (const [dx, dy] of BOKI) stos.push([x + dx, y + dy]); }
    }
    return p;
  }

  function przytnij(p) {
    const ys = p.flatMap((r, y) => r.some(Boolean) ? [y] : []), xs = p.flatMap(r => r.flatMap((v, x) => v ? [x] : []));
    if (!ys.length) return null;
    const x0 = xs.reduce((a, b) => Math.min(a, b)), x1 = xs.reduce((a, b) => Math.max(a, b));
    return p.slice(ys[0], ys.at(-1) + 1).map(r => r.slice(x0, x1 + 1));
  }

  // zewnętrzna warstwa wyraźnie ciemniejsza od środka to obrys; silnik dorysuje własny
  function bezObrysu(p) {
    const L = p.map(r => r.map(v => v && lab(...v)));
    const brzeg = p.map((r, y) => r.map((v, x) => !!v && BOKI.some(([dx, dy]) => !p[y + dy]?.[x + dx])));
    const jasnosc = na => { const t = L.flatMap((r, y) => r.filter((v, x) => v && brzeg[y][x] === na)); return t.length ? t.reduce((a, v) => a + v[0], 0) / t.length : 0; };
    const srodek = jasnosc(false);
    if (jasnosc(true) >= srodek * 0.75) return p;
    // obrys wchodzi też w wąskie szczeliny kształtu: idziemy od brzegu po kolorach obrysu
    const kolory = L.flatMap((r, y) => r.filter((v, x) => brzeg[y][x] && v[0] < srodek * 0.75)), jakObrys = q => q[0] < srodek * 0.75 && kolory.some(k => odl(q, k) < 0.025);
    const stos = brzeg.flatMap((r, y) => r.flatMap((b, x) => b ? [[x, y]] : []));
    while (stos.length) {
      const [x, y] = stos.pop();
      for (const [dx, dy] of BOKI) { const q = L[y + dy]?.[x + dx]; if (q && !brzeg[y + dy][x + dx] && jakObrys(q)) { brzeg[y + dy][x + dx] = true; stos.push([x + dx, y + dy]); } }
    }
    return przytnij(p.map((r, y) => r.map((v, x) => brzeg[y][x] ? null : v && jakObrys(L[y][x]) ? OTWOR : v))) || p;
  }

  // kolor → materiał, ale sąsiedzi ciągną do tego samego, żeby blask i cień nie robiły osobnych plam
  function materialy(p) {
    // pomarańcz obok żółtego to cień złota: wtedy żółty dostaje całą rampę, a pomarańczowy odpada
    const cieple = p.flat().filter(v => v && v !== OTWOR).map(v => lab(...v)).filter(([, a, b]) => Math.hypot(a, b) > 0.08).map(([, a, b]) => Math.atan2(b, a) * 180 / Math.PI).filter(h => h > 45 && h < 112);
    const zloto = cieple.filter(h => h > 74).length > cieple.length * 0.15;
    const koszt = p.map(r => r.map(v => v && v !== OTWOR && RAMPY.map(([z, t]) => zloto && z === 'o' ? Infinity : Math.min(...(zloto && z === 'y' ? ZLOTO : t).map(w => odl(lab(...v), w))))));
    const licz = (dozw, m) => koszt.map((r, y) => r.map((k, x) => {
      if (!k) return -1;
      let naj = -1, min = Infinity;
      for (const i of dozw) { let c = k[i]; if (m) for (const [dx, dy] of BOKI) { const s = m[y + dy]?.[x + dx]; if (s >= 0 && s !== i) c += 0.025; } if (c < min) { min = c; naj = i; } }
      return naj;
    }));
    let dozw = RAMPY.map((_, i) => i), m = licz(dozw);
    const policz = i => m.flat().filter(v => v === i).length;
    for (let i = 0; i < 4; i++) m = licz(dozw, m);
    const ile = RAMPY.map((_, i) => policz(i));
    dozw = dozw.filter(i => ile[i]).sort((a, b) => ile[b] - ile[a]).slice(0, 5); // styl pozwala na 5 materiałów
    for (let i = 0; i < 3; i++) m = licz(dozw, m);
    // dużo ciemniejsze piksele w środku plamy tego samego materiału to detal (oko, szpara), nie cień
    const L = p.map(r => r.map(v => v && lab(...v)[0]));
    const mediana = Object.fromEntries(dozw.map(i => { const t = L.flatMap((r, y) => r.filter((_, x) => m[y][x] === i)).sort((a, b) => a - b); return [i, t[t.length >> 1]]; }));
    return m.map((r, y) => r.map((v, x) => v < 0 ? (p[y][x] ? '#' : '.') : L[y][x] < mediana[v] * 0.6 && RAMPY[v][0] !== 'd' && BOKI.every(([dx, dy]) => p[y + dy]?.[x + dx]) ? '#' : RAMPY[v][0]));
  }

  // wrzucony obraz ({ data, width, height }) → 16 wierszy po 16 znaków albo null, gdy jest pusty
  return obraz => {
    let p = przytnij(piksele(obraz));
    if (!p) return null;
    p = bezObrysu(p);
    const m = materialy(p), h = p.length, w = p[0].length, duzy = Math.max(w, h), s = duzy > POLE ? duzy / POLE : duzy < 10 ? duzy / 12 : 1; // za małe powiększamy, styl chce co najmniej 10 px
    const W = Math.max(1, Math.round(w / s)), H = Math.max(1, Math.round(h / s)), ox = (N - W) >> 1, oy = (N - H) >> 1;
    return Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => {
      const gx = x - ox, gy = y - oy;
      if (gx < 0 || gy < 0 || gx >= W || gy >= H) return '.';
      const glosy = {}; let pole = 0, pelne = 0; // zmniejszanie: wygrywa materiał, który zajmuje największą część pola
      for (let j = Math.floor(gy * h / H); j < Math.min(h, (gy + 1) * h / H); j++) for (let i = Math.floor(gx * w / W); i < Math.min(w, (gx + 1) * w / W); i++) {
        const c = (Math.min(i + 1, (gx + 1) * w / W) - Math.max(i, gx * w / W)) * (Math.min(j + 1, (gy + 1) * h / H) - Math.max(j, gy * h / H));
        pole += c; if (m[j][i] !== '.') { pelne += c; glosy[m[j][i]] = (glosy[m[j][i]] || 0) + c; }
      }
      return pelne < pole / 2 ? '.' : Object.entries(glosy).sort((a, b) => b[1] - a[1])[0][0];
    }).join(''));
  };
})();
module.exports = PixelWczytaj;

// Tylko na serwerze, tak jak styl.js.
// Animacje ikony bez AI, w każdym stylu: każda klatka to ta sama ikona ruszona o całe piksele, więc zostaje czystym pixel artem.
const PixelRuch = (() => {
  const KLATEK = 16, FAZA = i => Math.sin(2 * Math.PI * i / KLATEK);

  // obraz to wiersze kolorów [r, g, b], null = tło; ikona ma bok N, a pole z zapasem na ruch Z = N + 2 * M
  const M = 4;
  const obraz = ({ data, width: N }) => Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => { const i = (y * N + x) * 4; return data[i + 3] ? [data[i], data[i + 1], data[i + 2]] : null; }));
  const pole = (N, skad) => Array.from({ length: N + 2 * M }, (_, y) => Array.from({ length: N + 2 * M }, (_, x) => skad(x - M, y - M) || null));
  // rozciągnięta albo zgnieciona ikona stoi na tym samym dole, a szerokość rośnie na boki
  const przesun = (p, N, dx, dy) => pole(N, (x, y) => p[y - dy - N + p.length]?.[x - dx + ((p[0].length - N) >> 1)]);
  const ciemniej = (k, ile) => k.map(v => Math.round(v * ile));
  const jasniej = (k, ile) => k.map(v => Math.round(v + (255 - v) * ile));

  // rozciąganie i zgniatanie o całe wiersze: rusza te, które najmniej różnią się od sąsiada, więc oczy i detale zostają całe
  function wiersze(p, ile, para) {
    if (!ile) return p;
    const pelne = p.flatMap((r, y) => r.some(Boolean) ? [y] : []), srodek = (pelne[0] + pelne.at(-1)) / 2;
    const koszt = y => p[y].filter((k, x) => String(k) !== String(p[y + 1]?.[x])).length + Math.abs(y - srodek) * 0.2;
    const lustro = y => pelne[0] + pelne.at(-1) - y, naj = (t, k) => t.sort((a, b) => k(a) - k(b));
    // para: po jednym z każdej strony środka, żeby twarz z przodu została symetryczna
    const pierwszy = para && naj(pelne.filter(y => y > pelne[0] && y < srodek), y => koszt(y) + koszt(lustro(y)))[0];
    const wybor = para ? [pierwszy, lustro(pierwszy)] : naj(pelne.slice(1, -2), koszt).slice(0, Math.abs(ile));
    return p.flatMap((r, y) => !wybor.includes(y) ? [r] : ile > 0 ? [r, r] : []);
  }
  const obroc = p => p[0].map((_, x) => p.map(r => r[x]));
  const szerzej = p => obroc(wiersze(obroc(p), 2, true)); // o 2 px

  // przedmiot jak w grze: płytka grubości 2 px kręci się wokół pionowej osi
  function obrot(p, i, N) {
    const kat = 2 * Math.PI * i / KLATEK, c = Math.cos(kat), s = Math.sin(kat), bokiem = i % (KLATEK / 2) === KLATEK / 4;
    const jasny = r => r.filter(Boolean).sort((a, b) => Math.max(...b) - Math.max(...a)); // bok bierze kolor materiału, nie obrysu
    return pole(N, (x, y) => {
      const r = p[y]; if (!r) return null;
      const X = x - N / 2 + 0.5;
      if (bokiem) { const k = jasny(r); return Math.abs(X) < 1 && k.length ? ciemniej(k[k.length >> 1], 0.6) : null; }
      for (const z of [1, 0.5, 0, -0.5, -1]) { // od przodu do tyłu
        const k = r[Math.floor((X - z * Math.sign(c) * s) / c + N / 2)];
        if (k) return z === 1 ? (c < 0 ? ciemniej(k, 0.88) : k) : ciemniej(k, 0.55);
      }
      return null;
    });
  }

  // pas światła idzie wzdłuż przedmiotu: zwykle z lewej góry, po mieczu i kilofie od rękojeści do czubka; obrys zostaje ciemny
  function blysk(p, i, N) {
    const pelne = p.flatMap((r, y) => r.flatMap((k, x) => k ? [[x - N / 2 + 0.5, y - N / 2 + 0.5]] : []));
    const skos = pelne.reduce((a, [x, y]) => a + x * y, 0) / pelne.length < -(N * N) / 50, szer = N / 4;
    return pole(N, (x, y) => {
      const k = p[y]?.[x]; if (!k) return null;
      const d = x + (skos ? N - 1 - y : y) - (i * N / 4 - szer);
      if (d < -1 || d > szer || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !p[y + b]?.[x + a])) return k;
      return jasniej(k, d < 0 || d > szer - 1 ? 0.2 : 0.42);
    });
  }

  function hsl(k) {
    const [r, g, b] = k.map(v => v / 255), a = Math.max(r, g, b), i = Math.min(r, g, b), l = (a + i) / 2, d = a - i;
    return { s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
  }
  const rgb = (h, s, l) => [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); });
  const kolorowy = k => hsl(k).s > 0.45;
  const teczowy = (k, odcien) => { const { s, l } = hsl(k); return rgb(((odcien % 360) + 360) % 360, Math.max(s, 0.8), l); };
  // kolory płyną po skosie; biel, metal i czerń zostają, chyba że cała ikona jest z nich
  function tecza(p, i, N) {
    const wszystkie = p.flat().filter(Boolean), caly = wszystkie.filter(kolorowy).length < wszystkie.length * 0.35;
    return pole(N, (x, y) => { const k = p[y]?.[x]; return !k || !(caly || kolorowy(k)) ? k : teczowy(k, (x + y) * 144 / N - i * 360 / KLATEK); });
  }

  // klatki podskoku: [o ile w górę, o ile wyższy (minus = zgnieciony)]
  const PODSKOK = [[0, 0], [0, -1], [0, -2], [0, -2], [1, 1], [3, 1], [4, 0], [4, 0], [4, 0], [3, 0], [1, 1], [0, -2], [0, -1], [0, 0], [0, 0], [0, 0]];
  const PULS = [0, 1, 2, 2, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0], DRZENIE = [0, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0, 0, 0, 0, 0];

  // (obraz, numer klatki, bok ikony) → klatka
  const RUCHY = {
    unoszenie: (p, i, N) => przesun(p, N, 0, -Math.round(2 * FAZA(i))),
    bujanie: (p, i, N) => pole(N, (x, y) => p[y]?.[x - Math.round(3 * FAZA(i) * (N - 1 - y) / N)]),
    podskok: (p, i, N) => { const [gora, h] = PODSKOK[i]; return przesun(h < 0 ? szerzej(wiersze(p, h)) : wiersze(p, h), N, 0, -gora); },
    obrot,
    puls: (p, i, N) => przesun(PULS[i] ? szerzej(wiersze(p, PULS[i])) : p, N, 0, PULS[i] >> 1),
    fala: (p, i, N) => pole(N, (x, y) => p[y]?.[x - Math.round(1.4 * Math.sin(2 * Math.PI * (i / KLATEK + y / N * 1.2)))]),
    drzenie: (p, i, N) => pole(N, (x, y) => p[y]?.[x - (y < N / 2 || !DRZENIE[(i + 1) % KLATEK] ? DRZENIE[i] : 0)]),
    blysk,
    tecza,
  };

  /*
   * ikona: obraz RGBA prosto z silnika stylu. Wynik to film: klatki jedna pod drugą, przycięte do wspólnego kwadratu nie mniejszego niż ikona.
   * Nieznany ruch daje jedną klatkę. Lista obrazów zamiast ikony to gotowe klatki (animacja od AI), wtedy ruch nic nie zmienia.
   * doGry: bok klatki ma się dzielić przez 8, bo tak woli Minecraft.
   */
  function film(ikona, ruch, doGry) {
    const wlasne = Array.isArray(ikona) ? ikona : null; if (wlasne) ikona = wlasne[0];
    const N = ikona.width, Z = N + 2 * M, rusz = !wlasne && Object.hasOwn(RUCHY, ruch) && RUCHY[ruch], ile = wlasne ? wlasne.length : rusz ? KLATEK : 1, p = obraz(ikona);
    const klatki = wlasne ? wlasne.map(k => przesun(obraz(k), N, 0, 0)) : Array.from({ length: ile }, (_, i) => (rusz ? rusz(p, i, N) : przesun(p, N, 0, 0)));
    let m = M; // ile pustego brzegu ma każda klatka
    for (const k of klatki) k.forEach((r, y) => r.forEach((v, x) => { if (v) m = Math.min(m, x, y, Z - 1 - x, Z - 1 - y); }));
    const bok = Z - 2 * m, W = doGry ? Math.ceil(bok / 8) * 8 : bok, w = (W - Z) / 2, data = new Uint8ClampedArray(W * W * ile * 4);
    klatki.forEach((k, n) => k.forEach((r, y) => r.forEach((v, x) => { if (v) data.set([...v, 255], ((n * W + y + w) * W + x + w) * 4); })));
    return { data, W, H: W, klatek: ile };
  }

  return { RUCHY: Object.keys(RUCHY), film, kolorowy, teczowy };
})();
module.exports = PixelRuch;

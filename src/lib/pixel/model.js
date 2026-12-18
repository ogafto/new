// Tylko na serwerze: przeglądarka dostaje gotową bryłę z teksturą, żeby nikt nie skopiował silnika ze strony.
// Silnik modeli 3D: projekt (JSON od AI) → elementy modelu Minecraft Java + tekstura + ustawienia trzymania w grze.
// Projekt mówi, z jakich warstw i klocków składa się przedmiot. Wypukłości, światło na teksturze i słoje liczy zawsze ten sam kod.
// Układ jak w grze: 16 jednostek to blok, model mieści się w −16…32, przód patrzy na +z, środek grubości to z = 8.
const PixelModel = (() => {
  const MIN = -16, MAX = 32, N = MAX - MIN;
  const hash = (a, b = 0, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const zakres = (v, a, b) => Math.min(b, Math.max(a, v));
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mod = (v, n) => ((v % n) + n) % n;
  const zaok = v => v.map(x => Math.round(x * 1000) / 1000 + 0); // + 0, bo −0 po zapisie w bazie wraca jako 0

  // rodzaj w grze: k = wielkość z boku względem zwykłego przedmiotu, oczy = widok z oczu (s skala, g miejsce dłoni: prawo, góra, przód, o obrót do gracza, p pochylenie)
  const MAT = ['wooden', 'stone', 'iron', 'golden', 'diamond', 'netherite'], OCZY = { s: .32, g: [.66, -.62, -1], o: -72, p: 10 }, TRZONEK = { s: .29, g: [.74, -.66, -1.12], o: -66, p: 8 };
  const TYPY = {
    miecz: { nazwa: 'Miecz', k: .5, oczy: OCZY, jako: MAT.map(m => m + '_sword') },
    kilof: { nazwa: 'Kilof', k: .46, oczy: TRZONEK, jako: MAT.map(m => m + '_pickaxe') },
    siekiera: { nazwa: 'Siekiera', k: .46, oczy: TRZONEK, jako: MAT.map(m => m + '_axe') },
    lopata: { nazwa: 'Łopata', k: .46, oczy: TRZONEK, jako: MAT.map(m => m + '_shovel') },
    motyka: { nazwa: 'Motyka', k: .46, oczy: TRZONEK, jako: MAT.map(m => m + '_hoe') },
    mlot: { nazwa: 'Młot', k: .46, oczy: TRZONEK, jako: ['mace'] },
    luk: { nazwa: 'Łuk', k: .46, oczy: { s: .3, g: [.62, -.2, -1.05], o: -72, p: 8 }, jako: ['bow'] },
    kostur: { nazwa: 'Kostur', k: .5, oczy: TRZONEK, jako: ['stick', 'blaze_rod'] },
    skrzynka: { nazwa: 'Skrzynka', jako: ['', 'exposed_', 'weathered_', 'oxidized_'].map(m => `waxed_${m}copper_trapdoor`) }, // stoi na ziemi (y = 0), wieko obraca się na zawiasie z tyłu; klapa, bo sama otwiera się od kliknięcia
    obiekt: { nazwa: 'Obiekt', jako: ['paper', 'stick', 'carrot_on_a_stick', 'totem_of_undying', 'heart_of_the_sea', 'nautilus_shell', 'echo_shard', 'amethyst_shard'] }, // wszystko inne: maskotka, figurka, lampa; stoi na ziemi i w ręce wygląda jak blok
  };

  // ---------- wzory materiału: przesunięcie tonu; u, v = piksele; t = wzdłuż kreski, a = w poprzek (−1…1) ----------
  const plama = (u, v, s, skala = 3) => { // szum w plamach, nie pojedyncze piksele
    const x = u / skala, y = v / skala, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, h = (a, b) => hash(a, b, s);
    return (h(x0, y0) * (1 - fx) + h(x0 + 1, y0) * fx) * (1 - fy) + (h(x0, y0 + 1) * (1 - fx) + h(x0 + 1, y0 + 1) * fx) * fy;
  };
  const WZORY = {
    gladki: () => 0,
    metal: (u, v) => { const k = mod(u + v, 11); return k < 2 ? 0.9 : k === 3 ? 0.5 : 0; },
    drewno: (u, v, s) => { const r = hash(u, Math.floor((v + hash(u, 1, s) * 9) / 6), s); return r > 0.75 ? 0.8 : r < 0.3 ? -0.9 : 0; },
    kamien: (u, v, s) => { const p = plama(u, v, s, 2.5); return (p > 0.62 ? 0.7 : p < 0.36 ? -0.8 : 0) + (hash(u, v, s) > 0.93 ? -0.8 : 0); },
    kosc: (u, v, s) => (plama(u, v, s, 3) < 0.33 ? -0.7 : 0) + (hash(u, v, s) > 0.95 ? -1 : 0),
    futro: (u, v, s) => { const q = hash(u, Math.floor(v / 2 + hash(u, 5, s) * 2), s); return q > 0.7 ? 0.9 : q < 0.28 ? -0.8 : 0; },
    luska: (u, v) => { const r = mod(v, 3), k = mod(u + (Math.floor(v / 3) % 2 ? 2 : 0), 4); return r === 0 ? (k === 0 ? -0.2 : -0.9) : r === 2 && k === 2 ? 0.8 : 0; },
    szklo: (u, v) => { const k = mod(u - v, 7); return k === 0 ? 1 : k === 4 ? -0.6 : 0; },
    opaska: (u, v, s, t) => { const k = mod(Math.round(t), 3); return k === 0 ? -1.5 : k === 1 ? 0.5 : 0; },
    lina: (u, v, s, t, a) => { const k = mod(Math.round(t + a * 1.5), 3); return k === 0 ? -1.6 : k === 1 ? 0.6 : 0; },
    pioro: (u, v, s, t, a) => Math.abs(a) < 0.22 ? 0.9 : mod(Math.round(t + Math.abs(a) * 3), 4) === 0 ? -1 : 0,
    sloje: (u, v) => mod(v, 2) ? 0.4 : -0.6,
  };
  // ---------- ruch: animowana tekstura; f = chwila 0–1, t = wzdłuż kreski, [x, y] = miejsce na całym modelu. Każdy ruch zapętla się bez skoku. ----------
  const KLATEK = 16, TAU = Math.PI * 2;
  const pas = d => Math.abs(d) < 2.5 ? 2.6 : Math.abs(d) < 5 ? 1.2 : 0;
  const RUCHY = {
    pulsuje: f => 1.5 * Math.sin(f * TAU),
    migocze: (f, u, v, s) => 1.7 * Math.sin((f + hash(u >> 1, v >> 1, s)) * TAU),
    plomien: (f, u, v, s, t, x, y) => { const q = y / 3 - f * 8, a = Math.floor(q), k = q - a, h = i => hash(Math.floor(x / 2), mod(i, 8), 5) - .5; return 4.2 * (h(a) * (1 - k) + h(a + 1) * k); }, // plamy płyną w górę, co 8 kratek szumu wracają na początek
    plynie: (f, u, v, s, t) => 1.4 * Math.sin((t / 9 - f) * TAU),
    blysk: (f, u, v, s, t, x, y) => pas(x + y + 34 - f * 170),
  };
  let klatek = 1; // ile chwil liczymy naraz: kolor to wtedy klatek × [r, g, b], więc układ tekstury jest w każdej klatce ten sam
  function kolor(M, nazwa, ton, u, v, s, t = v, a = 0, x = u, y = v) {
    const w = M[nazwa], m = w.plamy && plama(u, v, s + 77, w.plamy.skala) > 1 - w.plamy.ile ? M[w.plamy.m] : w, c = 3 + ton + WZORY[w.w](u, v, s, t, a) * w.sila;
    const odcien = d => rgb(m.r[zakres(Math.round(c + d), 0, 5)]);
    if (klatek === 1) return odcien(0);
    const ruch = RUCHY[m.ruch]; return Array.from({ length: klatek }, (_, i) => odcien(ruch ? ruch(i / klatek, u, v, s, t, x, y) : 0)).flat();
  }

  // ---------- płyta: warstwy rysowane jedna na drugiej na siatce 48×48; każda kratka ma kolor, grubość i przesunięcie w głąb ----------
  const wWielokacie = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const doOdcinka = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? zakres(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0, px = ax + t * dx, py = ay + t * dy; return { d: Math.hypot(x - px, y - py), t, px, py }; };
  // gładka krzywa przez punkty (Catmull-Rom), trzecia wartość = promień
  const krzywa = p => { if (p.length < 3) return p; const w = [], k = p.length > 24 ? 3 : 8; for (let i = 0; i < p.length - 1; i++) { const [a, b, c, d] = [p[i - 1] || p[i], p[i], p[i + 1], p[i + 2] || p[i + 1]]; for (let j = 0; j < k; j++) { const t = j / k; w.push(b.map((_, n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t))); } } w.push(p.at(-1)); return w; };
  const SW = [-0.62, 0.78]; // światło z lewej góry
  const polowa = g => Math.max(0.5, Math.round(g * 2) / 2);

  function plyta(M, warstwy, ziarno) {
    const K = Array.from({ length: N }, () => Array(N).fill(null));
    const daj = (x, y) => K[y - MIN]?.[x - MIN] ?? null;
    const wstaw = (x, y, c) => { if (x >= MIN && y >= MIN && x < MAX && y < MAX) K[y - MIN][x - MIN] = c; };
    warstwy.forEach((w, nr) => {
      const s = ziarno + nr * 13, wolno = (x, y) => !(w.tylko && daj(x, y)?.m !== w.tylko || w.pod && daj(x, y));
      for (const lus of w.lustro ? [false, true] : [!!w.odbij]) {
        const X = x => lus ? 16 - x : x;
        if (w.ksztalt) {
          const p = (w.gladko ? krzywa([...w.ksztalt, w.ksztalt[0]]) : w.ksztalt).map(([x, y]) => [X(x), y]), otw = (w.otwory || []).map(o => o.map(([x, y]) => [X(x), y]));
          const krawedzie = [p, ...otw].flatMap(q => q.map((a, i) => [a, q[(i + 1) % q.length]]));
          for (let y = MIN; y < MAX; y++) for (let x = MIN; x < MAX; x++) {
            const cx = x + 0.5, cy = y + 0.5;
            if (!wWielokacie(p, cx, cy) || otw.some(o => wWielokacie(o, cx, cy)) || !wolno(x, y)) continue;
            if (w.m === null) { wstaw(x, y, null); continue; }
            let b = { d: 99 }; for (const [a, c] of krawedzie) { const o = doOdcinka(cx, cy, a, c); if (o.d < b.d) b = o; }
            const g = w.g[Math.min(w.g.length - 1, Math.floor(b.d))], faz = w.faz ?? (w.g.length > 1 ? w.g.length - 1 : 1);
            const ton = w.ton + (b.d < faz ? ((b.px - cx) * SW[0] + (b.py - cy) * SW[1]) / (b.d || 1) * (w.sila ?? 1.5) : 0);
            wstaw(x, y, { g: polowa(g), z: w.z, c: kolor(M, w.m, ton, x, y, s), m: w.m });
          }
        } else if (w.linia) {
          const p = (w.prosto ? w.linia : krzywa(w.linia)).map(([x, y, r]) => [X(x), y, Math.max(.3, r)]), dl = [0];
          for (let i = 1; i < p.length; i++) dl.push(dl[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
          for (let y = MIN; y < MAX; y++) for (let x = MIN; x < MAX; x++) {
            const cx = x + 0.5, cy = y + 0.5; let b = null;
            for (let i = 0; i < p.length - 1; i++) { const o = doOdcinka(cx, cy, p[i], p[i + 1]), r = p[i][2] + (p[i + 1][2] - p[i][2]) * o.t; if (o.d <= r && (!b || o.d / r < b.q)) { const dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dy) || 1; b = { ...o, q: o.d / r, r, dl: dl[i] + o.t * (dl[i + 1] - dl[i]), a: ((cx - o.px) * -dy + (cy - o.py) * dx) / l / r }; } }
            if (!b || !wolno(x, y)) continue;
            if (w.m === null) { wstaw(x, y, null); continue; }
            const ton = w.ton + ((cx - b.px) * SW[0] + (cy - b.py) * SW[1]) / b.r * (w.sila ?? 1.8) * (b.r > 0.9 ? 1 : 0.4);
            const g = w.plaska ? w.g?.[0] ?? b.r * 2 : Math.max(w.min ?? 1, (w.g?.[0] ?? b.r * 2) * Math.sqrt(Math.max(0, 1 - b.q * b.q * 0.8)));
            wstaw(x, y, { g: polowa(g), z: w.z, c: kolor(M, w.m, ton, x, y, s, b.dl, b.a), m: w.m });
          }
        } else w.mapa.forEach((rzad, i) => [...rzad].forEach((ch, j) => {
          if (!w.k[ch]) return; const [m, ton, g] = w.k[ch], x = lus ? 15 - (w.x + j) : w.x + j, y = w.y + w.mapa.length - 1 - i;
          if (!wolno(x, y)) return; if (m === null) return wstaw(x, y, null);
          wstaw(x, y, { g: polowa(g ?? w.g?.[0] ?? daj(x, y)?.g ?? 1), z: w.z, c: kolor(M, m, ton, x, y, s), m });
        }));
      }
    });
    return K;
  }

  // ---------- projekt → elementy i tekstura ----------
  // ruch: 'projekt' = materiały ruszają się tak, jak chce projekt, 'blysk' = światło przebiega po całym modelu, 'brak' = zwykła tekstura
  function zbuduj(spec, ruch = 'brak') {
    if (ruch === 'blysk') spec = { ...spec, mat: Object.fromEntries(Object.entries(spec.mat).map(([n, m]) => [n, { ...m, ruch }])) };
    klatek = ruch === 'brak' || !ruszaSie(spec) ? 1 : KLATEK;
    for (const S of [128, 256, 512]) { const m = zloz(spec, S); if (m) return m; }
    throw new Error('tekstura modelu się nie mieści');
  }
  const ruszaSie = spec => Object.values(spec.mat).some(m => m.ruch);
  function zloz(spec, S) {
    const M = spec.mat, px = new Uint8ClampedArray(S * S * 4 * klatek), pamiec = new Map(), ziarno = spec.ziarno;
    let el = [], kx = 0, ky = 0, kh = 0, pelna = false;
    // obraz = wiersze kolorów (góra → dół); zwraca położenie w teksturze
    const wklej = o => {
      const klucz = JSON.stringify(o); if (pamiec.has(klucz)) return pamiec.get(klucz);
      const h = o.length, w = o[0].length;
      if (kx + w > S) { kx = 0; ky += kh; kh = 0; } if (ky + h > S || w > S) { pelna = true; return [0, 0]; }
      o.forEach((r, j) => r.forEach((c, i) => { if (c) for (let n = 0; n < klatek; n++) px.set([c[n * 3], c[n * 3 + 1], c[n * 3 + 2], 255], (((n * S) + ky + j) * S + kx + i) * 4); })); // klatki jedna pod drugą
      const m = [kx, ky]; kx += w; kh = Math.max(kh, h); pamiec.set(klucz, m); return m;
    };
    const uv = ([x, y], w, h) => ({ uv: [x, y, x + w, y + h].map(v => v * 16 / S) }), odw = f => ({ uv: [f.uv[2], f.uv[1], f.uv[0], f.uv[3]] });
    const ciemniej = (c, k) => c.map(v => Math.round(v * k)), obrot = o => o && { origin: o[2], axis: o[0], angle: o[1] };

    const plyty = spec.plyty.map((p, i) => ({ ...p, K: plyta(M, p.warstwy, ziarno + i * 101) })).filter(p => p.K.some(r => r.some(Boolean)));
    // duże obrazy najpierw, żeby tekstura ciasno się ułożyła
    for (const p of plyty) {
      let a = N, b = N, c = -1, d = -1; p.K.forEach((r, y) => r.forEach((k, x) => { if (k) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } }));
      p.x0 = a; p.y1 = d; p.poz = wklej(Array.from({ length: d - b + 1 }, (_, j) => Array.from({ length: c - a + 1 }, (_, i) => p.K[d - j][a + i]?.c || null)));
    }
    for (const p of plyty) {
      const { K } = p, uzyte = K.map(r => r.map(() => false)), taki = (k, o) => k && o && k.g === o.g && k.z === o.z;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const k = K[y][x]; if (!k || uzyte[y][x]) continue;
        // dwa kierunki łączenia, wygrywa większy prostokąt
        const licz = pion => {
          let w = 1, h = 1; const ok = (i, j) => taki(K[j]?.[i], k) && !uzyte[j][i];
          const wszerz = () => { while (Array.from({ length: h }, (_, j) => ok(x + w, y + j)).every(Boolean)) w++; }, wzwyz = () => { while (Array.from({ length: w }, (_, i) => ok(x + i, y + h)).every(Boolean)) h++; };
          if (pion) { wzwyz(); wszerz(); } else { wszerz(); wzwyz(); } return [w, h];
        };
        const A = licz(true), B = licz(false), [w, h] = A[0] * A[1] >= B[0] * B[1] ? A : B;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) uzyte[y + j][x + i] = true;
        const z0 = p.srodek + k.z - k.g / 2, z1 = z0 + k.g, gl = Math.max(1, Math.round(k.g)), F = {}, przod = uv([p.poz[0] + x - p.x0, p.poz[1] + p.y1 - (y + h - 1)], w, h);
        const kryje = n => n && n.z === k.z && n.g >= k.g;
        // ścianka boczna bierze kolory kratek przy krawędzi; zasłonięta przez sąsiada w ogóle nie powstaje
        const bok = (kom, sas, jasn) => sas.every(kryje) ? null : kom.map(c => Array.from({ length: gl }, () => ciemniej(c.c, jasn)));
        const L = Array.from({ length: h }, (_, j) => h - 1 - j), W = Array.from({ length: w }, (_, i) => i), obr = t => t && Array.from({ length: gl }, (_, j) => t.map(r => r[j]));
        const le = bok(L.map(j => K[y + j][x]), L.map(j => K[y + j][x - 1]), 0.92), pr = bok(L.map(j => K[y + j][x + w - 1]), L.map(j => K[y + j][x + w]), 0.84);
        const go = bok(W.map(i => K[y + h - 1][x + i]), W.map(i => K[y + h]?.[x + i]), 1), dol = bok(W.map(i => K[y][x + i]), W.map(i => K[y - 1]?.[x + i]), 0.78);
        const X0 = x + MIN + p.dx, Y0 = y + MIN + p.dy;
        if (p.os !== 'x') {
          F.south = przod; F.north = odw(przod);
          if (le) F.west = uv(wklej(le), gl, h); if (pr) F.east = uv(wklej(pr), gl, h);
          if (go) F.up = uv(wklej(obr(go)), w, gl); if (dol) F.down = uv(wklej(obr(dol)), w, gl);
          el.push({ from: [X0, Y0, z0], to: [X0 + w, Y0 + h, z1], rotation: obrot(p.obr), wieko: p.wieko, czesc: p.czesc, faces: F });
        } else { // płyta prostopadła: oś x rysunku idzie w głąb (z)
          F.west = przod; F.east = odw(przod);
          if (le) F.north = uv(wklej(le), gl, h); if (pr) F.south = uv(wklej(pr), gl, h);
          if (go) F.up = uv(wklej(go), gl, w); if (dol) F.down = uv(wklej([...dol].reverse()), gl, w);
          el.push({ from: [z0, Y0, X0], to: [z1, Y0 + h, X0 + w], rotation: obrot(p.obr), wieko: p.wieko, czesc: p.czesc, faces: F });
        }
      }
    }
    spec.klocki.forEach((b, nr) => {
      // każdy klocek odrobinę większy o inną wartość: ścianki w tym samym miejscu nie migoczą
      const [cx, cy, cz] = b.c, [w, h, d] = b.s, p = b.pow + (1 + nr % 8) * 0.01, s = ziarno * 7 + nr * 17, F = {}, dlugaY = h >= w && h >= d;
      const rozm = { south: [w, h], north: [w, h], east: [d, h], west: [d, h], up: [w, d], down: [w, d] }, jasn = { south: 1, north: 0.97, east: 0.86, west: 0.93, up: 1.04, down: 0.75 };
      for (const f in rozm) {
        const rys = b.tex[f] || (f !== 'up' && f !== 'down' && b.tex.boki) || null, [fw, fh] = rys ? [rys[0].length, rys.length] : rozm[f].map(v => Math.max(1, Math.round(v)));
        F[f] = uv(wklej(Array.from({ length: fh }, (_, j) => Array.from({ length: fw }, (_, i) => {
          const e = rys && b.k[rys[j][i]]; if (e) return e[0] === null ? null : ciemniej(kolor(M, e[0], e[1], i, j, s, j, 0, cx - w / 2 + i, cy + h / 2 - j), jasn[f]);
          let ton = b.ton;
          if (fw > 2 || fh > 2) { if (j === 0) ton += 0.9; else if (i === 0) ton += 0.5; if (j === fh - 1) ton -= 1; else if (i === fw - 1) ton -= 0.6; } else if (fw * fh > 1) ton += j === 0 && i === 0 ? 0.8 : j === fh - 1 && i === fw - 1 ? -0.8 : 0;
          const [u, v] = dlugaY || f === 'up' ? [i, j] : [j, i];
          return ciemniej(kolor(M, b.m, ton, u, v + nr, s, v, fw > 1 ? (i / (fw - 1)) * 2 - 1 : 0, cx - w / 2 + i, cy + h / 2 - j), jasn[f]);
        }))), fw, fh);
      }
      el.push({ from: [cx - w / 2 - p, cy - h / 2 - p, cz - d / 2 - p], to: [cx + w / 2 + p, cy + h / 2 + p, cz + d / 2 + p], rotation: obrot(b.obr), wieko: b.wieko, czesc: b.czesc, faces: F });
    });
    if (pelna) return null;
    if (!el.length) throw new Error('pusty model');
    // gra nie wczyta niczego poza −16…32: wystające części przycinamy
    el = el.map(e => ({ ...e, from: zaok(e.from.map(v => zakres(v, MIN, MAX))), to: zaok(e.to.map(v => zakres(v, MIN, MAX))) })).filter(e => e.from.every((v, i) => v < e.to[i]));
    for (const e of el) { if (!e.rotation) delete e.rotation; if (!e.wieko) delete e.wieko; if (!e.czesc) delete e.czesc; for (const f in e.faces) e.faces[f].texture = '#0'; }
    return { elements: el, S, px, klatek };
  }

  // ---------- trzymanie w grze: dłoń ma wypaść tam, gdzie przy zwykłym przedmiocie ----------
  const D = Math.PI / 180, OBR = {
    x: a => ([x, y, z]) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)],
    y: a => ([x, y, z]) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)],
    z: a => ([x, y, z]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z],
  };
  const R = ([a, b, c]) => v => OBR.x(a * D)(OBR.y(b * D)(OBR.z(c * D)(v)));
  const wokol = (p, { origin: o, axis, angle }) => OBR[axis](angle * D)(p.map((v, j) => v - o[j])).map((v, j) => v + o[j]);
  const obroc = (e, p) => { if (e.rotation) p = wokol(p, e.rotation); return e.uchyl ? wokol(p, e.uchyl) : p; };
  // Otwarte wieko. kat = dowolny kąt na obrazek; bez kąta wersja do gry: 45° i jeden obrót na klocek, bo więcej gra nie przyjmie.
  function otworz(m, spec, kat) {
    const zawias = { origin: [8, ...spec.zawias], axis: 'x', angle: -(kat ?? 45) };
    return { ...m, elements: m.elements.map(e => {
      if (!e.wieko) return e;
      if (kat !== undefined) return { ...e, uchyl: zawias };
      if (!e.rotation) return { ...e, rotation: zawias };
      // klocek z własnym obrotem: jego środek jedzie z wiekiem, a obrót zostaje tylko wokół zawiasu
      const sr = e.from.map((v, i) => (v + e.to[i]) / 2), c = wokol(wokol(sr, e.rotation), zawias), p = c.map((v, i) => v - sr[i]), kat2 = e.rotation.axis === 'x' ? zakres(e.rotation.angle - 45, -45, 45) : -45;
      const from = e.from.map((v, i) => v + p[i]), to = e.to.map((v, i) => v + p[i]); if ([...from, ...to].some(v => v < MIN || v > MAX)) return { ...e, rotation: zawias };
      return { ...e, from: zaok(from), to: zaok(to), rotation: { origin: zaok(c), axis: 'x', angle: kat2 } };
    }) };
  }
  // ---------- animacja części: klatki modelu, które gra przełącza 10 razy na sekundę ----------
  // Część to płyty i klocki z tym samym polem czesc; „wieko” to też wszystko z wieko true. Każda część obraca się wokół jednej osi
  // przez swój punkt i może się przesuwać. Kąty zaokrąglamy do 22.5°, a obrót klocka z własnym obrotem na innej osi zastępuje ruch jego środka:
  // tyle wczyta Minecraft 1.21.4. Klatek jest tyle, żeby 600 dziesiątych sekundy w minucie dzieliło się bez reszty (paczka liczy czas zegarem).
  const FPS = 10, KLATKI = [5, 10, 12, 15, 20, 24, 25, 30, 40];
  const krok = a => Math.round(a / 22.5) * 22.5 + 0;
  const plus = (a, b) => a.map((v, i) => v + b[i]);
  function stanCzesci(c, f) { // kąt i przesunięcie części w chwili f (0–1); między klatkami płynnie, ostatnia przechodzi w pierwszą
    const K = c.klatki, L = [...(K[0][0] > 0 ? [[K.at(-1)[0] - 1, K.at(-1)[1], K.at(-1)[2]]] : []), ...K, ...(K.at(-1)[0] < 1 ? [[K[0][0] + 1, K[0][1], K[0][2]]] : [])];
    const i = Math.max(0, L.findLastIndex(k => k[0] <= f)), a = L[i], b = L[Math.min(i + 1, L.length - 1)], t = b[0] > a[0] ? (f - a[0]) / (b[0] - a[0]) : 0, g = (1 - Math.cos(Math.PI * t)) / 2;
    return { kat: a[1] + (b[1] - a[1]) * g, prz: a[2].map((v, j) => v + (b[2][j] - v) * g) };
  }
  function ruszElement(e, os, kat, P, d) {
    const r = e.rotation, O = r ? r.origin : P, O2 = kat ? wokol(O, { origin: P, axis: os, angle: kat }) : O, t = plus(O2.map((v, i) => v - O[i]), d);
    const n = { ...e, from: plus(e.from, t), to: plus(e.to, t) };
    if (r) n.rotation = { ...r, origin: plus(r.origin, t), ...(r.axis === os && { angle: zakres(r.angle + kat, -45, 45) }) };
    if (n.rotation?.angle === 0) delete n.rotation; // obrót wrócił do zera
    else if (kat) n.rotation = { origin: plus(P, d), axis: os, angle: zakres(kat, -45, 45) };
    return n;
  }
  // m = zbudowany model; null, gdy projekt nie ma ruchu albo żadna część nie istnieje
  function animuj(m, spec) {
    const A = spec.anim; if (!A) return null;
    const czesci = A.czesci.map(c => ({ ...c, el: m.elements.flatMap((e, i) => e.czesc === c.c || (c.c === 'wieko' && e.wieko) ? [i] : []) })).filter(c => c.el.length);
    if (!czesci.length) return null;
    const n = KLATKI.reduce((a, b) => Math.abs(b - A.czas * FPS) < Math.abs(a - A.czas * FPS) ? b : a);
    const klatki = Array.from({ length: n }, (_, k) => {
      const el = [...m.elements];
      for (const c of czesci) {
        const { kat, prz } = stanCzesci(c, k / n), a = krok(kat), d = zaok(prz.map(v => Math.round(v * 4) / 4)); // ćwierć piksela: gładko, a klatki się powtarzają
        for (const i of c.el) {
          const e = ruszElement(el[i], c.os, a, c.punkt, d), from = zaok(e.from.map(v => zakres(v, MIN, MAX))), to = zaok(e.to.map(v => zakres(v, MIN, MAX)));
          el[i] = from.every((v, j) => v < to[j]) ? { ...e, from, to, ...(e.rotation && { rotation: { ...e.rotation, origin: zaok(e.rotation.origin) } }) } : null; // wyjechał poza model: w tej klatce go nie ma
        }
      }
      return el;
    });
    return { fps: FPS, klatki };
  }

  // przód na północ (−z): tak ustawiają modele pluginy z meblami i ModelEngine
  const ZA = { north: 'south', south: 'north', east: 'west', west: 'east', up: 'up', down: 'down' };
  const odwroc = elements => elements.map(({ from: a, to: b, rotation: r, faces, ...e }) => ({
    ...e, from: zaok([16 - b[0], a[1], 16 - b[2]]), to: zaok([16 - a[0], b[1], 16 - a[2]]), ...(r && { rotation: { ...r, origin: zaok([16 - r.origin[0], r.origin[1], 16 - r.origin[2]]), angle: r.axis === 'y' ? r.angle : -r.angle } }),
    faces: Object.fromEntries(Object.entries(faces).map(([f, s]) => [ZA[f], ZA[f] === f ? { ...s, uv: [s.uv[2], s.uv[3], s.uv[0], s.uv[1]] } : s])),
  }));
  const rogi = m => m.elements.flatMap(e => Array.from({ length: 8 }, (_, i) => obroc(e, [0, 1, 2].map(j => (i >> j & 1 ? e.to : e.from)[j])).map(v => v - 8)));
  const ramy = (P, rot) => { const q = P.map(R(rot)); return [0, 1, 2].map(i => [Math.min(...q.map(p => p[i])), Math.max(...q.map(p => p[i]))]); };
  // skrzynka trzymana jak zwykły blok, zmniejszona do jego wielkości
  function trzymanieBloku(m) {
    const P = rogi(m), [X, Y, Z] = ramy(P, [0, 0, 0]), k = 16 / Math.max(...[X, Y, Z].map(([a, b]) => b - a)), sr = [X, Y, Z].map(([a, b]) => (a + b) / 2);
    const daj = (rot, sk, tr) => ({ rotation: rot, translation: zaok(R(rot)(sr.map(v => v * sk * k)).map((v, i) => tr[i] - v)), scale: zaok([sk * k, sk * k, sk * k]) });
    const ikona = [24, -35, 0], [A, B] = ramy(P, ikona), naIkone = 15.6 / Math.max(A[1] - A[0], B[1] - B[0]) / k;
    return { thirdperson_righthand: daj([75, 45, 0], .42, [0, 2.5, 0]), thirdperson_lefthand: daj([75, 45, 0], .42, [0, 2.5, 0]), firstperson_righthand: daj([0, 45, 0], .45, [0, 1, 0]), firstperson_lefthand: daj([0, -45, 0], .45, [0, 1, 0]), gui: daj(ikona, naIkone, [0, 0, 0]), ground: daj([0, 0, 0], .4, [0, 3, 0]), fixed: daj([0, 180, 0], .75, [0, 0, 0]) };
  }
  function trzymanie(m, spec) {
    if (spec.typ === 'skrzynka' || spec.typ === 'obiekt') return trzymanieBloku(m);
    const { k, oczy: c } = TYPY[spec.typ], luk = spec.typ === 'luk', gm = [spec.chwyt[0] - 8, spec.chwyt[1] - 8, 0], gv = luk ? [-2.4, 2.4, 0] : [-4.5, -4.5, 0], P = rogi(m);
    const suma = (a, b, m = 1) => a.map((v, i) => v + m * b[i]);
    // rot = faktyczny obrót, cel = gdzie ma wypaść dłoń (w 1/16 bloku); dla lewej ręki gra sama odwraca Y i Z obrotu oraz X przesunięcia
    const zapis = (rot, cel, sk, lewa) => { const t = suma(cel, R(rot)(gm.map(v => v * sk)), -1).map(v => zakres(v, -80, 80)); return lewa ? { rotation: [rot[0], -rot[1], -rot[2]], translation: zaok([-t[0], t[1], t[2]]), scale: zaok([sk, sk, sk]) } : { rotation: rot, translation: zaok(t), scale: zaok([sk, sk, sk]) }; };
    // zwykły przedmiot leży w grze na skos, nasze modele stoją pionowo, stąd −45°
    const bok = (rot, tr, sk, lewa) => zapis([rot[0], rot[1], rot[2] - 45], suma(lewa ? [-tr[0], tr[1], tr[2]] : tr, R(rot)(gv.map(v => v * sk))), sk * k, lewa);
    const zOczu = lewa => {
      const rot = [0, lewa ? -180 - c.o : c.o, c.p], zn = lewa ? -1 : 1;
      // szeroki model dosuwamy tak, żeby nie wychodził za krawędź okna 16:10 (pole widzenia ręki to w grze 70°)
      const zaDuzo = Math.max(0, ...P.map(p => { const q = R(rot)(suma(p, gm, -1).map(v => v * c.s / 16)); return c.g[0] + zn * q[0] + (c.g[2] + q[2]) * Math.tan(35 * D) * 1.6; }));
      return zapis(rot, [(c.g[0] - zaDuzo - .56) * zn, c.g[1] + .52, c.g[2] + .72].map(v => v * 16), c.s, lewa);
    };
    const dopasuj = (rot, bok, sr = [0, 0, 0]) => { const q = P.map(R(rot)), mn = [0, 1, 2].map(i => Math.min(...q.map(p => p[i]))), mx = [0, 1, 2].map(i => Math.max(...q.map(p => p[i]))), s = Math.min(4, bok / Math.max(mx[0] - mn[0], mx[1] - mn[1])); return { d: { rotation: rot, translation: zaok([0, 1, 2].map(i => sr[i] - (mn[i] + mx[i]) / 2 * s)), scale: zaok([s, s, s]) }, gl: (mx[2] - mn[2]) / 2 * s }; };
    const tp = lewa => luk ? bok([-80, lewa ? 280 : 260, -40], [-1, -2, 2.5], .9, lewa) : bok([0, -90, 55], [0, 4, .5], .85, lewa);
    const ramka = dopasuj([0, 180, -45], 15); ramka.d.translation[2] = Math.round(-Math.max(0, ramka.gl - 1) * 1000) / 1000;
    return { thirdperson_righthand: tp(false), thirdperson_lefthand: tp(true), firstperson_righthand: zOczu(false), firstperson_lefthand: zOczu(true), gui: dopasuj([20, 28, -45], 15.6).d, ground: dopasuj([0, 0, -45], 11, [0, 3, 0]).d, fixed: ramka.d };
  }

  // ---------- obrazek modelu bez karty graficznej: miniatury i arkusz, na którym AI sprawdza swoją pracę ----------
  const SCIANY = { // lewy górny, lewy dolny, prawy dolny, prawy górny róg, patrząc na ściankę
    south: (a, b) => [[a[0], b[1], b[2]], [a[0], a[1], b[2]], [b[0], a[1], b[2]], [b[0], b[1], b[2]]],
    north: (a, b) => [[b[0], b[1], a[2]], [b[0], a[1], a[2]], [a[0], a[1], a[2]], [a[0], b[1], a[2]]],
    east: (a, b) => [[b[0], b[1], b[2]], [b[0], a[1], b[2]], [b[0], a[1], a[2]], [b[0], b[1], a[2]]],
    west: (a, b) => [[a[0], b[1], a[2]], [a[0], a[1], a[2]], [a[0], a[1], b[2]], [a[0], b[1], b[2]]],
    up: (a, b) => [[a[0], b[1], a[2]], [a[0], b[1], b[2]], [b[0], b[1], b[2]], [b[0], b[1], a[2]]],
    down: (a, b) => [[a[0], a[1], b[2]], [a[0], a[1], a[2]], [b[0], a[1], a[2]], [b[0], a[1], b[2]]],
  };
  function obraz(m, rot, W, H, margines = 0.04) {
    const out = new Uint8ClampedArray(W * H * 4), gl = new Float32Array(W * H).fill(-1e9), obr = R(rot), q = rogi(m).map(obr);
    const mn = [0, 1].map(i => Math.min(...q.map(p => p[i]))), mx = [0, 1].map(i => Math.max(...q.map(p => p[i]))), sk = Math.min(W / (mx[0] - mn[0]), H / (mx[1] - mn[1])) * (1 - 2 * margines), sr = [0, 1].map(i => (mn[i] + mx[i]) / 2);
    for (const e of m.elements) for (const f in e.faces) {
      const p = SCIANY[f](e.from, e.to).map(c => obr(obroc(e, c).map(v => v - 8))).map(c => [W / 2 + (c[0] - sr[0]) * sk, H / 2 - (c[1] - sr[1]) * sk, c[2], c]);
      const [A, B, , C] = p, a = [B[0] - A[0], B[1] - A[1]], b = [C[0] - A[0], C[1] - A[1]], wyz = a[0] * b[1] - a[1] * b[0]; if (wyz >= -1e-6) continue; // tył ścianki
      const v1 = B[3].map((v, i) => v - A[3][i]), v2 = C[3].map((v, i) => v - A[3][i]), n = [v1[1] * v2[2] - v1[2] * v2[1], v1[2] * v2[0] - v1[0] * v2[2], v1[0] * v2[1] - v1[1] * v2[0]], l = Math.hypot(...n) || 1;
      const jasn = Math.min(1.08, 0.66 + 0.46 * Math.max(0, (n[0] * -0.35 + n[1] * 0.55 + n[2] * 0.76) / l)), [u1, w1, u2, w2] = e.faces[f].uv.map(v => v * m.S / 16);
      const xs = p.map(c => c[0]), ys = p.map(c => c[1]);
      for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(H - 1, Math.ceil(Math.max(...ys))); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(W - 1, Math.ceil(Math.max(...xs))); x++) {
        const dx = x + 0.5 - A[0], dy = y + 0.5 - A[1], s = (dx * b[1] - dy * b[0]) / wyz, t = (a[0] * dy - a[1] * dx) / wyz; // s w dół ścianki, t w prawo
        if (s < 0 || s > 1 || t < 0 || t > 1) continue;
        const z = A[2] + s * (B[2] - A[2]) + t * (C[2] - A[2]), i = y * W + x; if (z <= gl[i]) continue;
        const tx = Math.min(Math.max(u1, u2) - 1, Math.floor(u1 + t * (u2 - u1))), ty = Math.min(w2 - 1, Math.floor(w1 + s * (w2 - w1))), o = (Math.max(0, ty) * m.S + Math.max(0, tx)) * 4; if (!m.px[o + 3]) continue;
        gl[i] = z; out[i * 4] = m.px[o] * jasn; out[i * 4 + 1] = m.px[o + 1] * jasn; out[i * 4 + 2] = m.px[o + 2] * jasn; out[i * 4 + 3] = 255;
      }
    }
    return out;
  }

  // ---------- poprawianie projektu: pisze go AI, więc nieznane nazwy i zbyt duże liczby zamieniamy na bezpieczne ----------
  const licz = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? zakres(v, a, b) : d;
  const tab = (v, ile) => Array.isArray(v) ? v.slice(0, ile) : [];
  const opcja = (o, n, v) => { if (v !== undefined) o[n] = v; };
  const KATY = [-45, -22.5, 22.5, 45];
  const okrag = ([x, y, r, r2 = r], n = 20) => Array.from({ length: n }, (_, i) => zaok([x + r * Math.cos(i * 2 * Math.PI / n), y + r2 * Math.sin(i * 2 * Math.PI / n)]));
  const liczby = (v, ile, min = ile) => Array.isArray(v) && v.length >= min && v.slice(0, ile).every(x => typeof x === 'number' && Number.isFinite(x));
  const punkt = p => [zakres(p[0], -24, 40), zakres(p[1], -24, 40)];
  function popraw(w) {
    w = w && typeof w === 'object' ? w : {};
    const mat = {};
    for (const [n, m] of Object.entries(w.mat && typeof w.mat === 'object' ? w.mat : {}).slice(0, 14)) {
      const r = tab(m?.r, 6).filter(h => /^#[0-9a-f]{6}$/i.test(h)); if (!r.length || !/^[\p{L}\d-][\p{L}\d_-]{0,23}$/u.test(n)) continue;
      while (r.length < 6) r.push(r.at(-1));
      mat[n] = { r, w: Object.hasOwn(WZORY, m.w) ? m.w : 'gladki', sila: licz(m.sila, 0, 2, 1) }; if (m.plamy && typeof m.plamy === 'object') mat[n].plamy = { m: m.plamy.m, ile: licz(m.plamy.ile, 0, 1, .4), skala: licz(m.plamy.skala, 1, 12, 3) };
      if (Object.hasOwn(RUCHY, m.ruch)) mat[n].ruch = m.ruch;
    }
    if (!Object.keys(mat).length) mat.stal = { r: ['#22252f', '#3c4250', '#626b7d', '#919cae', '#c3ccd8', '#f6fafd'], w: 'metal', sila: 1 };
    const pierwszy = Object.keys(mat)[0], jest = v => typeof v === 'string' && Object.hasOwn(mat, v), Mm = v => v === null ? null : jest(v) ? v : pierwszy;
    for (const m of Object.values(mat)) if (m.plamy && !jest(m.plamy.m)) delete m.plamy;
    const znaki = k => Object.fromEntries(Object.entries(k && typeof k === 'object' ? k : {}).slice(0, 40).filter(([c]) => [...c].length === 1).map(([c, v]) => { v = Array.isArray(v) ? v : [v]; const e = [Mm(v[0]), licz(v[1], -4, 4, 0)]; opcja(e, 2, licz(v[2], .5, 24, undefined)); return [c, e]; }));
    const obrot = (o, c) => { if (!Array.isArray(o) || !['x', 'y', 'z'].includes(o[0]) || typeof o[1] !== 'number') return; const kat = KATY.reduce((a, b) => Math.abs(b - o[1]) < Math.abs(a - o[1]) ? b : a); return Math.abs(o[1]) < 8 ? undefined : [o[0], kat, liczby(o[2], 3) ? o[2].slice(0, 3).map(v => zakres(v, -16, 32)) : c]; };
    let warstw = 0, klockow = 0;
    const warstwa = q => {
      if (!q || typeof q !== 'object' || warstw >= 80) return [];
      const o = { m: Mm(q.m), ton: licz(q.ton, -4, 4, 0), z: licz(q.z, -12, 12, 0) };
      const g = (Array.isArray(q.g) ? q.g : [q.g]).filter(v => typeof v === 'number' && Number.isFinite(v)).slice(0, 10).map(v => zakres(v, .5, 24)); if (g.length) o.g = g;
      opcja(o, 'faz', licz(q.faz, 0, 8, undefined)); opcja(o, 'sila', licz(q.sila, 0, 4, undefined)); opcja(o, 'min', licz(q.min, .5, 12, undefined));
      for (const n of ['pod', 'lustro', 'odbij', 'gladko', 'prosto', 'plaska']) if (q[n] === true) o[n] = true;
      if (jest(q.tylko)) o.tylko = q.tylko;
      const kolo = liczby(q.kolo, 4, 3) ? okrag(q.kolo.map((v, i) => i < 2 ? zakres(v, -24, 40) : zakres(v, .5, 24))) : null;
      if (kolo || Array.isArray(q.ksztalt)) {
        o.ksztalt = kolo || tab(q.ksztalt, 48).filter(p => liczby(p, 2)).map(punkt); if (o.ksztalt.length < 3) return []; o.g ||= [2];
        const otw = tab(q.otwory, 12).map(h => liczby(h, 4, 3) ? okrag(h) : tab(h, 40).filter(p => liczby(p, 2)).map(punkt)).filter(h => h.length > 2); if (otw.length) o.otwory = otw;
      } else if (Array.isArray(q.linia)) {
        o.linia = tab(q.linia, 40).filter(p => liczby(p, 2)).map(p => [...punkt(p), licz(p[2], .4, 10, 1)]); if (o.linia.length < 2) return [];
      } else if (Array.isArray(q.mapa)) {
        o.mapa = tab(q.mapa, N).map(r => [...String(r)].slice(0, N).join('')); o.k = znaki(q.k);
        const gdzie = [...tab(q.miejsca, 12), [q.x, q.y]].filter(p => liczby(p, 2)).map(p => p.slice(0, 2).map(v => Math.round(zakres(v, -40, 40))));
        warstw += gdzie.length; return gdzie.map(([x, y]) => ({ ...o, x, y }));
      } else return [];
      warstw++; return [o];
    };
    const czesc = (o, c) => { if (typeof c === 'string' && /^[\p{L}\d_-]{1,16}$/u.test(c)) o.czesc = c; };
    const plyty = tab(w.plyty, 12).map(p => { const o = { srodek: licz(p?.srodek, -16, 32, 8), dx: licz(p?.dx, -8, 8, 0), dy: licz(p?.dy, -8, 8, 0), warstwy: tab(p?.warstwy, 60).flatMap(warstwa) }; if (p?.os === 'x') o.os = 'x'; if (p?.wieko === true) o.wieko = true; czesc(o, p?.czesc); opcja(o, 'obr', obrot(p?.obr, [8, 8, o.srodek])); return o; }).filter(p => p.warstwy.length);
    const klocki = tab(w.klocki, 160).flatMap(b => {
      if (!b || !liczby(b.s, 3)) return [];
      const k = znaki(b.k), tex = Object.fromEntries(Object.entries(b.tex && typeof b.tex === 'object' ? b.tex : {}).filter(([f]) => ['boki', ...Object.keys(SCIANY)].includes(f)).map(([f, r]) => { r = tab(r, 32).map(x => [...String(x)].slice(0, 32)); const sz = Math.max(0, ...r.map(x => x.length)); return [f, r.map(x => [...x, ...Array(sz - x.length).fill(x.at(-1) ?? ' ')].join(''))]; }).filter(([, r]) => r.length && r[0].length));
      const s = b.s.slice(0, 3).map(v => zakres(v, .2, 48)), m = b.m === null || b.m === undefined ? Object.values(k)[0]?.[0] || pierwszy : Mm(b.m), w = [];
      for (const c0 of liczby(b.c, 3) ? [b.c] : tab(b.c, 24).filter(c => liczby(c, 3))) {
        const c = c0.slice(0, 3).map(v => zakres(v, -16, 32)), o = { c, s, m, ton: licz(b.ton, -4, 4, 0), pow: licz(b.pow, -.2, .5, 0), k, tex }; opcja(o, 'obr', obrot(b.obr, c)); if (b.wieko === true) o.wieko = true; czesc(o, b.czesc); w.push(o);
      }
      // lustro: ten sam klocek po drugiej stronie modelu (x: lewo i prawo, z: przód i tył)
      for (const [os, i, A, B] of [['x', 0, 'east', 'west'], ['z', 2, 'south', 'north']]) if (typeof b.lustro === 'string' && b.lustro.includes(os)) for (const o of [...w]) {
        const odbij = p => p.map((v, j) => j === i ? 16 - v : v), t = { ...o.tex }; delete t[A]; delete t[B]; if (o.tex[A]) t[B] = o.tex[A]; if (o.tex[B]) t[A] = o.tex[B];
        w.push({ ...o, c: odbij(o.c), tex: t, ...(o.obr && { obr: [o.obr[0], o.obr[0] === os ? o.obr[1] : -o.obr[1], odbij(o.obr[2])] }) });
      }
      const wolne = Math.max(0, 260 - klockow); klockow += w.length; return w.slice(0, wolne);
    });
    const nazwa = String(w.nazwa || 'Model').slice(0, 40), typ = Object.hasOwn(TYPY, w.typ) ? w.typ : 'miecz';
    // ruch części: { czas: sekundy pętli, czesci: [{ c: nazwa części, os, punkt: [x, y, z], klatki: [[chwila 0–1, kąt, [dx, dy, dz]?], …] }] }
    const czesci = tab(w.anim?.czesci, 6).flatMap(c => {
      if (!c || typeof c.c !== 'string') return [];
      const klatki = tab(c.klatki, 16).filter(k => Array.isArray(k) && liczby(k, 2)).map(k => [zakres(k[0], 0, 1), zakres(k[1], -90, 90), liczby(k[2], 3) ? k[2].slice(0, 3).map(v => zakres(v, -16, 16)) : [0, 0, 0]]).sort((a, b) => a[0] - b[0]);
      return klatki.length > 1 ? [{ c: c.c.slice(0, 16), os: ['x', 'y', 'z'].includes(c.os) ? c.os : 'y', punkt: liczby(c.punkt, 3) ? c.punkt.slice(0, 3).map(v => zakres(v, -16, 32)) : [8, 8, 8], klatki }] : [];
    });
    return { pomysl: String(w.pomysl || '').slice(0, 300), nazwa, typ, chwyt: liczby(w.chwyt, 2) ? punkt(w.chwyt) : typ === 'luk' ? [8, 8] : [8, -8], ziarno: Math.round(licz(w.ziarno, 1, 9999, 1 + [...nazwa].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 9999, 7))), ...(typ === 'skrzynka' && { zawias: liczby(w.zawias, 2) ? [zakres(w.zawias[0], 0, 31), zakres(w.zawias[1], -16, 32)] : [10, 0] }), ...(czesci.length && { anim: { czas: licz(w.anim.czas, .5, 4, 2), czesci } }), mat, plyty, klocki };
  }
  // odpowiedź AI: JSON, czasem z blokiem kodu albo zdaniem dookoła
  const json = t => JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));

  return { TYPY, WZORY: Object.keys(WZORY), RUCHY: Object.keys(RUCHY), popraw, json, ruszaSie, zbuduj, otworz, animuj, odwroc, trzymanie, obraz };
})();
module.exports = PixelModel;

(function (g) {
  const be = (n, b) => { const a = new Uint8Array(b); for (let i = b - 1; i >= 0; i--) { a[i] = n & 255; n = Math.floor(n / 256); } return a; };
  const txt = s => Uint8Array.from(s, c => c.charCodeAt(0));
  const sklej = l => { let n = 0; for (const a of l) n += a.length; const o = new Uint8Array(n); let p = 0; for (const a of l) { o.set(a, p); p += a.length; } return o; };
  const doWielokrotnosci = (a, m) => a.length % m ? sklej([a, new Uint8Array(m - a.length % m)]) : a;

  function packBits(r, n, o, p) {
    let i = 0;
    while (i < n) {
      let j = i + 1;
      while (j < n && j - i < 128 && r[j] === r[i]) j++;
      if (j - i >= 3) { o[p++] = 257 - (j - i); o[p++] = r[i]; i = j; continue; }
      let k = i;
      while (k < n && k - i < 128 && !(k + 2 < n && r[k] === r[k + 1] && r[k] === r[k + 2])) k++;
      o[p++] = k - i - 1;
      for (let m = i; m < k; m++) o[p++] = r[m];
      i = k;
    }
    return p;
  }

  function kanal(rgba, W, x0, y0, w, h, c) {
    const wiersz = new Uint8Array(w), dane = new Uint8Array(h * (w + Math.ceil(w / 128) + 1)), dl = new Uint8Array(h * 2);
    let p = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0, o = ((y0 + y) * W + x0) * 4 + c; x < w; x++, o += 4) wiersz[x] = rgba[o];
      const s = p;
      p = packBits(wiersz, w, dane, p);
      dl[y * 2] = (p - s) >> 8; dl[y * 2 + 1] = (p - s) & 255;
    }
    return { dl, dane: dane.subarray(0, p) };
  }

  function ramka(rgba, W, H) {
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0, o = y * W * 4 + 3; x < W; x++, o += 4) if (rgba[o]) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return x1 < 0 ? [0, 0, 0, 0] : [x0, y0, x1 + 1, y1 + 1];
  }

  function nazwa(s) {
    const a = txt(s.normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/[^\x20-\x7e]/g, '_').slice(0, 31));
    const pascal = doWielokrotnosci(sklej([Uint8Array.of(a.length), a]), 4);
    const u = new Uint8Array(4 + s.length * 2);
    u.set(be(s.length, 4));
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); u[4 + i * 2] = c >> 8; u[5 + i * 2] = c & 255; }
    const luni = doWielokrotnosci(u, 4);
    return sklej([pascal, txt('8BIM'), txt('luni'), be(luni.length, 4), luni]);
  }

  // warstwy od spodu: [{nazwa, dane: RGBA W*H}], scalone: RGBA W*H
  g.zapiszPSD = function (W, H, warstwy, scalone) {
    const rekordy = [], obrazy = [];
    for (const l of warstwy) {
      const [x0, y0, x1, y1] = ramka(l.dane, W, H), w = x1 - x0, h = y1 - y0;
      const kan = [3, 0, 1, 2].map(c => w && h ? sklej([Uint8Array.of(0, 1), ...Object.values(kanal(l.dane, W, x0, y0, w, h, c))]) : Uint8Array.of(0, 0));
      const extra = sklej([be(0, 4), be(0, 4), nazwa(l.nazwa)]);
      rekordy.push(sklej([
        be(y0, 4), be(x0, 4), be(y1, 4), be(x1, 4), be(4, 2),
        ...kan.flatMap((k, i) => [be([65535, 0, 1, 2][i], 2), be(k.length, 4)]),
        txt('8BIM'), txt('norm'), Uint8Array.of(255, 0, 0, 0), be(extra.length, 4), extra,
      ]));
      obrazy.push(...kan);
    }
    const info = doWielokrotnosci(sklej([be(65536 - warstwy.length, 2), ...rekordy, ...obrazy]), 4);
    const maska = sklej([be(info.length, 4), info, be(0, 4)]);
    const sc = [0, 1, 2, 3].map(c => kanal(scalone, W, 0, 0, W, H, c));
    return sklej([
      txt('8BPS'), be(1, 2), new Uint8Array(6), be(4, 2), be(H, 4), be(W, 4), be(8, 2), be(3, 2),
      be(0, 4), be(0, 4),
      be(maska.length, 4), maska,
      Uint8Array.of(0, 1), ...sc.map(k => k.dl), ...sc.map(k => k.dane),
    ]);
  };
})(typeof window !== 'undefined' ? window : globalThis);

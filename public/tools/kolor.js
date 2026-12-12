// Wybór koloru zamiast systemowego okna: pole barw, suwak odcienia i pole HEX.
// Każdy <input type="color"> zostaje na miejscu (klikalny jest tylko jego rodzic) i dostaje zwykłe zdarzenia 'input',
// więc kod generatora działa bez zmian. Pola <input class="hex" data-for="id"> to wpisywanie HEX obok kolorowego kółka.
(() => {
  const doHsv = h => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
    let o = 0;
    if (d) o = 60 * (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4);
    return [o, mx ? d / mx : 0, mx];
  };
  const doHex = (h, s, v) => {
    const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return '#' + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
  };
  // „f80”, „#FF8800”, „ff8800” → „#ff8800”; zły wpis → null
  const czytaj = t => {
    const m = String(t).trim().replace(/^#/, '').toLowerCase();
    if (/^[0-9a-f]{6}$/.test(m)) return '#' + m;
    if (/^[0-9a-f]{3}$/.test(m)) return '#' + [...m].map(c => c + c).join('');
    return null;
  };

  const el = document.createElement('div');
  el.className = 'kp';
  el.hidden = true;
  el.innerHTML = '<div class="kp-pole"><i></i></div><input class="kp-odcien" type="range" min="0" max="360" step="1" aria-label="Odcień">' +
    '<div class="hexrow"><span class="hexk"></span><b>#</b><input class="kp-hex" maxlength="7" spellcheck="false" autocomplete="off" aria-label="Kolor HEX"></div>';
  const pole = el.querySelector('.kp-pole'), znak = pole.firstChild, odcien = el.querySelector('.kp-odcien'), hexIn = el.querySelector('.kp-hex');
  let cel = null, kotwica = null, H = 0, Sat = 0, V = 0;

  const pokaz = (bezHex) => {
    const c = doHex(H, Sat, V);
    pole.style.setProperty('--h', `hsl(${H} 100% 50%)`);
    znak.style.left = Sat * 100 + '%'; znak.style.top = (1 - V) * 100 + '%'; znak.style.background = c;
    odcien.value = H;
    el.querySelector('.hexk').style.setProperty('--c', c);
    if (!bezHex) hexIn.value = c.slice(1).toUpperCase();
  };
  const ustaw = (bezHex) => {
    const c = doHex(H, Sat, V);
    pokaz(bezHex);
    if (cel && cel.value !== c) { cel.value = c; cel.dispatchEvent(new Event('input', { bubbles: true })); }
    synchronizuj();
  };
  const pozycja = () => {
    if (el.hidden || !kotwica) return;
    const r = kotwica.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    const x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    const y = r.bottom + 8 + h <= innerHeight - 8 ? r.bottom + 8 : Math.max(8, r.top - 8 - h);
    el.style.left = x + 'px'; el.style.top = y + 'px';
  };
  const otworz = (inp) => {
    if (!el.isConnected) document.body.append(el);
    cel = inp;
    kotwica = inp.offsetWidth > 4 ? inp : inp.parentElement;
    [H, Sat, V] = doHsv(czytaj(inp.value) || '#000000');
    el.hidden = false;
    pokaz();
    pozycja();
  };
  const zamknij = () => { el.hidden = true; cel = kotwica = null; };

  // klik w kolor (albo w etykietę, która go obejmuje) otwiera okienko zamiast systemowego
  document.addEventListener('click', e => {
    const t = e.target;
    const inp = t.matches?.('input[type=color]') ? t : t.closest?.('label')?.querySelector('input[type=color]');
    if (!inp) return;
    e.preventDefault();
    if (cel === inp && !el.hidden) zamknij(); else otworz(inp);
  }, true);
  document.addEventListener('pointerdown', e => {
    if (el.hidden || el.contains(e.target) || kotwica?.contains(e.target) || e.target.closest?.('label')?.contains(cel)) return;
    zamknij();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden) zamknij(); });
  addEventListener('scroll', pozycja, true);
  addEventListener('resize', pozycja);

  let ciag = false;
  const zPola = e => {
    const r = pole.getBoundingClientRect();
    Sat = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    V = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    ustaw();
  };
  pole.addEventListener('pointerdown', e => { ciag = true; pole.setPointerCapture(e.pointerId); zPola(e); e.preventDefault(); });
  pole.addEventListener('pointermove', e => { if (ciag) zPola(e); });
  pole.addEventListener('pointerup', () => { ciag = false; });
  odcien.addEventListener('input', () => { H = +odcien.value; ustaw(); });
  hexIn.addEventListener('input', () => {
    const c = czytaj(hexIn.value);
    if (!c) return;
    const [h, s, v] = doHsv(c);
    if (s) H = h; // szary nie zmienia odcienia na suwaku
    Sat = s; V = v;
    ustaw(true);
  });
  hexIn.addEventListener('blur', () => pokaz());

  // pola HEX obok kółek: wpis zmienia kolor, zmiana koloru odświeża pole
  function synchronizuj() {
    document.querySelectorAll('input.hex[data-for]').forEach(h => {
      const k = document.getElementById(h.dataset.for);
      if (!k) return;
      if (document.activeElement !== h) h.value = k.value.slice(1).toUpperCase();
      k.parentElement.style.setProperty('--c', k.value);
    });
  }
  document.addEventListener('input', e => {
    const h = e.target;
    if (h.matches?.('input.hex[data-for]')) {
      const c = czytaj(h.value), k = document.getElementById(h.dataset.for);
      if (c && k && k.value !== c) { k.value = c; k.dispatchEvent(new Event('input', { bubbles: true })); }
      if (c && k) k.parentElement.style.setProperty('--c', c);
    } else if (h.matches?.('input[type=color]')) synchronizuj();
  });
  document.addEventListener('focusout', e => { if (e.target.matches?.('input.hex[data-for]')) synchronizuj(); });
  window.kolorSync = synchronizuj;
  synchronizuj(); // strona mogła ustawić kolory, zanim ten plik się wczytał
})();

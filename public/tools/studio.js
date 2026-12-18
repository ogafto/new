/*
 * Wspólne dla generatorów z AI (ikony, ramki, modele): zamek z kodem z Discorda, pole jak w czacie, kręcące się kółko
 * na scenie, póki AI pracuje, i biblioteka (Wygenerowane / Gotowe) jako przewijany pasek. Wygląd w afto.css (.studio, .zamek).
 * studio({ kod: adres stanu kodu, naDostep(d), nowa() }) → { dostep, zajety, stan, kontekst, zakladka, trwa }
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- wołane ze stron generatorów
function studio({ kod, naDostep, nowa }) {
  const $ = s => document.querySelector(s);
  const wyslij = $('#wyslij'), strzalka = wyslij.firstElementChild;
  let trwa = false, czekam = 0, odlicz = 0, otwarte = false;

  const stan = (t, zle) => { $('#stan').textContent = t || ''; $('#stan').classList.toggle('zle', !!zle); };
  const przycisk = () => {
    wyslij.disabled = trwa || czekam > 0; wyslij.setAttribute('aria-busy', trwa);
    wyslij.replaceChildren(czekam > 0 && !trwa ? String(czekam) : strzalka); // przerwa między generowaniami: sekundy w przycisku
  };
  // tekst = co robi AI (kółko na środku sceny), false = koniec
  function zajety(tekst) {
    trwa = !!tekst; document.body.classList.toggle('trwa', trwa);
    $('#krecek').hidden = !trwa; $('#krecek-t').textContent = tekst || ''; przycisk();
    if (trwa) stan('');
  }
  function odliczaj(ms) {
    const koniec = Date.now() + ms; clearInterval(odlicz);
    const tik = () => { czekam = Math.max(0, Math.ceil((koniec - Date.now()) / 1000)); przycisk(); if (!czekam) clearInterval(odlicz); };
    tik(); odlicz = setInterval(tik, 250);
  }

  // Płatny dostęp: bez kodu całe narzędzie jest zamknięte, a serwer nie poda też przykładów
  const kodStan = (t, zle) => { $('#kod-stan').textContent = t || ''; $('#kod-stan').classList.toggle('zle', !!zle); };
  // strona mogła zacząć słuchać później niż przyszedł stan kodu: na „kod?” wysyłamy go jeszcze raz
  let stanKodu = null;
  addEventListener('message', e => { if (e.origin === location.origin && e.data?.afto === 'kod?' && stanKodu) parent.postMessage(stanKodu, location.origin); });
  async function dostep(d, blad) {
    d = d || await fetch(kod).then(r => r.json()).catch(() => ({ dostep: false }));
    $('#zamek').hidden = !!d.dostep; $('#studio').hidden = !d.dostep;
    const wRamce = parent !== window; // na afto.works nagłówek nad ramką pokazuje, ile jeszcze ważny jest kod
    stanKodu = { afto: 'kod', dostep: !!d.dostep, admin: !!d.admin, expires: d.expires || 0 };
    if (wRamce) parent.postMessage(stanKodu, location.origin);
    if (!d.dostep) return kodStan(blad || d.blad, true);
    // tylko czas kodu, bez liczby sztuk (ilości będą w pakietach na kontach); na afto.works czas jest w nagłówku nad ramką
    $('#konto').textContent = d.admin || wRamce ? '' : `Kod ważny do ${new Date(d.expires).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' })}`;
    if (d.wait) odliczaj(d.wait);
    if (!otwarte) { otwarte = true; naDostep?.(d); }
  }
  $('#kod').addEventListener('submit', async e => {
    e.preventDefault();
    const b = $('#aktywuj'); b.disabled = true; b.setAttribute('aria-busy', true); kodStan('');
    try {
      const r = await fetch(kod, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kod: $('#kod-in').value }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) kodStan(j.blad || 'Nie udało się, spróbuj jeszcze raz', true); else dostep(j);
    } catch { kodStan('Brak połączenia, spróbuj jeszcze raz', true); }
    b.disabled = false; b.setAttribute('aria-busy', false);
  });

  // „Zmieniasz: …”: następna wiadomość poprawia albo animuje wybraną rzecz; „Nowa” wraca do tworzenia od zera
  const opis = $('#opis'), PUSTE = opis.placeholder;
  try { const z = sessionStorage.getItem('afto-opis'); if (z) { opis.value = z; sessionStorage.removeItem('afto-opis'); } } catch { /* bez dostępu do pamięci karty */ } // opis wpisany na Starcie /narzedzia
  function kontekst(nazwa, podpowiedz) {
    $('#kontekst').hidden = !nazwa; $('#kontekst b').textContent = nazwa || '';
    opis.placeholder = nazwa ? podpowiedz : PUSTE;
  }
  $('#nowa').addEventListener('click', () => { kontekst(null); nowa?.(); opis.focus(); });
  opis.addEventListener('input', () => { if ($('#stan').classList.contains('zle')) stan(''); });

  // biblioteka: zakładki; kółko myszy przewija pasek w bok
  const bib = $('#bib');
  function zakladka(k) {
    bib.querySelectorAll('[data-b]').forEach(b => { const on = b.dataset.b === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    bib.querySelectorAll('.bib-lista').forEach(l => { l.hidden = l.id !== k; });
  }
  bib.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.b) zakladka(b.dataset.b);
  });
  bib.addEventListener('wheel', e => {
    const l = e.target.closest('.bib-lista');
    if (!l || Math.abs(e.deltaX) > Math.abs(e.deltaY) || l.scrollWidth <= l.clientWidth) return;
    e.preventDefault(); l.scrollLeft += e.deltaY;
  }, { passive: false });

  return { dostep, zajety, stan, kontekst, zakladka, get trwa() { return trwa; } };
}

/*
 * Wysuwane okienka nad przyciskami w pasku (animacja, format, rozmiar, „Podmienia”): szkło nad sceną, otwarte jedno naraz.
 * Zamyka je klik obok, Esc i zmiana rozmiaru okna. Okienko stoi nad swoim przyciskiem, przy prawej krawędzi wyrównane do prawej.
 */
function zamknijWysuwy(oprocz) {
  document.querySelectorAll('.rozwijka[aria-expanded="true"]').forEach(b => {
    if (b === oprocz) return;
    b.setAttribute('aria-expanded', false); document.getElementById(b.getAttribute('aria-controls')).hidden = true;
  });
}
document.addEventListener('pointerdown', e => { if (!e.target.closest('.wysuw,.rozwijka')) zamknijWysuwy(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') zamknijWysuwy(); });
addEventListener('resize', () => zamknijWysuwy());
function rozwijka(przycisk, panel, poOtwarciu) {
  panel.classList.add('wysuw');
  przycisk.addEventListener('click', () => {
    const otworz = panel.hidden; zamknijWysuwy(przycisk);
    panel.hidden = !otworz; przycisk.setAttribute('aria-expanded', otworz); if (!otworz) return;
    poOtwarciu?.();
    // kafelki w równych rzędach, okienko dokładnie na ich szerokość (bez pustego miejsca z prawej)
    const t = !panel.classList.contains('lista') && panel.firstElementChild;
    if (t) { const n = panel.children.length, max = Math.max(1, Math.floor((panel.offsetParent.clientWidth - 22) / (t.offsetWidth + 6))); panel.style.setProperty('--kol', Math.ceil(n / Math.ceil(n / max))); }
    const sc = panel.offsetParent.getBoundingClientRect(), b = przycisk.getBoundingClientRect(), w = panel.offsetWidth;
    const zPrawej = b.left + b.width / 2 > sc.left + sc.width / 2;
    const x = Math.max(8, Math.min((zPrawej ? b.right - w : b.left) - sc.left, sc.width - w - 8));
    panel.style.left = x + 'px'; panel.style.bottom = sc.bottom - b.top + 8 + 'px';
    panel.style.setProperty('--z', b.left + b.width / 2 - sc.left - x + 'px'); // rozwija się od przycisku
  });
}
const zwin = przycisk => { przycisk.setAttribute('aria-expanded', false); document.getElementById(przycisk.getAttribute('aria-controls')).hidden = true; };

/*
 * Wybór z listy (rozmiar pliku, format ramki, przedmiot do podmiany): przycisk pokazuje wybraną nazwę, okienko całą listę.
 * lista: [{ v, nazwa, opis?, ksztalt?: [szer, wys] }]; wybór zamyka okienko
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- wołane ze stron generatorów
function wyborListy(sel, { wybierz }) {
  const przycisk = document.querySelector(sel), panel = document.getElementById(przycisk.getAttribute('aria-controls'));
  panel.classList.add('lista'); rozwijka(przycisk, panel);
  panel.addEventListener('click', e => { const b = e.target.closest('.opcja'); if (b) { zwin(przycisk); wybierz(b.dataset.v); } });
  function ustaw(lista, v) {
    przycisk.querySelector('b').textContent = (lista.find(o => o.v === v) || {}).nazwa || '';
    panel.replaceChildren(...lista.map(o => {
      const b = document.createElement('button'), on = o.v === v; b.type = 'button'; b.className = 'opcja'; b.dataset.v = o.v;
      if (o.ksztalt) { const k = document.createElement('span'), i = document.createElement('i'); k.className = 'ksztalt'; i.style.cssText = `--w:${o.ksztalt[0]}px;--h:${o.ksztalt[1]}px`; k.append(i); b.append(k); }
      b.append(o.nazwa); if (o.opis) b.append(Object.assign(document.createElement('small'), { textContent: o.opis }));
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); return b;
    }));
  }
  return { ustaw };
}

/*
 * Wybór animacji: przycisk z nazwą, w okienku ta sama rzecz w każdej animacji.
 * Klatki leżą na obrazku jedna pod drugą (tak podaje je serwer), 100 ms każda. Kafelki budują się tylko przy zmianie rzeczy.
 * lista: [{ v, nazwa, src }], klatek(obraz, v) = ile klatek ma obraz, bok = rozmiar podglądu w kafelku, wys = jego wysokość, póki się wczytuje
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- wołane ze stron generatorów
function wyborRuchu({ wybierz, klatek, bok = 64, wys = bok }) {
  const przycisk = document.querySelector('#ruch-btn'), pasek = document.querySelector('#ruchy-pasek');
  let opcje = null, wybrany = '', klucz = '', kafle = [], k = 0;
  rozwijka(przycisk, pasek, buduj);
  pasek.addEventListener('click', e => { const b = e.target.closest('.ruch'); if (b) wybierz(b.dataset.v); });
  setInterval(() => {
    if (pasek.hidden) return; k++;
    for (const t of kafle) if (t.n > 1) rysuj(t);
  }, 100);
  function rysuj(t) {
    const o = t.obraz, h = o.naturalHeight / t.n, x = t.c.getContext('2d');
    x.imageSmoothingEnabled = false; x.clearRect(0, 0, t.c.width, t.c.height); x.drawImage(o, 0, (k % t.n) * h, o.naturalWidth, h, 0, 0, t.c.width, t.c.height);
  }
  // kafelki (i zapytania o ich klatki) dopiero po rozwinięciu, i tylko gdy zmieniła się rzecz albo jej kolory
  function buduj() {
    if (pasek.hidden || !opcje) return;
    const nowy = opcje.map(o => o.v + '=' + o.src).join('|');
    if (nowy !== klucz) {
      klucz = nowy;
      kafle = opcje.map(o => {
        const b = document.createElement('button'), c = document.createElement('canvas'), obraz = new Image(), t = { b, c, obraz, n: 1 };
        b.type = 'button'; b.className = 'ruch'; b.dataset.v = o.v; b.append(c, o.nazwa);
        c.width = bok; c.height = wys; // miejsce zajęte od razu, okienko nie skacze przy wczytywaniu
        obraz.onload = () => {
          t.n = klatek(obraz, o.v); const s = Math.min(bok / obraz.naturalWidth, bok / (obraz.naturalHeight / t.n));
          c.width = Math.round(obraz.naturalWidth * s); c.height = Math.round(obraz.naturalHeight / t.n * s); rysuj(t);
        };
        obraz.src = o.src; return t;
      });
      pasek.replaceChildren(...kafle.map(t => t.b));
    }
    kafle.forEach(t => { const on = t.b.dataset.v === wybrany; t.b.classList.toggle('on', on); t.b.setAttribute('aria-pressed', on); });
  }
  // lista = null chowa cały wybór (np. przykład bez animacji)
  function ustaw(lista, v) {
    opcje = lista; wybrany = v; przycisk.hidden = !lista;
    if (!lista) { pasek.hidden = true; przycisk.setAttribute('aria-expanded', false); return; }
    przycisk.querySelector('b').textContent = (lista.find(o => o.v === v) || lista[0]).nazwa;
    buduj();
  }
  return { ustaw };
}

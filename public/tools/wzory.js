/*
 * Pole opisu jak w czacie, we wszystkich generatorach z AI (ikony, ramki, modele): spinacz w polu, wklejanie (Ctrl+V)
 * i przeciąganie zdjęć albo screenów. Nad polem miniatury, kliknięcie miniatury ją usuwa. Obrazki zmniejszamy w przeglądarce.
 * Serwer jeszcze raz je sprawdza i zmniejsza (src/lib/obrazki-osoby.ts) i nigdzie ich nie zapisuje.
 * wzory({ tekst: <input> z opisem, lista: <div> na miniatury }) → { dane(): do 3 obrazków jako data URL, wyczysc() }
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- wołane ze stron generatorów
function wzory({ tekst, lista, max = 3 }) {
  let dane = [];
  const pole = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', multiple: true, hidden: true });
  const przycisk = Object.assign(document.createElement('button'), { type: 'button', className: 'spinacz', title: 'Dodaj zdjęcie albo screena (możesz też wkleić Ctrl+V)' });
  przycisk.setAttribute('aria-label', 'Dodaj zdjęcie albo screena');
  przycisk.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5 12.4 20.1a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/></svg>';
  tekst.parentNode.classList.add('z-plikiem'); tekst.parentNode.prepend(przycisk, pole); // spinacz na początku pola, przed plakietką „Zmieniasz …”

  const pokaz = () => {
    lista.hidden = !dane.length;
    lista.replaceChildren(...dane.map((u, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'wzor'; b.title = 'Usuń obrazek'; b.setAttribute('aria-label', `Usuń obrazek ${i + 1}`);
      b.append(Object.assign(new Image(), { src: u, alt: '' }));
      b.addEventListener('click', () => { dane.splice(i, 1); pokaz(); tekst.focus(); });
      return b;
    }));
    przycisk.disabled = dane.length >= max;
  };
  // mała grafika pikselowa zostaje PNG bez rozmywania, duży screen idzie jako JPG do 1024 px
  const zmniejsz = plik => new Promise((ok, zle) => {
    const o = new Image(), url = URL.createObjectURL(plik);
    o.onload = () => {
      URL.revokeObjectURL(url);
      const bok = Math.max(o.naturalWidth, o.naturalHeight), k = Math.min(1, 1024 / bok), c = document.createElement('canvas'), x = c.getContext('2d'), maly = bok <= 256;
      c.width = Math.max(1, Math.round(o.naturalWidth * k)); c.height = Math.max(1, Math.round(o.naturalHeight * k));
      if (!maly) { x.fillStyle = '#2b2d31'; x.fillRect(0, 0, c.width, c.height); } // JPG nie ma przezroczystości
      x.imageSmoothingEnabled = !maly; x.drawImage(o, 0, 0, c.width, c.height);
      ok(maly ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .88));
    };
    o.onerror = () => { URL.revokeObjectURL(url); zle(new Error('zły obrazek')); };
    o.src = url;
  });
  const dodaj = async pliki => {
    for (const p of [...pliki].filter(p => p.type.startsWith('image/')).slice(0, max - dane.length)) { try { dane.push(await zmniejsz(p)); } catch { /* nie obrazek: pomijamy */ } }
    pokaz();
  };

  przycisk.addEventListener('click', () => pole.click());
  pole.addEventListener('change', async () => { await dodaj(pole.files); pole.value = ''; });
  tekst.addEventListener('paste', e => { const p = [...e.clipboardData.files]; if (p.some(f => f.type.startsWith('image/'))) { e.preventDefault(); dodaj(p); } });
  const cel = tekst.closest('form') || tekst.parentNode, zPlikami = e => e.dataTransfer?.types.includes('Files');
  cel.addEventListener('dragover', e => { if (zPlikami(e)) { e.preventDefault(); cel.classList.add('nad'); } });
  cel.addEventListener('dragleave', e => { if (!cel.contains(e.relatedTarget)) cel.classList.remove('nad'); });
  cel.addEventListener('drop', e => { if (!zPlikami(e)) return; e.preventDefault(); cel.classList.remove('nad'); dodaj(e.dataTransfer.files); });
  pokaz();
  return { dane: () => dane.slice(), wyczysc: () => { dane = []; pokaz(); } };
}

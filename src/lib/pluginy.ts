/*
 * Model 3D jako gotowe pliki do ItemsAdder, Oraxen i Nexo: trzy foldery, każdy ułożony jak folder pluginu na serwerze.
 * Przedmiot jest osobny, zwykły miecz czy kilof na serwerze wygląda jak dotąd. Wszystko nazywa się id, więc kolejny model niczego nie nadpisze.
 * CZYTAJ.txt opisuje cały zip, który składa paczka w models.ts.
 */
type Bryla = { gui_light: string; elements: unknown; display: unknown };

export function plikiPluginow(id: string, nazwa: string, przedmiot: string, bryla: Bryla, png: Buffer): Record<string, Buffer | string> {
  const tytul = JSON.stringify(nazwa), material = przedmiot.toUpperCase(), luk = przedmiot === "bow";
  // tekstura zawsze w folderze item, bo tylko stamtąd gra sama bierze obrazki do modeli przedmiotów
  const model = (tekstura: string) => JSON.stringify({ ...bryla, textures: { 0: tekstura, particle: tekstura } });
  const ia = `ItemsAdder/contents/${id}/resourcepack/assets/${id}`, nexo = `Nexo/pack/external_packs/${id}/assets/${id}`;
  return {
    "CZYTAJ.txt": `${nazwa} - afto.works
Minecraft Java 1.21.4 lub nowszy.

Weź tylko to, czego potrzebujesz:
Minecraft - gotowa paczka zasobów do gry
ItemsAdder, Oraxen, Nexo - pliki do pluginu na serwerze
Blockbench - model do edycji
Tekstury - tekstura PNG

MINECRAFT
1. Plik ${id}.zip z folderu Minecraft wrzuć do folderu resourcepacks, bez rozpakowywania
2. W grze wejdź w Opcje, Paczki zasobów i włącz paczkę
3. Nowy wygląd ma teraz przedmiot minecraft:${przedmiot}

PLUGINY
Kopiuj pliki dokładnie tam, gdzie niżej. Nie podmieniaj całych folderów w plugins, bo skasujesz swoje pliki.
Jeśli jakiegoś folderu nie ma, utwórz go.

ItemsAdder
1. Folder ItemsAdder/contents/${id} skopiuj do plugins/ItemsAdder/contents/
2. Na serwerze wpisz /iazip
3. Przedmiot dostaniesz komendą /iaget ${id}:${id}

Oraxen
1. Plik Oraxen/items/${id}.yml skopiuj do plugins/Oraxen/items/
2. Plik Oraxen/pack/models/item/${id}.json skopiuj do plugins/Oraxen/pack/models/item/
3. Plik Oraxen/pack/textures/item/${id}.png skopiuj do plugins/Oraxen/pack/textures/item/
4. Zrestartuj serwer
5. Przedmiot znajdziesz w /oraxen inventory

Nexo
1. Plik Nexo/items/${id}.yml skopiuj do plugins/Nexo/items/
2. Folder Nexo/pack/external_packs/${id} skopiuj do plugins/Nexo/pack/external_packs/
3. Na serwerze wpisz /nexo reload
4. Przedmiot znajdziesz w /nexo inventory

EDYCJA W BLOCKBENCHU
1. Otwórz plik ${id}.bbmodel w programie Blockbench
2. Po zmianach wybierz File, Export, Export Block/Item Model i zapisz jako ${id}.json
3. Podmień tym plikiem stary ${id}.json z folderu models/item: w swoim pluginie albo w paczce z folderu Minecraft (rozpakuj ją, gra czyta też zwykły folder)
4. Zmienioną teksturę zapisz jako ${id}.png i podmień w folderze textures/item
5. Tylko Oraxen: w nowym ${id}.json zamień ${id}:item/${id} na item/${id}
6. W pluginie na koniec znowu /iazip (ItemsAdder), restart serwera (Oraxen) albo /nexo reload (Nexo)
`,
    [`ItemsAdder/contents/${id}/configs/${id}.yml`]: `info:
  namespace: ${id}
items:
  ${id}:
    name: ${tytul}
    display_name: ${tytul} # ItemsAdder 4.0.8 i starsze
    resource:
      material: ${material}
      generate: false
      model_path: item/${id}
`,
    [`${ia}/models/item/${id}.json`]: model(`${id}:item/${id}`),
    // ItemsAdder szuka przy łuku trzech modeli naciągania, u nas wyglądają tak samo
    ...(luk && Object.fromEntries([0, 1, 2].map((n) => [`${ia}/models/item/${id}_${n}.json`, JSON.stringify({ parent: `${id}:item/${id}` })]))),
    [`${ia}/textures/item/${id}.png`]: png,
    [`Oraxen/items/${id}.yml`]: `${id}:
  name: ${tytul}
  material: ${material}
  pack:
    generate_model: false
    model: item/${id}
  # to samo dla starszych wersji Oraxena
  itemname: ${tytul}
  Pack:
    generate_model: false
    model: item/${id}
`,
    [`Oraxen/pack/models/item/${id}.json`]: model(`item/${id}`),
    [`Oraxen/pack/textures/item/${id}.png`]: png,
    [`Nexo/items/${id}.yml`]: `${id}:
  itemname: ${tytul}
  material: ${material}
  Pack:
    model: ${id}:item/${id}
`,
    [`${nexo}/models/item/${id}.json`]: model(`${id}:item/${id}`),
    [`${nexo}/textures/item/${id}.png`]: png,
  };
}

/*
 * Model 3D jako gotowe pliki do ItemsAdder, Oraxen i Nexo: trzy foldery, każdy ułożony jak folder pluginu na serwerze.
 * Przedmiot jest osobny, zwykły miecz czy kilof na serwerze wygląda jak dotąd. Wszystko nazywa się id, więc kolejny model niczego nie nadpisze.
 * Skrzynka to mebel stawiany na ziemi, w dwóch wersjach: zamknięta (id) i otwarta (id_open).
 * obrazki: rozszerzenie → plik, czyli tekstura PNG i przy animacji jeszcze jej opis .png.mcmeta.
 * CZYTAJ.txt opisuje cały zip, który składa paczka w models.ts.
 */
type Bryla = { gui_light: string; elements: unknown; display: unknown };

// czesci: model ma ruch części; działa w paczce do gry i w ModelEngine, pluginy z przedmiotami dostają model bez ruchu
export function plikiPluginow(id: string, nazwa: string, przedmiot: string, bryla: Bryla, obrazki: Record<string, Buffer | string>, otwarta?: Bryla, czesci = false): Record<string, Buffer | string> {
  const luk = przedmiot === "bow", skrzynka = !!otwarta, material = skrzynka ? "PAPER" : przedmiot.toUpperCase();
  // tylko z folderu item gra sama bierze obrazki do modeli przedmiotów, a z folderu block także do bloków
  const typ = skrzynka ? "block" : "item";
  const wersje: [string, string, Bryla][] = [[id, JSON.stringify(nazwa), bryla], ...(otwarta ? [[`${id}_open`, JSON.stringify(`${nazwa} (otwarta)`), otwarta] as [string, string, Bryla]] : [])];
  const model = (b: Bryla, tekstura: string) => JSON.stringify({ ...b, textures: { 0: tekstura, particle: tekstura } });
  const tekstury = (gdzie: string) => Object.fromEntries(Object.entries(obrazki).map(([r, d]) => [`${gdzie}/textures/${typ}/${id}${r}`, d]));
  const modele = (gdzie: string, tekstura: string) => Object.fromEntries(wersje.map(([n, , b]) => [`${gdzie}/models/${typ}/${n}.json`, model(b, tekstura)]));
  const ruchoma = Object.keys(obrazki).length > 1;
  const ia = `ItemsAdder/contents/${id}/resourcepack/assets/${id}`, nexo = `Nexo/pack/external_packs/${id}/assets/${id}`;
  return {
    "CZYTAJ.txt": `${nazwa} - afto.works
Minecraft Java 1.21.4 lub nowszy.

Weź tylko to, czego potrzebujesz:
Minecraft - gotowa paczka zasobów do gry
ItemsAdder, Oraxen, Nexo - pliki do pluginu na serwerze
${skrzynka ? "ModelEngine - skrzynka z płynnie otwieranym wiekiem, także do BetterModel\n" : czesci ? "ModelEngine - model z płynnym ruchem części, także do BetterModel\n" : ""}Blockbench - model do edycji
Tekstury - tekstura PNG${ruchoma ? " z klatkami animacji, jedna pod drugą, i plik .mcmeta, który ją uruchamia (zawsze kopiuj oba)" : ""}

MINECRAFT
1. Plik ${id}.zip z folderu Minecraft wrzuć do folderu resourcepacks, bez rozpakowywania
2. W grze wejdź w Opcje, Paczki zasobów i włącz paczkę
${
      skrzynka
        ? `3. Skrzynką jest teraz blok minecraft:${przedmiot}, dostaniesz go komendą /give @s ${przedmiot}
4. Postaw go na ziemi. Prawy przycisk myszy otwiera i zamyka wieko`
        : `3. Nowy wygląd ma teraz przedmiot minecraft:${przedmiot}`
    }${
      czesci
        ? `
Części modelu ruszają się same, w ręce i w ekwipunku. ${skrzynka ? "Postawiona skrzynka stoi bez ruchu, bo bloki w grze tego nie umieją. " : ""}Ruch działa w tej paczce i w ModelEngine, w ItemsAdder, Oraxen i Nexo model jest bez ruchu.`
        : ""
    }

PLUGINY
Kopiuj pliki dokładnie tam, gdzie niżej. Nie podmieniaj całych folderów w plugins, bo skasujesz swoje pliki.
Jeśli jakiegoś folderu nie ma, utwórz go.

ItemsAdder
1. Folder ItemsAdder/contents/${id} skopiuj do plugins/ItemsAdder/contents/
2. Na serwerze wpisz /iazip
3. ${skrzynka ? `Skrzynkę dostaniesz komendą /iaget ${id}:${id}, otwartą /iaget ${id}:${id}_open` : `Przedmiot dostaniesz komendą /iaget ${id}:${id}`}

Oraxen
1. Plik Oraxen/items/${id}.yml skopiuj do plugins/Oraxen/items/
2. ${skrzynka ? `Pliki ${id}.json i ${id}_open.json z folderu Oraxen/pack/models/${typ} skopiuj` : `Plik Oraxen/pack/models/${typ}/${id}.json skopiuj`} do plugins/Oraxen/pack/models/${typ}/
3. ${ruchoma ? `Pliki ${id}.png i ${id}.png.mcmeta z folderu Oraxen/pack/textures/${typ} skopiuj` : `Plik Oraxen/pack/textures/${typ}/${id}.png skopiuj`} do plugins/Oraxen/pack/textures/${typ}/
4. Zrestartuj serwer
5. Przedmiot znajdziesz w /oraxen inventory

Nexo
1. Plik Nexo/items/${id}.yml skopiuj do plugins/Nexo/items/
2. Folder Nexo/pack/external_packs/${id} skopiuj do plugins/Nexo/pack/external_packs/
3. Na serwerze wpisz /nexo reload
4. Przedmiot znajdziesz w /nexo inventory
${
      skrzynka || czesci
        ? `
ModelEngine
1. Plik ModelEngine/${id}.bbmodel skopiuj do plugins/ModelEngine/blueprints/
2. Na serwerze wpisz /meg reload models
3. ${skrzynka ? "Skrzynkę" : "Model"} postawisz komendą /meg summon ${id}

BetterModel
1. Ten sam plik ModelEngine/${id}.bbmodel skopiuj do plugins/BetterModel/models/
2. Na serwerze wpisz /bettermodel reload
3. ${skrzynka ? "Skrzynkę" : "Model"} postawisz komendą /bettermodel spawn ${id}

Animacje w pliku: ${czesci ? "idle (ruch części)" : "idle (wieko co chwilę drży)"}${skrzynka ? ", open (otwieranie), close (zamykanie)" : ""}.${skrzynka ? `
Skrzynka z ItemsAdder, Oraxen albo Nexo stoi za wysoko lub za nisko? Popraw wysokość w jej pliku ${id}.yml.` : ""}
`
        : ""
    }
EDYCJA W BLOCKBENCHU
1. Otwórz plik ${id}.bbmodel w programie Blockbench
2. Po zmianach wybierz File, Export, Export Block/Item Model i zapisz jako ${id}.json
3. Podmień tym plikiem stary ${id}.json z folderu models/${typ}: w swoim pluginie albo w paczce z folderu Minecraft (rozpakuj ją, gra czyta też zwykły folder)
4. Zmienioną teksturę zapisz jako ${id}.png i podmień w folderze textures/${typ}
5. Tylko Oraxen: w nowym ${id}.json zamień ${id}:${typ}/${id} na ${typ}/${id}
6. W pluginie na koniec znowu /iazip (ItemsAdder), restart serwera (Oraxen) albo /nexo reload (Nexo)
`,
    [`ItemsAdder/contents/${id}/configs/${id}.yml`]: `info:
  namespace: ${id}
items:
${wersje
  .map(
    ([n, tytul]) => `  ${n}:
    name: ${tytul}
    display_name: ${tytul} # ItemsAdder 4.0.8 i starsze
    resource:
      material: ${material}
      generate: false
      model_path: ${typ}/${n}
${
  skrzynka
    ? `    behaviours:
      furniture:
        entity: item_display
        display_transformation:
          transform: HEAD
        fixed_rotation: false
        solid: true
        placeable_on:
          floor: true
          ceiling: false
          walls: false
        hitbox:
          height: 1
          length: 1
          width: 1
`
    : ""
}`,
  )
  .join("")}`,
    ...modele(ia, `${id}:${typ}/${id}`),
    // ItemsAdder szuka przy łuku trzech modeli naciągania, u nas wyglądają tak samo
    ...(luk && Object.fromEntries([0, 1, 2].map((n) => [`${ia}/models/item/${id}_${n}.json`, JSON.stringify({ parent: `${id}:item/${id}` })]))),
    ...tekstury(ia),
    [`Oraxen/items/${id}.yml`]: wersje
      .map(
        ([n, tytul]) => `${n}:
  name: ${tytul}
  material: ${material}
  pack:
    generate_model: false
    model: ${typ}/${n}
  # to samo dla starszych wersji Oraxena
  itemname: ${tytul}
  Pack:
    generate_model: false
    model: ${typ}/${n}
${
  skrzynka
    ? `  Mechanics:
    furniture:
      type: DISPLAY_ENTITY
      barrier: true
      hitbox:
        width: 1
        height: 1
      display_entity_properties:
        display_transform: FIXED
      limited_placing:
        floor: true
        roof: false
        wall: false
`
    : ""
}`,
      )
      .join(""),
    ...modele("Oraxen/pack", `${typ}/${id}`),
    ...tekstury("Oraxen/pack"),
    [`Nexo/items/${id}.yml`]: wersje
      .map(
        ([n, tytul]) => `${n}:
  itemname: ${tytul}
  material: ${material}
  Pack:
    model: ${id}:${typ}/${n}
${
  skrzynka
    ? `  Mechanics:
    furniture:
      limited_placing:
        floor: true
        roof: false
        wall: false
      hitbox:
        barriers:
          - 0,0,0
`
    : ""
}`,
      )
      .join(""),
    ...modele(nexo, `${id}:${typ}/${id}`),
    ...tekstury(nexo),
  };
}

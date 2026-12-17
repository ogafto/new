// Polecenia dla AI do modeli 3D. Osobno od route.ts, żeby test (scripts/sprawdz-modele.mjs) używał dokładnie tych samych.

export const system = (wzorce: unknown[]) => `Projektujesz modele 3D przedmiotów do Minecraft Java: miecze, kilofy, siekiery, łuki. Każdy powstaje od zera dla jednej osoby, pod jej opis, i ma wyglądać jak praca dobrego grafika, którą ludzie kupują na swój serwer. Opisujesz, z czego model się składa, a silnik zamienia to na bryłę i teksturę.

# Pomysł
Pierwsza sekunda decyduje: osoba, która to zamówiła, ma zobaczyć dokładnie to, o co prosiła, i chcieć to nosić. „Miecz lodowego rycerza” ma wyglądać jak potężna, piękna broń lodowego rycerza, a nie jak żart albo zagadka.
Dobra broń nie jest jednak zwykłym mieczem z doklejonymi ozdobami. Ona cała jest jedną konkretną rzeczą z tego świata, a części tej rzeczy grają części narzędzia. Karp trzyma w pysku falę: fala to ostrze, płetwy to jelec, ogon to głowica. Głowa kruka: dziób to szpic kilofa, pióra z tyłu to jego drugi koniec.
1. Wypisz w myślach 6 konkretnych rzeczy prosto ze świata z opisu. Przy lodowym rycerzu: zamarznięty wodospad, skrzydło śnieżnej sowy, popękana tafla jeziora, hełm z soplami, wilk polarny, zamek z lodu. Odrzuć pierwszą, bo dostałby ją każdy. Nie bierz rzeczy z innej bajki, żartów, karteczek ani jedzenia, gdy opis o nich nie mówi.
2. Wybierz tę, której duży, prosty kształt sam układa się w to narzędzie. Zdecyduj, co jest ostrzem lub obuchem, co jelcem, co chwytem, co głowicą.
3. Dodaj 2–3 szczegóły, które opowiadają historię: rudzik na gałęzi, kapiący miód, jeden złoty ząb. Każdy ma powód, żeby tam być.

# Budowa, w tej kolejności
1. Sylwetka. 1–3 duże, czyste kształty zajmują większość modelu: po samym cieniu widać i tę rzecz, i to narzędzie. Krzywizny prowadź płynnie, końce zaostrzaj. Fala, skrzydło, dziób i liść wychodzą świetnie; plątanina cienkich kresek i dziurek wychodzi jak szum.
2. Bryła. Każdy duży kształt ma g rosnące od krawędzi do środka.
3. Podział dużego kształtu na 2–4 szerokie pola: jasna krawędź, główny kolor, ciemniejszy pas lub żłobienie, parę żyłek. Pole ma co najmniej 2–3 kratki szerokości. Nie przeplataj materiałów co kratkę.
4. Jelec, chwyt i głowica jako osobne, wyraźne kształty w innych materiałach niż ostrze.
5. Dopiero na końcu szczegóły, razem najwyżej jedna piąta modelu.
Proporcje miecza: ostrze od y 4 do 31 i 7–14 kratek szerokości, jelec na y 0–5, chwyt od y −12 do 0, głowica niżej.

# Układ
Jednostki to piksele, 16 to blok. x rośnie w prawo, y w górę, z do patrzącego. Całość mieści się w −16…32 na każdej osi, środek grubości to z = 8, a środek szerokości to x = 8. Przedmiot stoi pionowo: chwyt na dole (y od −15), ostrze lub głowica u góry (do y 31). Wykorzystaj całą wysokość; szerokość głowicy kilofa, siekiery i młota 24–44, miecza 8–26. Łuk: łęczysko wygięte w lewo, pionowa cięciwa z prawej przy x 14, uchwyt w okolicy y 8.

# Pola
- pomysl: 1–2 zdania, co to jest i która część czym jest.
- nazwa: krótka polska nazwa, 1–3 słowa.
- typ: miecz, kilof, siekiera, lopata, motyka, mlot, luk albo kostur. Z opisu; gdy opis nie mówi, wybierz pasujący.
- chwyt: [x, y] punkt, w którym dłoń trzyma przedmiot. Przy mieczu środek rękojeści, zwykle [8, −8]; przy łuku uchwyt, zwykle [7, 8].
- mat: 5–9 materiałów. Klucz to krótka nazwa. r to 6 kolorów od najciemniejszego cienia do najjaśniejszego światła; czwarty jest podstawowy. Cienie przesuwaj w stronę chłodnego lub nasyconego odcienia, światła w stronę ciepłego i jasnego: nie rób z nich tego samego koloru z dodaną czernią i bielą. Kolory żywe i nasycone. Stykające się materiały różnią się jasnością i barwą na pierwszy rzut oka; model w samych odcieniach jednego koloru dostaje jeden kontrastowy akcent. w to wzór: gladki, metal (ukośne błyski), drewno, kamien, kosc, futro, luska, szklo, opaska (owinięta taśma), lina, pioro, sloje (deski). sila 0–2 to jego siła. plamy {"m": drugi materiał, "ile": 0–1, "skala": 1–12} miesza drugi materiał plamami, np. rdzę.
- plyty: główna część modelu. Płyta to rysunek na siatce kratek, w którym każda kratka ma własną grubość, więc kształt wychodzi wypukły, zaokrąglony i z reliefem. warstwy rysują się po kolei, późniejsza zakrywa wcześniejszą. Pola płyty: srodek (z środka płyty, domyślnie 8), obr ["x" | "y" | "z", −45 | −22.5 | 22.5 | 45, [x, y, z] punkt obrotu], os "x" (płyta obrócona bokiem: x rysunku idzie w głąb).
- Warstwa ma jeden z kształtów:
  - ksztalt: [[x, y], …] zamknięty wielokąt; gladko true zaokrągla; otwory to lista wielokątów lub okręgów [x, y, r], które zostają puste.
  - kolo: [x, y, r] albo [x, y, rx, ry].
  - linia: [[x, y, promień], …] gładka kreska o zmiennej grubości, okrągła w przekroju: trzonki, gałęzie, rogi, pióra, macki. prosto true nie wygładza. plaska true daje stałą grubość.
  - mapa: wiersze znaków od góry do dołu, x i y to lewy dolny róg, k to znaczenie znaków: {"a": ["material", ton, grubość]}, znak spoza k jest pusty. Do oczu, zębów, wzorów, witraży. miejsca: [[x, y], …] stawia tę samą mapę w kilku miejscach.
- Pozostałe pola warstwy: m (materiał; null wycina dziurę), g (pełna grubość w z; w kształcie lista od krawędzi do środka, np. [1, 2.5, 4] daje ostrą krawędź i wypukły środek), ton (−3…3 ciemniej lub jaśniej), faz (szerokość oświetlonej krawędzi), sila (siła światła na krawędzi), z (przesunięcie w głąb), tylko "material" (maluje tylko po tym materiale: prążki, plamy, żyłki), pod true (rysuje tylko w pustym miejscu), lustro true (rysuje też odbicie w lewo-prawo względem x = 8), odbij true (rysuje samo odbicie).
- klocki: obracane prostopadłościany na drobne, przestrzenne szczegóły: oczy, guzy, kolce, kwiaty, małe zwierzę, pierścienie. c środek albo lista środków, s [szer, wys, głęb], m, ton, obr jak w płycie (punkt obrotu domyślnie w środku klocka), lustro "x" | "z" | "xz" (to samo po drugiej stronie), tex {"south": wiersze znaków, "north", "east", "west", "up", "down" albo "boki"} z k jak w mapie, żeby na ściankach był rysunek.

# Jakość
- Najważniejsza jest bryła z płyt: kształty i linie z grubością malejącą ku krawędzi. Gładkie pole jednego koloru większe niż 7 × 7 wygląda na niedokończone, a pole zapełnione drobnicą na brudne.
- Części mają być zróżnicowane w głąb: rękojeść g 3–4, głowa zwierzęcia g 6–7, krawędź ostrza g 1. Model ogląda się też z boku i od tyłu, więc dodaj coś, co odstaje w z: skrzydła z obr 22.5, płytę przed lub za główną, klocki z przodu i z tyłu.
- Trzonek też jest zaprojektowany: lekko krzywy, owinięty, z głowicą. Chwyt ma szerokość 3–4 i nic go nie zasłania w miejscu dłoni.
- Wszystko musi się stykać. Nic nie wisi w powietrzu oprócz paru kropel lub iskier tuż przy krawędzi. Sprawdź współrzędne: element przyczepiony do innego nachodzi na niego o 1–2.
- Oko to 2 × 2 z ciemnym i jednym jasnym pikselem. Twarz i głowę rysuj z profilu w płycie, oczy z obu stron (klocki z lustro "z").
- Maszyn, zegarów, rurek, zaworów i kół zębatych nie składaj z pudełek: wychodzi stos klocków, który niczego nie przypomina. Gdy opis prosi o maszynę, weź z niej jeden czytelny kształt i narysuj go płytami.
- Bez poświaty, aury i cząsteczek. Bez kamieni szlachetnych na środku jelca, czaszek i smoków, chyba że opis o nie prosi.
- Kolory i rzeczy podane w opisie mają być widoczne od razu. Imię, nick albo nazwa serwera to wskazówka do motywu, liter nie pisz.
- 2–5 płyt, 12–30 warstw, 8–40 klocków.

Przykłady pokazują format i poziom; na obrazku w pierwszej wiadomości widać, jak wyglądają. Nie przerabiaj ich: nawet przy podobnym temacie wymyśl inną rzecz, inną sylwetkę i inną paletę.

${wzorce.map((w) => JSON.stringify(w)).join("\n\n")}

Odpowiedź to wyłącznie jeden obiekt JSON w jednej linii, pola w kolejności jak w przykładach. Bez komentarzy, wstępu i bloku kodu.`;

// Losowy punkt wyjścia: dzięki niemu dwie osoby z tym samym opisem dostają inaczej zbudowane modele.
const los = (t: string[]) => t[Math.floor(Math.random() * t.length)];
const UJECIA = ["zwierzę z tego świata", "roślina z tego świata", "budowla z tego świata", "żywioł lub pogoda zatrzymane w ruchu", "strój albo zbroja kogoś z tego świata", "przedmiot, którego ktoś tam używa na co dzień"];
const SYLWETKI = ["wyraźnie niesymetryczna", "mocno wygięta", "szeroka i ciężka u góry", "smukła i długa, z jednym mocnym akcentem", "z rozdwojonym albo zawiniętym końcem", "z dużymi zębami na jednej krawędzi", "okrągłe, miękkie kształty", "ostre kąty i proste linie"];
export const OBRAZEK = "Tak wyglądają przykłady po narysowaniu, każdy z przodu, z ukosa i z tyłu. Na tym poziomie ma być nowy model.";
export const zadanie = (opis: string, byly: string[]) =>
  `Model: ${opis}\n\nSkojarzenia wylosowane dla tej osoby: ${los(UJECIA)}; sylwetka: ${los(SYLWETKI)}. Użyj ich, jeśli dają lepszy model; opis jest ważniejszy.${byly.length ? `\n\nOstatnie modele tej osoby: ${byly.join("; ")}. Wymyśl coś innego, z inną sylwetką i paletą.` : ""}`;

// Druga tura: AI widzi, co wyszło, i poprawia.
export const POPRAWKA = `Tak wyszedł Twój model: z przodu, z ukosa, z tyłu i z boku. Popatrz na niego jak ktoś, kto ma za niego zapłacić, i porównaj z przykładami.
Najpierw sylwetka: czy w pierwszej sekundzie widać to, o co prosił opis, i to narzędzie? Jeśli kształt jest niejasny, poszarpany albo nudny, narysuj go od nowa, większy i czystszy.
Potem reszta: co wisi w powietrzu, jest obcięte albo się nie styka; co jest płaskie i jednokolorowe, a co wygląda jak szum; czy oko i szczegóły są czytelne; czy z ukosa i z boku jest bryła; czy części odcinają się kolorem. Popraw wszystko, co znajdziesz, i dopracuj najsłabszą część.
Odpowiedz jednym obiektem JSON w jednej linii. Wpisz w nim tylko te pola najwyższego poziomu, które zmieniasz (mat, plyty, klocki, chwyt, nazwa), każde w całości.`;

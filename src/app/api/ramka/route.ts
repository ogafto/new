import Anthropic from "@anthropic-ai/sdk";
import { currentUser, isAdmin } from "@/lib/auth/session";
import { gotoweRamki, isFormat, ramkaPng, skroty, zapiszRamke } from "@/lib/frames";
import { claim, keyFromCookie, keyInfo, keyProblem, kupiony, naLocalhoscie, refund } from "@/lib/icon-keys";
import PixelRamka from "@/lib/pixel/ramka.js";
import gotowe from "@/lib/pixel/ramki.json";
import wzorce from "./wzorce.json";

/*
 * Pixel ramki: Claude wymyśla tylko projekt ramki (materiały, listwa, narożniki, ozdoby, własne małe rysunki).
 * Rysuje ją zawsze ten sam silnik (src/lib/pixel/ramka.js), więc światło, obrys i odcienie są spójne.
 * Silnik i projekty ramek nie wychodzą z serwera: strona dostaje id, nazwę, kolory i gotowy PNG.
 * Generowanie jest płatne: wymaga kodu dostępu na ramki (src/lib/icon-keys.ts) albo zalogowanego admina.
 */

export const maxDuration = 120;

const { RELIEFY, PODKLADY } = PixelRamka;

const SYSTEM = `Projektujesz ramki pixel art do grafik serwerów gier i Discorda: smukła, bogato zdobiona rama, w środku puste miejsce na treść. Każdą projektujesz od zera dla jednej osoby, pod jej opis. Opisujesz tylko, z czego ramka się składa. Rysuje ją silnik: sam dobiera odcienie, światło z góry, ścięte krawędzie i ciemny obrys, rysuje lewą połowę i odbija ją w prawo. Każdy element boczny wychodzi więc parami, a na bokach także u góry i u dołu.

Tak wygląda dobra ramka w tym stylu:
- Smukła listwa (razem 9–12 px), a na niej i za nią dużo drobnych, wyraźnych części. Bogactwo bierze się z liczby części, a nie z grubości.
- Narożnik to mocny, czytelny kształt wystający lekko poza listwę: gładki metal z nitami, belki albo rysunek z tematu.
- Na zewnątrz listwy biegnie niższy, nierówny rząd (podklad), a w nim siedzą grupki ozdób: jedna duża, obok niej dwie mniejsze, dalej przerwa.
- Kolory są nasycone i jaskrawe, każda część z jednego materiału, sąsiednie części z różnych.
- Temat pokazują małe, konkretne rysunki: rakieta, papuga, brama torii, kotwica, skrzynia złota. Nie kamienie szlachetne ani ogólne błyskotki.

Najpierw zaprojektuj, potem wypełnij pola:
1. Wymyśl, czym ta ramka jest w świecie z opisu: burta statku, brama świątyni, kadłub rakiety, stragan. Z tego wynika listwa, narożniki i podklad.
2. Wypisz w myślach 6 rzeczy, które kojarzą się z tym tematem. Główny motyw ma być rozpoznawalny od razu (przy pizzerii to pizza), a do pozostałych rysunków i ozdób weź rzeczy mniej oczywiste.
3. Nie bierz pierwszego pomysłu, jaki przychodzi do głowy przy tym temacie, bo dostanie go każdy. Kosmos to nie zawsze stacja z nitami: może być kraterem, teleskopem, gwiazdozbiorem, wahadłowcem, ogrodem na obcej planecie. Wybierz konkretne miejsce albo rzecz i nazwij ramkę od niej, nie od tematu.
4. Zdecyduj o kompozycji, każdej ramce inną: ciężka góra i lekki dół, odwrotnie, mocne boki, wszystko zbite w rogach, rytm równych elementów, spokojna ramka z jednym wielkim motywem. Góra i dół mogą opowiadać co innego, np. niebo i ziemia.

Pola projektu:
- pomysl: 1–2 zdania: czym jest ramka, co ją odróżnia i gdzie jest jej główny motyw. Reszta pól ma z tego wynikać.
- nazwa: krótka polska nazwa, 1–3 słowa.
- materialy: 3–6 pozycji. id to kolejne litery a, b, c… Kolor to #rrggbb i dokładnie ten kolor pojawi się na ramce jako ton podstawowy. Gdy opis podaje kolor, wpisz właśnie jego, w czystej i nasyconej wersji: czerwony #ff1f1f, niebieski #1f6bff, jasnoniebieski #4fc4f2, żółty #ffd91a, zielony #22c93a, limonkowy #8ee61a, różowy #ff5cab, fioletowy #9326f6, pomarańczowy #ff7a14, turkusowy #14d0c0, złoty #f7a81c, brązowy #a84c18, czarny #26262f, biały #ffffff, szary #8f97a8; kod podany w opisie przepisz bez zmian. Kolor z opisu ma zajmować najwięcej miejsca: listwa, podklad i narożniki. Przy jednym kolorze w opisie rozdziel te części jaśniejszym i ciemniejszym odcieniem tego samego koloru. Inne kolory dodawaj tylko jako akcent, najlepiej taki, który do niego kontrastuje. Gdy opis nie podaje kolorów, dobierz je z tematu, żywe, nie przygaszone i nie te same co zwykle. rodzaj mówi, jak mocno świeci: metal i krysztal najmocniej, drewno, lisc, kamien i tkanina łagodniej. W pozostałych polach m i m2 to litery materiałów: m główny, m2 drugi kolor. Gdy opis elementu nie wspomina o m2, nic ono nie zmienia. Przy typ brak pozostałe pola wpisz dowolnie.
- listwa.pasy: 1–2 pasy od zewnątrz do środka, razem 9–12 px, a 13–15 tylko wtedy, gdy opis prosi o grubą ramkę. relief: rurka (ostra jasna linia u góry, ciemny spód), walec (okrągła), fazka (płaska, z jasną linią od środka), rowek (wklęsła), plaski. wzor: gladki, deski (słoje i łączenia), cegly, plytki, meander (bloki z wyrytą spiralą, min. 8 px), nity (m2 to nity), paski (skośne pasy m i m2, jak cukrowa laska albo taśma ostrzegawcza), obwod (ścieżki m2 wtopione w metal, min. 8 px), lina, luski, romby (m2, min. 7 px), pekniecia. Dobry układ: jeden pas 8–10 px, do niego czasem drugi 2 px w kolorze metalu.
- listwa.boki: pusta lista, gdy boki mają być takie same. Inaczej własne pasy lewego i prawego boku o tej samej łącznej grubości, np. deski u góry i rury po bokach.
- podklad: drugi, niższy rząd wystający spod listwy na zewnątrz, wys 3–9 px. cegielki (wypukłe kostki różnej szerokości, co któraś m2), deski (połamane deski, m2 to skośne opaski), mieszanka (deski, kostki m2 i kamienie na zmianę), plyty (kamienne lub pancerne płyty), bloki (duże klocki, między nimi słupki m2), segmenty (ścięte płytki), schodki (złote piramidki), listwa (druga belka z obręczami m2), luski, zeby (kolce, świerk, płomyki), fale, mur (blanki zamku), brak. gdzie: wszedzie, gora, dol, gora-dol albo boki. Kolor lub jasność mają odcinać się od listwy.
- prog: element od strony środka ramki, px 3–6. listwa (cienkie deseczki), plyty (blachy), kolumna (pionowa kolumna na bokach, m2 to podstawa i obręcze), skrzydla (ciemniejsze blachy wychodzące z górnych rogów), brak.
- kamien: szlif brak w prawie każdej ramce. Kamienie wolno dać tylko wtedy, gdy opis sam mówi o klejnotach, kryształach, lodzie, skarbie albo biżuterii, i wtedy jeden szlif na całą ramkę: poduszka, kwadrat, szmaragd, okragly, owal, romb, markiza, szesciokat, lza; oprawa: gladka (gruba), cienka, lapki, skrzydelka. Przy szlif brak narożniki są z czystego metalu z nitami, a klamra, klejnot i medal są niedostępne.
- opaski: powtarzane na listwie: skosna (owinięta taśma, ile 2–4), blacha (złota nakładka, ile 1), prosta (podwójna obręcz m i m2, ile 1–2), cwiek (metalowa piramidka m, ile 2–3), klamra (kamień m2 w oprawie m, ile 1–2), brak. ile to liczba na pół boku. Brak opasek też jest dobry.
- naroznik, rozmiar 24–28, typ dla górnych rogów, dol dla dolnych (ten sam albo inny): okucie (dwa zachodzące kątowniki), plyta (gładki ścięty kątownik), zlocenie (mały kątownik m i tuleje m2 na listwie), belki (skrzyżowane belki w materiale listwy, kostki m na końcach), strzala (żłobiony kątownik o ostrych końcach z trójkątem m2), kostka (kwadratowa skrzynka z polem m2, dobra podstawa pod rysunek do 12 × 12), krysztal (surowa bryła m z obręczami m2, tylko lód, kryształ albo skała), klejnot (kątownik z kamieniem m2), rysunek (sam Twój rysunek z rysunki, gdzie naroznik, 18–26 px, zakrywa łączenie listew). korona: co wystaje zza narożnika z materiału m3: kolce, liscie, plomienie (m2 to jaśniejszy środek), brak. Koronę dawaj tylko wtedy, gdy wynika z tematu.
- rysunki: 1–4 własne rysunki pixel art, to one robią ramkę dla tej osoby. Każdy to konkretna rzecz z tematu, którą widać po samym kształcie. Każdy ma powód, żeby być w tym miejscu: coś stoi na listwie (skrzynia, prezent, rakieta), wisi pod nią (lampion), jest do niej przymocowane (koło sterowe, manometr, kotwica), wygląda zza niej (kot z łapkami) albo pilnuje rogu (łeb smoka z profilu). Nie przyklejaj na środku listwy masek, twarzy, herbów ani wisiorków. Środek góry nie musi mieć rysunku: gdy nic tam naturalnie nie pasuje, daj tam dużą grupkę ozdób albo zostaw spokój. Rzecz, której nie da się czytelnie narysować w 24 px, zastąp prostszą. Rysunek ma mieć inny kolor niż listwa pod nim. Jeden to główny motyw (18–28 px szerokości), pozostałe mniejsze (10–18 px) wchodzą do grupek zamiast gotowych ozdób. miejsca: 1–3 miejsca, w których stoi ten sam rysunek, dzięki temu może się powtarzać. mapa to równe wiersze, od 10 × 10 do 28 × 20 znaków (na górze i na dole od strony zewn zmieści się wysokość do 18): litera materiału, "." puste, "#" ciemna linia lub otwór (oko, szczelina), "*" biały punkt. Nie rysuj obrysu, cieni ani świateł. Rysuj duże, zwarte bryły z częściami grubymi na co najmniej 2 px, ściętymi rogami i 2–4 materiałami, żeby kształt był czytelny. Rysunek na poz 0 góry lub dołu ma być symetryczny. Rysunek z lewej strony silnik odbija w prawo, ale nigdy go nie obraca: na dole i na bokach rysuj go normalnie, górą do góry. gdzie: gora, dol, boki albo naroznik (środek wszystkich czterech rogów; do 12 × 12 na kostka i plyta, 18–26 px przy typie rysunek; poz i strona bez znaczenia). strona: zewn na górze stoi na listwie, na dole wisi tuż pod nią, w obu zachodzi na nią 3 px; na leży na samej listwie; rysunek jest zawsze na wierzchu i zakrywa to, co pod nim. Rysunek o poz 0 i stronie na zastępuje srodek na tym samym boku; rysunek o stronie zewn może stać nad tabliczką.
- srodek: 0–2 duże elementy na środku boku, najwyżej jeden na bok: tabliczka (puste pole m2 na napis, szer 70–110), szyld (ciemne pole m2 z kwadratami po bokach, szer 80–110), tarcza (herb m z polem m2), grot (szewron), klejnot i medal (kamień m2). Poza tabliczką i szyldem szer bez znaczenia. Zwykle lepszy jest własny rysunek; tabliczkę dawaj, gdy opis mówi o napisie albo miejscu na nazwę, i najwyżej jedną na ramkę.
- ozdoby: 6–12 pozycji, przy spokojnym układzie 2–6, przy prostej ramce 0–4; rysunki liczą się osobno. typ: kolec, kolce (para dużych rozchylonych ostrzy i dwa małe), kly (dwa zakrzywione kły), krysztaly, brylka (leżący kamień szlachetny), lisc, liscie, pnacze, plomien (m2 to jaśniejszy środek), kula, planeta (m2 to pierścień), moneta, wstega (kokarda, tylko gora albo dol na poz 0), skrzydlo, rog, sople, gwiazda, zebatka, chmura (dym, śnieg, piana, korona drzewa), blok (wypukła kostka), kolek (toczony kołek, rura, główka m2), kamyki, grot (schodkowa piramidka), lancuch (wisi, m2 to kula na końcu), koral. krysztaly i brylka tylko w ramkach o lodzie, kryształach albo skarbie. rozmiar 11–22, pnacze i sople od strony wewn 8–12. strona: zewn (wystaje na zewnątrz, zwykle), wewn (do środka, tylko małe: sople, pnącza), na (na listwie).
- poz: 0 to środek boku, 100 to narożnik. Na górze i na dole 10 poz to ok. 18 px, na bokach ok. 6 px. Na górze i na dole narożnik zakrywa poz powyżej 80, a element środkowy poz poniżej 18 (tabliczka i szyld poniżej 30). Na bokach widać tylko poz od 0 do 45, zwykle wystarczy jedna ozdoba na poz 0.

Zasady:
- Temat ma być widoczny od razu, a każde słowo z opisu ma mieć swój ślad na ramce. Jeśli opis podaje kształt albo detal (kolce, okrągłe rogi, gruba, prosta), ma on być wyraźny. Imię, nick albo nazwa serwera to też wskazówka: wyciągnij z niej motyw, ale nie pisz liter.
- Ozdoby i rysunki układaj w grupki: duża na środku grupki, mniejsze po jej bokach w odstępie 9–12 poz, kolejna grupka lub przerwa dalej. Na jednym boku dwie rzeczy nie stoją na tym samym poz. Daj coś też na boki.
- Nie powtarzaj motywów złoto + romb + kamień. Nie rysuj kół ani rombów z kolorowym środkiem, które udają klejnot.
- Żadnej poświaty, aury, iskier ani cząsteczek dookoła, także przy ogniu i magii.
- Przykłady pokazują format i poziom zdobienia. Nie przerabiaj ich przez podmianę kolorów ani rysunków: nawet przy podobnym temacie ułóż inną konstrukcję, inne narożniki, inny podklad i inne rysunki.

Przykłady:

${wzorce.map((g) => JSON.stringify(g)).join("\n\n")}

Odpowiedź to wyłącznie jeden obiekt JSON w jednej linii: wszystkie pola z przykładów, te same nazwy i ta sama kolejność. Bez komentarzy, wstępu i bloku kodu.`;

// Losowy punkt wyjścia: dzięki niemu dwie osoby z tym samym opisem dostają inaczej zbudowane ramki.
const los = (t: string[]) => t[Math.floor(Math.random() * t.length)];
const UKLADY = ["ciężka góra, lekki dół", "lekka góra, ciężki dół", "najwięcej dzieje się na bokach", "wszystko zbite przy rogach, środki spokojne", "równy rytm powtarzanych elementów", "jeden wielki motyw u góry, reszta spokojna", "góra i dół opowiadają dwie różne rzeczy"];
const UJECIA = ["budowla albo jej wejście", "pojazd lub maszyna", "przyroda i miejsce", "postacie, które siedzą na krawędziach", "przedmioty rozłożone jak na półce", "stwór albo roślina oplatająca ramkę", "warsztat lub scena z narzędziami"];
const punktWyjscia = () => `ramka jako ${los(UJECIA)}, narożniki ${los(["okucie", "plyta", "zlocenie", "belki", "strzala", "kostka", "rysunek"])}, podklad ${los(PODKLADY.filter((p: string) => p !== "brak"))}, relief ${los(RELIEFY)}, układ: ${los(UKLADY)}`;

const blad = (tekst: string, status: number) => Response.json({ blad: tekst }, { status });

// bez parametrów lista gotowych ramek; ?r=id&f=format&k=kolory (hex bez #, po przecinku) to obrazek ramki w prawdziwym rozmiarze
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, r = q.get("r"), f = q.get("f"), k = q.get("k");
  if (!r) return Response.json(gotoweRamki());
  if (r.length > 36 || !isFormat(f) || (k && !/^[0-9a-f]{6}(,[0-9a-f]{6}){0,5}$/.test(k))) return blad("Złe zapytanie", 400);
  const obraz = await ramkaPng(r, f, k ? k.split(",").map((h) => `#${h}`) : []);
  if (!obraz) return blad("Nie ma takiej ramki", 404);
  return new Response(new Uint8Array(obraz), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": process.env.NODE_ENV === "development" ? "no-store" : "public, max-age=86400, s-maxage=86400",
      "Cross-Origin-Resource-Policy": "same-origin", // obca strona nie wstawi sobie naszego silnika jako obrazka
    },
  });
}

// Ramki zapamiętane w przeglądarce przed przeniesieniem silnika na serwer (całe projekty) zamieniamy na id. Tylko dla kupujących.
// shortcut: przejściowe, usuń razem z „stare” w index.html po 31 stycznia 2027, gdy wszystkie tamte kody wygasną
export async function PUT(req: Request) {
  const b = (await req.json().catch(() => null)) as { ramki?: unknown } | null;
  if (!Array.isArray(b?.ramki)) return blad("Złe zapytanie", 400);
  if (!(await kupiony(req, "ramki"))) return blad("Wpisz kod dostępu", 401);
  const ramki = [];
  for (const r of b.ramki.slice(0, 12).reverse()) ramki.unshift(await zapiszRamke(PixelRamka.popraw(r)));
  return Response.json({ ramki });
}

export async function POST(req: Request) {
  const dev = process.env.NODE_ENV === "development";
  const b = (await req.json().catch(() => null)) as { opis?: unknown; byly?: unknown; sucho?: unknown } | null;
  const opis = typeof b?.opis === "string" ? b.opis.trim().slice(0, 160) : "";
  if (opis.length < 2) return blad("Opisz ramkę, np. „piracki statek, niebieski i złoty”", 400);
  // ostatnie ramki tej osoby: dzięki nim ten sam opis daje za każdym razem inny układ
  const bylyId = (Array.isArray(b?.byly) ? b.byly.slice(0, 3) : []).map((x) => String(x).slice(0, 36));

  // płatny dostęp: kod na ramki z ciasteczka (limit ramek, dni, przerwa) albo admin bez limitu
  const u = await currentUser();
  const wolny = (u && isAdmin(u)) || naLocalhoscie(req);
  const k = wolny ? null : await keyFromCookie("ramki");
  if (!wolny) {
    if (!k) return blad("Generowanie z AI wymaga kodu dostępu", 401);
    const problem = keyProblem(k, "ramki");
    if (problem) return blad(problem, 403);
    if (!(await claim(k, false))) {
      const czekaj = Math.ceil(keyInfo(k).wait / 1000);
      return blad(czekaj ? `Poczekaj jeszcze ${czekaj} s` : "Nie udało się, spróbuj jeszcze raz", 429);
    }
  }
  // nieudana ramka nie liczy się do limitu
  const oddaj = async (tekst: string, status: number) => {
    if (k) await refund(k).catch(() => {});
    return blad(tekst, status);
  };

  if (dev && b?.sucho === true) return Response.json({ ramka: await zapiszRamke(PixelRamka.popraw({ ...gotowe[Math.floor(Math.random() * gotowe.length)], nazwa: opis })) }); // tylko na localhoście: test bez płatnego API

  try {
    const byly = await skroty(bylyId);
    const odp = await new Anthropic().beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      // bez json_schema: pełny schemat ramki jest dla API za duży (400 „compiled grammar is too large”), wartości i tak sprawdza zTekstu
      output_config: { effort: "medium" },
      // cache kończy się na poleceniu, a nie na opisie ramki: opis jest za każdym razem inny
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: `Ramka: ${opis}\n\nPunkt wyjścia wylosowany dla tej osoby: ${punktWyjscia()}. Trzymaj się go tam, gdzie pasuje do opisu; opis jest ważniejszy.${byly.length ? `\n\nOstatnie ramki tej osoby składały się z poniższych elementów. Ułóż tę inaczej, z innym narożnikiem, listwą i podkładem:\n${byly.join("\n")}` : ""}` }],
    });
    const { input_tokens: we, output_tokens: wy, cache_creation_input_tokens: zapis, cache_read_input_tokens: odczyt } = odp.usage;
    const koszt = (we * 4 + wy * 20 + (zapis ?? 0) * 5 + (odczyt ?? 0) * 0.2) / 1e6; // dolary, cennik Opus 5.5; tylko do logu, klient kosztu nie widzi
    if (dev) console.log(`[ramka] „${opis}” ${koszt.toFixed(4)} USD, wejście ${we}, wyjście ${wy}, zapis cache ${zapis}, odczyt cache ${odczyt}, koniec: ${odp.stop_reason}`);
    if (odp.stop_reason === "refusal") return await oddaj("AI nie zrobi tej ramki, zmień opis", 422);
    const tekst = odp.content.find((c) => c.type === "text");
    if (odp.stop_reason !== "end_turn" || !tekst || tekst.type !== "text") return await oddaj("AI nie skończyło ramki, spróbuj jeszcze raz", 502);
    if (dev) console.log(tekst.text); // zapłacona odpowiedź zostaje w logu, nawet gdy nie da się jej odczytać
    return Response.json({ ramka: await zapiszRamke(PixelRamka.zTekstu(tekst.text)) });
  } catch (e) {
    if (e instanceof Anthropic.CredentialsError || e instanceof Anthropic.AuthenticationError) return await oddaj("Brak klucza API na serwerze (ANTHROPIC_API_KEY)", 503);
    if (e instanceof SyntaxError) return await oddaj("AI pomyliło się w zapisie ramki, spróbuj jeszcze raz", 502);
    if (e instanceof Anthropic.RateLimitError) return await oddaj("AI ma teraz za dużo zapytań, spróbuj za chwilę", 503);
    console.error("ramka", e);
    return await oddaj("Nie udało się wygenerować ramki", 502);
  }
}

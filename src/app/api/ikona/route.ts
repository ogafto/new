import Anthropic from "@anthropic-ai/sdk";
import { currentUser, isAdmin } from "@/lib/auth/session";
import { claim, keyFromCookie, keyInfo, keyProblem, kupiony, refund } from "@/lib/icon-keys";
import { examples, saveSample } from "@/lib/icon-samples";
import gotowe from "@/lib/pixel/ikony.json";
import { ikonaPng } from "@/lib/pixel/obraz";
import PixelStyl from "@/lib/pixel/styl.js";

/*
 * Pixel icon: Claude rysuje tylko mapę materiałów 16×16. Kolory, obrys i światło nakłada zawsze ten sam silnik
 * na serwerze (src/lib/pixel/styl.js), więc każda ikona ma styl afto bez względu na to, co narysuje AI. Strona dostaje gotowy obrazek.
 * Klucz API zostaje na serwerze: ANTHROPIC_API_KEY w .env.local / na Vercelu.
 * Wrzuconą ikonę /api/ikona/wczytaj zamienia na taką samą mapę, a AI rysuje jej odmianę.
 * Generowanie jest płatne: wymaga kodu dostępu (src/lib/icon-keys.ts) albo zalogowanego admina.
 */

export const maxDuration = 120;

const MODEL = "claude-opus-5-5";

const SCHEMAT = {
  type: "object",
  properties: { nazwa: { type: "string" }, mapa: { type: "array", items: { type: "string" } } },
  required: ["nazwa", "mapa"],
  additionalProperties: false,
};

const SYSTEM = `Rysujesz ikony pixel art 16 × 16 do gier i serwerów Discord. Rysujesz tylko kształt i materiały: nasycone kolory, ciemny obrys i światło z lewej góry (błysk, jasna strona, cień po prawej i na dole) nakłada potem automatycznie silnik stylu.

Mapa to dokładnie 16 wierszy po 16 znaków. Znaki:
. puste tło
w biały (śnieg, chmura, duch, papier, porcelana)
k kość (czaszki, szkielety, zęby)
r czerwony   o pomarańczowy   y złoty / żółty   g zielony
b niebieski / błękitny (woda, lód, szkło, kryształ)
p fioletowy   m różowy   n brązowy (drewno, skóra, chleb)
c cera (twarz, dłoń)
s metal (stal, srebro, ostrze)   d ciemny materiał (czarny, węgiel)
# ciemna szpara lub otwór w kolorze obrysu (oko, dziura, szczelina między częściami)
* biały punkt   1 czerwony punkt   2 żółty punkt   3 błękitny punkt   4 zielony punkt (źrenica, klejnot, krawędź kryształu)

Styl:
- Proste, grube, zwarte bryły, czytelne od razu w rozmiarze 16 px. Duże, pełne plamy jednego materiału, bo na nich najładniej układa się światło. Bez szumu i drobnicy.
- Przedmiot wypełnia pole: 12–14 pikseli w dłuższym wymiarze, główna bryła szeroka na co najmniej 6. Zostaje co najmniej 1 pusty piksel z każdej strony, bo silnik dorysuje tam obrys.
- Każda część ma co najmniej 2 px grubości. Linie na 1 px tylko jako detal wewnątrz bryły.
- Rogi ścinaj o 1–2 px, a łuki prowadź równymi schodkami (np. 2, 1, 1 px), bez ząbków i garbów.
- Przedmiot widziany z przodu jest symetryczny: lewa połowa każdego wiersza to odbicie prawej.
- 2–4 materiały. Części, które się stykają, rób z kontrastujących materiałów (jasny obok ciemnego, ciepły obok zimnego). Dwie części z tego samego materiału rozdziel szczeliną z #.
- 1–3 duże, charakterystyczne detale zamiast wielu małych: oczy 2 × 2, pas, klejnot, uchwyt, znak na środku.
- Nie rysuj obrysu, cieni, gradientów ani odblasków: jeden materiał = jedna litera na całej jego powierzchni.
- Żadnej poświaty, aury, iskier, błysków ani cząsteczek dookoła przedmiotu, także gdy opis mówi o ogniu, magii czy świeceniu. Pokaż to kształtem i kolorem samego przedmiotu.
- Miecze, narzędzia, różdżki, łuki i strzały ustaw po skosie: rękojeść w lewym dolnym rogu, czubek w prawym górnym. Ukośne ostrza i trzonki rysuj schodkami szerokości 2–3 px, żeby piksele stykały się bokami.
- Części stykają się bokami, nie tylko po skosie. Najwyżej 3 osobne kawałki, najwyżej 5 materiałów, żadnych samotnych pikseli.
- "nazwa" to krótka polska nazwa ikony, 1–3 słowa.

Przykłady gotowych map:

${gotowe.map((g) => `${g.nazwa}\n${g.mapa.join("\n")}`).join("\n\n")}`;

const ZMIANY = {
  lekko: "Zostaw ten sam przedmiot, układ i materiały. Zmień kilka szczegółów: kształt jednej części, zdobienie, proporcje.",
  srednio: "Zostaw ten sam przedmiot, ale narysuj go po swojemu: inna sylwetka, inne zdobienia i przynajmniej jeden inny materiał.",
  mocno: "Zostaw tylko temat. Sylwetkę, układ i materiały zaprojektuj od nowa.",
};
const MIN_ROZNIC = 10; // mniej zmienionych pikseli to kopia wrzuconej ikony
const WIERSZ = /^[.wkroygbpmncsd#*1234]{16}$/;

const blad = (tekst: string, status: number) => Response.json({ blad: tekst }, { status });
const lista = (v: unknown, ile: number, dl: number) => (Array.isArray(v) ? v.slice(0, ile).map((x) => String(x).slice(0, dl)) : []);

// gotowe ikony z obrazkami, na stronie tylko na pokaz
export async function GET() {
  const ikony = await Promise.all(gotowe.map(async (g) => ({ nazwa: g.nazwa, obraz: await ikonaPng(g.mapa) })));
  return Response.json(ikony, { headers: { "Cache-Control": process.env.NODE_ENV === "development" ? "no-store" : "public, max-age=3600, s-maxage=86400" } });
}

// Ikony zapamiętane w przeglądarce przed przeniesieniem silnika na serwer (same mapy) zamieniamy na obrazki. Tylko dla kupujących.
// shortcut: przejściowe, usuń razem z „stare” w index.html po 31 stycznia 2027, gdy wszystkie tamte kody wygasną
export async function PUT(req: Request) {
  const b = (await req.json().catch(() => null)) as { ikony?: { nazwa?: unknown; mapa?: unknown }[] } | null;
  if (!Array.isArray(b?.ikony)) return blad("Złe zapytanie", 400);
  if (!(await kupiony(req, "ikony"))) return blad("Wpisz kod dostępu", 401);
  const ikony = b.ikony.slice(0, 16).flatMap((x) => {
    const mapa = PixelStyl.sprawdz(lista(x?.mapa, 16, 16)).mapa;
    return mapa ? [{ nazwa: String(x.nazwa ?? "ikona").slice(0, 40), mapa }] : [];
  });
  return Response.json({ ikony: await Promise.all(ikony.map(async (x) => ({ nazwa: x.nazwa, obraz: await ikonaPng(x.mapa) }))) });
}

export async function POST(req: Request) {
  let b: { opis?: unknown; model?: unknown; effort?: unknown; myslenie?: unknown; sucho?: unknown; wzor?: unknown; zmiana?: unknown; poprawka?: { mapa?: unknown; bledy?: unknown } };
  try {
    b = await req.json();
  } catch {
    return blad("Złe zapytanie", 400);
  }
  const opis = typeof b.opis === "string" ? b.opis.trim().slice(0, 80) : "";
  // tylko na localhoście: porównanie tańszych wariantów; na stronie zawsze MODEL, medium, z myśleniem
  const dev = process.env.NODE_ENV === "development";
  const model = dev && b.model === "claude-haiku-5-5" ? b.model : MODEL;
  const effort = dev && b.effort === "low" ? "low" : "medium";
  const bezMyslenia = dev && b.myslenie === false && model !== MODEL; // Opus 5.5 nie pozwala wyłączyć myślenia
  const wzor = lista(b.wzor, 16, 16);
  if (wzor.length && (wzor.length !== 16 || !wzor.every((w) => WIERSZ.test(w)))) return blad("Nie udało się odczytać wrzuconej ikony", 400);
  if (opis.length < 2 && !wzor.length) return blad("Opisz ikonę, np. „czaszka pirata”", 400);

  // płatny dostęp: kod z ciasteczka (limit ikon, dni, 15 s przerwy) albo admin bez limitu
  const fix = !!b.poprawka;
  const u = await currentUser();
  const k = u && isAdmin(u) ? null : await keyFromCookie("ikony");
  if (!(u && isAdmin(u))) {
    const problem = keyProblem(k, "ikony");
    if (!k) return blad("Generowanie z AI wymaga kodu dostępu", 401);
    if (problem) return blad(problem, 403);
    if (!(await claim(k, fix))) {
      const czekaj = Math.ceil(keyInfo(k).wait / 1000);
      return blad(fix ? "Za późno na poprawkę, wygeneruj ikonę jeszcze raz" : czekaj ? `Poczekaj jeszcze ${czekaj} s` : "Nie udało się, spróbuj jeszcze raz", 429);
    }
  }
  const oddaj = async () => {
    if (k && !fix) await refund(k).catch(() => {});
  };
  // wspólny koniec: kontrola stylu i zapis udanej przeróbki; listę błędów strona odsyła jako poprawkę
  const wynik = async (j: { nazwa: string; mapa: string[] }, reszta = {}) => {
    const nazwa = String(j.nazwa).replace(/\s+/g, " ").trim().slice(0, 40), mapa = lista(j.mapa, 20, 20);
    const s = PixelStyl.sprawdz(mapa);
    const bledy: string[] = s.ok ? [] : s.bledy;
    if (s.mapa && wzor.length) {
      const rozne = s.mapa.join("").split("").filter((z, i) => z !== wzor.join("")[i]).length;
      if (rozne < MIN_ROZNIC) bledy.push("prawie identyczna jak wrzucona ikona, zmień więcej");
      else await saveSample(nazwa, wzor, s.mapa).catch((e) => console.error("ikona: zapis", e)); // zapis nie może zepsuć gotowej ikony
    }
    // mapa wraca tylko przy błędach, bo strona odsyła ją z poprawką; udana ikona to sam obrazek
    return Response.json({ nazwa, bledy, ...(s.mapa && !bledy.length ? { obraz: await ikonaPng(s.mapa) } : { mapa: s.mapa ?? mapa }), ...reszta });
  };
  // tylko na localhoście: test bramki i przeróbki bez płatnego API
  if (dev && b.sucho === true) return wynik(gotowe[0]);

  // druga próba: poprzednia mapa nie przeszła kontroli na stronie, AI dostaje ją z listą błędów
  const stara = lista(b.poprawka?.mapa, 16, 16);
  const zmiana = ZMIANY[b.zmiana as keyof typeof ZMIANY] ?? ZMIANY.srednio;
  const temat = wzor.length
    ? `Przerób ikonę wrzuconą przez użytkownika. Jej mapa jest odczytana automatycznie z obrazka, więc materiały mogą być pomylone, a biały bywa kością lub metalem. Najpierw rozpoznaj, co przedstawia, potem narysuj własną odmianę, nie kopię. ${zmiana}${opis ? `\nŻyczenie użytkownika: ${opis}` : ""}\n\n${wzor.join("\n")}`
    : `Ikona: ${opis}`;
  const tresc = stara.length
    ? `${temat}\n\nTwoja poprzednia mapa nie przeszła kontroli (${lista(b.poprawka?.bledy, 6, 120).join("; ")}):\n${stara.join("\n")}\n\nNarysuj ją poprawnie.`
    : temat;

  try {
    const wzorce = await examples();
    const odp = await new Anthropic().beta.messages.create({
      model,
      max_tokens: 16000,
      ...(model === MODEL && { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }), // Haiku nie ma zapasowego modelu
      thinking: { type: bezMyslenia ? "disabled" : "adaptive" },
      output_config: { effort, format: { type: "json_schema", schema: SCHEMAT } },
      // cache kończy się na poleceniu, a nie na opisie ikony: opis jest za każdym razem inny
      system: [{ type: "text", text: SYSTEM + wzorce.map((w) => `\n\n${w.nazwa}\n${w.mapa}`).join(""), cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: tresc }],
    });
    if (odp.stop_reason === "refusal") {
      await oddaj();
      return blad("AI nie narysuje tej ikony, zmień opis", 422);
    }
    const tekst = odp.content.find((c) => c.type === "text");
    if (odp.stop_reason !== "end_turn" || !tekst || tekst.type !== "text") {
      await oddaj();
      return blad("AI nie skończyło rysować, spróbuj jeszcze raz", 502);
    }
    return await wynik(JSON.parse(tekst.text), dev ? { usage: odp.usage } : {});
  } catch (e) {
    await oddaj();
    if (e instanceof Anthropic.CredentialsError || e instanceof Anthropic.AuthenticationError) return blad("Brak klucza API na serwerze (ANTHROPIC_API_KEY)", 503);
    if (e instanceof Anthropic.RateLimitError) return blad("AI ma teraz za dużo zapytań, spróbuj za chwilę", 503);
    console.error("ikona", e);
    return blad("Nie udało się wygenerować ikony", 502);
  }
}

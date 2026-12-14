import Anthropic from "@anthropic-ai/sdk";
import gotowe from "../../../../public/tools/generator-ikon/gotowe.json";
import { currentUser, isAdmin } from "@/lib/auth/session";
import { claim, keyFromCookie, keyInfo, keyProblem, refund } from "@/lib/icon-keys";

/*
 * Pixel icon: Claude rysuje tylko mapę materiałów 16×16. Kolory, obrys, światło i szum nakłada zawsze ten sam silnik
 * na stronie (public/tools/generator-ikon/styl.js), więc każda ikona ma styl afto bez względu na to, co narysuje AI.
 * Klucz API zostaje na serwerze: ANTHROPIC_API_KEY w .env.local / na Vercelu.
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

const SYSTEM = `Rysujesz ikony pixel art 16 × 16 do gier i serwerów Discord. Rysujesz tylko kształt i materiały: kolory, obrys, światło z lewej góry i cienie nakłada potem automatycznie silnik stylu.

Mapa to dokładnie 16 wierszy po 16 znaków. Znaki:
. puste tło
w biały (śnieg, chmura, duch, papier, kość słoniowa)
k kość (czaszki, szkielety, zęby)
r czerwony   o pomarańczowy   y złoty / żółty   g zielony
b niebieski / błękitny (woda, lód, szkło, kryształ)
p fioletowy   m różowy   n brązowy (drewno, skóra, chleb)
s metal (stal, srebro, ostrze)   d ciemny materiał (czarny, węgiel)
# otwór bez cieniowania (oczodół, dziura, szpara, źrenica)
* biały błysk   1 czerwone świecenie   2 żółte świecenie   3 błękitne świecenie   4 zielone świecenie

Zasady:
- Przedmiot zajmuje 10–14 pikseli w dłuższym wymiarze i ma co najmniej 1 pusty piksel z każdej strony, bo silnik dorysuje tam obrys.
- Nie rysuj obrysu ani cieni, nie mieszaj odcieni dla efektu: jeden materiał = jedna litera na całej jego powierzchni.
- Wyraźna, pełna sylwetka jak przedmiot z gry, widok z przodu albo lekko z ukosu.
- Miecze, narzędzia, różdżki, łuki i strzały ustaw po skosie: rękojeść w lewym dolnym rogu, czubek w prawym górnym. Ukośne ostrza i trzonki rysuj schodkami szerokości 2 px, żeby piksele stykały się bokami. Szczegóły pokazuj innym materiałem albo znakiem #, nie rozsypanymi pojedynczymi pikselami.
- Części stykają się bokami, nie tylko po skosie. Najwyżej 3 osobne kawałki, najwyżej 5 materiałów, żadnych samotnych pikseli.
- "nazwa" to krótka polska nazwa ikony, 1–3 słowa.

Przykłady gotowych map:

${gotowe.map((g) => `${g.nazwa}\n${g.mapa.join("\n")}`).join("\n\n")}`;

const blad = (tekst: string, status: number) => Response.json({ blad: tekst }, { status });
const lista = (v: unknown, ile: number, dl: number) => (Array.isArray(v) ? v.slice(0, ile).map((x) => String(x).slice(0, dl)) : []);

export async function POST(req: Request) {
  let b: { opis?: unknown; model?: unknown; effort?: unknown; myslenie?: unknown; sucho?: unknown; poprawka?: { mapa?: unknown; bledy?: unknown } };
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
  if (opis.length < 2) return blad("Opisz ikonę, np. „czaszka pirata”", 400);

  // płatny dostęp: kod z ciasteczka (limit ikon, dni, 15 s przerwy) albo admin bez limitu
  const fix = !!b.poprawka;
  const u = await currentUser();
  const k = u && isAdmin(u) ? null : await keyFromCookie();
  if (!(u && isAdmin(u))) {
    const problem = keyProblem(k);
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
  // tylko na localhoście: test bramki bez płatnego API
  if (dev && b.sucho === true) return Response.json({ nazwa: gotowe[0].nazwa, mapa: gotowe[0].mapa });

  // druga próba: poprzednia mapa nie przeszła kontroli na stronie, AI dostaje ją z listą błędów
  const stara = lista(b.poprawka?.mapa, 16, 16);
  const tresc = stara.length
    ? `Ikona: ${opis}\n\nTwoja poprzednia mapa nie przeszła kontroli (${lista(b.poprawka?.bledy, 6, 120).join("; ")}):\n${stara.join("\n")}\n\nNarysuj ją poprawnie.`
    : `Ikona: ${opis}`;

  try {
    const odp = await new Anthropic().beta.messages.create({
      model,
      max_tokens: 16000,
      ...(model === MODEL && { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }), // Haiku nie ma zapasowego modelu
      thinking: { type: bezMyslenia ? "disabled" : "adaptive" },
      output_config: { effort, format: { type: "json_schema", schema: SCHEMAT } },
      cache_control: { type: "ephemeral" },
      system: SYSTEM,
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
    const j = JSON.parse(tekst.text) as { nazwa: string; mapa: string[] };
    return Response.json({ nazwa: String(j.nazwa).slice(0, 40), mapa: lista(j.mapa, 20, 20), ...(dev && { usage: odp.usage }) });
  } catch (e) {
    await oddaj();
    if (e instanceof Anthropic.CredentialsError || e instanceof Anthropic.AuthenticationError) return blad("Brak klucza API na serwerze (ANTHROPIC_API_KEY)", 503);
    if (e instanceof Anthropic.RateLimitError) return blad("AI ma teraz za dużo zapytań, spróbuj za chwilę", 503);
    console.error("ikona", e);
    return blad("Nie udało się wygenerować ikony", 502);
  }
}

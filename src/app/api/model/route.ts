import Anthropic from "@anthropic-ai/sdk";
import { after } from "next/server";
import { currentUser, isAdmin } from "@/lib/auth/session";
import { claim, keyFromCookie, keyInfo, keyProblem, naLocalhoscie, refund } from "@/lib/icon-keys";
import { gotoweModele, miniatura, modelDlaStrony, mojeModele, obrazModelu, obrazPrzykladow, paczka, pomysly, PRZYKLADY, type Spec, zapiszModel } from "@/lib/models";
import PixelModel from "@/lib/pixel/model.js";
import { OBRAZEK, POPRAWKA, system, zadanie } from "./polecenie";

/*
 * Modele 3D do Minecrafta: Claude wymyśla projekt (materiały, warstwy, klocki), bryłę i teksturę robi zawsze ten sam silnik
 * (src/lib/pixel/model.js). Potem Claude ogląda wynik na obrazku i raz go poprawia.
 * Generowanie jest płatne: wymaga kodu dostępu na modele (src/lib/icon-keys.ts) albo zalogowanego admina.
 */

export const maxDuration = 300;

const blad = (tekst: string, status: number) => Response.json({ blad: tekst }, { status });
const plik = (dane: Buffer, typ: string, dodatkowe: Record<string, string> = {}) =>
  new Response(new Uint8Array(dane), {
    headers: { "Content-Type": typ, "Cache-Control": process.env.NODE_ENV === "development" ? "no-store" : "public, max-age=86400, s-maxage=86400", "Cross-Origin-Resource-Policy": "same-origin", ...dodatkowe },
  });

// czyje są modele: kod z ciasteczka (także wykorzystany) albo admin
async function wlasciciel(req: Request) {
  const u = await currentUser();
  if ((u && isAdmin(u)) || naLocalhoscie(req)) return "admin";
  const k = await keyFromCookie("modele");
  return k && k.kind === "modele" && !k.disabled ? k.id : null;
}

// bez parametrów lista modeli; ?m=id to bryła do podglądu, z &obraz=1 miniatura, z &paczka=iron_sword paczka do gry (z &pluginy=1 pliki do ItemsAdder, Oraxen i Nexo)
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, m = q.get("m"), jako = q.get("paczka");
  if (!m) {
    const kto = await wlasciciel(req);
    return Response.json({ gotowe: gotoweModele(), moje: kto ? await mojeModele(kto) : [] }, { headers: { "Cache-Control": "private, no-store" } });
  }
  if (m.length > 36) return blad("Złe zapytanie", 400);
  if (jako) {
    const p = await paczka(m, jako, q.has("pluginy"));
    return p ? plik(p.dane, "application/zip", { "Content-Disposition": `attachment; filename="${p.plik}"` }) : blad("Nie ma takiego modelu", 404);
  }
  const wynik = q.has("obraz") ? await miniatura(m) : await modelDlaStrony(m);
  if (!wynik) return blad("Nie ma takiego modelu", 404);
  return Buffer.isBuffer(wynik) ? plik(wynik, "image/png") : plik(Buffer.from(JSON.stringify(wynik)), "application/json");
}

export async function POST(req: Request) {
  const dev = process.env.NODE_ENV === "development";
  const b = (await req.json().catch(() => null)) as { opis?: unknown; sucho?: unknown } | null;
  const opis = typeof b?.opis === "string" ? b.opis.trim().slice(0, 200) : "";
  if (opis.length < 2) return blad("Opisz model, np. „kilof z lawy i obsydianu”", 400);

  // płatny dostęp: kod na modele z ciasteczka (limit, dni, przerwa) albo admin bez limitu
  const u = await currentUser();
  const wolny = (u && isAdmin(u)) || naLocalhoscie(req);
  const k = wolny ? null : await keyFromCookie("modele");
  if (!wolny) {
    if (!k) return blad("Generowanie z AI wymaga kodu dostępu", 401);
    const problem = keyProblem(k, "modele");
    if (problem) return blad(problem, 403);
    if (!(await claim(k, false))) {
      const czekaj = Math.ceil(keyInfo(k).wait / 1000);
      return blad(czekaj ? `Poczekaj jeszcze ${czekaj} s` : "Nie udało się, spróbuj jeszcze raz", 429);
    }
  }

  // Model powstaje do kilku minut, a przeglądarki zrywają ciche połączenie: co 8 s wysyłamy spację (JSON jej nie widzi).
  // Status jest już wtedy wysłany, więc błąd też przychodzi w treści.
  const praca = (async () => {
    try {
      const spec = dev && b?.sucho === true ? PixelModel.popraw({ ...PRZYKLADY[4], nazwa: opis }) : await generuj(opis, k?.id ?? "admin"); // sucho: test bez płatnego API, tylko na localhoście
      return { model: await zapiszModel(spec, k?.id ?? "admin", opis) };
    } catch (e) {
      if (k) await refund(k).catch(() => {}); // nieudany model nie liczy się do limitu
      return { blad: opisBledu(e) };
    }
  })();
  after(() => praca); // gdy ktoś zamknie stronę, serwer i tak dokończy i zapisze zapłacony model
  const zapis = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(c) {
        const wyslij = (t: string) => { try { c.enqueue(zapis.encode(t)); } catch {} };
        wyslij(" ");
        const puls = setInterval(() => wyslij(" "), 8000);
        const wynik = await praca;
        clearInterval(puls);
        wyslij(JSON.stringify(wynik));
        try { c.close(); } catch {}
      },
    }),
    { headers: { "Content-Type": "application/json", "Cache-Control": "no-store, no-transform" } },
  );
}

class Odmowa extends Error {}
function opisBledu(e: unknown) {
  if (e instanceof Odmowa) return e.message;
  if (e instanceof SyntaxError) return "AI pomyliło się w zapisie modelu, spróbuj jeszcze raz";
  if (e instanceof Anthropic.CredentialsError || e instanceof Anthropic.AuthenticationError) return "Brak klucza API na serwerze (ANTHROPIC_API_KEY)";
  if (e instanceof Anthropic.RateLimitError) return "AI ma teraz za dużo zapytań, spróbuj za chwilę";
  console.error("model", e);
  return "Nie udało się wygenerować modelu";
}

async function generuj(opis: string, kto: string): Promise<Spec> {
  const start = Date.now(), dev = process.env.NODE_ENV === "development", api = new Anthropic();
  const obraz = (b: Buffer) => ({ type: "image" as const, source: { type: "base64" as const, media_type: "image/png" as const, data: b.toString("base64") } });
  // cache kończy się na przykładach, opis modelu jest za każdym razem inny
  const rozmowa: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: [obraz(await obrazPrzykladow()), { type: "text", text: OBRAZEK, cache_control: { type: "ephemeral" } }, { type: "text", text: zadanie(opis, await pomysly(kto)) }] },
  ];
  const tura = async (limit: number) => {
    const odp = await api.beta.messages
      .stream(
        {
          model: "claude-opus-5-5",
          max_tokens: 32000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          thinking: { type: "adaptive" },
          output_config: { effort: "medium" },
          system: system(PRZYKLADY),
          messages: rozmowa,
        },
        { signal: AbortSignal.timeout(limit) },
      )
      .finalMessage();
    const { input_tokens: we, output_tokens: wy, cache_creation_input_tokens: zapis, cache_read_input_tokens: odczyt } = odp.usage;
    const koszt = (we * 4 + wy * 20 + (zapis ?? 0) * 5 + (odczyt ?? 0) * 0.2) / 1e6; // dolary, cennik Opus 5.5; tylko do logu, klient kosztu nie widzi
    if (dev) console.log(`[model] „${opis}” ${koszt.toFixed(4)} USD, ${Math.round((Date.now() - start) / 1000)} s, wejście ${we}, wyjście ${wy}, zapis cache ${zapis}, odczyt cache ${odczyt}, koniec: ${odp.stop_reason}`);
    if (odp.stop_reason === "refusal") throw new Odmowa("AI nie zrobi tego modelu, zmień opis");
    const tekst = odp.content.map((c) => (c.type === "text" ? c.text : "")).join("");
    if (odp.stop_reason !== "end_turn" || !tekst) throw new Odmowa("AI nie skończyło modelu, spróbuj jeszcze raz");
    if (dev) console.log(tekst); // zapłacona odpowiedź zostaje w logu, nawet gdy nie da się jej odczytać
    return { odp, json: PixelModel.json(tekst) };
  };

  const pierwszy = await tura(270_000), spec = PixelModel.popraw(pierwszy.json);
  const widok = await obrazModelu(spec); // pusty albo za duży model kończy się tu błędem
  const zostalo = 285_000 - (Date.now() - start);
  if (zostalo < 60_000) return spec;
  try {
    rozmowa.push({ role: "assistant", content: pierwszy.odp.content }, { role: "user", content: [obraz(widok), { type: "text", text: POPRAWKA }] });
    const lepszy = PixelModel.popraw({ ...pierwszy.json, ...(await tura(zostalo)).json });
    PixelModel.zbuduj(lepszy);
    return lepszy;
  } catch (e) {
    console.error("model, poprawka", e); // pierwsza wersja jest gotowa, więc ją oddajemy
    return spec;
  }
}

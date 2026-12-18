import Anthropic from "@anthropic-ai/sdk";
import { after } from "next/server";
import { currentUser, isAdmin } from "@/lib/auth/session";
import { claim, keyFromCookie, keyInfo, keyProblem, naLocalhoscie, refund, wlasciciel } from "@/lib/icon-keys";
import { doPoprawki, gotoweModele, miniatura, modelDlaStrony, mojeModele, obrazModelu, obrazPrzykladow, paczka, pomysly, POPRAWIONY, type Projekt, PRZYKLAD, przyklady, zapiszModel } from "@/lib/models";
import { obrazkiOsoby, ZlyObrazek } from "@/lib/obrazki-osoby";
import PixelModel from "@/lib/pixel/model.js";
import { OBRAZEK, poprawka, system, zadanie, zmiana } from "./polecenie";

/*
 * Modele 3D do Minecrafta: Claude wymyśla projekt (materiały, warstwy, klocki), bryłę i teksturę robi zawsze ten sam silnik
 * (src/lib/pixel/model.js). Potem Claude ogląda wynik na obrazku i raz go poprawia.
 * Gotowy model można też poprawić własnym zdaniem: wtedy Claude dostaje jego projekt i zmienia tylko to, o co prosi osoba.
 * Rodzaj (broń, skrzynka, coś innego) i ruch części AI wybiera samo z opisu; osoba może dołączyć obrazki jako wzór.
 * Generowanie jest płatne: wymaga kodu dostępu na modele (src/lib/icon-keys.ts) albo zalogowanego admina.
 */

export const maxDuration = 300;

const blad = (tekst: string, status: number) => Response.json({ blad: tekst }, { status });
const plik = (dane: Buffer, typ: string, dodatkowe: Record<string, string> = {}) =>
  new Response(new Uint8Array(dane), {
    headers: { "Content-Type": typ, "Cache-Control": process.env.NODE_ENV === "development" ? "no-store" : "public, max-age=86400, s-maxage=86400", "Cross-Origin-Resource-Policy": "same-origin", ...dodatkowe },
  });

// bez parametrów lista modeli; ?m=id to bryła do podglądu, z &obraz=1 miniatura, z &paczka=iron_sword zip do pobrania; &ruch= to animacja tekstury
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, m = q.get("m"), jako = q.get("paczka"), ruch = q.get("ruch");
  const kto = await wlasciciel(req, "modele");
  if (!m) return Response.json({ gotowe: kto ? gotoweModele() : [], moje: kto ? await mojeModele(kto) : [] }, { headers: { "Cache-Control": "private, no-store" } }); // przykłady tylko dla kupujących
  if (m.length > 36) return blad("Złe zapytanie", 400);
  const przyklad = /^\d{1,3}$/.test(m); // przykłady mają numery, wygenerowane modele losowe id
  if (przyklad && !kto) return blad("Przykłady widać po wpisaniu kodu", 401);
  if (jako) {
    const p = await paczka(m, jako, ruch);
    return p ? plik(p.dane, "application/zip", { "Content-Disposition": `attachment; filename="${p.plik}"` }) : blad("Nie ma takiego modelu", 404);
  }
  const wynik = q.has("obraz") ? await miniatura(m) : await modelDlaStrony(m, ruch);
  if (!wynik) return blad("Nie ma takiego modelu", 404);
  const prywatnie: Record<string, string> = przyklad ? { "Cache-Control": "private, no-store" } : {}; // CDN nie może podać przykładu komuś bez kodu
  return Buffer.isBuffer(wynik) ? plik(wynik, "image/png", prywatnie) : plik(Buffer.from(JSON.stringify(wynik)), "application/json", prywatnie);
}

export async function POST(req: Request) {
  const dev = process.env.NODE_ENV === "development";
  const b = (await req.json().catch(() => null)) as { opis?: unknown; popraw?: unknown; obrazki?: unknown; sucho?: unknown } | null;
  const opis = typeof b?.opis === "string" ? b.opis.trim().slice(0, 200) : "";
  const popraw = typeof b?.popraw === "string" ? b.popraw.slice(0, 36) : ""; // id własnego modelu, który osoba chce zmienić
  if (opis.length < 2) return blad(popraw ? "Napisz, co zmienić, np. „ostrze ma być czerwone”" : "Opisz model, np. „kilof z lawy i obsydianu”", 400);
  let wzor: Awaited<ReturnType<typeof obrazkiOsoby>>;
  try {
    wzor = await obrazkiOsoby(b?.obrazki);
  } catch (e) {
    if (e instanceof ZlyObrazek) return blad(e.message, 400);
    throw e;
  }

  // płatny dostęp: kod na modele z ciasteczka (limit, dni, przerwa) albo admin bez limitu
  const u = await currentUser();
  const wolny = (u && isAdmin(u)) || naLocalhoscie(req);
  const k = wolny ? null : await keyFromCookie("modele");
  if (!wolny) {
    if (!k) return blad("Generowanie z AI wymaga kodu dostępu", 401);
    const problem = keyProblem(k, "modele");
    if (problem) return blad(problem, 403);
  }
  const kto = k?.id ?? "admin", stary = popraw ? await doPoprawki(popraw, kto) : null;
  if (popraw && !stary) return blad("Nie ma takiego modelu", 404);
  if (k) {
    if (!(await claim(k, false))) {
      const czekaj = Math.ceil(keyInfo(k).wait / 1000);
      return blad(czekaj ? `Poczekaj jeszcze ${czekaj} s` : "Nie udało się, spróbuj jeszcze raz", 429);
    }
  }

  // Model powstaje do kilku minut, a przeglądarki zrywają ciche połączenie: co 8 s wysyłamy spację (JSON jej nie widzi).
  // Status jest już wtedy wysłany, więc błąd też przychodzi w treści.
  const praca = (async () => {
    try {
      const projekt = dev && b?.sucho === true ? { ...(stary ?? PRZYKLAD), nazwa: opis } : stary ? await zmien(opis, stary, wzor) : await generuj(opis, wzor); // sucho: test bez płatnego API, tylko na localhoście
      return { model: await zapiszModel(projekt, kto, stary ? POPRAWIONY + opis : opis) };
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

const obraz = (b: Buffer) => ({ type: "image" as const, source: { type: "base64" as const, media_type: "image/png" as const, data: b.toString("base64") } });
type Obrazki = Awaited<ReturnType<typeof obrazkiOsoby>>;
// przykłady z repo i zaznaczone w panelu; cache kończy się na nich, reszta jest za każdym razem inna
async function poczatek() {
  const p = await przyklady();
  return { system: system(p.lista), tresc: [obraz(await obrazPrzykladow(p)), { type: "text" as const, text: OBRAZEK, cache_control: { type: "ephemeral" as const } }] };
}

async function tura(opis: string, sys: string, messages: Anthropic.Beta.BetaMessageParam[], limit: number) {
  const start = Date.now(), dev = process.env.NODE_ENV === "development";
  const odp = await new Anthropic().beta.messages
    .stream(
      {
        model: "claude-opus-5-5",
        max_tokens: 32000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        thinking: { type: "adaptive" },
        output_config: { effort: "medium" },
        system: sys,
        messages,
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
  return { odp, json: PixelModel.json(tekst) as Projekt };
}

async function generuj(opis: string, wzor: Obrazki): Promise<Projekt> {
  const start = Date.now(), p = await poczatek();
  const rozmowa: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: [...p.tresc, ...wzor, { type: "text", text: zadanie(opis, await pomysly(), wzor.length > 0) }] }];
  const pierwszy = await tura(opis, p.system, rozmowa, 270_000), projekt = pierwszy.json, spec = PixelModel.popraw(projekt);
  const widok = await obrazModelu(spec); // pusty albo za duży model kończy się tu błędem
  const zostalo = 285_000 - (Date.now() - start);
  if (zostalo < 60_000) return projekt;
  try {
    rozmowa.push({ role: "assistant", content: pierwszy.odp.content }, { role: "user", content: [obraz(widok), { type: "text", text: poprawka(spec.typ, !!spec.anim) }] });
    const lepszy = { ...projekt, ...(await tura(opis, p.system, rozmowa, zostalo)).json };
    PixelModel.zbuduj(PixelModel.popraw(lepszy));
    return lepszy;
  } catch (e) {
    console.error("model, poprawka", e); // pierwsza wersja jest gotowa, więc ją oddajemy
    return projekt;
  }
}

// ten sam model po prośbie o zmianę; stary zostaje, więc nieudana poprawka niczego nie psuje
async function zmien(opis: string, stary: Projekt, wzor: Obrazki): Promise<Projekt> {
  const spec = PixelModel.popraw(stary), p = await poczatek();
  const { json } = await tura(opis, p.system, [{ role: "user", content: [...p.tresc, ...wzor, obraz(await obrazModelu(spec)), { type: "text", text: zmiana(opis, stary, wzor.length > 0) }] }], 285_000);
  const nowy = { ...stary, ...json, typ: spec.typ, ziarno: spec.ziarno }; // ziarno trzyma ten sam układ plamek, nawet po zmianie nazwy
  PixelModel.zbuduj(PixelModel.popraw(nowy));
  return nowy;
}

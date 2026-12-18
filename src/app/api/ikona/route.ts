import Anthropic from "@anthropic-ai/sdk";
import { currentUser, isAdmin } from "@/lib/auth/session";
import { claim, keyFromCookie, keyInfo, keyProblem, naLocalhoscie, refund, wlasciciel } from "@/lib/icon-keys";
import { obrazkiOsoby, zObrazkami, ZlyObrazek } from "@/lib/obrazki-osoby";
import { examples, saveSample } from "@/lib/icon-samples";
import { gotoweIkony, type Ikona, ikonaZBazy, RUCHY, ruchIkony, sprawdzKlatki, wygenerowana, zapiszIkone, zapiszKlatki } from "@/lib/icons";
import gotowe from "@/lib/pixel/ikony.json";
import { ikonaPng } from "@/lib/pixel/obraz";
import PixelMalowane from "@/lib/pixel/malowane.js";
import malowane from "@/lib/pixel/malowane.json";
import PixelStyl from "@/lib/pixel/styl.js";
import sharp from "sharp";
import { SCHEMAT_ANIMACJI, SYSTEM_ANIMACJI, zadanieAnimacji } from "./animacja";
import { SCHEMAT, STYLE, SYSTEM, zadanie, type Bylo, type Styl } from "./polecenie";

/*
 * Pixel icon: każda ikona powstaje w jednym z pięciu stylów, losowanym na serwerze (polecenie.ts).
 * Styl afto: Claude rysuje mapę materiałów 16×16, a kolory, obrys i światło nakłada silnik styl.js.
 * Pozostałe: Claude maluje własną paletą, a silnik malowane.js dodaje obrys i pilnuje jakości. Strona dostaje gotowy obrazek.
 * Klucz API zostaje na serwerze: ANTHROPIC_API_KEY w .env.local / na Vercelu.
 * Wrzuconą ikonę /api/ikona/wczytaj zamienia na taką samą mapę, a AI rysuje jej odmianę w stylu afto.
 * Udana ikona trafia do bazy (src/lib/icons.ts): po jej id można ją poprawić własnym zdaniem i animować.
 * { animuj: id, opis } to własna animacja od AI: klatki zapisane przy ikonie, liczy się jak jedna ikona.
 * Ruch można też opisać w zwykłym opisie ikony („gwiazdka, która mruga”): AI wypisuje go w polu ruch i ta sama ikona od razu dostaje animację.
 * Gotowe ikony (przykłady) widzą tylko kupujący i admin.
 * Generowanie jest płatne: wymaga kodu dostępu (src/lib/icon-keys.ts) albo zalogowanego admina.
 */

export const maxDuration = 120;

const MODEL = "claude-opus-5-5";

const ZMIANY = {
  lekko: "Zostaw ten sam przedmiot, układ i materiały. Zmień kilka szczegółów: kształt jednej części, zdobienie, proporcje.",
  srednio: "Zostaw ten sam przedmiot, ale narysuj go po swojemu: inna sylwetka, inne zdobienia i przynajmniej jeden inny materiał.",
  mocno: "Zostaw tylko temat. Sylwetkę, układ i materiały zaprojektuj od nowa.",
};
const MIN_ROZNIC = 10; // mniej zmienionych pikseli to kopia wrzuconej ikony
// pole ruch: AI przepisuje z opisu, jak ikona ma się ruszać; puste, gdy opis o ruchu nic nie mówi
const SCHEMAT_Z_RUCHEM = { ...SCHEMAT, properties: { ...SCHEMAT.properties, ruch: { type: "string" } }, required: [...SCHEMAT.required, "ruch"] };
const O_RUCHU = "\n\nPole ruch: gdy osoba pisze, jak ikona ma się ruszać albo co w niej ma migać, świecić lub zmieniać kolor, przepisz to krótko własnymi słowami. Gdy o ruchu nic nie pisze, zostaw puste. Ruch zrobimy osobno, więc ikonę narysuj w spoczynku.";
type Kolor = { znak: string; kolor: string };
const kolory = (v: unknown): Kolor[] => (Array.isArray(v) ? v.slice(0, 40).map((k) => ({ znak: String(k?.znak).slice(0, 1), kolor: String(k?.kolor).slice(0, 7) })) : []);
const WIERSZ = /^[.wkroygbpmncsd#*1234]{16}$/;

// Osoba ma gotową ikonę i pisze, co w niej zmienić. Na drugą próbę idzie to samo zadanie z mapą, która nie przeszła kontroli.
function doPoprawki(opis: string, nazwa: string, x: Ikona) {
  const { styl, kolory, mapa } = Array.isArray(x) ? { styl: "afto", kolory: null, mapa: x } : x;
  return `Ikona do poprawienia: ${nazwa}. Ta osoba już ją dostała i prosi o zmianę: ${opis}

Styl: ${styl}, zostaw go.${kolory ? `\nkolory: ${Object.entries(kolory).map(([z, k]) => `${z} ${k}`).join(", ")}` : ""}
${mapa.join("\n")}

Zrób dokładnie to, o co prosi, tak żeby zmianę było widać od razu, a resztę zostaw bez zmian: to ma być ta sama ikona po poprawce. Kolor podany w prośbie ma być dokładnie ten. Gdy prośba jest ogólna, np. „ładniej”, zostaw pomysł i dopracuj najsłabsze miejsca. Gdy prosi tylko o ruch, odeślij ikonę bez zmian. Odeślij całą ikonę.`;
}

const blad = (tekst: string, status: number) => Response.json({ blad: tekst }, { status });
const lista = (v: unknown, ile: number, dl: number) => (Array.isArray(v) ? v.slice(0, ile).map((x) => String(x).slice(0, dl)) : []);

const SKALE = [1, 2, 4, 8, 16, 32];
const cache = (s: number) => (process.env.NODE_ENV === "development" ? "no-store" : `public, max-age=${s}, s-maxage=86400`);
const PRYWATNE = "private, no-store"; // przykłady tylko z kodem: CDN nie może ich podać komuś bez kodu

// bez parametrów gotowe ikony z obrazkami, na stronie tylko na pokaz i tylko dla kupujących
// ?i=id&ruch=… to animacja: klatki jedna pod drugą do podglądu, z &jako=gif&skala=8 GIF, a z &jako=zip tekstura do Minecrafta
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, i = q.get("i"), ruch = q.get("ruch") ?? "", jako = q.get("jako"), skala = Number(q.get("skala") ?? 1);
  const przyklad = !i || !wygenerowana(i); // wygenerowaną ikonę zna tylko ten, kto ma jej losowe id
  if (przyklad && !(await wlasciciel(req, "ikony"))) return blad("Przykłady widać po wpisaniu kodu", 401);
  if (!i) return Response.json(await gotoweIkony(), { headers: { "Cache-Control": PRYWATNE } });
  if (i.length > 36 || !RUCHY.includes(ruch) || (jako !== null && jako !== "gif" && jako !== "zip") || !SKALE.includes(skala)) return blad("Złe zapytanie", 400);
  const p = await ruchIkony(i, ruch, jako, skala);
  if (!p) return blad("Nie ma takiej ikony", 404);
  return new Response(new Uint8Array(p.dane), {
    headers: {
      "Content-Type": p.typ,
      "Cache-Control": przyklad ? PRYWATNE : cache(86400),
      "Cross-Origin-Resource-Policy": "same-origin", // obca strona nie wstawi sobie naszego silnika jako obrazka
      ...(p.plik && { "Content-Disposition": `attachment; filename="${p.plik}"` }),
    },
  });
}

// Ikony zapamiętane w przeglądarce przed przeniesieniem silnika na serwer (same mapy) zamieniamy na obrazki. Tylko dla kupujących.
// shortcut: przejściowe, usuń razem z „stare” w index.html po 31 stycznia 2027, gdy wszystkie tamte kody wygasną
export async function PUT(req: Request) {
  const b = (await req.json().catch(() => null)) as { ikony?: { nazwa?: unknown; mapa?: unknown }[] } | null;
  if (!Array.isArray(b?.ikony)) return blad("Złe zapytanie", 400);
  if (!(await wlasciciel(req, "ikony"))) return blad("Wpisz kod dostępu", 401);
  const ikony = b.ikony.slice(0, 16).flatMap((x) => {
    const mapa = PixelStyl.sprawdz(lista(x?.mapa, 16, 16)).mapa;
    return mapa ? [{ nazwa: String(x.nazwa ?? "ikona").slice(0, 40), mapa }] : [];
  });
  return Response.json({ ikony: await Promise.all(ikony.map(async (x) => ({ nazwa: x.nazwa, obraz: await ikonaPng(x.mapa), id: await zapiszIkone(x.nazwa, x.mapa) }))) }); // z id także je da się animować
}

export async function POST(req: Request) {
  let b: { opis?: unknown; popraw?: unknown; animuj?: unknown; ruch?: unknown; obrazki?: unknown; model?: unknown; effort?: unknown; myslenie?: unknown; sucho?: unknown; wzor?: unknown; zmiana?: unknown; byly?: unknown; poprawka?: { mapa?: unknown; bledy?: unknown; styl?: unknown; kolory?: unknown } };
  try {
    b = await req.json();
  } catch {
    return blad("Złe zapytanie", 400);
  }
  const opis = typeof b.opis === "string" ? b.opis.trim().slice(0, 120) : "";
  // tylko na localhoście: porównanie tańszych wariantów; na stronie zawsze MODEL, medium, z myśleniem
  const dev = process.env.NODE_ENV === "development";
  const model = dev && b.model === "claude-haiku-5-5" ? b.model : MODEL;
  const effort = dev && b.effort === "low" ? "low" : "medium";
  const bezMyslenia = dev && b.myslenie === false && model !== MODEL; // Opus 5.5 nie pozwala wyłączyć myślenia
  const wzor = lista(b.wzor, 16, 16);
  if (wzor.length && (wzor.length !== 16 || !wzor.every((w) => WIERSZ.test(w)))) return blad("Nie udało się odczytać wrzuconej ikony", 400);
  const popraw = typeof b.popraw === "string" ? b.popraw.slice(0, 36) : ""; // id wygenerowanej ikony, którą osoba chce zmienić
  const animuj = typeof b.animuj === "string" ? b.animuj.slice(0, 36) : ""; // id wygenerowanej ikony, do której AI robi animację
  let obrazki: Awaited<ReturnType<typeof obrazkiOsoby>>; // screeny i obrazki, na których AI ma się wzorować
  try {
    obrazki = await obrazkiOsoby(b.obrazki);
  } catch (e) {
    if (e instanceof ZlyObrazek) return blad(e.message, 400);
    throw e;
  }
  if (!animuj && opis.length < 2 && !wzor.length && !(obrazki.length && !popraw)) return blad(popraw ? "Napisz, co zmienić, np. „ostrze na czerwono”" : "Opisz ikonę, np. „czaszka pirata”", 400);

  // płatny dostęp: kod z ciasteczka (limit ikon, dni, 15 s przerwy) albo admin bez limitu
  const fix = !!b.poprawka;
  const u = await currentUser();
  const wolny = (u && isAdmin(u)) || naLocalhoscie(req);
  const k = wolny ? null : await keyFromCookie("ikony");
  if (!wolny) {
    const problem = keyProblem(k, "ikony");
    if (!k) return blad("Generowanie z AI wymaga kodu dostępu", 401);
    if (problem) return blad(problem, 403);
  }
  const obecna = popraw && wygenerowana(popraw) ? await ikonaZBazy(popraw) : null;
  if (popraw && !obecna) return blad("Nie ma takiej ikony", 404);
  const doAnimacji = animuj && wygenerowana(animuj) ? await ikonaZBazy(animuj) : null; // gotowe ikony są tylko na pokaz
  if (animuj && !doAnimacji) return blad("Nie ma takiej ikony", 404);
  if (k) {
    if (!(await claim(k, fix))) {
      const czekaj = Math.ceil(keyInfo(k).wait / 1000);
      return blad(fix ? "Za późno na poprawkę, wygeneruj ikonę jeszcze raz" : czekaj ? `Poczekaj jeszcze ${czekaj} s` : "Nie udało się, spróbuj jeszcze raz", 429);
    }
  }
  const oddaj = async () => {
    if (k && !fix) await refund(k).catch(() => {});
  };
  let ruch = dev && typeof b.ruch === "string" ? b.ruch : ""; // jak ma się ruszać, z odpowiedzi AI; na localhoście do testu bez API
  // wspólny koniec: kontrola stylu i zapis udanej przeróbki; listę błędów strona odsyła jako poprawkę
  const wynik = async (j: { styl: Styl; nazwa: string; kolory: Kolor[]; mapa: string[] }, reszta = {}) => {
    const nazwa = String(j.nazwa).replace(/\s+/g, " ").trim().slice(0, 40), mapa = lista(j.mapa, 28, 28);
    if (j.styl !== "afto" && !wzor.length) {
      const m = PixelMalowane.sprawdz({ styl: j.styl, kolory: Object.fromEntries(j.kolory.map((k) => [k.znak, k.kolor])), mapa });
      return Response.json({ nazwa, styl: j.styl, bledy: m.bledy, ...(m.ikona ? await gotowa(nazwa, m.ikona) : { mapa, kolory: j.kolory }), ...reszta });
    }
    const s = PixelStyl.sprawdz(mapa);
    const bledy: string[] = s.ok ? [] : s.bledy;
    if (s.mapa && wzor.length) {
      const rozne = s.mapa.join("").split("").filter((z, i) => z !== wzor.join("")[i]).length;
      if (rozne < MIN_ROZNIC) bledy.push("prawie identyczna jak wrzucona ikona, zmień więcej");
      else await saveSample(nazwa, wzor, s.mapa).catch((e) => console.error("ikona: zapis", e)); // zapis nie może zepsuć gotowej ikony
    }
    // mapa wraca tylko przy błędach, bo strona odsyła ją z poprawką; udana ikona to sam obrazek
    return Response.json({ nazwa, styl: "afto", bledy, ...(s.mapa && !bledy.length ? await gotowa(nazwa, s.mapa) : { mapa: s.mapa ?? mapa }), ...reszta });
  };
  // udana ikona idzie do bazy; nieudany zapis nie może zepsuć zapłaconej ikony, najwyżej nie da się jej potem poprawić
  // opis mówił o ruchu: ta sama ikona od razu dostaje własną animację (w cenie tej jednej ikony); nieudany ruch zostawia samą ikonę
  const gotowa = async (nazwa: string, ikona: Ikona) => {
    const g = { obraz: await ikonaPng(ikona), id: await zapiszIkone(nazwa, ikona).catch((e) => void console.error("ikona: zapis", e)) };
    if (!g.id || !ruch) return g;
    const a = await animacja(g.id, { nazwa, ikona }, ruch, async () => {}, dev && b.sucho === true);
    return a.ok ? { ...g, ...(await a.json()) } : { ...g, ruchBlad: true };
  };
  const jakoOdpowiedz = (nazwa: string, x: Ikona) => (Array.isArray(x) ? { styl: "afto" as Styl, nazwa, kolory: [], mapa: x } : { styl: x.styl as Styl, nazwa, kolory: Object.entries(x.kolory).map(([znak, kolor]) => ({ znak, kolor: String(kolor) })), mapa: x.mapa });
  if (doAnimacji) return animacja(animuj, doAnimacji, opis, oddaj, dev && b.sucho === true);
  // tylko na localhoście: test bramki i przeróbki bez płatnego API
  if (dev && b.sucho === true) {
    if (obecna) return wynik(jakoOdpowiedz(opis, obecna.ikona));
    const g = wzor.length ? null : malowane[Math.floor(Math.random() * malowane.length)];
    return wynik(g ? jakoOdpowiedz(g.nazwa, g) : { ...gotowe[0], styl: "afto", kolory: [] });
  }

  // druga próba: poprzednia mapa nie przeszła kontroli na stronie, AI dostaje ją z listą błędów
  const stara = lista(b.poprawka?.mapa, 28, 28), staryStyl = STYLE.find((x) => x === b.poprawka?.styl) ?? "afto";
  const stareKolory = kolory(b.poprawka?.kolory).map((x) => `${x.znak} ${x.kolor}`).join(", ");
  const byly: Bylo[] = (Array.isArray(b.byly) ? b.byly.slice(0, 4) : []).map((x) => ({ nazwa: String(x?.nazwa ?? "").slice(0, 40), styl: String(x?.styl ?? "afto").slice(0, 12) }));
  const zmiana = ZMIANY[b.zmiana as keyof typeof ZMIANY] ?? ZMIANY.srednio;
  const temat = wzor.length
    ? `Styl: afto. Przerób ikonę wrzuconą przez użytkownika. Jej mapa jest odczytana automatycznie z obrazka, więc materiały mogą być pomylone, a biały bywa kością lub metalem. Najpierw rozpoznaj, co przedstawia, potem narysuj własną odmianę, nie kopię. ${zmiana}${opis ? `\nŻyczenie użytkownika: ${opis}` : ""}\n\n${wzor.join("\n")}`
    : obecna ? doPoprawki(opis, obecna.nazwa, obecna.ikona)
    : stara.length ? `Ikona: ${opis || "jak na obrazkach"}\n\nStyl: ${staryStyl}.` : zadanie(opis || "to, co na obrazkach", byly);
  const tresc = stara.length
    ? `${temat}\n\nTwoja poprzednia mapa nie przeszła kontroli (${lista(b.poprawka?.bledy, 6, 120).join("; ")}):\n${stareKolory && `kolory: ${stareKolory}\n`}${stara.join("\n")}\n\nNarysuj ją poprawnie.`
    : temat;

  try {
    const wzorce = await examples();
    const odp = await new Anthropic().beta.messages.create({
      model,
      max_tokens: 16000,
      ...(model === MODEL && { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }), // Haiku nie ma zapasowego modelu
      thinking: { type: bezMyslenia ? "disabled" : "adaptive" },
      output_config: { effort, format: { type: "json_schema", schema: SCHEMAT_Z_RUCHEM } },
      // cache kończy się na poleceniu, a nie na opisie ikony: opis jest za każdym razem inny
      system: [{ type: "text", text: SYSTEM + wzorce.map((w) => `\n\n${w.nazwa}\n${w.mapa}`).join(""), cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: zObrazkami(obrazki, tresc + O_RUCHU, "ikonę") }],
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
    const j = JSON.parse(tekst.text);
    ruch = String(j.ruch ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
    return await wynik(j, dev ? { usage: odp.usage } : {});
  } catch (e) {
    await oddaj();
    if (e instanceof Anthropic.CredentialsError || e instanceof Anthropic.AuthenticationError) return blad("Brak klucza API na serwerze (ANTHROPIC_API_KEY)", 503);
    if (e instanceof Anthropic.RateLimitError) return blad("AI ma teraz za dużo zapytań, spróbuj za chwilę", 503);
    console.error("ikona", e);
    return blad("Nie udało się wygenerować ikony", 502);
  }
}

// Własna animacja: AI dostaje mapę i obrazek ikony, oddaje klatki; sprawdzone klatki zapisujemy przy ikonie.
// sucho: tylko na localhoście, próbne klatki bez płatnego API
async function animacja(id: string, r: { nazwa: string; ikona: Ikona }, opis: string, oddaj: () => Promise<void>, sucho: boolean) {
  const x = r.ikona, afto = Array.isArray(x), mapa: string[] = Array.isArray(x) ? x : x.mapa;
  try {
    let odp: { ms?: unknown; kolory?: unknown; klatki?: unknown };
    if (sucho) {
      // błysk biegnący z góry na dół: co klatkę kilka pikseli jednego wiersza robi się jasnych
      const pelne = mapa.flatMap((w, y) => (/[^.]/.test(w) ? [y] : [])), jasny = afto ? "*" : "Z";
      odp = { ms: 120, kolory: afto ? [] : [{ znak: "Z", kolor: "#ffffff" }], klatki: [mapa, ...[0.3, 0.5, 0.7].map((f) => { const y = pelne[Math.floor(f * pelne.length)]; return mapa.map((w, i) => (i === y ? w.replace(/[^.]{3}/, jasny.repeat(3)) : w)); })] };
    } else {
      const bok = mapa.length, obraz = await sharp(Buffer.from((await ikonaPng(r.ikona)).split(",")[1], "base64")).resize(bok * 16, bok * 16, { kernel: "nearest" }).png().toBuffer();
      const o = await new Anthropic().beta.messages.create({
        model: MODEL,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        thinking: { type: "adaptive" },
        output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMAT_ANIMACJI } },
        system: [{ type: "text", text: SYSTEM_ANIMACJI, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/png", data: obraz.toString("base64") } }, { type: "text", text: zadanieAnimacji(r.nazwa, r.ikona, opis) }] }],
      });
      if (process.env.NODE_ENV === "development") console.log("[ikona, animacja]", JSON.stringify(o.usage));
      if (o.stop_reason === "refusal") {
        await oddaj();
        return blad("AI nie zrobi tej animacji, zmień opis", 422);
      }
      const tekst = o.content.find((c) => c.type === "text");
      if (o.stop_reason !== "end_turn" || !tekst || tekst.type !== "text") {
        await oddaj();
        return blad("AI nie skończyło animacji, spróbuj jeszcze raz", 502);
      }
      odp = JSON.parse(tekst.text);
    }
    const k = sprawdzKlatki(r.ikona, odp);
    if (typeof k === "string") {
      console.error("ikona, animacja:", k);
      await oddaj();
      return blad("AI pomyliło się w animacji, spróbuj jeszcze raz", 502);
    }
    await zapiszKlatki(id, k);
    return Response.json({ klatek: k.klatki.length, ms: k.ms });
  } catch (e) {
    await oddaj();
    if (e instanceof Anthropic.CredentialsError || e instanceof Anthropic.AuthenticationError) return blad("Brak klucza API na serwerze (ANTHROPIC_API_KEY)", 503);
    if (e instanceof Anthropic.RateLimitError) return blad("AI ma teraz za dużo zapytań, spróbuj za chwilę", 503);
    console.error("ikona, animacja", e);
    return blad("Nie udało się zrobić animacji", 502);
  }
}

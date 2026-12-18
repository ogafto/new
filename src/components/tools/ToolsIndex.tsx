"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLenis } from "lenis/react";
import type Lenis from "lenis";
import { motion } from "motion/react";
import { priceLabel, type Tool } from "@/lib/tools";
import { DISCORD } from "@/lib/site";
import { useLoaded } from "../Providers";
import { useCovering } from "../Transition";
import { DiscordIcon } from "../ui/Discord";
import ToolsHub from "./ToolsHub";

/*
 * Zakładka „Narzędzia”: wspólny układ z app/narzedzia/layout.tsx. Z lewej menu (Start, pod nim narzędzia, płatne z ceną), u góry nazwa
 * narzędzia z ceną, pod spodem generator w ramce. Każde narzędzie ma własny adres (/narzedzia/<key>),
 * a układ zostaje przy przechodzeniu między nimi: raz otwarty generator zostaje w tle i nie gubi tego, co ktoś ustawił.
 * Gdy adres nie jest narzędziem (404), w miejscu generatora jest treść strony (children).
 * Samo /narzedzia (Start) to przegląd: hero z polem opisu i kafelki wszystkich narzędzi (ToolsHub).
 */

const ease = [0.16, 1, 0.3, 1] as const;

// czy element (albo przewijana strona generatora) da się jeszcze przewinąć w tę stronę
const canScroll = (el: Element, dy: number) =>
  el.scrollHeight - el.clientHeight > 1 && (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1);

/*
 * Kółko myszy nad generatorem: ramka połyka zdarzenie, więc stronę przewijała przeglądarka obok płynnego
 * przewijania (Lenis) i oba się gryzły. Generator mieści się na ekranie, więc kółko nad nim strony nie rusza wcale:
 * przewija tylko listy w środku, a na ich końcu albo nad resztą nic się nie dzieje.
 * Stała funkcja (nie strzałka w JSX), żeby React podpinał ją tylko raz na ramkę.
 */
/*
 * Kursor myszy nad panelem ustawień: przewijanie strony stoi (Lenis stop, jak przy otwartym menu). Samo
 * blokowanie kółka w ramce nie wystarczało: Safari przekazuje dojechanie do końca listy prosto stronie.
 */
let lenisNow: Lenis | undefined;
let locked = false;
function lockPage(on: boolean) {
  if (on === locked || !lenisNow) return;
  locked = on;
  if (on) lenisNow.stop();
  else lenisNow.start();
}

const hooked = new WeakSet<Window>(); // ref i „load” mogą przyjść kilka razy: jedno podpięcie na okno, inaczej strona jedzie podwójnie
function hookWheel(frame: HTMLIFrameElement | null) {
  if (!frame) return;
  const hook = () => {
    const win = frame.contentWindow;
    if (!win || hooked.has(win)) return;
    hooked.add(win);
    win.addEventListener(
      "wheel",
      (e) => {
        if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        for (let el = e.target as Element | null; el && el !== win.document.body; el = el.parentElement)
          if (/auto|scroll/.test(win.getComputedStyle(el).overflowY) && el.scrollHeight - el.clientHeight > 1) {
            if (!canScroll(el, e.deltaY)) e.preventDefault(); // na końcu listy: bez przewijania strony (Safari przekazuje dalej)
            return;
          }
        const root = win.document.scrollingElement;
        if (root && win.getComputedStyle(win.document.body).overflowY !== "hidden" && canScroll(root, e.deltaY)) return;
        e.preventDefault();
      },
      { passive: false },
    );
    // tylko mysz i gładzik: na dotyku panel jest pod napisem, a stronę przewija się palcem
    win.addEventListener("pointerover", (e) => lockPage(e.pointerType === "mouse" && !!(e.target as Element).closest?.(".panel")));
    win.document.documentElement.addEventListener("pointerleave", () => lockPage(false));
  };
  frame.addEventListener("load", hook);
  if (frame.contentDocument?.readyState === "complete") hook();
}

// ikony w menu; nowe narzędzie bez ikony dostaje zaokrąglony kwadrat
const ICON: Record<string, React.ReactNode> = {
  "napis-3d": <path d="M5 6h14M12 6v13M8 19h8" />,
  "napis-pikselowy": <path d="M5 5h4v4H5zM10 10h4v4h-4zM15 15h4v4h-4zM15 5h4v4h-4z" />,
  prefixy: (
    <>
      <path d="M4 12V5h7l9 9-7 7z" />
      <circle cx="8" cy="9" r="1" />
    </>
  ),
  "pixel-icon": (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8 15l3-3 2 2 3-3" />
    </>
  ),
  "pixel-ramki": (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M7 10h10v4H7z" />
    </>
  ),
  "modele-3d": <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5" />,
  "": <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />,
};

function Icon({ k }: { k: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ICON[k] ?? <rect x="5" y="5" width="14" height="14" rx="3" />}
    </svg>
  );
}

// ile jeszcze ważny jest kod, np. „6 dni 23 godz.”
function zostalo(ms: number) {
  const h = Math.floor(ms / 3.6e6), d = Math.floor(h / 24);
  if (!d) return h ? `${h} godz.` : `${Math.max(1, Math.ceil(ms / 6e4))} min`;
  return `${d === 1 ? "1 dzień" : `${d} dni`}${h % 24 ? ` ${h % 24} godz.` : ""}`;
}

export default function ToolsIndex({ tools, children }: { tools: Tool[]; children: React.ReactNode }) {
  const loaded = useLoaded();
  const covering = useCovering();
  const show = loaded && !covering;
  const lenis = useLenis();
  const path = usePathname();
  const slug = path.split("/")[2];
  const active = tools.find((t) => t.key === slug);
  const title = active?.name;
  const [opened, setOpened] = useState<string[]>(active ? [active.key] : []);
  if (active && !opened.includes(active.key)) setOpened([...opened, active.key]);
  const navRef = useRef<HTMLElement>(null);
  // stan kodu, który generator z AI wysyła z ramki (studio.js): klucz narzędzia → pozostały czas, null = bez kodu (cena)
  // shortcut: czas liczony przy wiadomości z ramki, przy stronie otwartej godzinami nie odlicza na bieżąco
  const [kody, setKody] = useState<Record<string, string | null>>({});
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.afto !== "kod") return;
      const t = tools.find((x) => (document.getElementById(`tool-${x.key}`) as HTMLIFrameElement | null)?.contentWindow === e.source);
      const ms = Number(e.data.expires) - Date.now();
      if (t) setKody((k) => ({ ...k, [t.key]: e.data.dostep && !e.data.admin && ms > 0 ? zostalo(ms) : null }));
    };
    window.addEventListener("message", on);
    // ramka mogła wysłać stan, zanim zaczęliśmy słuchać: prośba o powtórkę (odpowiada studio.js)
    for (const t of tools) (document.getElementById(`tool-${t.key}`) as HTMLIFrameElement | null)?.contentWindow?.postMessage({ afto: "kod?" }, location.origin);
    return () => window.removeEventListener("message", on);
  }, [tools]);

  useEffect(() => {
    lenisNow = lenis;
    // ruch myszy nad samą stroną (nad ramką zdarzenia idą do niej): blokada z panelu nie może zostać, np. gdy ramka
    // schowała się pod kursorem po „wstecz” na myszce i „pointerleave” nie przyszedł; bez tego Start się nie przewijał
    const free = () => lockPage(false);
    window.addEventListener("pointermove", free, { passive: true });
    return () => {
      window.removeEventListener("pointermove", free);
      lockPage(false);
      lenisNow = undefined;
    };
  }, [lenis]);

  // inna podstrona: panel poprzedniego generatora jest schowany, strona ma się przewijać
  useEffect(() => {
    lockPage(false);
  }, [path]);

  // opis wpisany na Starcie trafia do pola w generatorze; gdy ten jeszcze się wczytuje, bierze go sam (studio.js)
  const activeKey = active?.key;
  useEffect(() => {
    const opis = activeKey && sessionStorage.getItem("afto-opis");
    const frame = activeKey ? (document.getElementById(`tool-${activeKey}`) as HTMLIFrameElement | null) : null;
    const pole = frame?.contentDocument?.querySelector<HTMLInputElement>("#opis");
    if (!opis || !pole) return;
    pole.value = opis;
    sessionStorage.removeItem("afto-opis");
  }, [activeKey]);

  // telefon: menu to przewijany rząd, wybrana pozycja przesuwa się w widok
  useEffect(() => {
    const nav = navRef.current;
    const on = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && on && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: on.offsetLeft - 12, behavior: "smooth" });
  }, [path]);

  const item = (key: string, label: string, side?: (on: boolean) => React.ReactNode) => {
    const on = key === (active?.key ?? slug ?? "");
    return (
      <Link
        key={key}
        href={key ? `/narzedzia/${key}` : "/narzedzia"}
        scroll={false}
        aria-current={on ? "page" : undefined}
        className={`flex shrink-0 items-center gap-2.5 rounded-full border px-4 py-2.5 text-[15px] leading-tight whitespace-nowrap transition-colors duration-300 lg:rounded-[14px] lg:border-transparent lg:px-3 ${
          on ? "border-ink bg-ink text-bg lg:bg-white/[0.07] lg:text-ink" : "border-line-2 text-muted hover:text-ink lg:hover:bg-white/[0.03]"
        }`}
      >
        <Icon k={key} />
        {label}
        {side?.(on)}
      </Link>
    );
  };

  return (
    <main className="relative overflow-x-clip">
      {/* otwarte narzędzie na komputerze mieści się na ekranie: menu z lewej, generator do dołu okna, bez przewijania strony */}
      <section className={`relative mx-auto max-w-[1400px] px-3 pt-24 pb-16 sm:px-10 sm:pt-32 ${active ? "lg:flex lg:h-svh lg:min-h-[720px] lg:flex-col lg:pb-6" : ""}`}>
        <div className={`flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-6 ${active ? "lg:min-h-0 lg:flex-1" : ""}`}>
          <motion.nav
            ref={navRef}
            aria-label="Narzędzia"
            className="relative -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:-mx-10 sm:px-10 lg:sticky lg:top-28 lg:mx-0 lg:w-[264px] lg:shrink-0 lg:flex-col lg:gap-0.5 lg:self-start lg:overflow-visible lg:rounded-[26px] lg:border lg:border-line-2 lg:bg-white/[0.02] lg:p-3"
            initial={{ opacity: 0, y: 12 }}
            animate={show ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.1, duration: 1, ease }}
          >
            {/* Start to przegląd wszystkich narzędzi; pod nim lista, płatne z ceną po prawej */}
            {item("", "Start")}
            <span className="hidden px-3 pt-4 pb-1.5 text-[13px] text-dim lg:block">Narzędzia</span>
            {tools.map((t) =>
              item(t.key, t.name, (on) =>
                t.price ? <span className={`ml-auto pl-3 text-[13px] ${on ? "text-accent lg:text-accent-2" : "text-accent-2"}`}>{t.price} zł</span> : null,
              ),
            )}
            <div className="contents lg:mt-3 lg:block lg:border-t lg:border-line lg:pt-3">
              <a
                href={DISCORD}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-2.5 rounded-[14px] px-3 py-2.5 text-[15px] leading-tight text-muted transition-colors duration-300 hover:bg-white/[0.03] hover:text-ink lg:flex"
              >
                <DiscordIcon className="size-[18px]" />
                Discord
              </a>
            </div>
          </motion.nav>

          <motion.div
            className={`min-w-0 flex-1 ${active ? "lg:flex lg:flex-col lg:self-stretch" : ""}`}
            initial={{ opacity: 0, y: 30 }}
            animate={show ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.35, duration: 1.1, ease }}
          >
            <div className={`flex-wrap items-center gap-x-4 gap-y-2 px-2 sm:px-0 ${slug ? "flex" : "hidden"}`}>
              {title && <h1 className="text-[28px] leading-tight font-medium tracking-tight sm:text-[34px]">{title}</h1>}
              {/* z kodem: ile jeszcze ważny; bez kodu: cena; zanim generator powie, nic */}
              {active?.price && active.key in kody ? (
                <span className="rounded-full bg-accent/15 px-3 py-1 text-[14px] whitespace-nowrap text-accent-2">
                  {kody[active.key] ? `Kod ważny jeszcze ${kody[active.key]}` : priceLabel(active)}
                </span>
              ) : null}
            </div>

            <div className={slug ? `mt-5 ${active ? "lg:min-h-0 lg:flex-1" : ""}` : ""}>
              {tools.map(
                (t) =>
                  opened.includes(t.key) && (
                    <iframe
                      key={t.key}
                      ref={hookWheel}
                      id={`tool-${t.key}`}
                      src={t.src}
                      aria-label={`Generator: ${t.name}`}
                      allow="clipboard-write"
                      className={`bg-transparent h-[calc(100svh-7rem)] min-h-[560px] w-full sm:h-[calc(100svh-9rem)] sm:min-h-[640px] lg:h-full lg:min-h-0 ${t.key === active?.key ? "block" : "hidden"}`}
                    />
                  ),
              )}
              {!active && (slug ? children : <ToolsHub tools={tools} />)}
            </div>
          </motion.div>
        </div>
      </section>
    </main>
  );
}

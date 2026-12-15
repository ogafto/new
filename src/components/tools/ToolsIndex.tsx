"use client";

import { useEffect, useState } from "react";
import { useLenis } from "lenis/react";
import type Lenis from "lenis";
import { motion } from "motion/react";
import type { Tool } from "@/lib/tools";
import { useLoaded } from "../Providers";
import { useCovering } from "../Transition";

/*
 * Zakładka „Narzędzia”: przełącznik generatorów (napis 3D / pikselowy / prefixy) i generator w ramce pod spodem.
 * Raz otwarty generator zostaje w tle, więc przełączanie nie gubi tego, co ktoś już ustawił.
 */

const ease = [0.16, 1, 0.3, 1] as const;

// czy element (albo przewijana strona generatora) da się jeszcze przewinąć w tę stronę
const canScroll = (el: Element, dy: number) =>
  el.scrollHeight - el.clientHeight > 1 && (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1);

/*
 * Kółko myszy nad generatorem: ramka połyka zdarzenie, więc stronę przewijała przeglądarka obok płynnego
 * przewijania (Lenis) i oba się gryzły. Stronę przewija tylko kółko nad napisem (.scena / .szach). Nad panelem
 * ustawień kółko przewija tylko jego listę, a na jej końcu albo nad zakładkami i przyciskami nic się nie rusza.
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
        if (!(e.target as Element).closest?.(".scena, .szach")) return;
        window.dispatchEvent(new WheelEvent("wheel", { deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode }));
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

export default function ToolsIndex({ tools }: { tools: Tool[] }) {
  const loaded = useLoaded();
  const covering = useCovering();
  const show = loaded && !covering;
  const [active, setActive] = useState(tools[0].key);
  const [opened, setOpened] = useState<string[]>([tools[0].key]);
  const lenis = useLenis();

  useEffect(() => {
    lenisNow = lenis;
    return () => {
      lockPage(false);
      lenisNow = undefined;
    };
  }, [lenis]);

  const pick = (key: string) => {
    setActive(key);
    setOpened((o) => (o.includes(key) ? o : [...o, key]));
  };

  return (
    <main className="relative overflow-x-clip">
      <section className="relative mx-auto max-w-[1400px] px-3 pt-24 pb-16 sm:px-10 sm:pt-32">
        <h1 className="sr-only">Narzędzia</h1>
        <div className="flex px-2 sm:px-0">
          {/* przełącznik: biała kapsuła przesuwa się pod wybraną opcją */}
          <motion.div
            role="tablist"
            aria-label="Generator"
            className="relative grid w-full grid-cols-2 gap-1 rounded-[26px] border border-line-2 bg-white/[0.03] p-1.5 md:flex md:w-auto md:gap-0 md:rounded-full"
            initial={{ opacity: 0, y: 12 }}
            animate={show ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: 0.1, duration: 1, ease }}
          >
            {tools.map((t) => {
              const on = t.key === active;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls={`tool-${t.key}`}
                  onClick={() => pick(t.key)}
                  className={`relative flex items-center justify-center rounded-full px-4 py-3 whitespace-nowrap last:odd:col-span-2 transition-colors duration-500 md:px-6 ${on ? "text-bg" : "text-muted hover:text-ink"}`}
                >
                  {on && <motion.span layoutId="tool-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ duration: 0.6, ease }} aria-hidden />}
                  <span className="relative text-[15px] leading-tight font-medium">{t.name}</span>
                </button>
              );
            })}
          </motion.div>
        </div>

        <motion.div
          className="relative mt-6 sm:mt-8"
          initial={{ opacity: 0, y: 30 }}
          animate={show ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.35, duration: 1.1, ease }}
        >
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
                  className={`bg-transparent h-[calc(100svh-7rem)] min-h-[560px] w-full sm:h-[calc(100svh-9rem)] sm:min-h-[640px] ${t.key === active ? "block" : "hidden"}`}
                />
              ),
          )}
        </motion.div>
      </section>
    </main>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { useLenis } from "lenis/react";
import { copy, DISCORD, site } from "@/lib/site";
import { plural } from "@/lib/format";
import { useLoaded } from "./Providers";
import { Mark, Wordmark } from "./brand/Logo";
import DiscordButton from "./ui/Discord";
import { Arrow } from "./ui/Button";
import Media from "./ui/Media";
import { TLink } from "./Transition";

const ease = [0.16, 1, 0.3, 1] as const;

export type NavCategory = { slug: string; name: string; image: string; count: number };
export type NavWork = { slug: string; name: string; image: string; description: string; category: string; categoryName: string };

const prace = (n: number) => `${n} ${plural(n, "praca", "prace", "prac")}`;
const workHref = (w: NavWork) => `/portfolio/${w.category}#praca-${w.slug}`;

function Chevron({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" className={className} fill="none" aria-hidden>
      <path d="M3 4.5 6 7.5l3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Karta kategorii w suwaku: okładka, nazwa i liczba prac
function CategoryCard({ c, i, onGo, className = "" }: { c: NavCategory; i: number; onGo?: () => void; className?: string }) {
  return (
    <motion.div className={`shrink-0 snap-start ${className}`} initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 + i * 0.045, duration: 0.7, ease }}>
      <TLink href={`/portfolio/${c.slug}`} label={c.name} onClick={onGo} className="group block">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[14px] bg-surface-2">
          {c.image && <Media src={c.image} alt="" fill sizes="220px" className="object-cover transition-transform duration-700 ease-out-expo group-hover:scale-[1.06]" />}
          <div className="absolute inset-0 rounded-[14px] ring-1 ring-white/10 ring-inset" aria-hidden />
        </div>
        <div className="mt-2.5 px-1">
          <span className="block truncate text-[15px] text-ink transition-colors duration-300 group-hover:text-accent-2">{c.name}</span>
          <span className="block text-[12.5px] text-dim">{prace(c.count)}</span>
        </div>
      </TLink>
    </motion.div>
  );
}

// Panel pod „Portfolio” (komputer): kategorie, najnowsza praca w dużej karcie i kilka kolejnych
function Mega({ categories, latest, onGo }: { categories: NavCategory[]; latest: NavWork[]; onGo: () => void }) {
  const [first, ...rest] = latest;
  const head = "flex h-12 shrink-0 items-center border-b border-line px-6 text-[11.5px] font-medium tracking-[0.16em] text-dim uppercase";
  const appear = (i: number) => ({ initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.05 + i * 0.04, duration: 0.6, ease } });

  return (
    <div className="flex divide-x divide-line overflow-hidden rounded-[22px] border border-line bg-[#0b0b10]/95 shadow-[0_40px_90px_-30px_rgb(0_0_0/0.9)] backdrop-blur-xl">
      <div className="flex flex-[1] flex-col">
        <div className={head}>Kategorie</div>
        <ul className="flex-1 p-2">
          {categories.map((c, i) => (
            <motion.li key={c.slug} {...appear(i)}>
              <TLink href={`/portfolio/${c.slug}`} label={c.name} onClick={onGo} className="group flex items-center gap-3 rounded-[14px] p-2 transition-colors duration-300 hover:bg-white/[0.04]">
                <span className="relative size-10 shrink-0 overflow-hidden rounded-[10px] bg-surface-2">
                  {c.image && <Media src={c.image} alt="" fill sizes="40px" className="object-cover" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] text-ink transition-colors duration-300 group-hover:text-accent-2">{c.name}</span>
                  <span className="block text-[12.5px] text-dim">{prace(c.count)}</span>
                </span>
              </TLink>
            </motion.li>
          ))}
        </ul>
        <TLink href="/#portfolio" label="Portfolio" onClick={onGo} className="group flex items-center justify-between border-t border-line px-6 py-4 text-[14px] text-muted transition-colors duration-300 hover:text-ink">
          Całe portfolio
          <Arrow className="size-3.5 transition-transform duration-500 ease-out-expo group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </TLink>
      </div>

      {first && (
        <div className="flex flex-[1.3] flex-col">
          <div className={head}>Najnowsza praca</div>
          <motion.div className="flex-1" {...appear(1)}>
            <TLink href={workHref(first)} label={first.name} onClick={onGo} className="group flex h-full flex-col p-4">
              <span className="relative block aspect-[16/10] overflow-hidden rounded-[16px] bg-surface-2">
                {first.image && <Media src={first.image} alt="" fill sizes="460px" className="object-cover transition-transform duration-700 ease-out-expo group-hover:scale-[1.04]" />}
                <span className="absolute inset-0 rounded-[16px] ring-1 ring-white/10 ring-inset" aria-hidden />
              </span>
              <span className="mt-4 inline-flex w-fit rounded-full border border-line-2 px-3 py-1 text-[12px] text-muted">{first.categoryName}</span>
              <span className="mt-3 text-[19px] leading-snug text-ink transition-colors duration-300 group-hover:text-accent-2">{first.name}</span>
              {first.description && <span className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-dim">{first.description}</span>}
            </TLink>
          </motion.div>
        </div>
      )}

      {rest.length > 0 && (
        <div className="flex flex-[1.2] flex-col">
          <div className={head}>Ostatnie prace</div>
          <ul className="divide-y divide-line">
            {rest.map((w, i) => (
              <motion.li key={w.slug} {...appear(i + 2)}>
                <TLink href={workHref(w)} label={w.name} onClick={onGo} className="group flex items-center gap-4 p-4 transition-colors duration-300 hover:bg-white/[0.03]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] text-accent-2">{w.categoryName}</span>
                    <span className="mt-1 line-clamp-2 text-[15.5px] leading-snug text-ink">{w.name}</span>
                  </span>
                  <span className="relative block aspect-[4/3] w-[128px] shrink-0 overflow-hidden rounded-[12px] bg-surface-2">
                    {w.image && <Media src={w.image} alt="" fill sizes="128px" className="object-cover transition-transform duration-700 ease-out-expo group-hover:scale-[1.06]" />}
                    <span className="absolute inset-0 rounded-[12px] ring-1 ring-white/10 ring-inset" aria-hidden />
                  </span>
                </TLink>
              </motion.li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/*
 * Pasek: logo, linki (Start, Portfolio z panelem kategorii i najnowszych prac po najechaniu, Narzędzia, Discord) i „Zamów projekt”.
 * Discord i „Zamów projekt” prowadzą w to samo miejsce. Na telefonie linki są w menu pod przyciskiem.
 */
export default function Nav({ categories, latest }: { categories: NavCategory[]; latest: NavWork[] }) {
  const loaded = useLoaded();
  const lenis = useLenis();
  const path = usePathname();
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [drop, setDrop] = useState(false);
  const [mobile, setMobile] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // na telefonach pasek zostaje zawsze na górze; na komputerze chowa się przy przewijaniu w dół
  useMotionValueEvent(scrollY, "change", (v) => {
    const prev = scrollY.getPrevious() ?? 0;
    setScrolled(v > 30);
    const desktop = window.matchMedia("(min-width: 768px)").matches;
    const hide = desktop && v > 500 && v > prev;
    setHidden(hide);
    if (hide) setDrop(false);
  });

  // menu na telefonie: strona pod spodem stoi
  useEffect(() => {
    if (!mobile) return;
    lenis?.stop();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      lenis?.start();
    };
  }, [mobile, lenis]);

  useEffect(() => {
    if (!drop && !mobile) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setDrop(false);
      setMobile(false);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [drop, mobile]);

  const open = () => {
    clearTimeout(timer.current);
    setDrop(true);
  };
  const closeSoon = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDrop(false), 160);
  };
  const shut = () => {
    setDrop(false);
    setMobile(false);
  };
  // „Start” na stronie głównej: płynnie do góry
  const toTop = (e: React.MouseEvent) => {
    shut();
    if (path !== "/") return;
    e.preventDefault();
    lenis?.scrollTo(0);
  };

  const link = (active: boolean) => `inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[15px] transition-colors duration-300 ${active ? "text-ink" : "text-muted hover:text-ink"}`;
  const onTools = path.startsWith("/narzedzia");
  const onPortfolio = path.startsWith("/portfolio");

  const mobileLinks = [
    { key: "start", node: <TLink href="/" label="Strona główna" onClick={toTop}>Start</TLink> },
    { key: "portfolio", node: <TLink href="/#portfolio" label="Portfolio" onClick={shut}>Portfolio</TLink> },
    { key: "narzedzia", node: <TLink href="/narzedzia" label="Narzędzia" onClick={shut}>Narzędzia</TLink> },
    {
      key: "discord",
      node: (
        <a href={DISCORD} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-3">
          Discord <Arrow className="size-5 text-dim" />
        </a>
      ),
    },
  ];

  return (
    <motion.header
      className={`fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)] ${scrolled || mobile ? "max-md:bg-bg" : ""}`}
      initial={{ y: -100, opacity: 0 }}
      animate={loaded ? { y: hidden ? -100 : 0, opacity: 1 } : {}}
      transition={{ duration: 0.8, ease }}
    >
      {/* telefon: pełne tło na samym <header> (Safari przedłuża je pod pasek statusu); komputer: szkło z rozmyciem */}
      <div className={`pointer-events-none absolute inset-0 bg-bg/75 backdrop-blur-xl transition-opacity duration-500 max-md:hidden ${scrolled ? "opacity-100" : "opacity-0"}`} aria-hidden />

      {/* menu na telefonie: pod paskiem, na cały ekran */}
      <AnimatePresence>
        {mobile && (
          <motion.div
            id="menu"
            className="absolute inset-x-0 top-0 h-[100svh] overflow-y-auto bg-bg px-5 pt-[calc(env(safe-area-inset-top)+6.5rem)] pb-10 sm:px-10 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
            transition={{ duration: 0.4, ease }}
          >
            <div className="pointer-events-none absolute top-[30%] left-1/2 size-[140vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(139_108_255/0.12),transparent)]" aria-hidden />
            <nav aria-label="Menu" className="relative">
              <ul className="flex flex-col">
                {mobileLinks.map((l, i) => (
                  <li key={l.key} className="overflow-hidden border-b border-line">
                    <motion.div
                      className="h-display block py-4 text-[2.6rem] leading-[1.05]"
                      initial={{ y: "100%" }}
                      animate={{ y: "0%" }}
                      transition={{ delay: 0.05 + i * 0.06, duration: 0.8, ease }}
                    >
                      {l.node}
                    </motion.div>
                    {l.key === "portfolio" && categories.length > 0 && (
                      <div className="-mx-5 mb-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 [scrollbar-width:none] sm:-mx-10 sm:scroll-px-10 sm:px-10 [&::-webkit-scrollbar]:hidden">
                        {categories.map((c, ci) => (
                          <CategoryCard key={c.slug} c={c} i={ci + 2} onGo={shut} className="w-[46vw] max-w-[220px]" />
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              <motion.div className="mt-10" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.8, ease }}>
                <DiscordButton>{copy.hero.cta}</DiscordButton>
              </motion.div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative">
        <nav aria-label="Główna nawigacja" className="relative mx-auto flex h-20 max-w-[1400px] items-center justify-between px-5 sm:px-10">
          <TLink href="/" label="Strona główna" onClick={toTop} className="group flex items-center gap-3" aria-label={`${site.domain}, strona główna`}>
            <Mark className="size-8 transition-transform duration-700 ease-out-expo group-hover:-rotate-12" />
            <Wordmark className="hidden h-[20px] w-auto sm:block" />
          </TLink>

          <ul className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 lg:flex">
            <li>
              <TLink href="/" label="Strona główna" onClick={toTop} className={link(path === "/")}>
                Start
              </TLink>
            </li>
            {/* bez „relative”: panel liczy się od całej listy linków, więc stoi na środku paska i może być szeroki */}
            <li
              onPointerEnter={(e) => e.pointerType === "mouse" && open()}
              onPointerLeave={(e) => e.pointerType === "mouse" && closeSoon()}
              onFocus={open}
              onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && closeSoon()}
            >
              <TLink href="/#portfolio" label="Portfolio" onClick={shut} className={link(onPortfolio || drop)} aria-expanded={categories.length ? drop : undefined}>
                Portfolio
                <Chevron className={`size-3 transition-transform duration-500 ease-out-expo ${drop ? "rotate-180" : ""}`} />
              </TLink>
              <AnimatePresence>
                {drop && categories.length > 0 && (
                  <motion.div
                    className="absolute top-full left-1/2 w-[min(1320px,calc(100vw-80px))] origin-top pt-3"
                    initial={{ opacity: 0, y: -10, x: "-50%", scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, x: "-50%", scale: 1 }}
                    exit={{ opacity: 0, y: -6, x: "-50%", scale: 0.98, transition: { duration: 0.2 } }}
                    transition={{ duration: 0.45, ease }}
                  >
                    <Mega categories={categories} latest={latest} onGo={shut} />
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
            <li>
              <TLink href="/narzedzia" label="Narzędzia" onClick={shut} className={link(onTools)}>
                Narzędzia
              </TLink>
            </li>
            <li>
              <a href={DISCORD} target="_blank" rel="noopener noreferrer" className={link(false)}>
                Discord
              </a>
            </li>
          </ul>

          <div className="flex items-center gap-2">
            <DiscordButton className="!h-11 !pl-5 text-[14px] [&_.dot]:!size-8">{copy.hero.cta}</DiscordButton>
            <button
              type="button"
              onClick={() => setMobile((m) => !m)}
              className="grid size-11 place-items-center rounded-full border border-line-2 transition-colors duration-300 hover:border-white/40 lg:hidden"
              aria-expanded={mobile}
              aria-controls="menu"
              aria-label={mobile ? "Zamknij menu" : "Otwórz menu"}
            >
              <span className="relative block h-3 w-[18px]" aria-hidden>
                <span className={`absolute left-0 h-[1.5px] w-full rounded-full bg-ink transition-all duration-500 ease-out-expo ${mobile ? "top-[5px] rotate-45" : "top-0"}`} />
                <span className={`absolute left-0 h-[1.5px] w-full rounded-full bg-ink transition-all duration-500 ease-out-expo ${mobile ? "top-[5px] -rotate-45" : "top-[10px]"}`} />
              </span>
            </button>
          </div>
        </nav>
        <div className={`h-px bg-gradient-to-r from-transparent via-line-2 to-transparent transition-opacity duration-500 ${scrolled && !mobile ? "opacity-100" : "opacity-0"}`} />
      </div>
    </motion.header>
  );
}

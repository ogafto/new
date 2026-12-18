"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { useLenis } from "lenis/react";
import { copy, DISCORD, site } from "@/lib/site";
import { useLoaded } from "./Providers";
import { Mark, Wordmark } from "./brand/Logo";
import DiscordButton from "./ui/Discord";
import { Arrow } from "./ui/Button";
import Media from "./ui/Media";
import { TLink } from "./Transition";

const ease = [0.16, 1, 0.3, 1] as const;

// images: okładka i prace kategorii, które przewijają się w panelu pod „Portfolio”
export type NavCategory = { slug: string; name: string; image: string; images: string[] };
export type NavWork = { slug: string; name: string; image: string; description: string; category: string; categoryName: string };

const workHref = (w: NavWork) => `/portfolio/${w.category}#praca-${w.slug}`;

function Chevron({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" className={className} fill="none" aria-hidden>
      <path d="M3 4.5 6 7.5l3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Karta kategorii w suwaku: okładka i nazwa
function CategoryCard({ c, i, onGo, className = "" }: { c: NavCategory; i: number; onGo?: () => void; className?: string }) {
  return (
    <motion.div className={`shrink-0 snap-start ${className}`} initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 + i * 0.045, duration: 0.7, ease }}>
      <TLink href={`/portfolio/${c.slug}`} label={c.name} onClick={onGo} className="group block">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[14px] bg-surface-2">
          {c.image && <Media src={c.image} alt="" fill sizes="220px" className="object-cover transition-transform duration-700 ease-out-expo group-hover:scale-[1.06]" />}
          <div className="absolute inset-0 rounded-[14px] ring-1 ring-white/10 ring-inset" aria-hidden />
        </div>
        <span className="mt-2.5 block truncate px-1 text-[15px] text-ink transition-colors duration-300 group-hover:text-accent-2">{c.name}</span>
      </TLink>
    </motion.div>
  );
}

// zdjęcie w panelu: płynnie podmienia się przy zmianie kategorii i przy przewijaniu jej prac
function Cover({ src, sizes }: { src: string; sizes: string }) {
  return (
    <AnimatePresence initial={false}>
      <motion.span key={src} className="absolute inset-0" initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8, ease }}>
        {src && <Media src={src} alt="" fill sizes={sizes} className="object-cover" />}
      </motion.span>
    </AnimatePresence>
  );
}

// Panel pod „Portfolio” (komputer): duże nazwy kategorii, obok okładka tej, na którą najeżdżasz, na dole najnowsza praca
function Mega({ categories, latest, onGo }: { categories: NavCategory[]; latest: NavWork[]; onGo: () => void }) {
  const [hot, setHot] = useState(0);
  const [shot, setShot] = useState(0);
  const c = categories[hot] ?? categories[0];
  const n = c.images.length;
  const nowa = latest[0];
  const pick = (i: number) => {
    setHot(i);
    setShot(0);
  };
  // prace najechanej kategorii zmieniają się same co kilka sekund
  useEffect(() => {
    if (n < 2) return;
    const t = setInterval(() => setShot((v) => (v + 1) % n), 2600);
    return () => clearInterval(t);
  }, [hot, n]);
  return (
    <div className="grid grid-cols-[1.15fr_1fr] gap-2 rounded-[22px] border border-line bg-[#0b0b10]/95 p-2 shadow-[0_40px_90px_-30px_rgb(0_0_0/0.9)] backdrop-blur-xl">
      <div className="flex flex-col px-5 pt-4 pb-3">
        <ul>
          {categories.map((k, i) => (
            <motion.li key={k.slug} onPointerEnter={() => pick(i)} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 + i * 0.05, duration: 0.6, ease }}>
              <TLink href={`/portfolio/${k.slug}`} label={k.name} onClick={onGo} onFocus={() => pick(i)} className="flex items-center gap-3 py-2">
                <span className={`h-display text-[34px] leading-[1.1] transition-colors duration-300 ${hot === i ? "text-ink" : "text-dim"}`}>{k.name}</span>
                <Arrow className={`ml-auto size-5 transition-all duration-500 ease-out-expo ${hot === i ? "translate-x-0 text-ink opacity-100" : "-translate-x-2 opacity-0"}`} />
              </TLink>
            </motion.li>
          ))}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-4 border-t border-line pt-4 text-[14px]">
          {nowa ? (
            <TLink href={workHref(nowa)} label={nowa.name} onClick={onGo} className="min-w-0 truncate text-muted transition-colors duration-300 hover:text-ink">
              <span className="text-dim">Najnowsza praca:</span> {nowa.name}
            </TLink>
          ) : <span />}
          <TLink href="/#portfolio" label="Portfolio" onClick={onGo} className="group inline-flex shrink-0 items-center gap-2 text-muted transition-colors duration-300 hover:text-ink">
            Całe portfolio
            <Arrow className="size-3.5 transition-transform duration-500 ease-out-expo group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </TLink>
        </div>
      </div>
      <TLink href={`/portfolio/${c.slug}`} label={c.name} onClick={onGo} className="relative block aspect-[16/11] overflow-hidden rounded-[16px] bg-surface-2">
        <Cover src={c.images[shot % n] ?? c.image} sizes="520px" />
        {n > 1 && (
          <span className="absolute inset-x-0 bottom-4 flex justify-center" aria-hidden>
            <span className="flex gap-1.5 rounded-full bg-black/45 px-2.5 py-2 backdrop-blur-md">
              {c.images.map((_, i) => (
                <span key={i} className={`h-[3px] rounded-full transition-all duration-500 ease-out-expo ${i === shot % n ? "w-6 bg-white" : "w-3 bg-white/40"}`} />
              ))}
            </span>
          </span>
        )}
        <span className="absolute inset-0 rounded-[16px] ring-1 ring-white/10 ring-inset" aria-hidden />
      </TLink>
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

      {/* pod otwartym panelem Portfolio strona lekko przygasa, więc panel nie zlewa się z tym, co pod nim */}
      <AnimatePresence>
        {drop && categories.length > 0 && (
          <motion.div className="pointer-events-none absolute inset-x-0 top-full h-[100vh] bg-black/55 max-lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease }} aria-hidden />
        )}
      </AnimatePresence>

      {/* menu na telefonie: pod paskiem, na cały ekran */}
      <AnimatePresence>
        {mobile && (
          <motion.div
            id="menu"
            data-lenis-prevent // Lenis stoi przy otwartym menu i blokował każdy ruch palcem, także przesuwanie kart Portfolio w bok
            className="absolute inset-x-0 top-0 h-[100svh] overflow-y-auto overscroll-contain bg-bg px-5 pt-[calc(env(safe-area-inset-top)+6.5rem)] pb-10 sm:px-10 lg:hidden"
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
                    className="absolute top-full left-1/2 w-[min(1040px,calc(100vw-80px))] origin-top pt-3"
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

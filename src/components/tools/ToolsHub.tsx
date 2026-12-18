"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CODE_DAYS, type Tool } from "@/lib/tools";
import { DISCORD } from "@/lib/site";
import { DiscordIcon } from "../ui/Discord";

/*
 * Start zakładki /narzedzia: hero jak grafiki z Discorda (napis, pole opisu, ceny, przechylona ściana z wynikami
 * narzędzia wybranego cenami),
 * pod nim kafelki wszystkich narzędzi z tym, co umieją. Obrazki to prawdziwe wyniki generatorów z public/tools/pokaz/
 * (kilka gotowych przykładów, tylko do oglądania). Animacje to te same klatki co w generatorach (.klatki w globals.css).
 */

const P = "/tools/pokaz/";

// ikona: bok w pikselach; na stronie całkowita wielokrotność, żeby piksele były równe
function Ikona({ plik, bok, cel }: { plik: string; bok: number; cel: number }) {
  const s = bok * Math.max(1, Math.floor(cel / bok));
  return <span className="klatki pixelated block shrink-0" style={{ width: s, height: s, backgroundImage: `url(${P}${plik}.png)` }} />;
}

// ramka 420×170 z animacją świateł; szerokość dopasowuje się do miejsca
function Ramka({ plik, className = "" }: { plik: string; className?: string }) {
  return <span className={`klatki block aspect-[420/170] ${className}`} style={{ backgroundImage: `url(${P}${plik}.png)` }} />;
}

// zwykły obrazek bez optymalizacji Next: małe, gotowe pliki
function Obraz({ src, w, h, className = "", style }: { src: string; w: number; h: number; className?: string; style?: React.CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={P + src} alt="" width={w} height={h} draggable={false} className={`select-none ${className}`} style={style} />;
}

const opoznij = (s: number) => ({ animationDelay: `${s}s` });

/* ---------- ściana w hero: rzeczy z narzędzia wybranego pod polem; kolumny jadą na zmianę w górę i w dół ---------- */

type Rzecz = { ikona: string; bok: number } | { ramka: string } | { model: string };
const IKONY: Rzecz[] = (
  [
    ["ikona-lis", 20],
    ["ikona-miecz", 16],
    ["ikona-kufel", 24],
    ["ikona-ksiega", 20],
    ["ikona-plecak", 18],
    ["ikona-latarnia", 12],
    ["ikona-mikstura", 18],
    ["ikona-ostrze", 16],
  ] as const
).map(([ikona, bok]) => ({ ikona, bok }));
const RAMKI: Rzecz[] = ["ramka-wrota", "ramka-dzungla", "ramka-machina", "ramka-rafa"].map((ramka) => ({ ramka }));
const MODELE: Rzecz[] = ["kruk", "ropucha", "domek", "burza", "cma", "kufer", "karp", "poroze"].map((m) => ({ model: `model-${m}.png` }));

// kolumna i dostaje listę przesuniętą o i*krok, żeby sąsiednie nie szły równo
const kolumny = (lista: Rzecz[], ile: number, dl: number, krok: number) =>
  Array.from({ length: ile }, (_, i) => Array.from({ length: dl }, (_, j) => lista[(i * krok + j) % lista.length]));

// szer: kolumna; wys: kafel (ramki mają swoją proporcję). Jedna kopia kolumny ma ok. 1000 px, więcej niż widać po obrocie
const SCIANY: Record<string, { szer: number; wys?: number; kol: Rzecz[][] }> = {
  "pixel-icon": { szer: 140, wys: 140, kol: kolumny(IKONY, 4, 7, 2) },
  "pixel-ramki": { szer: 300, kol: kolumny(RAMKI, 2, 8, 2) },
  "modele-3d": { szer: 150, wys: 150, kol: kolumny(MODELE, 4, 7, 3) },
};
const PRED = 34; // px na sekundę, ta sama dla każdej kolumny

function Plytka({ r, wys }: { r: Rzecz; wys?: number }) {
  return (
    <div className="grid shrink-0 place-items-center rounded-[22px] border border-line bg-surface p-4" style={{ height: wys }}>
      {"ikona" in r ? (
        <Ikona plik={r.ikona} bok={r.bok} cel={88} />
      ) : "ramka" in r ? (
        <Ramka plik={r.ramka} className="w-full" />
      ) : (
        <Obraz src={r.model} w={200} h={200} className="h-auto w-[78%]" />
      )}
    </div>
  );
}

function Sciana({ cel, className = "" }: { cel: string; className?: string }) {
  const s = SCIANY[cel] ?? SCIANY["pixel-icon"];
  const kafel = (s.wys ?? ((s.szer - 34) * 170) / 420 + 34) + 16; // kafel z odstępem
  return (
    <div className={`pointer-events-none overflow-hidden ${className}`} aria-hidden>
      <div key={cel} className="sciana-pokaz absolute top-1/2 left-[6%] flex -translate-y-1/2 rotate-[-12deg] items-start gap-4">
        {s.kol.map((rzeczy, i) => (
          <div
            key={i}
            className={`sciana-kol flex flex-col gap-4 ${i % 2 ? "wdol" : ""}`}
            style={{ width: s.szer, ["--czas" as string]: `${((rzeczy.length * kafel) / PRED).toFixed(1)}s` }}
          >
            {[...rzeczy, ...rzeczy].map((r, j) => (
              <Plytka key={j} r={r} wys={s.wys} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- pole opisu: jak w generatorze; ceny pod nim wybierają, do którego narzędzia trafi opis ---------- */

const CELE: Record<string, { nazwa: string; podp: string }> = {
  "pixel-icon": { nazwa: "Ikonki", podp: "Opisz ikonę, np. lis, który mruga" },
  "pixel-ramki": { nazwa: "Ramki", podp: "Opisz ramkę, np. piracki statek, złoto" },
  "modele-3d": { nazwa: "Modele", podp: "Opisz model, np. kilof z lawy" },
};

function Pole({ tools, cel, setCel }: { tools: Tool[]; cel: string; setCel: (k: string) => void }) {
  const router = useRouter();
  const platne = tools.filter((t) => CELE[t.key]);
  const [opis, setOpis] = useState("");
  return (
    <div className="grid gap-5">
      <form
        className="flex h-[64px] items-center gap-2 rounded-full border border-line-2 bg-white/[0.02] pr-2 pl-6 transition-colors duration-300 focus-within:border-accent-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (opis.trim()) sessionStorage.setItem("afto-opis", opis.trim()); // generator wpisze go do swojego pola (ToolsIndex, studio.js)
          router.push(`/narzedzia/${cel}`, { scroll: false });
        }}
      >
        <input
          value={opis}
          onChange={(e) => setOpis(e.target.value)}
          maxLength={160}
          placeholder={CELE[cel]?.podp ?? "Opisz, co chcesz"}
          aria-label="Opis"
          className="h-full min-w-0 flex-1 bg-transparent text-[17px] font-medium text-ink outline-none placeholder:text-dim"
        />
        <button className="h-[48px] shrink-0 rounded-full bg-ink px-6 text-[16px] font-medium text-bg transition-colors duration-300 hover:bg-white">Generuj</button>
      </form>
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Narzędzie">
        {platne.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-pressed={t.key === cel}
            onClick={() => setCel(t.key)}
            className={`rounded-full px-4 py-2 text-[17px] transition-colors duration-300 ${t.key === cel ? "bg-white/[0.07] text-ink" : "text-muted hover:text-ink"}`}
          >
            {CELE[t.key].nazwa} <span className="text-ink">{t.price} zł</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <a href={DISCORD} target="_blank" rel="noopener noreferrer" className="btn btn-outline h-[48px] gap-2.5 px-5">
          <DiscordIcon className="size-[18px]" />
          Kup kod na Discordzie
        </a>
        <span className="text-[14px] text-dim">Kod na {CODE_DAYS} dni</span>
      </div>
    </div>
  );
}

/* ---------- kafelki narzędzi ---------- */

// podgląd na kafelku; nowe narzędzie bez podglądu dostaje pusty kafel
function Podglad({ k }: { k: string }) {
  switch (k) {
    case "napis-3d":
      return <Obraz src="napis-3d.webp" w={560} h={388} className="unos h-auto w-[min(300px,80%)]" />;
    case "napis-pikselowy":
      return <Obraz src="napis-pikselowy.png" w={252} h={114} className="unos pixelated" />;
    case "prefixy":
      return (
        <span className="flex max-w-[300px] flex-wrap items-center justify-center gap-3">
          {(
            [
              ["admin", 33, 9],
              ["vip", 23, 9],
              ["mod", 25, 9],
              ["gracz", 43, 12],
            ] as const
          ).map(([p, w, h], i) => (
            <Obraz key={p} src={`prefix-${p}.png`} w={w * 4} h={h * 4} className="unos pixelated" style={opoznij(i * 0.7)} />
          ))}
        </span>
      );
    case "pixel-icon":
      return (
        <span className="flex items-end gap-4">
          {(
            [
              ["ikona-lis", 20],
              ["ikona-latarnia", 12],
              ["ikona-mikstura", 18],
              ["ikona-ostrze", 16],
            ] as const
          ).map(([p, b]) => (
            <Ikona key={p} plik={p} bok={b} cel={60} />
          ))}
        </span>
      );
    case "pixel-ramki":
      return (
        <span className="po-kolei grid w-[min(380px,88%)] *:col-start-1 *:row-start-1">
          {["ramka-rafa", "ramka-dzungla", "ramka-machina"].map((p, i) => (
            <span key={p} style={opoznij(i * 3)}>
              <Ramka plik={p} className="w-full" />
            </span>
          ))}
        </span>
      );
    case "modele-3d":
      return (
        <span className="flex items-center -space-x-6">
          {(
            [
              ["model-kruk", 112],
              ["model-ropucha", 144],
              ["model-kufer", 112],
            ] as const
          ).map(([p, s], i) => (
            <Obraz key={p} src={`${p}.png`} w={s} h={s} className="unos" style={opoznij(i * 0.9)} />
          ))}
        </span>
      );
    default:
      return null;
  }
}

function Ptaszek() {
  return (
    <svg viewBox="0 0 18 18" className="mt-[3px] size-[18px] shrink-0" aria-hidden>
      <circle cx="9" cy="9" r="9" className="fill-accent" />
      <path d="M5 9.3l2.6 2.6 5.4-5.8" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Kafel({ t }: { t: Tool }) {
  return (
    <Link
      href={`/narzedzia/${t.key}`}
      scroll={false}
      className="flex flex-col overflow-hidden rounded-[28px] border border-line bg-surface transition-colors duration-300 hover:border-line-2 focus-visible:border-accent-2 focus-visible:outline-none"
    >
      <div className="grid h-[220px] bg-bg place-items-center overflow-hidden border-b border-line px-5">
        <Podglad k={t.key} />
      </div>
      <div className="grid gap-4 px-6 pt-5 pb-6">
        <div className="flex items-baseline gap-3">
          <h2 className="text-[21px] leading-tight font-medium">{t.name}</h2>
          {t.price ? (
            <span className="ml-auto text-[14px] whitespace-nowrap text-accent-2">
              {t.price} zł / {CODE_DAYS} dni
            </span>
          ) : null}
        </div>
        <ul className="grid gap-2.5 text-[15px] leading-snug text-muted">
          {t.features.map((f) => (
            <li key={f} className="flex gap-2.5">
              <Ptaszek />
              {f}
            </li>
          ))}
        </ul>
      </div>
    </Link>
  );
}

export default function ToolsHub({ tools }: { tools: Tool[] }) {
  const [cel, setCel] = useState(tools.find((t) => CELE[t.key])?.key ?? "");
  return (
    <div className="grid gap-4">
      <section className="relative flex flex-col overflow-hidden rounded-[32px] border border-line-2 bg-bg lg:min-h-[500px] lg:justify-center">
        <div className="relative z-10 grid max-w-[540px] gap-6 px-6 pt-10 sm:px-10 sm:pt-12 lg:py-14">
          <h1 className="h-display text-[42px] leading-[1.02] sm:text-[56px]">
            Narzędzia,
            <br />
            <span className="text-accent-2">które ci pomogą</span>
          </h1>
          <p className="max-w-[40ch] text-[17px] text-muted">Ikony, ramki i modele 3D rysuje AI z twojego opisu albo screena. Wpisz, co chcesz, i wybierz narzędzie.</p>
          <Pole tools={tools} cel={cel} setCel={setCel} />
        </div>
        {/* na telefonie pas pod tekstem, na komputerze prawa połowa, gasnąca w lewo pod napisem */}
        <Sciana cel={cel} className="relative h-[300px] [mask-image:linear-gradient(transparent,#000_30%)] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[54%] lg:[mask-image:linear-gradient(90deg,transparent,#000_35%)]" />
      </section>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-4">
        {tools.map((t) => (
          <Kafel key={t.key} t={t} />
        ))}
      </div>
    </div>
  );
}

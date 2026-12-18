import type { Metadata } from "next";
import Link from "next/link";
import DiscordButton from "@/components/ui/Discord";
import { CODE_DAYS, tools } from "@/lib/tools";

const description = `Napisy i prefixy za darmo. Generatory z AI na kod z Discorda, ważny ${CODE_DAYS} dni od pierwszego wpisania.`;

export const metadata: Metadata = {
  title: "Cennik narzędzi",
  description,
  alternates: { canonical: "/narzedzia/cennik" },
  openGraph: { title: "Cennik narzędzi | afto.works", description, url: "/narzedzia/cennik" },
};

const steps = [
  "Dołącz na Discord i napisz, który generator chcesz.",
  "Po zapłacie dostaniesz kod w wiadomości.",
  `Wpisz kod w generatorze. Od tej chwili liczy się ${CODE_DAYS} dni.`,
];

// treść w miejscu generatora; menu i nagłówek „Cennik” rysuje układ z layout.tsx
export default function PricingPage() {
  const paid = tools.filter((t) => t.price);
  const free = tools.filter((t) => !t.price);
  return (
    <div className="grid gap-8 px-2 sm:px-0">
      <p className="max-w-[62ch] text-[17px] text-muted">
        Napisy i prefixy są za darmo. Generatory z AI działają na kod dostępu, który kupujesz na Discordzie. Kod jest do jednego generatora i działa {CODE_DAYS} dni od
        pierwszego wpisania na stronie.
      </p>

      <div className="grid gap-3 md:grid-cols-3">
        {paid.map((t) => (
          <div key={t.key} className="flex flex-col gap-3 rounded-[24px] border border-line bg-white/[0.02] p-6">
            <span className="text-[15px] text-muted">{t.name}</span>
            <span className="text-[44px] leading-none font-medium tracking-tight">
              {t.price} zł <small className="text-[15px] font-normal tracking-normal text-muted">/ {CODE_DAYS} dni</small>
            </span>
            <p className="text-[15px] text-muted">{t.description}</p>
            <Link
              href={`/narzedzia/${t.key}`}
              scroll={false}
              className="mt-auto rounded-full border border-line-2 px-4 py-2.5 text-center text-[15px] transition-colors duration-300 hover:border-muted"
            >
              Otwórz generator
            </Link>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-6 text-[15px] text-muted">
        <span className="text-ink">Za darmo, bez kodu:</span>
        {free.map((t) => (
          <Link key={t.key} href={`/narzedzia/${t.key}`} scroll={false} className="underline-offset-4 transition-colors duration-300 hover:text-ink hover:underline">
            {t.name}
          </Link>
        ))}
      </div>

      <div className="grid gap-6 rounded-[24px] border border-line bg-white/[0.02] p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div>
          <h2 className="text-[22px] font-medium">Jak kupić kod</h2>
          <ol className="mt-4 grid gap-2 text-[16px] text-muted">
            {steps.map((s, i) => (
              <li key={s} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[14px] text-ink">{i + 1}</span>
                <span className="pt-0.5">{s}</span>
              </li>
            ))}
          </ol>
        </div>
        <DiscordButton>Kup kod na Discordzie</DiscordButton>
      </div>
    </div>
  );
}

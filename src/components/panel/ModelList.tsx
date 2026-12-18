"use client";

import { useState, useTransition } from "react";
import { markModel } from "@/app/panel/admin/ikony/actions";
import { Btn, Card, CardHead, Empty, ICONS } from "./kit";

type Model = { id: string; nazwa: string; opis: string | null; kto: string; wzor: boolean; at: number };

const NA_RAZ = 24;

/* Wszystko, co wygenerowano w Modelach 3D. Kliknięcie otwiera model w generatorze, gdzie można go obrócić i pobrać.
   Model zaznaczony jako wzór AI dostaje jako przykład przy każdym następnym modelu. */
export default function ModelList({ modele }: { modele: Model[] }) {
  const [ile, setIle] = useState(NA_RAZ);
  const [busy, start] = useTransition();
  return (
    <Card className="mt-4">
      <CardHead title="Wygenerowane modele 3D" sub={modele.length ? `Razem ${modele.length}. Kliknij model, żeby go obejrzeć w 3D. Udane zaznacz jako wzór, a AI będzie się na nich wzorować; działa 6 najnowszych.` : undefined} />
      {modele.length ? (
        <>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {modele.slice(0, ile).map((m) => (
              <li key={m.id} className="min-w-0">
                <a href={`/tools/generator-modeli/index.html?m=${m.id}`} target="_blank" rel="noopener" className="group block">
                  <span className="block rounded-2xl border border-line-2 bg-white/[0.03] p-3 transition-colors group-hover:border-white/30">
                    {/* eslint-disable-next-line @next/next/no-img-element -- miniaturę w gotowym rozmiarze rysuje nasz serwer */}
                    <img src={`/api/model?m=${m.id}&obraz=1`} alt="" width={200} height={200} loading="lazy" className="block aspect-square h-auto w-full" />
                  </span>
                  <span className="mt-2.5 block truncate text-[15px]">{m.nazwa}</span>
                </a>
                {m.opis && <p className="mt-0.5 text-[13px] break-words text-muted">{m.opis}</p>}
                <p className="mt-1 text-[13px] break-words text-dim">
                  {m.kto}
                  <span className="block">{new Date(m.at).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                </p>
                <Btn type="button" size="sm" className="mt-2" variant={m.wzor ? "primary" : "outline"} aria-pressed={m.wzor} disabled={busy} onClick={() => start(() => markModel(m.id, !m.wzor))}>
                  {m.wzor ? "Wzór dla AI" : "Do wzorów"}
                </Btn>
              </li>
            ))}
          </ul>
          {ile < modele.length && (
            <Btn type="button" className="mt-6" onClick={() => setIle(ile + NA_RAZ)}>
              Pokaż więcej
            </Btn>
          )}
        </>
      ) : (
        <Empty icon={ICONS.grid} title="Nikt jeszcze nie wygenerował modelu" text="Pojawią się tu wszystkie modele z generatora, razem z opisem, który ktoś wpisał." />
      )}
    </Card>
  );
}

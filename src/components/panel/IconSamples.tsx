"use client";

import { useTransition } from "react";
import PixelStyl from "../../../public/tools/generator-ikon/styl.js";
import { markSample, removeSample } from "@/app/panel/admin/ikony/actions";
import { Badge, Btn, Card, CardHead, ConfirmBtn, Empty, ICONS } from "./kit";

type Sample = { id: string; nazwa: string; wzor: string[]; mapa: string[]; wzorOn: boolean; mapaOn: boolean; wzorOk: boolean; at: number };

/* Wrzucone ikony i ich przeróbki. Zaznaczone jako wzorzec AI dostaje przy każdej następnej ikonie. */

function Ikona({ mapa, label }: { mapa: string[]; label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      className="block size-16 rounded-xl border border-line-2 bg-white/[0.03] p-2 [&_canvas]:size-full [&_canvas]:[image-rendering:pixelated]"
      ref={(el) => el?.replaceChildren(PixelStyl.rysuj(mapa, 1))}
    />
  );
}

export default function IconSamples({ samples }: { samples: Sample[] }) {
  const [busy, start] = useTransition();
  return (
    <Card className="mt-4" pad={false}>
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <CardHead title="Wrzucone ikony" sub="Zaznacz ładne jako wzorzec, a AI będzie się na nich wzorować. Działa 24 najnowszych. Cudzych paczek z zakazem rozpowszechniania lepiej nie zaznaczać." />
      </div>
      {samples.length ? (
        <ul className="divide-y divide-white/[0.05] border-t border-white/[0.05]">
          {samples.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 sm:px-6">
              <p className="min-w-32 flex-1 truncate text-[15px]">
                {s.nazwa}
                <span className="block text-[13px] text-dim">{new Date(s.at).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              </p>
              {(["wzor", "mapa"] as const).map((side) => {
                const on = side === "wzor" ? s.wzorOn : s.mapaOn;
                const label = side === "wzor" ? "Wrzucona" : "Przeróbka";
                return (
                  <div key={side} className="flex items-center gap-3">
                    <Ikona mapa={s[side]} label={`${label}: ${s.nazwa}`} />
                    <div className="space-y-1.5">
                      <p className="text-[13px] text-muted">{label}</p>
                      {side === "wzor" && !s.wzorOk ? (
                        <Badge>Nie pasuje do stylu</Badge>
                      ) : (
                        <Btn type="button" size="sm" variant={on ? "primary" : "outline"} aria-pressed={on} disabled={busy} onClick={() => start(() => markSample(s.id, side, !on))}>
                          {on ? "Wzorzec" : "Do wzorców"}
                        </Btn>
                      )}
                    </div>
                  </div>
                );
              })}
              <ConfirmBtn onConfirm={() => start(() => removeSample(s.id))} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={ICONS.grid} title="Nikt jeszcze nie wrzucił ikony" text="Pojawią się tu, gdy ktoś przerobi własną ikonę w Pixel icon." />
      )}
    </Card>
  );
}

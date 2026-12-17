"use client";

import { useActionState, useState, useTransition } from "react";
import { newKey, toggleKey } from "@/app/panel/admin/ikony/actions";
import type { Kind } from "@/lib/icon-keys";
import { Badge, Btn, Card, CardHead, Empty, field, ICONS, Label, Tabs } from "./kit";

// shortcut: 15 ramek i 30 modeli to propozycja, zmień po ustaleniu cen
const RODZAJ: Record<Kind, { tab: string; nazwa: string; czego: string; limit: number; tone: "default" | "accent" }> = {
  ikony: { tab: "Pixel icon", nazwa: "Ikony", czego: "ikon", limit: 400, tone: "default" },
  ramki: { tab: "Pixel ramki", nazwa: "Ramki", czego: "ramek", limit: 15, tone: "accent" },
  modele: { tab: "Modele 3D", nazwa: "Modele", czego: "modeli", limit: 30, tone: "accent" },
};

type Key = { id: string; code: string; kind: Kind; note: string | null; used: number; max: number; days: number; expires: number | null; last: number | null; disabled: boolean };

const date = (t: number) => new Date(t).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
const time = (t: number) => new Date(t).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function Copy({ text, size = "sm" }: { text: string; size?: "sm" | "md" }) {
  const [ok, setOk] = useState(false);
  return (
    <Btn
      type="button"
      size={size}
      icon={ok ? ICONS.check : ICONS.copy}
      onClick={() => navigator.clipboard.writeText(text).then(() => (setOk(true), setTimeout(() => setOk(false), 1500)))}
    >
      {ok ? "Skopiowano" : "Kopiuj"}
    </Btn>
  );
}

function status(k: Key, now: number): [string, "default" | "green" | "amber" | "red"] {
  if (k.disabled) return ["Wyłączony", "red"];
  if (!k.expires) return [`Czeka na wpisanie · ${k.days} dni`, "default"];
  if (k.expires <= now) return ["Wygasł", "amber"];
  if (k.used >= k.max) return ["Limit wykorzystany", "amber"];
  return [`Aktywny do ${date(k.expires)}`, "green"];
}

export default function IconKeys({ keys, now }: { keys: Key[]; now: number }) {
  const [state, action, pending] = useActionState(newKey, undefined);
  const [busy, start] = useTransition();
  const [kind, setKind] = useState<Kind>("ikony");
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[360px_1fr]">
      <Card>
        <CardHead title="Nowy kod" sub={`Domyślnie tydzień i ${RODZAJ[kind].limit} ${RODZAJ[kind].czego}`} />
        <form action={action} className="space-y-4">
          <input type="hidden" name="kind" value={kind} />
          <Tabs id="rodzaj-kodu" value={kind} onChange={setKind} items={(Object.keys(RODZAJ) as Kind[]).map((value) => ({ value, label: RODZAJ[value].tab }))} />
          <Label label="Dla kogo" hint="Np. nick z Discorda, żeby wiedzieć, czyj to kod.">
            <input name="note" maxLength={80} className={`${field} h-11`} />
          </Label>
          <div className="grid grid-cols-2 gap-3">
            <Label label="Dni">
              <input name="days" type="number" min={1} max={365} defaultValue={7} required className={`${field} h-11`} />
            </Label>
            <Label label={`Limit ${RODZAJ[kind].czego}`}>
              <input key={kind} name="max" type="number" min={1} max={5000} defaultValue={RODZAJ[kind].limit} required className={`${field} h-11`} />
            </Label>
          </div>
          {state?.error && <p className="text-[13px] text-red-300">{state.error}</p>}
          <Btn variant="primary" icon={ICONS.plus} disabled={pending}>
            Utwórz kod
          </Btn>
        </form>
        {state?.code && (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-accent/10 p-4">
            <div>
              <p className="text-[12px] text-muted">Wyślij kupującemu</p>
              <p className="font-mono text-[22px] tracking-[0.08em]">{state.code}</p>
            </div>
            <Copy text={state.code} />
          </div>
        )}
      </Card>

      <Card pad={false}>
        {keys.length ? (
          <ul className="divide-y divide-white/[0.05]">
            {keys.map((k) => {
              const [label, tone] = status(k, now);
              return (
                <li key={k.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 sm:px-6">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[15px] tracking-[0.06em]">{k.code}</span>
                      <Badge tone={RODZAJ[k.kind].tone}>{RODZAJ[k.kind].nazwa}</Badge>
                      <Badge tone={tone}>{label}</Badge>
                    </div>
                    <p className="mt-1 truncate text-[13px] text-dim">
                      {k.note || "bez notatki"} · {k.used} / {k.max} {RODZAJ[k.kind].czego}{k.last ? ` · ostatnio ${time(k.last)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Copy text={k.code} />
                    <Btn type="button" size="sm" variant={k.disabled ? "outline" : "danger"} disabled={busy} onClick={() => start(() => toggleKey(k.id, !k.disabled))}>
                      {k.disabled ? "Włącz" : "Wyłącz"}
                    </Btn>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty icon={ICONS.key} title="Nie ma jeszcze kodów" text="Utwórz pierwszy kod, gdy ktoś kupi dostęp na Discordzie." />
        )}
      </Card>
    </div>
  );
}

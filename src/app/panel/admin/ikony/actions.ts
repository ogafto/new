"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createKey, isKind, setKeyDisabled, showCode } from "@/lib/icon-keys";
import { deleteSample, setSample, type SampleSide } from "@/lib/icon-samples";
import { ustawWzor } from "@/lib/models";

/* Pixel icon, Pixel ramki i Modele 3D w panelu: tworzenie i wyłączanie kodów dostępu do generowania z AI, wybór wzorców dla AI. */

export type KeyState = { error?: string; code?: string } | undefined;

const num = (f: FormData, k: string, min: number, max: number) => {
  const n = Math.round(Number(f.get(k)));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

export async function newKey(_: KeyState, f: FormData): Promise<KeyState> {
  await requireAdmin();
  const kind = f.get("kind");
  if (!isKind(kind)) return { error: "Wybierz, do czego ma być kod" };
  const days = num(f, "days", 1, 365), max = num(f, "max", 1, 5000);
  if (!days) return { error: "Dni: od 1 do 365" };
  if (!max) return { error: "Limit: od 1 do 5000" };
  const code = await createKey(kind, String(f.get("note") ?? "").trim().slice(0, 80), days, max);
  revalidatePath("/panel/admin/ikony");
  return { code: showCode(code) };
}

export async function toggleKey(keyId: string, off: boolean) {
  await requireAdmin();
  await setKeyDisabled(keyId, off);
  revalidatePath("/panel/admin/ikony");
}

export async function markSample(sampleId: string, side: SampleSide, on: boolean) {
  await requireAdmin();
  await setSample(sampleId, side, on);
  revalidatePath("/panel/admin/ikony");
}

export async function removeSample(sampleId: string) {
  await requireAdmin();
  await deleteSample(sampleId);
  revalidatePath("/panel/admin/ikony");
}

// wygenerowany model jako przykład dla AI przy następnych modelach
export async function markModel(modelId: string, on: boolean) {
  await requireAdmin();
  await ustawWzor(modelId, on);
  revalidatePath("/panel/admin/ikony");
}

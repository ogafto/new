"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createKey, setKeyDisabled, showCode } from "@/lib/icon-keys";

/* Pixel icon w panelu: tworzenie i wyłączanie kodów dostępu do generowania z AI. */

export type KeyState = { error?: string; code?: string } | undefined;

const num = (f: FormData, k: string, min: number, max: number) => {
  const n = Math.round(Number(f.get(k)));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

export async function newKey(_: KeyState, f: FormData): Promise<KeyState> {
  await requireAdmin();
  const days = num(f, "days", 1, 365), max = num(f, "max", 1, 5000);
  if (!days) return { error: "Dni: od 1 do 365" };
  if (!max) return { error: "Limit ikon: od 1 do 5000" };
  const code = await createKey(String(f.get("note") ?? "").trim().slice(0, 80), days, max);
  revalidatePath("/panel/admin/ikony");
  return { code: showCode(code) };
}

export async function toggleKey(keyId: string, off: boolean) {
  await requireAdmin();
  await setKeyDisabled(keyId, off);
  revalidatePath("/panel/admin/ikony");
}

import { cookies } from "next/headers";
import { all, one, run } from "./db";
import { id, inviteCode, normalizeCode } from "./auth/crypto";

/*
 * Płatny dostęp do Pixel icon (generowanie z AI). Kody sprzedajesz na Discordzie i tworzysz w panelu.
 * Kod działa przez `days` dni od wpisania na stronie, na najwyżej `max_icons` ikon, z przerwą COOLDOWN między ikonami.
 * Gotowe ikony w generatorze zostają darmowe, płatne jest tylko zapytanie do AI.
 */

export const ICON_COOKIE = "afto_ikona";
export const COOLDOWN = 15_000;
const DAY = 86_400_000;
// poprawki (2. i 3. próba tej samej ikony po nieudanej kontroli stylu) nie liczą się do limitu, ale tylko zaraz po generowaniu
const FIX_WINDOW = 3 * 60_000;
const MAX_FIXES = 2;

export type IconKey = {
  id: string;
  code: string;
  note: string | null;
  days: number;
  max_icons: number;
  used: number;
  fixes: number;
  activated_at: number | null;
  last_at: number | null;
  disabled: number;
  created_at: number;
};

export const showCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;
export const expiresAt = (k: IconKey) => (k.activated_at ? Number(k.activated_at) + Number(k.days) * DAY : null);

// dlaczego kod nie działa (null, gdy działa)
export function keyProblem(k: IconKey | null, now = Date.now()) {
  if (!k) return "Nie ma takiego kodu";
  if (k.disabled) return "Ten kod jest wyłączony";
  const exp = expiresAt(k);
  if (exp && exp <= now) return "Ten kod wygasł";
  if (k.used >= k.max_icons) return "Limit ikon na tym kodzie się skończył";
  return null;
}

export function keyInfo(k: IconKey, now = Date.now()) {
  return {
    left: Math.max(0, k.max_icons - k.used),
    expires: expiresAt(k) ?? now + k.days * DAY,
    wait: k.last_at ? Math.max(0, Number(k.last_at) + COOLDOWN - now) : 0,
  };
}

export const findKey = (code: string) => one<IconKey>("SELECT * FROM icon_keys WHERE code = ?", [normalizeCode(code)]);

export async function keyFromCookie() {
  const c = (await cookies()).get(ICON_COOKIE)?.value;
  return c ? findKey(c) : null;
}

// dni liczą się od pierwszego wpisania kodu na stronie
export async function activate(k: IconKey, now = Date.now()) {
  if (k.activated_at) return k;
  await run("UPDATE icon_keys SET activated_at = ? WHERE id = ? AND activated_at IS NULL", [now, k.id]);
  return { ...k, activated_at: now };
}

// Zajmuje jedną ikonę (albo poprawkę ostatniej). Jedno UPDATE z warunkami, więc równoległe zapytania nie ominą limitu ani przerwy.
export async function claim(k: IconKey, fix: boolean, now = Date.now()) {
  const r = fix
    ? await run("UPDATE icon_keys SET fixes = fixes + 1 WHERE id = ? AND disabled = 0 AND fixes < ? AND last_at > ?", [k.id, MAX_FIXES, now - FIX_WINDOW])
    : await run(
        `UPDATE icon_keys SET used = used + 1, fixes = 0, last_at = ?, activated_at = COALESCE(activated_at, ?)
         WHERE id = ? AND disabled = 0 AND used < max_icons AND (last_at IS NULL OR last_at <= ?)
           AND (activated_at IS NULL OR activated_at + days * ? > ?)`,
        [now, now, k.id, now - COOLDOWN, DAY, now],
      );
  return r.rowsAffected === 1;
}

// AI nie narysowało ikony: nie liczymy jej do limitu (przerwa zostaje)
export const refund = (k: IconKey) => run("UPDATE icon_keys SET used = used - 1 WHERE id = ? AND used > 0", [k.id]);

// panel: zwykłe obiekty dla komponentu klienta + chwila odczytu (do statusu „aktywny / wygasł”)
export async function panelKeys() {
  const rows = await all<IconKey>("SELECT * FROM icon_keys ORDER BY created_at DESC");
  const keys = rows.map((k) => ({
    id: k.id,
    code: showCode(k.code),
    note: k.note,
    used: Number(k.used),
    max: Number(k.max_icons),
    days: Number(k.days),
    expires: expiresAt(k),
    last: k.last_at ? Number(k.last_at) : null,
    disabled: !!k.disabled,
  }));
  return { keys, now: Date.now() };
}

export async function createKey(note: string, days: number, maxIcons: number) {
  const code = normalizeCode(inviteCode());
  await run("INSERT INTO icon_keys (id, code, note, days, max_icons, created_at) VALUES (?, ?, ?, ?, ?, ?)", [id(), code, note || null, days, maxIcons, Date.now()]);
  return code;
}

export const setKeyDisabled = (keyId: string, off: boolean) => run("UPDATE icon_keys SET disabled = ? WHERE id = ?", [off ? 1 : 0, keyId]);

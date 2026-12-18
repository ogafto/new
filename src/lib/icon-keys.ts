import { cookies } from "next/headers";
import { all, one, run } from "./db";
import { id, inviteCode, normalizeCode } from "./auth/crypto";
import { currentUser, isAdmin } from "./auth/session";

/*
 * Płatny dostęp do Pixel icon, Pixel ramek i Modeli 3D (generowanie z AI). Kody sprzedajesz na Discordzie i tworzysz w panelu.
 * Kod jest do jednego generatora (`kind`) i działa przez `days` dni od wpisania na stronie, na najwyżej `max_icons` ikon,
 * ramek albo modeli, z przerwą COOLDOWN między nimi. Gotowe ikony, ramki i modele są tylko na pokaz,
 * płatne jest zapytanie do AI.
 */

export type Kind = "ikony" | "ramki" | "modele";
export const isKind = (v: unknown): v is Kind => v === "ikony" || v === "ramki" || v === "modele";
// osobne ciasteczka, żeby jedna osoba mogła mieć naraz kody do różnych generatorów
export const KEY_COOKIE: Record<Kind, string> = { ikony: "afto_ikona", ramki: "afto_ramka", modele: "afto_model" };
const CZEGO: Record<Kind, string> = { ikony: "ikon", ramki: "ramek", modele: "modeli" };
const DO_CZEGO: Record<Kind, string> = { ikony: "Pixel icon", ramki: "Pixel ramek", modele: "Modeli 3D" };
export const COOLDOWN = 15_000;
const DAY = 86_400_000;
// poprawki (2. i 3. próba tej samej ikony po nieudanej kontroli stylu) nie liczą się do limitu, ale tylko zaraz po generowaniu
const FIX_WINDOW = 3 * 60_000;
const MAX_FIXES = 2;

export type IconKey = {
  id: string;
  code: string;
  kind: Kind;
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
export function keyProblem(k: IconKey | null, kind: Kind, now = Date.now()) {
  if (!k) return "Nie ma takiego kodu";
  if (k.kind !== kind) return `To kod do ${DO_CZEGO[k.kind]}, wpisz go w tamtej zakładce`;
  if (k.disabled) return "Ten kod jest wyłączony";
  const exp = expiresAt(k);
  if (exp && exp <= now) return "Ten kod wygasł";
  if (k.used >= k.max_icons) return `Limit ${CZEGO[kind]} na tym kodzie się skończył`;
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

export async function keyFromCookie(kind: Kind) {
  const c = (await cookies()).get(KEY_COOKIE[kind])?.value;
  return c ? findKey(c) : null;
}

// dni liczą się od pierwszego wpisania kodu na stronie
export async function activate(k: IconKey, now = Date.now()) {
  if (k.activated_at) return k;
  await run("UPDATE icon_keys SET activated_at = ? WHERE id = ? AND activated_at IS NULL", [now, k.id]);
  return { ...k, activated_at: now };
}

// Zajmuje jedną ikonę, ramkę lub model (albo poprawkę ostatniej ikony). Jedno UPDATE z warunkami, więc równoległe zapytania nie ominą limitu ani przerwy.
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

// AI nie zrobiło ikony, ramki albo modelu: nie liczymy go do limitu (przerwa zostaje)
export const refund = (k: IconKey) => run("UPDATE icon_keys SET used = used - 1 WHERE id = ? AND used > 0", [k.id]);

// panel: zwykłe obiekty dla komponentu klienta + chwila odczytu (do statusu „aktywny / wygasł”)
export async function panelKeys() {
  const rows = await all<IconKey>("SELECT * FROM icon_keys ORDER BY created_at DESC");
  const keys = rows.map((k) => ({
    id: k.id,
    code: showCode(k.code),
    kind: k.kind,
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

export async function createKey(kind: Kind, note: string, days: number, max: number) {
  const code = normalizeCode(inviteCode());
  await run("INSERT INTO icon_keys (id, code, kind, note, days, max_icons, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [id(), code, kind, note || null, days, max, Date.now()]);
  return code;
}

export const setKeyDisabled = (keyId: string, off: boolean) => run("UPDATE icon_keys SET disabled = ? WHERE id = ?", [off ? 1 : 0, keyId]);

// Na localhoście generujesz bez kodu i logowania, ale tylko ze strony otwartej tutaj: obca strona ani inny komputer w sieci nie wyda pieniędzy z klucza.
export const naLocalhoscie = (req: Request) =>
  process.env.NODE_ENV === "development" && /^(localhost|127\.0\.0\.1)(:|$)/.test(req.headers.get("host") ?? "") && req.headers.get("sec-fetch-site") === "same-origin";

// Czyje są wygenerowane rzeczy: id kodu z ciasteczka (także wykorzystanego) albo „admin”; null, gdy ktoś nie ma kodu.
// Nie sprawdza limitu: to do generowania służy keyProblem i claim.
export async function wlasciciel(req: Request, kind: Kind) {
  const u = await currentUser();
  if ((u && isAdmin(u)) || naLocalhoscie(req)) return "admin";
  const k = await keyFromCookie(kind);
  return k && k.kind === kind && !k.disabled ? k.id : null;
}

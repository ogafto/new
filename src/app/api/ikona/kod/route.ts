import { cookies } from "next/headers";
import { currentUser, isAdmin } from "@/lib/auth/session";
import { activate, findKey, ICON_COOKIE, keyFromCookie, keyInfo, keyProblem } from "@/lib/icon-keys";

// Dostęp do generowania w Pixel icon (public/tools/generator-ikon): GET to stan, POST wpisuje kod i zapamiętuje go w ciasteczku.

export async function GET() {
  const u = await currentUser();
  if (u && isAdmin(u)) return Response.json({ dostep: true, admin: true });
  const k = await keyFromCookie();
  const problem = k && keyProblem(k);
  if (!k || problem) return Response.json({ dostep: false, ...(problem && { blad: problem }) });
  return Response.json({ dostep: true, ...keyInfo(k) });
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { kod?: unknown };
  const kod = typeof b.kod === "string" ? b.kod.slice(0, 20) : "";
  const znaleziony = kod ? await findKey(kod) : null;
  const problem = keyProblem(znaleziony);
  if (!znaleziony || problem) return Response.json({ blad: problem }, { status: 403 });
  const k = await activate(znaleziony);
  const info = keyInfo(k);
  (await cookies()).set(ICON_COOKIE, k.code, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(info.expires),
  });
  return Response.json({ dostep: true, ...info });
}

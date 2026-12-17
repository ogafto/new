import { cookies } from "next/headers";
import { currentUser, isAdmin } from "@/lib/auth/session";
import { activate, findKey, isKind, KEY_COOKIE, keyFromCookie, keyInfo, keyProblem, naLocalhoscie } from "@/lib/icon-keys";

// Dostęp do generowania w Pixel icon, Pixel ramkach i Modelach 3D (public/tools/generator-…): GET to stan, POST wpisuje kod
// i zapamiętuje go w ciasteczku. ?co=ramki to ramki, ?co=modele to modele, bez tego ikony.
const rodzaj = (req: Request) => {
  const co = new URL(req.url).searchParams.get("co");
  return isKind(co) ? co : "ikony";
};

export async function GET(req: Request) {
  const kind = rodzaj(req);
  if (kind !== "ikony" && naLocalhoscie(req)) return Response.json({ dostep: true, admin: true });
  const u = await currentUser();
  if (u && isAdmin(u)) return Response.json({ dostep: true, admin: true });
  const k = await keyFromCookie(kind);
  const problem = k && keyProblem(k, kind);
  if (!k || problem) return Response.json({ dostep: false, ...(problem && { blad: problem }) });
  return Response.json({ dostep: true, ...keyInfo(k) });
}

export async function POST(req: Request) {
  const kind = rodzaj(req);
  const b = (await req.json().catch(() => ({}))) as { kod?: unknown };
  const kod = typeof b.kod === "string" ? b.kod.slice(0, 20) : "";
  const znaleziony = kod ? await findKey(kod) : null;
  const problem = keyProblem(znaleziony, kind);
  if (!znaleziony || problem) return Response.json({ blad: problem }, { status: 403 });
  const k = await activate(znaleziony);
  const info = keyInfo(k);
  (await cookies()).set(KEY_COOKIE[kind], k.code, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(info.expires),
  });
  return Response.json({ dostep: true, ...info });
}

import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { currentUser, isAdmin } from "@/lib/auth/session";
import { MAX_RAW_BYTES, RAW_TYPES } from "@/lib/media";
import { setting } from "@/lib/settings";
import { r2Presign, r2Url } from "@/lib/storage";
import { id } from "@/lib/auth/crypto";

// Tokeny do wgrywania GIF-ów i wideo do portfolio prosto z przeglądarki do Vercel Blob (bez limitu 4,5 MB funkcji)
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody | { r2?: { name?: unknown; type?: unknown } };
  // Cloudflare R2: podpisany adres, pod który przeglądarka sama wysyła plik
  if ("r2" in body) {
    const user = await currentUser();
    if (!user || !isAdmin(user)) return Response.json({ error: "Brak uprawnień." }, { status: 403 });
    if (!r2Url("")) return Response.json({ error: "Brak ustawień Cloudflare R2." }, { status: 400 });
    const type = String(body.r2?.type ?? "");
    const ext = Object.hasOwn(RAW_TYPES, type) ? RAW_TYPES[type] : null;
    if (!ext) return Response.json({ error: "Dozwolone są GIF-y i wideo MP4 / WebM / MOV." }, { status: 400 });
    const base = String(body.r2?.name ?? "").replace(/\.[a-z0-9]+$/i, "").replace(/[^a-zA-Z0-9_-]+/g, "-").slice(-60) || "plik";
    return Response.json(await r2Presign(`portfolio/${base}-${id()}.${ext}`));
  }
  const token = await setting("blob_token");
  if (!token) return Response.json({ error: "Brak tokenu Vercel Blob (BLOB_READ_WRITE_TOKEN)." }, { status: 400 });
  try {
    const json = await handleUpload({
      body: body as HandleUploadBody,
      request,
      token,
      onBeforeGenerateToken: async (pathname) => {
        const user = await currentUser();
        if (!user || !isAdmin(user)) throw new Error("Brak uprawnień.");
        if (!pathname.startsWith("portfolio/")) throw new Error("Nieprawidłowa ścieżka.");
        return { allowedContentTypes: Object.keys(RAW_TYPES), maximumSizeInBytes: MAX_RAW_BYTES, addRandomSuffix: true };
      },
    });
    return Response.json(json);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Błąd wgrywania." }, { status: 400 });
  }
}

import { isRawType } from "./media";
import { shrinkImage } from "./shrink";
import { gifToMp4 } from "./gif-video";

/*
 * Wgrywanie plików portfolio z przeglądarki.
 * Zdjęcia: zmniejszane tutaj do 1920 × 1080 i wysyłane w formularzu.
 * GIF-y: najpierw zamieniane na wideo MP4 (wygląda tak samo, waży dużo mniej i nie zacina strony);
 * jeśli przeglądarka tego nie umie, idzie zwykły GIF.
 * GIF / wideo: przeglądarka odczytuje wymiary; gdy strona używa Cloudflare R2 albo Vercel Blob, plik idzie prosto tam
 * (duże pliki), a do formularza trafia tylko jego adres. Bez Blob (lokalnie) plik jedzie w formularzu.
 */

export type Stage = "convert" | "upload";

export type BlobMode = "public" | "private" | "r2" | null;

// wymiary GIF-a lub wideo (dla układu strony, zanim plik się wczyta)
export async function probe(f: File): Promise<{ w: number; h: number } | null> {
  const url = URL.createObjectURL(f);
  try {
    if (f.type.startsWith("video/")) {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.muted = true;
      v.src = url;
      await new Promise<void>((ok, fail) => {
        v.onloadedmetadata = () => ok();
        v.onerror = () => fail(new Error("video"));
        setTimeout(() => fail(new Error("timeout")), 10000);
      });
      return v.videoWidth && v.videoHeight ? { w: v.videoWidth, h: v.videoHeight } : null;
    }
    const b = await createImageBitmap(f);
    return { w: b.width, h: b.height };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const safeName = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(-80) || "plik";

/** Dokłada plik do formularza pod `key` (albo, dla GIF / wideo na Vercel Blob, wgrywa go i dokłada adres w polu „media”) */
export async function attachMedia(fd: FormData, key: string, file: File, blob: BlobMode, onProgress?: (p: number, stage: Stage) => void) {
  let f = file;
  if (f.type === "image/gif") f = (await gifToMp4(f, (p) => onProgress?.(p, "convert")).catch(() => null)) ?? f;
  if (!isRawType(f.type)) {
    fd.set(key, await shrinkImage(f));
    return;
  }
  const d = await probe(f);
  if (d) {
    fd.set("w", String(d.w));
    fd.set("h", String(d.h));
  }
  if (!blob) {
    fd.set(key, f);
    return;
  }
  if (blob === "r2") {
    const r = await fetch("/api/portfolio/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ r2: { name: safeName(f.name), type: f.type } }) });
    const j = (await r.json().catch(() => ({}))) as { upload?: string; url?: string; key?: string; error?: string };
    if (!r.ok || !j.upload) throw new Error(j.error || "Nie udało się wgrać.");
    // XHR, nie fetch: fetch nie podaje postępu wysyłania
    await new Promise<void>((ok, fail) => {
      const x = new XMLHttpRequest();
      x.open("PUT", j.upload!);
      x.setRequestHeader("Content-Type", f.type);
      x.upload.onprogress = (e) => e.lengthComputable && onProgress?.((e.loaded / e.total) * 100, "upload");
      x.onload = () => (x.status < 300 ? ok() : fail(new Error(`Nie udało się wgrać (${x.status}).`)));
      x.onerror = () => fail(new Error("Nie udało się wgrać pliku do R2."));
      x.send(f);
    });
    fd.delete(key);
    fd.set("media", JSON.stringify({ url: j.url, pathname: j.key }));
    return;
  }
  const { upload } = await import("@vercel/blob/client");
  const r = await upload(`portfolio/${safeName(f.name)}`, f, {
    access: blob,
    handleUploadUrl: "/api/portfolio/upload",
    multipart: f.size > 8_000_000,
    onUploadProgress: (e) => onProgress?.(e.percentage, "upload"),
  });
  fd.delete(key);
  fd.set("media", JSON.stringify({ url: r.url, pathname: r.pathname }));
}

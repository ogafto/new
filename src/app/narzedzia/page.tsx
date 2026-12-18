import type { Metadata } from "next";

// ogólnie, bo będą tu też inne rzeczy (np. prefixy), darmowe i płatne
const description = "Przydatne narzędzia dla serwerów i projektów.";

export const metadata: Metadata = {
  title: "Narzędzia",
  description,
  alternates: { canonical: "/narzedzia" },
  openGraph: { title: "Narzędzia | afto.works", description, url: "/narzedzia" },
};

// menu i przegląd narzędzi (ToolsHub) rysuje układ z layout.tsx
export default function ToolsPage() {
  return null;
}

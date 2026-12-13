import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ToolsIndex from "@/components/tools/ToolsIndex";
import { tools } from "@/lib/tools";

// ogólnie, bo będą tu też inne rzeczy (np. prefixy), darmowe i płatne
const description = "Przydatne narzędzia dla serwerów i projektów.";

export const metadata: Metadata = {
  title: "Narzędzia",
  description,
  alternates: { canonical: "/narzedzia" },
  openGraph: { title: "Narzędzia | afto.works", description, url: "/narzedzia" },
};

export default function ToolsPage() {
  return (
    <>
      <Navbar />
      <ToolsIndex tools={tools} />
      <Footer cta={false} />
    </>
  );
}

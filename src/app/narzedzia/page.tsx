import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ToolsIndex from "@/components/tools/ToolsIndex";
import { tools } from "@/lib/tools";

const description = "Darmowe generatory napisów do serwera Minecraft: napis 3D z tęczą i gradientem oraz napis pikselowy. Pobierasz PNG albo PSD w wybranym rozmiarze.";

export const metadata: Metadata = {
  title: "Narzędzia: generatory logo i napisów",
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

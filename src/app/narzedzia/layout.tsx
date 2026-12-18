import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ToolsIndex from "@/components/tools/ToolsIndex";
import { tools } from "@/lib/tools";

// Wspólny układ wszystkich adresów /narzedzia/*: zostaje przy przechodzeniu między narzędziami, więc otwarte generatory nie tracą stanu
export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <ToolsIndex tools={tools}>{children}</ToolsIndex>
      <Footer cta={false} />
    </>
  );
}

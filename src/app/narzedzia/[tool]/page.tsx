import type { Metadata } from "next";
import { CODE_DAYS, findTool, tools } from "@/lib/tools";

// tylko narzędzia z listy; inny adres to 404
export const dynamicParams = false;

export function generateStaticParams() {
  return tools.map((t) => ({ tool: t.key }));
}

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }): Promise<Metadata> {
  const t = findTool((await params).tool);
  if (!t) return {};
  const url = `/narzedzia/${t.key}`;
  const description = t.price ? `${t.description} Kod na ${CODE_DAYS} dni za ${t.price} zł.` : t.description;
  return {
    title: t.name,
    description,
    alternates: { canonical: url },
    openGraph: { title: `${t.name} | afto.works`, description, url },
  };
}

// menu i generator rysuje układ z layout.tsx; ta strona daje tylko adres i opis dla Google
export default function ToolPage() {
  return null;
}

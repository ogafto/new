import { getPortfolio, latestWorks } from "@/lib/projects";
import Nav, { type NavCategory, type NavWork } from "./Nav";

// Pasek nawigacji: kategorie i najnowsze prace z bazy (do rozwijanego „Portfolio”) idą do części klienckiej
export default async function Navbar() {
  const cats = await getPortfolio();
  const categories: NavCategory[] = cats.map((c) => ({
    slug: c.slug,
    name: c.name,
    image: c.image,
    images: [...new Set([c.image, ...c.works.map((w) => w.image)].filter(Boolean))].slice(0, 6),
  }));
  const latest: NavWork[] = latestWorks(cats, 4).map((w) => ({
    slug: w.slug,
    name: w.name,
    image: w.image,
    description: w.description,
    category: w.category,
    categoryName: cats.find((c) => c.slug === w.category)?.name ?? "",
  }));
  return <Nav categories={categories} latest={latest} />;
}

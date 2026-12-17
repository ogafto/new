// Zakładka „Narzędzia”: generatory i inne narzędzia. Każdy to osobna strona HTML z public/tools/, osadzona w ramce.

export type Tool = { key: string; name: string; src: string };

export const tools: Tool[] = [
  { key: "3d", name: "Napis 3D", src: "/tools/generator-logo/index.html" },
  { key: "pikselowy", name: "Napis pikselowy", src: "/tools/generator-napisow/index.html" },
  { key: "prefixy", name: "Prefixy", src: "/tools/generator-prefixow/index.html" },
  { key: "pixel-icon", name: "Pixel icon", src: "/tools/generator-ikon/index.html" },
  { key: "pixel-ramki", name: "Pixel ramki", src: "/tools/generator-ramek/index.html" },
  { key: "modele-3d", name: "Modele 3D", src: "/tools/generator-modeli/index.html" },
];

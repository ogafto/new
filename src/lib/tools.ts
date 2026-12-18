// Zakładka „Narzędzia”: generatory i inne narzędzia. Każdy to osobna strona HTML z public/tools/, osadzona w ramce,
// pod własnym adresem /narzedzia/<key>. Nowe narzędzie: plik w public/tools/ i jeden wpis tutaj (menu, adres i opis zrobią się same).

export type Tool = {
  key: string; // adres: /narzedzia/<key>
  name: string;
  src: string;
  price?: number; // zł za kod na CODE_DAYS dni; tylko generatory z AI (płatne)
  description: string; // opis dla Google i podglądu linku
  features: string[]; // co umie, z ptaszkami na kafelku w /narzedzia
};

export const CODE_DAYS = 7;

export const tools: Tool[] = [
  {
    key: "napis-3d",
    name: "Napis 3D",
    src: "/tools/generator-logo/index.html",
    description: "Darmowy generator napisów 3D: wpisz nazwę serwera albo marki, wybierz czcionkę, kolor, gradient lub tęczę i pobierz PNG.",
    features: ["26 czcionek, w tym pikselowe", "11 nakładek, np. szkło i połysk", "Kolor, gradient albo tęcza, PNG i PSD"],
  },
  {
    key: "napis-pikselowy",
    name: "Napis pikselowy",
    src: "/tools/generator-napisow/index.html",
    description: "Darmowy generator pikselowych napisów: dwie linijki, gotowe palety albo własne kolory i PNG w powiększeniu do ×16.",
    features: ["14 gotowych palet i tęcza", "Własne kolory każdej linijki", "PNG w powiększeniu do ×16"],
  },
  {
    key: "prefixy",
    name: "Prefixy",
    src: "/tools/generator-prefixow/index.html",
    description: "Darmowy generator prefixów rang do Minecrafta: nazwa rangi, styl i ikona 5 na 5 pikseli, PNG albo kopiowanie obrazka.",
    features: ["4 kształty i 6 pikselowych czcionek", "32 ikony albo własna, klikana", "PNG albo kopiowanie obrazka"],
  },
  {
    key: "pixel-icon",
    name: "Pixel icon",
    src: "/tools/generator-ikon/index.html",
    price: 10,
    description: "Pikselowe ikony z AI z Twojego opisu albo screena: poprawki, animacje opisane słowami, PNG i GIF.",
    features: ["Wklejasz screena, AI się na nim wzoruje", "Ruch opisany słowami albo jeden z 9 gotowych", "PNG do ×32 i animowany GIF"],
  },
  {
    key: "pixel-ramki",
    name: "Pixel ramki",
    src: "/tools/generator-ramek/index.html",
    price: 15,
    description: "Pikselowe ramki z AI do ogłoszeń i embedów, inne dla każdego opisu: poprawki, animacje, PNG i GIF.",
    features: ["Każda ramka inna, z twojego opisu", "Embed, 16:9 albo kwadrat, własne kolory", "Światła i ruch, PNG i GIF"],
  },
  {
    key: "modele-3d",
    name: "Modele 3D",
    src: "/tools/generator-modeli/index.html",
    price: 30,
    description: "Modele 3D do Minecrafta z AI: przedmioty i skrzynie, poprawki i animacje. Jeden ZIP z paczką do gry, ItemsAdder, Oraxen, Nexo i Blockbenchem.",
    features: ["Przedmioty, broń i skrzynki z wiekiem", "Ruch części opisany słowami", "ZIP: paczka, ItemsAdder, Oraxen, Nexo"],
  },
];

export const findTool = (key?: string) => tools.find((t) => t.key === key);
export const priceLabel = (t: Tool) => `${t.price} zł / ${CODE_DAYS} dni`; // tylko płatne; przy darmowych nic nie piszemy

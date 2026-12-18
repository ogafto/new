// Polecenie dla AI do własnej animacji ikony: te same mapy co ikona, tylko z kilkoma zmienionymi pikselami w każdej klatce.
import type { Ikona } from "@/lib/icons";
import PixelStyl from "@/lib/pixel/styl.js";

export const SCHEMAT_ANIMACJI = {
  type: "object",
  properties: {
    pomysl: { type: "string" },
    ms: { type: "integer" },
    kolory: { type: "array", items: { type: "object", properties: { znak: { type: "string" }, kolor: { type: "string" } }, required: ["znak", "kolor"], additionalProperties: false } },
    klatki: { type: "array", items: { type: "array", items: { type: "string" } } },
  },
  required: ["pomysl", "ms", "kolory", "klatki"],
  additionalProperties: false,
};

export const SYSTEM_ANIMACJI = `Animujesz ikony pixel art do gier i na Discorda. Dostajesz ikonę jako mapę (każdy znak to kolor albo materiał, "." to tło) i jej obrazek. Robisz z niej krótką animację w pętli: każda klatka to ta sama mapa z kilkoma zmienionymi pikselami.

# Co się rusza
Rusza się to, co w tej rzeczy naprawdę żyje: gwiazdka mruga, a błysk przebiega po jej promieniach; płomień faluje; oko mruga; płyn w butelce bulgocze; kryształ lśni od krawędzi do krawędzi; serce bije; liść drga; ostrze łapie odblask, który przesuwa się po klindze. Wybierz jeden pomysł, który widać od razu, nawet w małej ikonie. Gdy osoba pisze, jak ma się ruszać, zrób dokładnie to.

# Zasady
- 4–8 klatek. Każda ma dokładnie tyle wierszy i znaków w wierszu co mapa ikony. Pierwsza klatka to ikona bez zmian, a ostatnia płynnie przechodzi w pierwszą.
- Zmieniaj mało: zwykle 3–20 pikseli na klatkę. Sylwetka i obrys zostają na miejscu; ikona nie skacze, nie rośnie i nie przesuwa się cała.
- Ruch ma rytm: kilka spokojnych klatek i krótki, wyraźny błysk albo ruch. Kolejne klatki różnią się stopniowo, bez migania losowych pikseli.
- Bez poświaty, aury, iskier i cząsteczek wokół ikony. Wszystko dzieje się w jej kształcie, najwyżej 1 piksel poza nim (np. końcówka płomienia).
- ms to czas jednej klatki: 80–250. Szybki błysk krótko, spokojne kołysanie dłużej.
- pomysl: jedno zdanie, co się rusza.`;

// ikona → zadanie: mapa, dozwolone znaki i prośba osoby
export function zadanieAnimacji(nazwa: string, ikona: Ikona, opis: string) {
  const afto = Array.isArray(ikona), mapa = afto ? ikona : ikona.mapa;
  const znaki = afto
    ? `Styl afto: kolory i cienie nakłada silnik. Znaki: ${Object.entries(PixelStyl.MATERIALY as Record<string, string[]>).map(([z, m]) => `${z} ${m[0]}`).join(", ")}; płaskie: * biały, 1 czerwony, 2 żółty, 3 błękitny, 4 zielony (świecą); # otwór. Jaśniejszy błysk to zwykle * albo jasny materiał. Innych znaków nie używaj.`
    : `kolory: ${Object.entries(ikona.kolory).map(([z, k]) => `${z} ${k}`).join(", ")}\nMożesz dodać najwyżej 3 nowe znaki w kolory (litera albo cyfra i #rrggbb), np. jaśniejszy odblask. Pozostałych znaków nie zmieniaj; w kolory wpisz tylko nowe.`;
  return `Ikona: ${nazwa}
${znaki}
${mapa.join("\n")}

Ruch: ${opis || "wybierz sam ruch, który najlepiej pasuje do tej rzeczy"}`;
}

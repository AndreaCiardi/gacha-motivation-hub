import { createFileRoute } from "@tanstack/react-router";
import { GachaApp } from "@/components/gacha/GachaApp";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CAPSULA — Una frase motivazionale al giorno" },
      {
        name: "description",
        content:
          "Macchinetta gacha motivazionale in 3D: apri una pallina al giorno, scopri una frase originale e colleziona tutti i 60 slot.",
      },
      { property: "og:title", content: "CAPSULA — Una frase motivazionale al giorno" },
      {
        property: "og:description",
        content:
          "Macchinetta gacha motivazionale in 3D: apri una pallina al giorno, scopri una frase originale e colleziona tutti i 60 slot.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GachaApp,
});

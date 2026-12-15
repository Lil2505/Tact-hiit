import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "TACT'HIIT — Circuit training intelligent",
    short_name: "TACT'HIIT",
    description: "Tu choisis tes paramètres, TACT'HIIT construit ton circuit. Tu n'as plus qu'à t'entraîner.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#101820",
    theme_color: "#101820",
    categories: ["health", "fitness", "sports"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Générer une séance", short_name: "Générer", url: "/generer" },
      { name: "Mes séances", short_name: "Séances", url: "/seances" },
    ],
  };
}

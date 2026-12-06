import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Pinoy Daily",
    short_name: "Pinoy Daily",
    description: "Your everyday companion for budgeting, habits, and commuting.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4efe4",
    theme_color: "#0f6e56",
    categories: ["lifestyle", "finance", "utilities"],
    icons: [
      {
        src: "/pinoy-daily-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
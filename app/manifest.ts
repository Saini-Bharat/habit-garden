import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Habit Garden",
    short_name: "Habit Garden",
    description: "A little garden for the habits you are growing.",
    start_url: "/",
    display: "standalone",
    background_color: "#fbf6ec",
    theme_color: "#4f6e39",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
  };
}

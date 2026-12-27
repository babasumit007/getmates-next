import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GetMates — Good plans. Great people.",
    short_name: "GetMates",
    description: "Find people to join activities and build shared experiences.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f7f6fb",
    theme_color: "#17152b",
    icons: [
      {
        src: "/getmates-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}

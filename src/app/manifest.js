export default function manifest() {
  return {
    id: "/",
    name: "NobNob",
    short_name: "NobNob",
    start_url: "/dashboard",
    display: "standalone",
    icons: [
      { src: "/nobnob-mark.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}

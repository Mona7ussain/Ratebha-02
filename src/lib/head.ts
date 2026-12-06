interface PageHead {
  meta: Array<
    { title: string } | { name: string; content: string } | { property: string; content: string }
  >;
}

// The per-page title and share tags every content route sets.
export function pageHead(title: string, description: string): PageHead {
  return {
    meta: [
      { title: `${title} — رَتّبها` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — رَتّبها` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}

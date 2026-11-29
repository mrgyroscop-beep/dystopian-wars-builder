import { Hono } from "hono";

import { HttpError } from "./http";

const documents = {
  "rules-4-00": {
    filename: "dystopian-wars-rules-4-00.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/pdfs/essentials/DW-Rule-Book-4.00_Full_W.pdf",
  },
  "glossary-4-04-beta": {
    filename: "dystopian-wars-glossary-4-04-beta.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/pdfs/essentials/DW4-Rules-Glossary-v4.04-Beta_W.pdf",
  },
  "rules-4-01": {
    filename: "dystopian-wars-rules-4-01.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/pdfs/essentials/DW-Rule-Book-Web-4.01-Full_W-compressed.pdf",
  },
  "glossary-4-06-beta": {
    filename: "dystopian-wars-glossary-4-06-beta.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/pdfs/essentials/DW4-Rules-Glossary-v4.06-BETA_W.pdf",
  },
  "errata-4-01": {
    filename: "dystopian-wars-errata-4-01.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/pdfs/essentials/DW-Rule-Book-A4-Errata_V4.01_W.pdf",
  },
  "model-count-preview": {
    filename: "dystopian-wars-model-count-preview.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/pdfs/essentials/DW4-Model-Count-Review_LR.pdf",
  },
  "quick-reference": {
    filename: "dystopian-wars-quick-reference.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/pdfs/essentials/Quick-Reference-Guide_W.pdf",
  },
  "orbat-alliance": {
    filename: "dystopian-wars-orbat-alliance.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/factions/orbat/DW-ORBATS_Alliance-4.01_W.pdf",
  },
  "orbat-commonwealth": {
    filename: "dystopian-wars-orbat-commonwealth.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/factions/orbat/DW-ORBATS_Commonwealth-4.01_W.pdf",
  },
  "orbat-crown": {
    filename: "dystopian-wars-orbat-crown.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/factions/orbat/DW-ORBATS_Crown_Full-4.02c_W.pdf",
  },
  "orbat-empire": {
    filename: "dystopian-wars-orbat-empire.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/factions/orbat/DW-ORBATS_Empire_Full-4.01.pdf",
  },
  "orbat-enlightened": {
    filename: "dystopian-wars-orbat-enlightened.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/factions/orbat/DW-ORBATS_Enlightened-v4.01_W_Compressed-further.pdf",
  },
  "orbat-imperium": {
    filename: "dystopian-wars-orbat-imperium.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/factions/orbat/DW-ORBATS_Imperium_V4.01.pdf",
  },
  "orbat-sultanate": {
    filename: "dystopian-wars-orbat-sultanate.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/factions/orbat/DW-ORBATS_Sultanate-4.01_W.pdf",
  },
  "orbat-union": {
    filename: "dystopian-wars-orbat-union.pdf",
    url: "https://www.warcradle.com/assets/warcradleGames/dystopianWars/factions/orbat/DW-ORBATS_Union-v4.01-BETA.pdf",
  },
} as const;

export const referencePdfRoutes = new Hono<{ Bindings: Env }>();

referencePdfRoutes.get("/:documentId", async (context) => {
  const document = resolveReferenceDocument(context.req.param("documentId"));
  if (!document) throw new HttpError(404, "document_not_found", "Document not found.");

  const requestHeaders = new Headers();
  const range = context.req.header("range");
  if (range) requestHeaders.set("Range", range);

  const upstream = await fetch(document.url, { headers: requestHeaders });
  if (!upstream.ok && upstream.status !== 206)
    throw new HttpError(503, "document_unavailable", "Document is temporarily unavailable.");

  const headers = new Headers({
    "Cache-Control": "public, max-age=3600, s-maxage=86400",
    "Content-Disposition": `inline; filename="${document.filename}"`,
    "Content-Security-Policy": "frame-ancestors 'self'",
    "Content-Type": "application/pdf",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
  });
  for (const name of [
    "accept-ranges",
    "content-length",
    "content-range",
    "etag",
    "last-modified",
  ]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }

  return new Response(upstream.body, { headers, status: upstream.status });
});

export function resolveReferenceDocument(documentId: string) {
  return Object.hasOwn(documents, documentId)
    ? documents[documentId as keyof typeof documents]
    : null;
}

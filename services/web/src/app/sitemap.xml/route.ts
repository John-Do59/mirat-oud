import { SITE_URL, getSitemapChunkIds } from "@/lib/seo";

export const revalidate = 3600;

/**
 * Root `/sitemap.xml` Sitemap Index linking to every chunked Next.js sitemap
 * (`/sitemap/0.xml`, `/sitemap/1.xml`, ...) so Google Search Console, crawlers,
 * and SEO tools requesting `/sitemap.xml` receive a valid 200 XML index instead of 404.
 */
export async function GET(): Promise<Response> {
  const chunkIds = getSitemapChunkIds();
  const lastmod = new Date().toISOString();

  const itemsXml = chunkIds
    .map(
      (id) =>
        `  <sitemap>\n    <loc>${SITE_URL}/sitemap/${id}.xml</loc>\n    <lastmod>${lastmod}</lastmod>\n  </sitemap>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${itemsXml}\n</sitemapindex>\n`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}

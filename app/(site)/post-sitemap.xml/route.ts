import { publicSitemapLocs, selectPublicPosts } from "@/lib/cms/publish-window";
import { getCmsSitemapEntries } from "@/lib/cms/sitemap";
import { isProductionBuild } from "@/lib/cms/safe";
import { SITE_URL } from "@/lib/site-config";
import { BLOG_POSTS, getBlogPostPath } from "@/lib/posts";
import { getPublishedBlogEntries } from "@/lib/ranked/entries";

// Scheduled posts are added at datePublished on the next ISR regeneration.
export const revalidate = 3600;

// Mirrors the live site's Rank Math "post-sitemap.xml" (blog posts only).
export async function GET() {
  // Strict reads: a CMS failure throws at runtime so Next keeps serving the
  // previous sitemap. Only the build falls back to the designed post list.
  const { posts, extras } = await readPostSitemapSources().catch((error: unknown) => {
    if (!isProductionBuild()) throw error;
    console.error("[sitemap] build-time fallback to designed post URLs:", error);
    return { posts: selectPublicPosts(BLOG_POSTS), extras: [] };
  });
  const baseline = new Set(BLOG_POSTS.map((post) => getBlogPostPath(post)));
  const extraPaths = new Set(
    extras.map((entry) => entry.path).filter((path) => !baseline.has(path)),
  );
  const visible = selectPublicPosts(
    posts.filter((post) => {
      const path = getBlogPostPath(post);
      return baseline.has(path) || extraPaths.has(path);
    }),
  );
  const locs = publicSitemapLocs(visible, { origin: SITE_URL });
  const urls = visible.map(
    (post, index) => `  <url>
    <loc>${locs[index]}</loc>
    <lastmod>${post.dateModified}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>`
  ).join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml",
    },
  });
}

async function readPostSitemapSources() {
  const posts = await getPublishedBlogEntries();
  const extras = await getCmsSitemapEntries("posts");
  return { posts, extras };
}

import { listCmsBlogEntries } from "@/lib/cms/blog-entries";
import { cmsFallback } from "@/lib/cms/safe";
import { findPublicPost, selectPublicPosts } from "@/lib/cms/publish-window";
import { BLOG_POSTS, type BlogPostEntry } from "@/lib/posts";
import { assignUniqueBlogCovers, DEFAULT_CTA } from "./config";
import type { BlogPostData } from "./types";

export function blogPostDataToEntry(post: BlogPostData): BlogPostEntry {
  const day = post.publishDate.slice(0, 10);
  const [year, month, dayNum] = day.split("-");
  const iso = `${day}T12:00:00+00:00`;
  const ctaIsDefault = post.cta.href === DEFAULT_CTA.href;

  return {
    year,
    month,
    day: dayNum,
    slug: post.slug,
    title: post.title,
    description: post.metaDescription,
    image: post.coverImage,
    imageCaption: post.coverAlt,
    datePublished: iso,
    dateModified: iso,
    section: "Medical Care",
    body: [
      ...(post.intro ? [{ paragraphs: [post.intro] }] : []),
      ...post.sections.map((section) => ({
        heading: section.heading,
        paragraphs: section.paragraphs,
        bullets: section.bullets,
      })),
    ],
    relatedServiceHref: ctaIsDefault ? undefined : post.cta.href,
    relatedServiceLabel: ctaIsDefault ? undefined : post.cta.label,
  };
}

/**
 * Local posts merged with published CMS posts. Throws when the CMS read
 * fails, so a cached page never stores a list that is missing CMS posts.
 */
export async function getPublishedBlogEntries(): Promise<BlogPostEntry[]> {
  const now = new Date();
  const local = BLOG_POSTS;
  // Ranked CMS merge disabled — only hand-written local posts are served.
  const uniqued = assignUniqueBlogCovers(local, {
    reservedSlugs: new Set(local.map((p) => p.slug)),
  });

  const sorted = uniqued.sort(
    (a, b) =>
      new Date(b.datePublished).getTime() - new Date(a.datePublished).getTime(),
  );
  // Filter after cover assignment so a future local post cannot reshuffle covers.
  const visibleLocal = selectPublicPosts(sorted, { now });

  // Published Payload posts are additive. A matching slug replaces the
  // designed entry; drafts and future dates never reach this list.
  const cmsPosts = selectPublicPosts(await listCmsBlogEntries(), { now });
  if (cmsPosts.length === 0) return visibleLocal;

  const bySlug = new Map(visibleLocal.map((post) => [post.slug, post]));
  for (const post of cmsPosts) bySlug.set(post.slug, post);
  return [...bySlug.values()].sort(
    (a, b) =>
      new Date(b.datePublished).getTime() - new Date(a.datePublished).getTime(),
  );
}

/**
 * Page-level reader. On a CMS failure the local posts render as an uncached
 * fallback (see cmsFallback), so the last good cached page is kept.
 */
export async function getPublishedBlogEntriesOrLocal(): Promise<BlogPostEntry[]> {
  try {
    return await getPublishedBlogEntries();
  } catch (error) {
    const now = new Date();
    const local = assignUniqueBlogCovers(BLOG_POSTS, {
      reservedSlugs: new Set(BLOG_POSTS.map((p) => p.slug)),
    }).sort(
      (a, b) =>
        new Date(b.datePublished).getTime() - new Date(a.datePublished).getTime(),
    );
    return cmsFallback(error, selectPublicPosts(local, { now }));
  }
}

export async function findPublishedBlogPost(
  slug: string,
): Promise<BlogPostEntry | undefined> {
  const posts = await getPublishedBlogEntries();
  return findPublicPost(posts, slug);
}

export async function getPublishedBlogEntryParams(): Promise<
  { slug: string }[]
> {
  // Build-time only. A CMS failure here just means fewer prerendered slugs;
  // dynamicParams resolves the rest on first request.
  const posts = await getPublishedBlogEntries().catch(() =>
    selectPublicPosts(BLOG_POSTS, { now: new Date() }),
  );
  return posts.map((post) => ({ slug: post.slug }));
}

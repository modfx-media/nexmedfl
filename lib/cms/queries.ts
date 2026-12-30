import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getPayload } from "payload";

import config from "@payload-config";

import { CMS_CACHE_REVALIDATE_SECONDS, CMS_CACHE_TAG, cmsCollectionTag } from "./cache";
import { isPublicPost } from "./publish-window";
import { readCMS, withCMS } from "./safe";
import { normalizePublicPath, type CmsDoc } from "./types";

export type CmsCollection = "pages" | "posts";

const PUBLISHED_LIST_LIMIT = 500;

// Public reads never touch draftMode(). Drafts are served by /next/draft via lib/cms/drafts.ts.
// Errors propagate out of the cached functions so a failed read is never cached as "no doc".
async function fetchPublishedDocByPath(collection: CmsCollection, path: string): Promise<CmsDoc | null> {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection,
    depth: 1,
    draft: false,
    limit: 1,
    overrideAccess: false,
    pagination: false,
    where: {
      and: [
        { path: { equals: normalizePublicPath(path) } },
        { _status: { equals: "published" } },
      ],
    },
  });
  return (result.docs[0] as CmsDoc | undefined) ?? null;
}

async function fetchPublishedDocs(collection: CmsCollection): Promise<CmsDoc[]> {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection,
    depth: 1,
    draft: false,
    limit: PUBLISHED_LIST_LIMIT,
    overrideAccess: false,
    pagination: false,
    where: {
      _status: { equals: "published" },
    },
  });
  return result.docs as CmsDoc[];
}

function cachedPublishedDocByPath(collection: CmsCollection, path: string) {
  return unstable_cache(
    () => fetchPublishedDocByPath(collection, path),
    ["cms-published-doc", collection, normalizePublicPath(path)],
    {
      tags: [CMS_CACHE_TAG, cmsCollectionTag(collection)],
      revalidate: CMS_CACHE_REVALIDATE_SECONDS,
    },
  )();
}

function cachedPublishedDocs(collection: CmsCollection): Promise<CmsDoc[]> {
  return unstable_cache(
    () => fetchPublishedDocs(collection),
    ["cms-published-docs", collection],
    {
      tags: [CMS_CACHE_TAG, cmsCollectionTag(collection)],
      revalidate: CMS_CACHE_REVALIDATE_SECONDS,
    },
  )();
}

// Publish dates are checked on every read, not baked into the cache, so a
// scheduled post appears at its datePublished without waiting for the cache to expire.
function isLive(collection: CmsCollection, doc: CmsDoc, now: Date): boolean {
  if (doc._status !== "published") return false;
  if (collection === "posts" && !isPublicPost(doc, { now })) return false;
  return true;
}

async function readPublishedByPath(collection: CmsCollection, path: string): Promise<CmsDoc | null> {
  const doc = await cachedPublishedDocByPath(collection, path);
  if (!doc || !isLive(collection, doc, new Date())) return null;
  return doc;
}

export const getPageByPath = cache(async (path: string): Promise<CmsDoc | null> => {
  return withCMS(() => readPublishedByPath("pages", path), null);
});

export const getPostByPath = cache(async (path: string): Promise<CmsDoc | null> => {
  return withCMS(() => readPublishedByPath("posts", path), null);
});

/** Strict post lookup. Throws on a CMS failure; null only when no published post exists. */
export const getPostByPathStrict = cache(async (path: string): Promise<CmsDoc | null> => {
  return readCMS(() => readPublishedByPath("posts", path));
});

/**
 * Strict list read for sitemaps and post lists. Throws on a CMS failure so a
 * partial list is never rendered into a cached page or sitemap.
 */
export const listPublishedCmsDocs = cache(async (collection: CmsCollection): Promise<CmsDoc[]> => {
  const docs = await readCMS(() => cachedPublishedDocs(collection));
  const now = new Date();
  return docs.filter((doc) => isLive(collection, doc, now));
});

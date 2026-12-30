import type { CollectionConfig, GlobalConfig } from "payload";

import { CMS_CACHE_TAG, cmsCollectionTag } from "./cache";

type CollectionHooks = NonNullable<CollectionConfig["hooks"]>;
type GlobalHooks = NonNullable<GlobalConfig["hooks"]>;
type NextCache = typeof import("next/cache");

// next/cache is loaded lazily so payload.config.ts still loads under plain Node
// (cms:import, cms:export and the payload CLI). NEXT_RUNTIME is only set inside
// Next's server bundles, so plain-Node scripts skip revalidation silently.
async function attempt(label: string, action: (cache: NextCache) => void): Promise<void> {
  if (!process.env.NEXT_RUNTIME) return;
  try {
    action(await import("next/cache"));
  } catch (error) {
    console.error(`[cms] revalidation failed (${label}):`, error);
  }
}

function publicPathOf(doc: unknown): string | null {
  const path = (doc as { path?: unknown } | null | undefined)?.path;
  return typeof path === "string" && path ? path : null;
}

const SITEMAP_PATHS = [
  "/sitemap.xml",
  "/sitemap_index.xml",
  "/page-sitemap.xml",
  "/post-sitemap.xml",
  "/sitemap",
];

async function revalidateCollection(collection: string, paths: Array<string | null>): Promise<void> {
  await attempt("cms tag", ({ revalidateTag }) => revalidateTag(CMS_CACHE_TAG, "max"));
  await attempt(`${collection} tag`, ({ revalidateTag }) =>
    revalidateTag(cmsCollectionTag(collection), "max"),
  );
  for (const path of new Set(paths)) {
    if (path) await attempt(`path ${path}`, ({ revalidatePath }) => revalidatePath(path));
  }
  // Sitemaps list CMS paths, so any content change refreshes them too.
  for (const sitemap of SITEMAP_PATHS) {
    await attempt(`path ${sitemap}`, ({ revalidatePath }) => revalidatePath(sitemap));
  }
}


async function revalidateGlobals(): Promise<void> {
  await attempt("cms tag", ({ revalidateTag }) => revalidateTag(CMS_CACHE_TAG, "max"));
  await attempt("layout", ({ revalidatePath }) => revalidatePath("/", "layout"));
}

/**
 * Collections that feed public pages. Pathed collections also revalidate the
 * current and previous public path. Media, authors and categories are read
 * through the cms tag and have no page of their own.
 */
export function cmsCollectionHooks(collection: string, options: { pathed?: boolean } = {}): CollectionHooks {
  const pathed = options.pathed ?? false;
  return {
    afterChange: [
      async ({ doc, previousDoc, context }) => {
        if (!context?.disableRevalidate) {
          await revalidateCollection(collection, pathed ? [publicPathOf(doc), publicPathOf(previousDoc)] : []);
        }
        return doc;
      },
    ],
    afterDelete: [
      async ({ doc, context }) => {
        if (!context?.disableRevalidate) {
          await revalidateCollection(collection, pathed ? [publicPathOf(doc)] : []);
        }
      },
    ],
  };
}

export function cmsGlobalHooks(): GlobalHooks {
  return {
    afterChange: [
      async ({ doc, context }) => {
        if (!context?.disableRevalidate) await revalidateGlobals();
        return doc;
      },
    ],
  };
}

import { draftMode } from "next/headers";
import { cache } from "react";
import { getPayload } from "payload";

import config from "@payload-config";

import { withCMS } from "./safe";
import { normalizePublicPath, type CmsDoc } from "./types";

export type DraftCmsDoc = { kind: "page" | "post"; doc: CmsDoc };

// Mirrors the public routes: /blogs/[slug]/ reads posts, every other path reads pages.
const BLOG_POST_PATH = /^\/blogs\/[^/]+\/$/;

export function cmsKindForPath(path: string): "page" | "post" {
  return BLOG_POST_PATH.test(normalizePublicPath(path)) ? "post" : "page";
}

export function publicPathFromSegments(segments: string[] | undefined): string {
  if (!segments || segments.length === 0) return "/";
  return `/${segments.join("/")}/`;
}

const findDraftCmsDoc = cache(async (path: string): Promise<DraftCmsDoc | null> => {
  const normalized = normalizePublicPath(path);
  const kind = cmsKindForPath(normalized);
  return withCMS(async () => {
    const payload = await getPayload({ config });
    const result = await payload.find({
      collection: kind === "post" ? "posts" : "pages",
      depth: 1,
      draft: true,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: { path: { equals: normalized } },
    });
    const doc = result.docs[0] as CmsDoc | undefined;
    return doc ? { kind, doc } : null;
  }, null);
});

/** Only renders drafts for a visitor whose draft-mode cookie is valid. */
export async function readDraftCmsDoc(path: string): Promise<DraftCmsDoc | null> {
  const { isEnabled } = await draftMode();
  if (!isEnabled) return null;
  return findDraftCmsDoc(path);
}

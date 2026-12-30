import type { BlogPostEntry } from "@/lib/posts";

import { cmsDocToBlogEntry } from "./map-post";
import { listPublishedCmsDocs } from "./queries";

/**
 * Published CMS posts mapped onto the designed blog entry shape.
 * Throws on a CMS failure so callers never cache a list missing CMS posts.
 */
export async function listCmsBlogEntries(): Promise<BlogPostEntry[]> {
  const docs = await listPublishedCmsDocs("posts");
  return docs.flatMap((doc) => {
    const entry = cmsDocToBlogEntry(doc);
    return entry ? [entry] : [];
  });
}

import type { BlogPostEntry } from "@/lib/posts";

import { cmsDocToBlogEntry } from "./map-post";
import { listPublishedCmsDocs } from "./queries";

/** Published CMS posts mapped onto the designed blog entry shape. */
export async function listCmsBlogEntries(): Promise<BlogPostEntry[]> {
  const docs = await listPublishedCmsDocs("posts");
  return docs.flatMap((doc) => {
    const entry = cmsDocToBlogEntry(doc);
    return entry ? [entry] : [];
  });
}

import type { ReactNode } from "react";

import { getPageByPath, getPostByPath } from "@/lib/cms/queries";

import { PublishedPage } from "./PublishedPage";
import { PublishedPost } from "./PublishedPost";

/**
 * Published Payload doc wins. Until then, the designed page renders unchanged.
 * Public reads are cached and published-only. Drafts render from /next/draft.
 */
export async function CMSRoute({
  path,
  kind = "page",
  children,
}: {
  path: string;
  kind?: "page" | "post";
  children: ReactNode;
}) {
  if (kind === "post") {
    const doc = await getPostByPath(path);
    if (!doc) return children;
    return <PublishedPost doc={doc} />;
  }

  const doc = await getPageByPath(path);
  if (!doc) return children;
  return <PublishedPage doc={doc} />;
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PublishedPage } from "@/components/cms/PublishedPage";
import { PublishedPost } from "@/components/cms/PublishedPost";
import { resolveDraftMetadata } from "@/lib/cms/metadata";
import { publicPathFromSegments, readDraftCmsDoc } from "@/lib/cms/drafts";

export const dynamic = "force-dynamic";

type DraftProps = { params: Promise<{ path?: string[] }> };

export async function generateMetadata({ params }: DraftProps): Promise<Metadata> {
  const publicPath = publicPathFromSegments((await params).path);
  const draft = await readDraftCmsDoc(publicPath);
  if (!draft) return { robots: { index: false, follow: false } };
  return resolveDraftMetadata(publicPath, draft);
}

export default async function DraftPreviewPage({ params }: DraftProps) {
  const publicPath = publicPathFromSegments((await params).path);
  const draft = await readDraftCmsDoc(publicPath);
  if (!draft) redirect(`${encodeURI(publicPath)}?cms_draft=off`);
  return draft.kind === "post" ? (
    <PublishedPost doc={draft.doc} />
  ) : (
    <PublishedPage doc={draft.doc} />
  );
}

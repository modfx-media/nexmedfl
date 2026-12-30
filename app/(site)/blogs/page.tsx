import type { Metadata } from "next";
import { CMSRoute } from "@/components/cms/CMSRoute";
import { resolvePageMetadata } from "@/lib/cms/metadata";
import { buildMetadata } from "@/lib/seo";
import { buildGraph } from "@/lib/schema";
import { JsonLd } from "@/components/JsonLd";
import { getStaticPage } from "@/lib/pages";
import { BlogsPageBody } from "@/components/BlogsPageBody";
import { getPublishedBlogEntriesOrLocal } from "@/lib/ranked/entries";

// Scheduled posts appear at datePublished on the next ISR regeneration.
export const revalidate = 3600;

const PAGE = getStaticPage("/blogs/");

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/blogs/", buildMetadata(PAGE));
}

export default async function BlogsPage() {
  const posts = await getPublishedBlogEntriesOrLocal();

  return (
    <CMSRoute path={"/blogs/"}>
    <>
      <JsonLd data={buildGraph(PAGE)} />
      <BlogsPageBody posts={posts} />
    </>
    </CMSRoute>
  );
}

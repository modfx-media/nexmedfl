import type { Metadata } from "next";
import { CMSRoute } from "@/components/cms/CMSRoute";
import { resolvePageMetadata } from "@/lib/cms/metadata";
import { buildMetadata } from "@/lib/seo";
import { buildGraph } from "@/lib/schema";
import { JsonLd } from "@/components/JsonLd";
import { getStaticPage } from "@/lib/pages";
import { LegalPageBody } from "@/components/LegalPageBody";
import { PRIVACY_POLICY } from "@/lib/legal-content";

export const revalidate = 3600;

const PAGE = getStaticPage("/privacy-policy/");

export async function generateMetadata(): Promise<Metadata> {
  return resolvePageMetadata("/privacy-policy/", buildMetadata(PAGE));
}

export default function Page() {
  return (
    <CMSRoute path={"/privacy-policy/"}>
    <>
      <JsonLd data={buildGraph(PAGE)} />
      <LegalPageBody content={PRIVACY_POLICY} />
    </>
    </CMSRoute>
  );
}

export const CMS_CACHE_TAG = "cms";
export const CMS_CACHE_REVALIDATE_SECONDS = 3600;

export function cmsCollectionTag(collection: string): string {
  return `cms-${collection}`;
}

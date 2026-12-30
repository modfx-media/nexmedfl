import type { CollectionConfig } from "payload";
import { cmsCollectionHooks } from "@/lib/cms/hooks";

import { authenticated } from "./shared";

export const Media: CollectionConfig = {
  slug: "media",
  access: {
    create: authenticated,
    delete: authenticated,
    read: () => true,
    update: authenticated,
  },
  admin: {
    useAsTitle: "alt",
  },
  fields: [
    {
      name: "alt",
      type: "text",
    },
  ],
  hooks: cmsCollectionHooks("media"),
  upload: {
    mimeTypes: ["image/*", "application/pdf"],
    staticDir: "media",
  },
};

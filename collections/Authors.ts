import type { CollectionConfig } from "payload";
import { cmsCollectionHooks } from "@/lib/cms/hooks";

import { authenticated, emptyToNull, slugifyFromName } from "./shared";

export const Authors: CollectionConfig = {
  slug: "authors",
  admin: {
    useAsTitle: "name",
    defaultColumns: ["name", "slug", "updatedAt"],
  },
  access: {
    create: authenticated,
    delete: authenticated,
    read: () => true,
    update: authenticated,
  },
  hooks: cmsCollectionHooks("authors"),
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
    },
    {
      name: "slug",
      type: "text",
      unique: true,
      index: true,
      hooks: {
        beforeValidate: [emptyToNull, slugifyFromName],
      },
    },
    {
      name: "bio",
      type: "textarea",
    },
    {
      name: "legacyId",
      type: "text",
      unique: true,
      index: true,
      hooks: {
        beforeValidate: [emptyToNull],
      },
    },
  ],
};

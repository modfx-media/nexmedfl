import type { GlobalConfig } from "payload";
import { cmsGlobalHooks } from "@/lib/cms/hooks";

import { authenticated, globalVersions } from "@/collections/shared";

export const Header: GlobalConfig = {
  slug: "header",
  label: "Header",
  access: {
    read: () => true,
    update: authenticated,
  },
  hooks: cmsGlobalHooks(),
  versions: globalVersions,
  fields: [
    {
      name: "announcement",
      type: "text",
    },
    {
      name: "navItems",
      type: "array",
      fields: [
        { name: "label", type: "text" },
        { name: "href", type: "text" },
      ],
    },
  ],
};

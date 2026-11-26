import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";

import { defs } from "./defs";

export const catalog = defineCatalog(schema, { components: defs, actions: {} });

export type AppCatalog = typeof catalog;
export const COMPONENT_TYPES = Object.keys(defs) as (keyof typeof defs)[];

import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { z } from "zod";

export const catalog = defineCatalog(schema, {
  components: {
    Card: {
      props: z.object({
        title: z.string().max(80),
        description: z.string().max(160).nullable(),
      }),
      description: "A container with a title and optional description. Children render inside.",
    },
    Button: {
      props: z.object({
        label: z.string().max(30),
        variant: z.enum(["primary", "secondary", "outline", "ghost"]).nullable(),
      }),
      description: "A clickable button.",
    },
    Text: {
      props: z.object({
        text: z.string().max(160),
        tone: z.enum(["default", "muted"]).nullable(),
      }),
      description: "A paragraph of text.",
    },
  },
  actions: {},
});

export type AppCatalog = typeof catalog;

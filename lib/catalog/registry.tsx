"use client";

import { defineRegistry } from "@json-render/react";

import * as C from "@/components/specimen/parts/controls";
import * as L from "@/components/specimen/parts/layout";
import { Specimen } from "@/components/specimen/parts/root";

import { catalog } from "./catalog";

export const { registry } = defineRegistry(catalog, {
  components: {
    Specimen: ({ props, children }) => <Specimen {...props}>{children}</Specimen>,
    Stack: ({ props, children }) => <L.Stack {...props}>{children}</L.Stack>,
    Row: ({ props, children }) => <L.Row {...props}>{children}</L.Row>,
    Heading: ({ props }) => <L.Heading {...props} />,
    Text: ({ props }) => <L.Text {...props} />,
    Label: ({ props }) => <L.Label {...props} />,
    Divider: ({ props }) => <L.Divider {...props} />,
    Card: ({ props, children }) => <L.Card {...props}>{children}</L.Card>,
    Button: ({ props, emit }) => <C.Button {...props} onPress={() => emit("press")} />,
    ButtonGroup: ({ props, children }) => <C.ButtonGroup {...props}>{children}</C.ButtonGroup>,
    Badge: ({ props }) => <C.Badge {...props} />,
    Input: ({ props }) => <C.Input {...props} />,
  },
});

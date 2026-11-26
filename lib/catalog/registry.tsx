"use client";

import { defineRegistry } from "@json-render/react";

import { Button } from "@/components/ui/button";

import { catalog } from "./catalog";

const variantMap = {
  primary: "default",
  secondary: "secondary",
  outline: "outline",
  ghost: "ghost",
} as const;

export const { registry } = defineRegistry(catalog, {
  components: {
    Card: ({ props, children }) => (
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-5 text-card-foreground">
        <div>
          <h3 className="font-semibold">{props.title}</h3>
          {props.description && <p className="text-sm text-muted-foreground">{props.description}</p>}
        </div>
        {children}
      </div>
    ),
    Button: ({ props, emit }) => (
      <Button variant={variantMap[props.variant ?? "primary"]} onClick={() => emit("press")}>
        {props.label}
      </Button>
    ),
    Text: ({ props }) => (
      <p className={props.tone === "muted" ? "text-sm text-muted-foreground" : "text-sm"}>{props.text}</p>
    ),
  },
});

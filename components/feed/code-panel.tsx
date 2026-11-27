"use client";

import type { Spec } from "@json-render/core";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { useEffect, useMemo, useState } from "react";

import { specimenToCode } from "@/lib/codegen/specimen-code";

import { CopyButton } from "./copy-button";

let cssCache: Promise<string> | undefined;
const loadCss = () => (cssCache ??= fetch("/api/code/specimen-css").then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))));

/** "Code" view of a specimen: the generated UI SDK component, the shared stylesheet and install command. */
export function CodePanel({ spec, component, styleLabel }: { spec: Spec; component: string; styleLabel: string }) {
  const code = useMemo(() => specimenToCode(spec, { component, styleLabel }), [spec, component, styleLabel]);
  const [css, setCss] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadCss().then((t) => live && setCss(t), () => live && setCss("/* Couldn't load specimen.css — try again. */"));
    return () => {
      live = false;
    };
  }, []);
  const files = [
    { id: "tsx", label: `${code.componentName}.tsx`, text: code.tsx },
    { id: "css", label: "specimen.css", text: css ?? "Loading…" },
    { id: "install", label: "Install", text: `${code.install}\n\n# Then save the two files side by side, e.g. components/specimens/, and render <${code.componentName} />.\n# Needs React 19 + Next.js (next/font). Using Vite? Swap next/font for a <link> to the Google Font.` },
  ];
  return (
    <Tabs defaultValue="tsx" className="code-panel">
      <div className="code-panel-bar">
        <TabsList aria-label="Files" className="code-files">
          {files.map((f) => (
            <TabsTab key={f.id} value={f.id} className="code-file">
              {f.label}
            </TabsTab>
          ))}
        </TabsList>
      </div>
      {files.map((f) => (
        <TabsPanel key={f.id} value={f.id} className="code-view">
          <div className="code-copy">
            <CopyButton label={f.id === "install" ? "Copy command" : "Copy code"} getText={() => (f.id === "install" ? code.install : f.id === "css" ? loadCss() : f.text)} />
          </div>
          <pre>
            <code>{f.text}</code>
          </pre>
        </TabsPanel>
      ))}
    </Tabs>
  );
}

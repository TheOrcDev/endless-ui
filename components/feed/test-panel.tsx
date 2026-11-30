"use client";

import { Button } from "@ui-sdk/react/button";
import { Check, LoaderCircle, TriangleAlert, X } from "lucide-react";

import { summarize } from "@/lib/agent/ui-tests";

import type { UiTestState } from "./use-ui-test";

const ICON = {
  running: <LoaderCircle className="feed-test-spin size-3.5" aria-hidden="true" />,
  pass: <Check className="size-3.5" aria-hidden="true" />,
  fail: <X className="size-3.5" aria-hidden="true" />,
  warn: <TriangleAlert className="size-3.5" aria-hidden="true" />,
} as const;
const STATUS_TEXT = { running: "running", pass: "passed", fail: "failed", warn: "warning" } as const;

/** The live log of a "Test UI" run under a specimen. Kept away from the agent bridge. */
export function TestPanel({ test, onDismiss }: { test: UiTestState; onDismiss: () => void }) {
  const done = test.rows.filter((r) => r.status !== "running") as { status: "pass" | "fail" | "warn" }[];
  const s = summarize(done.map((r) => ({ status: r.status, detail: "" })));
  const summary = [`${s.passed} passed`, s.failed ? `${s.failed} failed` : "", s.warned ? `${s.warned} warning${s.warned === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ");
  return (
    <section className="feed-tests" data-agent-hidden="" aria-label="UI test run">
      <div className="feed-tests-head">
        <span className="feed-tests-title">
          <span aria-hidden="true">✦</span> Agent test run
          <span className="feed-tests-sub"> · UI SDK snapshot → act → undo</span>
        </span>
        {!test.running && (
          <Button className="feed-tests-close" onClick={onDismiss} aria-label="Close test results">
            <X className="size-3.5" aria-hidden="true" />
          </Button>
        )}
      </div>
      <ol className="feed-tests-log" role="log" aria-live="polite">
        {test.rows.map((r) => (
          <li key={r.id} className="feed-test" data-status={r.status}>
            <span className="feed-test-icon" title={STATUS_TEXT[r.status]}>
              {ICON[r.status]}
              <span className="sr-only">{STATUS_TEXT[r.status]}: </span>
            </span>
            <span className="feed-test-title">{r.title}</span>
            {r.detail && <span className="feed-test-detail">{r.detail}</span>}
          </li>
        ))}
        {test.rows.length === 0 && <li className="feed-test" data-status="running">Reading the block with snapshot()…</li>}
      </ol>
      {!test.running && test.rows.length > 0 && (
        <p className="feed-tests-summary" data-failed={s.failed ? "" : undefined}>
          {test.stopped ? "Stopped early · " : ""}
          {summary}
        </p>
      )}
    </section>
  );
}

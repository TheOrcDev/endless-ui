"use client";

import { Component, type ReactNode } from "react";

/** One broken specimen must never take down the feed. */
export class SpecimenBoundary extends Component<{ children: ReactNode; resetKey?: unknown }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(prev: { resetKey?: unknown }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="flex min-h-40 items-center justify-center text-sm text-muted-foreground">
          This specimen couldn&apos;t render.
        </div>
      );
    }
    return this.props.children;
  }
}

"use client";

import { Toast, ToastDescription, ToastRegion, ToastTitle } from "@ui-sdk/react/toast";

/** Page-wide UI SDK toast region for feed actions (e.g. "Prompt copied"). */
export function FeedToasts() {
  return (
    <ToastRegion side="bottom" align="end" className="feed-toasts">
      {() => (
        <Toast className="feed-toast">
          <ToastTitle className="text-sm font-semibold" />
          <ToastDescription className="text-xs text-muted-foreground" />
        </Toast>
      )}
    </ToastRegion>
  );
}

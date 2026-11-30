"use client";

const KEY = "endless-ui:viewer";

/** This tab's private viewer id (sessionStorage), created on first use. */
export function viewerId(): string {
  let id = sessionStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID().replace(/-/g, "");
    sessionStorage.setItem(KEY, id);
  }
  return id;
}

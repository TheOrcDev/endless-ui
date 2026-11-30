"use client";

/** Scroll a tall specimen's own stage (never the page) so the element the AI is using is visible. */
export function revealInStage(target: HTMLElement) {
  const stage = target.closest<HTMLElement>(".specimen-stage");
  if (!stage || stage.scrollHeight <= stage.clientHeight) return;
  const t = target.getBoundingClientRect();
  const st = stage.getBoundingClientRect();
  if (t.top >= st.top && t.bottom <= st.bottom) return;
  const top = stage.scrollTop + (t.top - st.top) - (stage.clientHeight - Math.min(t.height, stage.clientHeight)) / 2;
  stage.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

/** Briefly mark the element the bridge just changed (best effort, by accessible name). */
export function flash(card: HTMLElement | null, label: string | undefined) {
  if (!card || !label) return;
  const want = label.trim().toLowerCase();
  const byAria = [...card.querySelectorAll<HTMLElement>("[aria-label]")].find((e) => e.getAttribute("aria-label")?.trim().toLowerCase() === want);
  const byText = [...card.querySelectorAll<HTMLElement>("label, [data-slot$='label'], [data-slot='tabs-tab'], [data-slot='accordion-trigger'], span")].find(
    (e) => e.textContent?.trim().toLowerCase() === want,
  );
  const target = (byAria ?? byText)?.closest<HTMLElement>(".sp-choice, [data-slot='field'], [data-slot]") ?? byAria ?? byText;
  if (!target) return;
  revealInStage(target);
  target.classList.remove("agent-touch");
  void target.offsetWidth; // restart the animation
  target.classList.add("agent-touch");
  window.setTimeout(() => target.classList.remove("agent-touch"), 1100);
}

"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-6 py-10">
      <h1 className="text-lg font-semibold">The wall failed to load</h1>
      <p className="text-sm text-muted-foreground">
        Something went wrong while connecting to the live feed. You can try again.
        {error.digest ? <span className="mt-2 block font-mono text-xs">Error digest {error.digest}</span> : null}
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="w-fit rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium hover:opacity-80"
      >
        Try again
      </button>
    </main>
  );
}

import { SpecView } from "@/components/specimen/spec-view";
import { fontsDemo } from "@/lib/catalog/fixtures/fonts-demo";
import { tokensDemo } from "@/lib/catalog/fixtures/tokens-demo";

export default function GalleryPage() {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-xl font-semibold">Specimen gallery (hand-written specs)</h1>
      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-medium text-muted-foreground">Tokens only</h2>
        {tokensDemo.map((spec, i) => (
          <SpecView key={i} spec={spec} />
        ))}
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-medium text-muted-foreground">Fonts</h2>
        <SpecView spec={fontsDemo} />
      </section>
    </div>
  );
}

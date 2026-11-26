import { SpecView } from "@/components/specimen/spec-view";
import { componentDemos } from "@/lib/catalog/fixtures/components-demo";
import { fontsDemo } from "@/lib/catalog/fixtures/fonts-demo";
import { FIXTURE_SPECIMENS } from "@/lib/catalog/fixtures/specimens";
import { tokensDemo } from "@/lib/catalog/fixtures/tokens-demo";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

export default function GalleryPage() {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-xl font-semibold">Specimen gallery (hand-written specs)</h1>
      <Section title="Quality gate — hand-written specimens">
        {FIXTURE_SPECIMENS.map((f) => (
          <div key={f.style} className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">
              {f.component} · {f.styleLabel}
            </p>
            <SpecView spec={f.spec} />
          </div>
        ))}
      </Section>
      {Object.entries(componentDemos).map(([name, specs]) => (
        <Section key={name} title={`Components — ${name}`}>
          {specs.map((spec, i) => (
            <SpecView key={i} spec={spec} />
          ))}
        </Section>
      ))}
      <Section title="Tokens only">
        {tokensDemo.map((spec, i) => (
          <SpecView key={i} spec={spec} />
        ))}
      </Section>
      <Section title="Fonts">
        <SpecView spec={fontsDemo} />
      </Section>
    </div>
  );
}

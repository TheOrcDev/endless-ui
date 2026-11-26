import { SpecView } from "@/components/specimen/spec-view";
import { comboDemo, skinsDemo } from "@/lib/catalog/fixtures/skins-demo";

export default function SkinsPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Effect presets</h1>
      {skinsDemo.map((spec, i) => (
        <SpecView key={i} spec={spec} />
      ))}
      <h2 className="mt-6 text-sm font-medium text-muted-foreground">Combinations</h2>
      {comboDemo.map((spec, i) => (
        <SpecView key={`c${i}`} spec={spec} />
      ))}
    </div>
  );
}

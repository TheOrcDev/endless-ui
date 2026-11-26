import { SpecView } from "@/components/specimen/spec-view";
import { skinsDemo } from "@/lib/catalog/fixtures/skins-demo";

export default function SkinsPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Effect presets</h1>
      {skinsDemo.map((spec, i) => (
        <SpecView key={i} spec={spec} />
      ))}
    </div>
  );
}

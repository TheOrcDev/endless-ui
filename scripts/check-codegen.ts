/**
 * Generate the Code-tab component for every hand-written fixture into
 * app/dev/codegen/ (gitignored) exactly as a user would paste it — next to a
 * copy of specimen.css — so `tsc` and the /dev/codegen page prove the
 * exported code compiles and renders.   pnpm tsx scripts/check-codegen.ts
 */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

async function main() {
  const { FIXTURE_SPECIMENS } = await import("../lib/catalog/fixtures/specimens");
  const { specimenToCode } = await import("../lib/codegen/specimen-code");
  const { applyUiRules } = await import("../lib/ui-rules/rules");
  const dir = join(process.cwd(), "app/dev/codegen");
  const gen = join(dir, "generated");
  mkdirSync(gen, { recursive: true });
  copyFileSync(join(process.cwd(), "app/specimen.css"), join(gen, "specimen.css"));
  const names: { name: string; file: string; style: string }[] = [];
  for (const f of FIXTURE_SPECIMENS) {
    // Published specs pass through the UI rules first, so export what viewers actually get.
    const code = specimenToCode(applyUiRules(f.spec).spec, { component: f.component, styleLabel: f.styleLabel });
    const file = `${code.componentName}.tsx`;
    writeFileSync(join(gen, file), code.tsx);
    names.push({ name: code.componentName, file, style: f.style });
  }
  writeFileSync(
    join(dir, "page.tsx"),
    `${names.map((n) => `import { ${n.name} } from "./generated/${n.file.replace(/\.tsx$/, "")}";`).join("\n")}

export default function CodegenCheck() {
  return (
    <div className="flex flex-col gap-6">
${names.map((n) => `      <div data-style="${n.style}"><${n.name} /></div>`).join("\n")}
    </div>
  );
}
`,
  );
  console.log(`generated ${names.length} components into app/dev/codegen/generated`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

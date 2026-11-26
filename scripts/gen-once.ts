/** Generate one specimen end to end and print the result. `pnpm gen:once` */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const { generateBlock } = await import("../lib/generator/generate-block");
  const result = await generateBlock();
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== "done") process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

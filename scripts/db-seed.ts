import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const { getDb, schema } = await import("../lib/db/client");
  await getDb().insert(schema.generator).values({ id: 1 }).onConflictDoNothing();
  console.log("generator row ensured");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

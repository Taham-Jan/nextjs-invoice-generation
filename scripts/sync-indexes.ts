/* eslint-disable no-console */
import { loadEnvConfig } from "@next/env";

async function main() {
  loadEnvConfig(process.cwd());

  const { default: connectDB } = await import("../lib/db/connection");
  const { default: mongoose } = await import("mongoose");
  const models = await import("../lib/db/models");

  await connectDB();

  for (const [name, model] of Object.entries(models)) {
    if (!model || typeof (model as { syncIndexes?: unknown }).syncIndexes !== "function") {
      continue;
    }
    await (model as { syncIndexes: () => Promise<unknown> }).syncIndexes();
    console.log(`✓ Synced indexes for ${name}`);
  }

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((error) => {
  console.error("Index sync failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

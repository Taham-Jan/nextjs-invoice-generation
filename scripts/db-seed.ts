/* eslint-disable no-console */
import { loadEnvConfig } from "@next/env";

async function main() {
  loadEnvConfig(process.cwd());

  const { default: connectDB } = await import("../lib/db/connection");
  const { seedPlatformDefaults, seedSuperAdmin } = await import(
    "../lib/services/seed-service"
  );
  const { closeRedisConnections } = await import("../lib/redis/client");
  const { default: mongoose } = await import("mongoose");

  await connectDB();
  console.log("→ Seeding platform defaults…");
  await seedPlatformDefaults();
  console.log("✓ Platform settings, form, and template are ready.");

  console.log("→ Seeding Super Admin…");
  const result = await seedSuperAdmin();
  if (result.created) {
    console.log(`✓ Super Admin created: ${result.email}`);
  } else {
    console.log(`• ${result.email}: ${result.skippedReason}`);
  }

  await closeRedisConnections();
  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((error) => {
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

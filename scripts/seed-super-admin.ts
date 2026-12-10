/* eslint-disable no-console */
import { loadEnvConfig } from "@next/env";

async function main() {
  loadEnvConfig(process.cwd());

  const { default: connectDB } = await import("../lib/db/connection");
  const { seedSuperAdmin } = await import("../lib/services/seed-service");
  const { closeRedisConnections } = await import("../lib/redis/client");
  const { default: mongoose } = await import("mongoose");

  await connectDB();
  const result = await seedSuperAdmin();

  if (result.created) {
    console.log(`✓ Super Admin created: ${result.email}`);
  } else {
    console.log(`• ${result.email}: ${result.skippedReason}`);
  }

  await closeRedisConnections();
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error("Super Admin seed failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

/* eslint-disable no-console */
import { loadEnvConfig } from "@next/env";

/**
 * DESTRUCTIVE: drops the configured MongoDB database.
 *
 * Guards:
 *  - Refuses to run when NODE_ENV=production.
 *  - Requires CONFIRM_DB_RESET=yes so it can never run by accident.
 */
async function main() {
  loadEnvConfig(process.cwd());

  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to reset the database while NODE_ENV=production");
  }
  if (process.env.CONFIRM_DB_RESET !== "yes") {
    throw new Error(
      "Refusing to reset. Set CONFIRM_DB_RESET=yes explicitly to confirm this destructive action."
    );
  }

  const { default: connectDB } = await import("../lib/db/connection");
  const { default: mongoose } = await import("mongoose");

  await connectDB();
  const databaseName = mongoose.connection.db?.databaseName;
  if (!databaseName) throw new Error("No active database connection");

  await mongoose.connection.db?.dropDatabase();
  console.log(`✓ Dropped database "${databaseName}".`);

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error("Database reset failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

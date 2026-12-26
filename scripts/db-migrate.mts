/** `npm run db:migrate`: applies db/migrations to the database in DATABASE_URL. */
import pg from "pg";
import { migrate } from "../lib/server/migrate.ts";

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error("DATABASE_URL isn't set (put it in .env.local; see .example.env)");
  process.exit(1);
}
const client = new pg.Client({ connectionString: url });
try {
  await client.connect();
  const ran = await migrate(client);
  process.stdout.write(ran.length ? `Applied: ${ran.join(", ")}\n` : "Nothing to apply\n");
} catch (e) {
  console.error(`Migration failed: ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}

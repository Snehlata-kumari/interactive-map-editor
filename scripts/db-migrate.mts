/**
 * `npm run db:migrate`: applies db/migrations to the database in DATABASE_URL.
 * `npm run db:status`: only says what it has and lacks; changes nothing.
 */
import pg from "pg";
import { migrate, migrationStatus, target } from "../lib/server/migrate.ts";

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error("DATABASE_URL isn't set (put it in .env.local; see .example.env)");
  process.exit(1);
}
const onlyStatus = process.argv[2] === "status";
const say = (line: string) => process.stdout.write(`${line}\n`);
say(`Database: ${target(url)}`);
const client = new pg.Client({ connectionString: url });
try {
  await client.connect();
  if (onlyStatus) {
    const { applied, pending, unknown } = await migrationStatus(client);
    say(`Applied: ${applied.length}`);
    say(pending.length ? `Pending: ${pending.join(", ")}` : "Pending: none");
    if (unknown.length) say(`Newer than this code (pull the latest): ${unknown.join(", ")}`);
  } else {
    const ran = await migrate(client);
    say(ran.length ? `Applied: ${ran.join(", ")}` : "Nothing to apply");
  }
} catch (e) {
  console.error(`${onlyStatus ? "Status check" : "Migration"} failed: ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}

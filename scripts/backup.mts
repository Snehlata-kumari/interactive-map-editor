/** `npm run backup -- <folder>` / `npm run restore -- <folder>` (docs/deploy.md). */
import path from "node:path";
import pg from "pg";
import { backup, restore } from "../lib/server/backup.ts";

const [what, given] = process.argv.slice(2);
const url = process.env.DATABASE_URL?.trim();
if (!url || !given || (what !== "backup" && what !== "restore")) {
  console.error(url ? `Give a folder: npm run ${what === "restore" ? "restore" : "backup"} -- <folder>` : "DATABASE_URL isn't set (put it in .env.local; see .example.env)");
  process.exit(1);
}
const client = new pg.Client({ connectionString: url });
try {
  await client.connect();
  const done = await (what === "backup" ? backup : restore)(client, path.resolve(given));
  process.stdout.write(`${what === "backup" ? "Backed up" : "Restored"} ${done.rows} rows and ${done.files} files\n`);
} catch (e) {
  console.error(`The ${what} failed: ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}

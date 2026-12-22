/** Writes the client kit's generated files: npm run kit:build */
import fs from "node:fs";
import path from "node:path";
import { kitFiles } from "./kit-files.mts";

for (const [file, content] of kitFiles()) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  console.log(`✔ ${path.relative(process.cwd(), file)}`);
}

// Lets `node --test` load the project's own TypeScript: see tests/loader.mjs.
import { register } from "node:module";
register("./loader.mjs", import.meta.url);

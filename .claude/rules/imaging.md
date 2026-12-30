---
paths:
  - "scripts/**"
  - "lib/{trace,warp,auto-align,affine,generate,gis-import,run-script}.ts"
---

# Image processing and reference placement

- `lib/` — geometry, `affine`/`warp`/`auto-align` (placement), `trace` (wand /
  auto-detect, browser), `svg-export`, `contentful` + `sheet` (server-only).
- `scripts/*.mjs` — Node image-processing generators (plots, areas, lines,
  amenities, GIS facility import), shared placement fine-tuning in
  `scripts/lib/placement.mjs`. The four `*-from-reference` generators take
  `--scene-file in.json --out out.json` (used by `/api/generate`) or a scene id
  with `--preview`; `import-facilities.mjs` takes its own file arguments (README).

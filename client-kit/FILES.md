# File names

```
<Unit ID or type>-<what>[-<number or room>].<ext>
```

| What | Example | Formats |
|---|---|---|
| `plan` | `C1-401-plan.jpg` | jpg, png, webp, pdf |
| `photo` | `C1-401-photo-1.jpg`, `2br-photo-2.jpg` | jpg, png, webp |
| `tour` | `2br-tour-living-room.jpg` | jpg, webp (360°, twice as wide as high) |
| `cutsheet` | `C1-401-cutsheet.pdf` | pdf |
| `video` | `penthouse-video.mp4` | mp4 |
| `model` | `villa-4br-model.glb` | glb |

- **A Unit ID** puts the file on that unit. **A type** (`studio`, `2br`, `villa-4br`,
  `type-3`: the codes of your project's options) puts it on every unit of that type.
  Most projects need only one plan per type.
- `photo` and `tour` always end in a number or a room, because a unit can have several.
- Folders are up to you: only the file name counts.
- Project files (masterplan, building and floor images, brochure, logo) go in a
  folder named `project/`, with any clear name.

**Sizes (advice, nothing is refused for its size):** plans at least 2400 px wide, photos 1920 px, 360° photos 4096 × 2048 px or
more. Smaller files load faster for visitors.

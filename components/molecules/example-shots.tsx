import Image from "next/image";

const SHOTS = [
  { src: "/dubai-marina/photos/aerial.jpg", title: "Towers and marina" },
  { src: "/palm-jumeirah/palm-jumeirah-view.jpg", title: "Villa community" },
  { src: "/uae/uae-satellite.jpg", title: "Region map" },
];

/** Examples of pictures a map can be made from. */
export function ExampleShots() {
  return (
    <ul className="grid w-full grid-cols-3 gap-3">
      {SHOTS.map((s) => (
        <li key={s.src} className="space-y-1">
          <span className="relative block aspect-4/3 overflow-hidden rounded-md">
            <Image src={s.src} alt="" fill sizes="200px" className="object-cover" />
          </span>
          <span className="block text-ink-48">{s.title}</span>
        </li>
      ))}
    </ul>
  );
}

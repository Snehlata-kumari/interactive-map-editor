import { ErrorAction, ErrorState } from "@/components/molecules/error-state";

/** An address that leads nowhere (a scene that was renamed or removed, a mistyped link). */
export default function NotFound() {
  return (
    <div className="apple-ui fixed inset-0 flex items-center justify-center bg-canvas p-4">
      <ErrorState title="That page doesn't exist" message="The address may be mistyped, or the scene may have been renamed or removed.">
        <ErrorAction href="/">Back to the map</ErrorAction>
      </ErrorState>
    </div>
  );
}

import { ContentShare, LocalVideo, RemoteVideo, useLocalVideo } from "@meeting-sdk";
import type { StageTile } from "./stageTiles";

export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function Avatar({ name }: { name: string }): JSX.Element {
  return (
    <div className="tile-avatar" data-testid="tile-avatar" aria-hidden="true">
      <span>{initialsOf(name) || "?"}</span>
    </div>
  );
}

/** Picks the right media element for a tile; shows an avatar when there is no video. */
export function TileMedia({ tile }: { tile: StageTile }): JSX.Element {
  const { isVideoEnabled } = useLocalVideo();
  if (tile.kind === "content") return <ContentShare />;
  if (tile.kind === "local") return isVideoEnabled ? <LocalVideo /> : <Avatar name={tile.name} />;
  return tile.tileId !== null ? <RemoteVideo tileId={tile.tileId} /> : <Avatar name={tile.name} />;
}

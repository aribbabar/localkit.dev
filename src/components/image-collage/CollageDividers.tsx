import type { PointerEvent } from "react";
import type { CollageLayout } from "../../lib/image-collage";
export type DragHandle =
  | {
      type: "vertical";
      row: number;
      column: number;
      startClientX: number;
      baseLayout: CollageLayout;
    }
  | {
      type: "horizontal";
      row: number;
      startClientY: number;
      baseLayout: CollageLayout;
    };

const MIN_TILE_SIZE = 48;
export function cloneLayout(layout: CollageLayout): CollageLayout {
  return {
    ...layout,
    rows: layout.rows.map((row) => [...row]),
    tiles: layout.tiles.map((tile) => ({ ...tile })),
  };
}

export function renderVerticalHandles(
  layout: CollageLayout,
  onPointerDown: (e: PointerEvent<HTMLButtonElement>, drag: DragHandle) => void,
) {
  const rows = groupTilesByRow(layout);

  return rows.flatMap((rowTiles) =>
    rowTiles.slice(0, -1).map((tile) => (
      <button
        key={`v-${tile.row}-${tile.column}`}
        type="button"
        className="absolute z-10 -translate-x-1/2 cursor-col-resize rounded-full bg-white/70 opacity-0 shadow-lg ring-1 ring-black/15 transition-opacity hover:opacity-100 focus:opacity-100 focus:outline-none"
        style={{
          left: `${((tile.x + tile.width) / layout.width) * 100}%`,
          top: `${(tile.y / layout.height) * 100}%`,
          width: 10,
          height: `${(tile.height / layout.height) * 100}%`,
        }}
        aria-label="Resize column"
        onPointerDown={(e) =>
          onPointerDown(e, {
            type: "vertical",
            row: tile.row,
            column: tile.column,
            startClientX: e.clientX,
            baseLayout: cloneLayout(layout),
          })
        }
      />
    )),
  );
}

export function renderHorizontalHandles(
  layout: CollageLayout,
  onPointerDown: (e: PointerEvent<HTMLButtonElement>, drag: DragHandle) => void,
) {
  const rows = groupTilesByRow(layout);

  return rows.slice(0, -1).map((rowTiles) => {
    const firstTile = rowTiles[0];
    return (
      <button
        key={`h-${firstTile.row}`}
        type="button"
        className="absolute left-0 z-10 -translate-y-1/2 cursor-row-resize rounded-full bg-white/70 opacity-0 shadow-lg ring-1 ring-black/15 transition-opacity hover:opacity-100 focus:opacity-100 focus:outline-none"
        style={{
          top: `${((firstTile.y + firstTile.height) / layout.height) * 100}%`,
          width: "100%",
          height: 10,
        }}
        aria-label="Resize row"
        onPointerDown={(e) =>
          onPointerDown(e, {
            type: "horizontal",
            row: firstTile.row,
            startClientY: e.clientY,
            baseLayout: cloneLayout(layout),
          })
        }
      />
    );
  });
}

export function resizeVerticalDivider(
  layout: CollageLayout,
  row: number,
  column: number,
  delta: number,
) {
  const nextLayout = cloneLayout(layout);
  const left = nextLayout.tiles.find(
    (tile) => tile.row === row && tile.column === column,
  );
  const right = nextLayout.tiles.find(
    (tile) => tile.row === row && tile.column === column + 1,
  );

  if (!left || !right) return nextLayout;

  const minDelta = MIN_TILE_SIZE - left.width;
  const maxDelta = right.width - MIN_TILE_SIZE;
  const safeDelta = Math.min(maxDelta, Math.max(minDelta, delta));
  left.width += safeDelta;
  right.x += safeDelta;
  right.width -= safeDelta;

  return nextLayout;
}

export function resizeHorizontalDivider(
  layout: CollageLayout,
  row: number,
  delta: number,
) {
  const nextLayout = cloneLayout(layout);
  const topTiles = nextLayout.tiles.filter((tile) => tile.row === row);
  const bottomTiles = nextLayout.tiles.filter((tile) => tile.row === row + 1);
  if (!topTiles.length || !bottomTiles.length) return nextLayout;

  const topHeight = topTiles[0].height;
  const bottomHeight = bottomTiles[0].height;
  const minDelta = MIN_TILE_SIZE - topHeight;
  const maxDelta = bottomHeight - MIN_TILE_SIZE;
  const safeDelta = Math.min(maxDelta, Math.max(minDelta, delta));

  topTiles.forEach((tile) => {
    tile.height += safeDelta;
  });
  bottomTiles.forEach((tile) => {
    tile.y += safeDelta;
    tile.height -= safeDelta;
  });

  return nextLayout;
}

function groupTilesByRow(layout: CollageLayout) {
  const rows = new Map<number, CollageLayout["tiles"]>();

  layout.tiles.forEach((tile) => {
    const row = rows.get(tile.row) ?? [];
    row.push(tile);
    rows.set(tile.row, row);
  });

  return [...rows.values()].map((row) =>
    row.sort((a, b) => a.column - b.column),
  );
}

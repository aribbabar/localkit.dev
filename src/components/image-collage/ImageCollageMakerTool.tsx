import { EmptyState } from "../ui/EmptyState";
import { useCollageHistory } from "./useCollageHistory";
import { IconButton } from "../ui/IconButton";
import { RangeField } from "../ui/RangeField";
import SegmentedControl from "../ui/SegmentedControl";
import { PatternPicker } from "./CollageControls";
import { errorMessage } from "../../lib/errors";
import { useCollagePhotos, type CollagePhoto } from "./useCollagePhotos";
import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowClockwise";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowCounterClockwise";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { MagnifyingGlassMinusIcon } from "@phosphor-icons/react/dist/ssr/MagnifyingGlassMinus";
import { MagnifyingGlassPlusIcon } from "@phosphor-icons/react/dist/ssr/MagnifyingGlassPlus";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import { ShuffleIcon } from "@phosphor-icons/react/dist/ssr/Shuffle";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import shared from "../ui/Shared.module.css";
import { useFileDrop } from "../../hooks/useFileDrop";
import {
  type DragHandle,
  cloneLayout,
  renderVerticalHandles,
  renderHorizontalHandles,
  resizeVerticalDivider,
  resizeHorizontalDivider,
} from "./CollageDividers";
import { renderCollage } from "./exportCollage";
import { formatSize, downloadBlob } from "../../lib/files";
import { useToolError } from "../../hooks/useToolError";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import {
  createCollageLayout,
  type CollagePattern,
  type CollageLayout,
  type CollageRatioPreset,
} from "../../lib/image-collage";
import {
  DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES,
  MAX_IMAGE_COLLAGE_VIEWER_ZOOM,
  MIN_IMAGE_COLLAGE_VIEWER_ZOOM,
  loadImageCollageMakerPreferences,
  saveImageCollageMakerPreferences,
  type ImageCollageFitMode,
  type ImageCollageOutputFormat,
} from "./preferences";
import { useCollageViewport, ZOOM_STEP } from "./useCollageViewport";
import styles from "./ImageCollageMakerTool.module.css";

const ACCEPTED_INPUTS = "image/png,image/jpeg,image/webp,image/gif,image/bmp";
const backgroundOptions = ["#ffffff", "#111827", "#f4e8da", "#c4b5fd"];

const ratioOptions: Array<{ value: CollageRatioPreset; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "square", label: "1:1" },
  { value: "portrait", label: "4:5" },
  { value: "landscape", label: "16:9" },
  { value: "photo", label: "3:2" },
];

function formatDimensions(width: number, height: number) {
  return `${Math.round(width)} × ${Math.round(height)} px`;
}

export default function ImageCollageMakerTool() {
  const { reportError, errorNotice } = useToolError();

  const savedPreferences = DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES;
  const [pattern, setPattern] = useState<CollagePattern>("auto");
  const { photos, isLoadingFiles, addFiles, clearPhotos, removePhoto } =
    useCollagePhotos(reportError);
  const [layout, setLayout] = useState<CollageLayout | null>(null);
  const [ratioPreset, setRatioPreset] = useState<CollageRatioPreset>(
    savedPreferences.ratioPreset,
  );
  const [fitMode, setFitMode] = useState<ImageCollageFitMode>(
    savedPreferences.fitMode,
  );
  const [gap, setGap] = useState(savedPreferences.gap);
  const [cornerRadius, setCornerRadius] = useState(
    savedPreferences.cornerRadius,
  );
  const [backgroundColor, setBackgroundColor] = useState(
    savedPreferences.backgroundColor,
  );
  const [outputFormat, setOutputFormat] = useState<ImageCollageOutputFormat>(
    savedPreferences.outputFormat,
  );
  const [quality, setQuality] = useState(savedPreferences.quality);
  const [viewerZoom, setViewerZoom] = useState(savedPreferences.viewerZoom);

  const [isExporting, setIsExporting] = useState(false);
  const [activeDrag, setActiveDrag] = useState<DragHandle | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const layoutRef = useRef(layout);
  useLayoutEffect(() => {
    layoutRef.current = layout;
  }, [layout]);
  const photoById = useMemo(
    () => new Map(photos.map((photo) => [photo.id, photo])),
    [photos],
  );

  const {
    previewViewportRef,
    previewTransform,
    previewBaseSize,
    isPanning,
    resetView,
    adjustViewerZoom,
    handlePreviewPanStart,
    handlePreviewPanMove,
    stopPreviewPan,
  } = useCollageViewport(layout, viewerZoom, setViewerZoom, !!activeDrag);
  const { canUndo, canRedo, pushHistory, undo, redo, clearHistory } =
    useCollageHistory(layout, setLayout);
  const preferencesReady = useRestorePreferences(
    loadImageCollageMakerPreferences,
    (value) => {
      setRatioPreset(value.ratioPreset);
      setFitMode(value.fitMode);
      setGap(value.gap);
      setCornerRadius(value.cornerRadius);
      setBackgroundColor(value.backgroundColor);
      setOutputFormat(value.outputFormat);
      setQuality(value.quality);
      setViewerZoom(value.viewerZoom);
    },
  );
  useEffect(() => {
    if (!preferencesReady) return;
    saveImageCollageMakerPreferences({
      ratioPreset,
      fitMode,
      gap,
      cornerRadius,
      backgroundColor,
      outputFormat,
      quality,
      viewerZoom,
    });
  }, [
    preferencesReady,
    ratioPreset,
    fitMode,
    gap,
    cornerRadius,
    backgroundColor,
    outputFormat,
    quality,
    viewerZoom,
  ]);

  useEffect(() => {
    if (!photos.length) {
      setLayout(null);
      clearHistory();
      return;
    }

    // Keep shuffled photos in position when the layout or file list changes.
    const remaining = new Map(photoById);
    const ordered: CollagePhoto[] = [];
    for (const { imageId } of layoutRef.current?.tiles ?? []) {
      const photo = remaining.get(imageId);
      if (photo) ordered.push(photo);
      remaining.delete(imageId);
    }
    ordered.push(...remaining.values());
    const nextLayout = createCollageLayout(ordered, {
      ratioPreset,
      gap,
      pattern,
    });
    setLayout(nextLayout);
    clearHistory();
  }, [photos, photoById, ratioPreset, gap, pattern, clearHistory]);

  const {
    isDragging,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileInputChange,
  } = useFileDrop(addFiles, isLoadingFiles || isExporting);

  function shuffle() {
    if (!layout || layout.tiles.length < 2) return;
    const next = cloneLayout(layout);
    for (let i = next.tiles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * i);
      [next.tiles[i].imageId, next.tiles[j].imageId] = [
        next.tiles[j].imageId,
        next.tiles[i].imageId,
      ];
    }
    pushHistory(layout);
    setLayout(next);
  }

  function resetOptions() {
    setPattern("auto");
    resetView();
    if (layout) {
      pushHistory(layout);
      setLayout(
        createCollageLayout(photos, DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES),
      );
    }
    const defaults = DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES;
    setRatioPreset(defaults.ratioPreset);
    setFitMode(defaults.fitMode);
    setGap(defaults.gap);
    setCornerRadius(defaults.cornerRadius);
    setBackgroundColor(defaults.backgroundColor);
    setOutputFormat(defaults.outputFormat);
    setQuality(defaults.quality);
    setViewerZoom(defaults.viewerZoom);
  }

  function startHandleDrag(
    e: PointerEvent<HTMLButtonElement>,
    drag: DragHandle,
  ) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveDrag(drag);
  }

  useEffect(() => {
    if (!activeDrag || !previewRef.current) return;

    const drag = activeDrag;

    function handlePointerMove(e: globalThis.PointerEvent) {
      const preview = previewRef.current;
      if (!preview) return;

      const rect = preview.getBoundingClientRect();
      const scaleX = drag.baseLayout.width / rect.width;
      const scaleY = drag.baseLayout.height / rect.height;

      if (drag.type === "vertical") {
        const delta = (e.clientX - drag.startClientX) * scaleX;
        setLayout(
          resizeVerticalDivider(drag.baseLayout, drag.row, drag.column, delta),
        );
        return;
      }

      const delta = (e.clientY - drag.startClientY) * scaleY;
      setLayout(resizeHorizontalDivider(drag.baseLayout, drag.row, delta));
    }

    function handlePointerUp() {
      const current = layoutRef.current;
      if (
        current &&
        JSON.stringify(current.tiles) !== JSON.stringify(drag.baseLayout.tiles)
      ) {
        pushHistory(drag.baseLayout);
      }
      setActiveDrag(null);
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [activeDrag, pushHistory]);

  async function exportCollage() {
    if (!layout || isExporting) return;

    setIsExporting(true);
    try {
      const blob = await renderCollage(layout, photoById, {
        fitMode,
        cornerRadius,
        backgroundColor,
        quality,
        outputFormat,
      });
      downloadBlob(
        blob,
        `localkit-collage.${outputFormat === "jpeg" ? "jpg" : outputFormat}`,
      );
    } catch (err: unknown) {
      reportError(`Export error: ${errorMessage(err)}`);
    } finally {
      setIsExporting(false);
    }
  }

  const orderedPhotos =
    layout?.tiles.flatMap((tile) => photoById.get(tile.imageId) ?? []) ?? [];
  const ratios = (
    <SegmentedControl
      variant="equal"
      label="Output ratio"
      value={ratioPreset}
      options={ratioOptions}
      onChange={(value) => setRatioPreset(value as CollageRatioPreset)}
    />
  );
  const patterns = <PatternPicker value={pattern} onChange={setPattern} />;
  const upload = (
    <input
      type="file"
      multiple
      accept={ACCEPTED_INPUTS}
      aria-label="Add images"
      disabled={isLoadingFiles || isExporting}
      className={shared.fileInput}
      onChange={handleFileInputChange}
    />
  );
  return (
    <div
      className={styles.tool}
      data-dragging={isDragging}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {errorNotice}
      {!layout ? (
        <div className={styles.start}>
          <label
            className={`${shared.dropZone} ${shared.dragIdle} ${styles.drop}`}
          >
            {upload}
            <EmptyState>
              {isLoadingFiles ? "Reading images…" : "Drop images here"}
            </EmptyState>
            <span className={styles.primary}>Browse files</span>
          </label>
          <div className={styles.startHeader}>
            <h2>Layout</h2>
            {ratios}
          </div>
          {patterns}
        </div>
      ) : (
        <div className={styles.editor} data-collage-editor>
          <div className={styles.toolbar}>
            <div className={styles.actions}>
              <IconButton label="Undo" disabled={!canUndo} onClick={undo}>
                <ArrowCounterClockwiseIcon
                  aria-hidden="true"
                  className={shared.icon}
                />
              </IconButton>
              <IconButton label="Redo" disabled={!canRedo} onClick={redo}>
                <ArrowClockwiseIcon
                  aria-hidden="true"
                  className={shared.icon}
                />
              </IconButton>

              <IconButton
                label="Shuffle photos"
                disabled={photos.length < 2}
                onClick={shuffle}
              >
                <ShuffleIcon aria-hidden="true" className={shared.icon} />
              </IconButton>
            </div>
            <div className={styles.ratios}>{ratios}</div>
            <div className={styles.actions}>
              <select
                aria-label="Export format"
                className={styles.format}
                value={outputFormat}
                onChange={(e) =>
                  setOutputFormat(e.target.value as ImageCollageOutputFormat)
                }
              >
                <option value="png">PNG</option>
                <option value="jpeg">JPG</option>
                <option value="webp">WebP</option>
              </select>
              <button
                type="button"
                aria-label={isExporting ? "Saving…" : "Download Collage"}
                onClick={exportCollage}
                disabled={isExporting || isLoadingFiles}
                className={styles.primary}
              >
                <DownloadSimpleIcon
                  aria-hidden="true"
                  className={shared.icon}
                />
                {isExporting ? "Saving…" : "Download"}
              </button>
            </div>
          </div>
          <div className={styles.canvas}>
            <div
              ref={previewViewportRef}
              className={styles.viewport}
              data-panning={isPanning}
              data-zoomed={viewerZoom > 100}
              aria-label="Collage preview"
              role="region"
              onPointerDown={handlePreviewPanStart}
              onPointerMove={handlePreviewPanMove}
              onPointerUp={stopPreviewPan}
              onPointerCancel={stopPreviewPan}
            >
              {previewBaseSize.width > 0 && (
                <div
                  className={styles.previewStage}
                  style={{
                    width: `${previewBaseSize.width * previewTransform.scale}px`,
                    height: `${previewBaseSize.height * previewTransform.scale}px`,
                    transform: `translate3d(${previewTransform.offsetX}px, ${previewTransform.offsetY}px, 0)`,
                  }}
                >
                  <div
                    ref={previewRef}
                    className={styles.stage}
                    style={{ backgroundColor, imageRendering: "auto" }}
                  >
                    {layout.tiles.map((tile) => {
                      const photo = photoById.get(tile.imageId);
                      if (!photo) return null;

                      return (
                        <div
                          key={photo.id}
                          className={styles.cell}
                          style={{
                            left: `${(tile.x / layout.width) * 100}%`,
                            top: `${(tile.y / layout.height) * 100}%`,
                            width: `${(tile.width / layout.width) * 100}%`,
                            height: `${(tile.height / layout.height) * 100}%`,
                            borderRadius:
                              (cornerRadius *
                                previewBaseSize.width *
                                previewTransform.scale) /
                              layout.width,
                            backgroundColor,
                          }}
                        >
                          <img
                            src={photo.url}
                            alt=""
                            className={styles.photo}
                            style={{ objectFit: fitMode }}
                            draggable={false}
                          />
                        </div>
                      );
                    })}

                    {renderVerticalHandles(layout, startHandleDrag)}
                    {renderHorizontalHandles(layout, startHandleDrag)}
                  </div>
                </div>
              )}
            </div>

            <div className={styles.status}>
              <span>{formatDimensions(layout.width, layout.height)}</span>
              <div className={styles.actions}>
                <IconButton
                  label="Zoom out"
                  disabled={viewerZoom <= MIN_IMAGE_COLLAGE_VIEWER_ZOOM}
                  onClick={() => adjustViewerZoom(-ZOOM_STEP)}
                >
                  <MagnifyingGlassMinusIcon
                    aria-hidden="true"
                    className={shared.icon}
                  />
                </IconButton>
                <button
                  type="button"
                  onClick={resetView}
                  className={styles.option}
                  title="Reset view"
                >
                  {viewerZoom}%
                </button>
                <IconButton
                  label="Zoom in"
                  disabled={viewerZoom >= MAX_IMAGE_COLLAGE_VIEWER_ZOOM}
                  onClick={() => adjustViewerZoom(ZOOM_STEP)}
                >
                  <MagnifyingGlassPlusIcon
                    aria-hidden="true"
                    className={shared.icon}
                  />
                </IconButton>
              </div>
            </div>
          </div>
          <div className={styles.sidebar}>
            <div className={styles.line}>
              <h2>
                Photos <span>{photos.length}</span>
              </h2>
              <button
                type="button"
                disabled={isExporting}
                onClick={clearPhotos}
              >
                Clear all
              </button>
            </div>
            <div className={styles.tray}>
              <label className={styles.add}>
                {upload}
                <PlusIcon aria-hidden="true" size={20} />
                {isLoadingFiles ? "…" : "Add"}
              </label>
              {orderedPhotos.map((photo) => (
                <div
                  className={styles.thumb}
                  key={photo.id}
                  title={`${photo.name} · ${formatDimensions(photo.width, photo.height)} · ${formatSize(photo.size)}`}
                >
                  <img src={photo.url} alt={photo.name} draggable={false} />
                  <button
                    type="button"
                    disabled={isExporting}
                    className={styles.remove}
                    aria-label={`Remove ${photo.name}`}
                    onClick={() => removePhoto(photo.id)}
                  >
                    <XIcon aria-hidden="true" size={13} />
                  </button>
                </div>
              ))}
            </div>
            <div className={styles.line}>
              <h2>Layout</h2>
              <button type="button" onClick={resetOptions}>
                Reset
              </button>
            </div>
            {patterns}
            <div className={styles.line}>
              Image fit
              <SegmentedControl
                variant="equal"
                label="Image fit"
                value={fitMode}
                options={[
                  { value: "cover", label: "Fill" },
                  { value: "contain", label: "Fit" },
                ]}
                onChange={(value) => setFitMode(value as ImageCollageFitMode)}
              />
            </div>
            <RangeField
              label="Gap"
              value={gap}
              min={0}
              max={40}
              step={1}
              unit="px"
              onChange={setGap}
            />

            <RangeField
              label="Corners"
              value={cornerRadius}
              min={0}
              max={32}
              step={1}
              unit="px"
              onChange={setCornerRadius}
            />

            <div className={styles.line}>
              Background
              <div className={styles.actions}>
                {backgroundOptions.map((color) => (
                  <button
                    type="button"
                    key={color}
                    aria-label={`Background ${color}`}
                    aria-pressed={backgroundColor === color}
                    style={{ backgroundColor: color }}
                    className={styles.swatch}
                    onClick={() => setBackgroundColor(color)}
                  />
                ))}
                <label
                  className={styles.custom}
                  style={
                    backgroundOptions.includes(backgroundColor)
                      ? undefined
                      : { backgroundColor }
                  }
                >
                  <PlusIcon aria-hidden="true" size={14} />
                  <input
                    type="color"
                    aria-label="Custom background"
                    value={backgroundColor}
                    onChange={(e) => setBackgroundColor(e.target.value)}
                  />
                </label>
              </div>
            </div>
            {outputFormat !== "png" && (
              <RangeField
                label="Quality"
                value={quality}
                min={40}
                max={100}
                step={1}
                unit="%"
                onChange={setQuality}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

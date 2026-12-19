import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowClockwise";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowCounterClockwise";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { MagnifyingGlassMinusIcon } from "@phosphor-icons/react/dist/ssr/MagnifyingGlassMinus";
import { MagnifyingGlassPlusIcon } from "@phosphor-icons/react/dist/ssr/MagnifyingGlassPlus";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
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
import {
  IconButton,
  PatternPicker,
  SegmentedControl,
  SliderField,
} from "./CollageControls";
import { formatSize, downloadBlob } from "../../lib/files";
import { useToolError } from "../../hooks/useToolError";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import {
  useCallback,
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
import { centerTransform, zoomToPoint, type ViewerTransform } from "./viewer";
import styles from "./ImageCollageMakerTool.module.css";

interface CollagePhoto {
  id: string;
  file: File;
  name: string;
  size: number;
  width: number;
  height: number;
  url: string;
}

interface PanDrag {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startOffsetX: number;
  startOffsetY: number;
}

interface PreviewViewportSize {
  width: number;
  height: number;
}

const ACCEPTED_INPUTS = "image/png,image/jpeg,image/webp,image/gif,image/bmp";
const backgroundOptions = ["#ffffff", "#111827", "#f4e8da", "#c4b5fd"];
const ZOOM_STEP = 10;

const ratioOptions: Array<{ value: CollageRatioPreset; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "square", label: "1:1" },
  { value: "portrait", label: "4:5" },
  { value: "landscape", label: "16:9" },
  { value: "photo", label: "3:2" },
];

function isAcceptedImage(file: File) {
  return file.type.startsWith("image/");
}

function formatDimensions(width: number, height: number) {
  return `${Math.round(width)} × ${Math.round(height)} px`;
}

function clampViewerZoom(value: number) {
  return Math.min(
    MAX_IMAGE_COLLAGE_VIEWER_ZOOM,
    Math.max(MIN_IMAGE_COLLAGE_VIEWER_ZOOM, Math.round(value)),
  );
}

function loadImageFile(file: File): Promise<CollagePhoto> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      resolve({
        id: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
        file,
        name: file.name,
        size: file.size,
        width: image.naturalWidth,
        height: image.naturalHeight,
        url,
      });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not read ${file.name}`));
    };
    image.src = url;
  });
}

export default function ImageCollageMakerTool() {
  const { reportError, errorNotice } = useToolError();

  const savedPreferences = DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES;
  const [pattern, setPattern] = useState<CollagePattern>("auto");
  const [photos, setPhotos] = useState<CollagePhoto[]>([]);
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

  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [previewViewportSize, setPreviewViewportSize] =
    useState<PreviewViewportSize>({
      width: 0,
      height: 0,
    });
  const [previewTransform, setPreviewTransform] = useState<ViewerTransform>({
    offsetX: 0,
    offsetY: 0,
    scale: savedPreferences.viewerZoom / 100,
  });
  const [history, setHistory] = useState<CollageLayout[]>([]);
  const [future, setFuture] = useState<CollageLayout[]>([]);
  const [activeDrag, setActiveDrag] = useState<DragHandle | null>(null);
  const previewViewportRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const layoutRef = useRef(layout);
  useLayoutEffect(() => {
    layoutRef.current = layout;
  }, [layout]);
  const photosRef = useRef<CollagePhoto[]>([]);
  const viewerZoomRef = useRef(viewerZoom);
  const previewTransformRef = useRef(previewTransform);
  const panDragRef = useRef<PanDrag | null>(null);

  const photoById = useMemo(
    () => new Map(photos.map((photo) => [photo.id, photo])),
    [photos],
  );

  const hasLayout = layout !== null;
  const canUndo = history.length > 0;
  const canRedo = future.length > 0;
  const previewBaseSize = useMemo(() => {
    if (!layout) return { width: 0, height: 0 };

    const aspectRatio = layout.width / layout.height;
    const availableWidth = previewViewportSize.width || 720;
    const availableHeight = previewViewportSize.height || 520;
    const padding = 32;
    const fitWidth = Math.max(0, availableWidth - padding);
    const fitHeight = Math.max(0, availableHeight - padding);

    if (fitWidth <= 0 || fitHeight <= 0) {
      return { width: 0, height: 0 };
    }

    const width = Math.min(fitWidth, fitHeight * aspectRatio);
    return { width, height: width / aspectRatio };
  }, [layout, previewViewportSize.height, previewViewportSize.width]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    viewerZoomRef.current = viewerZoom;
  }, [viewerZoom]);

  useEffect(() => {
    previewTransformRef.current = previewTransform;
  }, [previewTransform]);

  useEffect(() => {
    return () => {
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url));
    };
  }, []);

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
      setHistory([]);
      setFuture([]);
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
    setHistory([]);
    setFuture([]);
  }, [photos, photoById, ratioPreset, gap, pattern]);

  useLayoutEffect(() => {
    const viewport = previewViewportRef.current;
    if (!viewport || !layout) return;

    function measureViewport() {
      if (!viewport) return;

      setPreviewViewportSize({
        width: viewport.clientWidth,
        height: viewport.clientHeight,
      });
    }

    measureViewport();

    const resizeObserver = new ResizeObserver(measureViewport);
    resizeObserver.observe(viewport);
    window.addEventListener("resize", measureViewport);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", measureViewport);
    };
  }, [layout?.height, layout?.width]);

  const resetView = useCallback(() => {
    const viewport = previewViewportRef.current;
    if (!viewport || !previewBaseSize.width || !previewBaseSize.height) {
      const fallback = {
        offsetX: 0,
        offsetY: 0,
        scale: DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES.viewerZoom / 100,
      };
      setPreviewTransform(fallback);
      previewTransformRef.current = fallback;
      setViewerZoom(DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES.viewerZoom);
      viewerZoomRef.current =
        DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES.viewerZoom;
      return;
    }

    const scale = DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES.viewerZoom / 100;
    const transform = centerTransform({
      viewportWidth: viewport.clientWidth,
      viewportHeight: viewport.clientHeight,
      contentWidth: previewBaseSize.width,
      contentHeight: previewBaseSize.height,
      scale,
    });
    setPreviewTransform(transform);
    previewTransformRef.current = transform;
    setViewerZoom(DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES.viewerZoom);
    viewerZoomRef.current = DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES.viewerZoom;
  }, [previewBaseSize.height, previewBaseSize.width]);

  useLayoutEffect(() => {
    const viewport = previewViewportRef.current;
    if (!viewport || !previewBaseSize.width || !previewBaseSize.height) return;

    const scale = viewerZoomRef.current / 100;
    const transform = centerTransform({
      viewportWidth: viewport.clientWidth,
      viewportHeight: viewport.clientHeight,
      contentWidth: previewBaseSize.width,
      contentHeight: previewBaseSize.height,
      scale,
    });
    setPreviewTransform(transform);
    previewTransformRef.current = transform;
  }, [
    previewBaseSize.height,
    previewBaseSize.width,
    previewViewportSize.width,
    previewViewportSize.height,
  ]);

  const pushHistory = useCallback((previousLayout: CollageLayout) => {
    setHistory((prev) => [...prev.slice(-24), cloneLayout(previousLayout)]);
    setFuture([]);
  }, []);

  async function addFiles(files: File[]) {
    const nextFiles = files.filter(isAcceptedImage);
    if (!nextFiles.length) return;

    setIsLoadingFiles(true);
    try {
      const loaded = await Promise.allSettled(nextFiles.map(loadImageFile));
      const loadedPhotos = loaded.flatMap((item) =>
        item.status === "fulfilled" ? [item.value] : [],
      );
      const failed = loaded.find((item) => item.status === "rejected");
      if (failed) reportError(String(failed.reason));
      setPhotos((prev) => [...prev, ...loadedPhotos]);
    } catch (err: any) {
      reportError(err?.message ?? String(err));
    } finally {
      setIsLoadingFiles(false);
    }
  }

  const {
    isDragging,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileInputChange,
  } = useFileDrop(addFiles, isLoadingFiles || isExporting);

  function clearPhotos() {
    photos.forEach((photo) => URL.revokeObjectURL(photo.url));
    setPhotos([]);
    setLayout(null);
    setHistory([]);
    setFuture([]);
  }

  function removePhoto(id: string) {
    const removedPhoto = photos.find((photo) => photo.id === id);
    if (removedPhoto) URL.revokeObjectURL(removedPhoto.url);
    setPhotos((prev) => prev.filter((photo) => photo.id !== id));
  }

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

  function adjustViewerZoom(delta: number) {
    const viewport = previewViewportRef.current;
    if (!viewport) return;

    const rect = viewport.getBoundingClientRect();
    zoomPreviewAt(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
      delta,
    );
  }

  function zoomPreviewAt(clientX: number, clientY: number, delta: number) {
    const viewport = previewViewportRef.current;
    if (!viewport) return;

    const currentZoom = viewerZoomRef.current;
    const nextZoom = clampViewerZoom(currentZoom + delta);
    if (nextZoom === currentZoom) return;

    const viewportRect = viewport.getBoundingClientRect();
    const nextTransform = zoomToPoint({
      clientX,
      clientY,
      viewportRect,
      transform: previewTransformRef.current,
      nextScale: nextZoom / 100,
    });

    previewTransformRef.current = nextTransform;
    setPreviewTransform(nextTransform);
    viewerZoomRef.current = nextZoom;
    setViewerZoom(nextZoom);
  }

  function handlePreviewPanStart(e: PointerEvent<HTMLDivElement>) {
    if (
      e.button !== 0 ||
      activeDrag ||
      (e.pointerType === "touch" && viewerZoom <= 100)
    )
      return;
    const target = e.target;
    if (
      target instanceof Element &&
      target.closest("button,input,select,textarea")
    ) {
      return;
    }

    const viewport = previewViewportRef.current;
    if (!viewport) return;

    e.preventDefault();
    viewport.setPointerCapture(e.pointerId);
    panDragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOffsetX: previewTransformRef.current.offsetX,
      startOffsetY: previewTransformRef.current.offsetY,
    };
    setIsPanning(true);
  }

  function handlePreviewPanMove(e: PointerEvent<HTMLDivElement>) {
    const panDrag = panDragRef.current;
    if (!panDrag || panDrag.pointerId !== e.pointerId) return;

    e.preventDefault();
    const next = {
      offsetX: panDrag.startOffsetX + (e.clientX - panDrag.startClientX),
      offsetY: panDrag.startOffsetY + (e.clientY - panDrag.startClientY),
      scale: previewTransformRef.current.scale,
    };
    previewTransformRef.current = next;
    setPreviewTransform(next);
  }

  function stopPreviewPan(e: PointerEvent<HTMLDivElement>) {
    const panDrag = panDragRef.current;
    const viewport = previewViewportRef.current;
    if (!panDrag || panDrag.pointerId !== e.pointerId) return;

    if (viewport?.hasPointerCapture(e.pointerId)) {
      viewport.releasePointerCapture(e.pointerId);
    }
    panDragRef.current = null;
    setIsPanning(false);
  }

  function undo() {
    if (!layout || !history.length) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setFuture((prev) => [...prev, cloneLayout(layout)]);
    setLayout(cloneLayout(previous));
  }

  function redo() {
    if (!layout || !future.length) return;
    const next = future[future.length - 1];
    setFuture((prev) => prev.slice(0, -1));
    setHistory((prev) => [...prev, cloneLayout(layout)]);
    setLayout(cloneLayout(next));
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
    const previewViewport = previewViewportRef.current;
    if (!previewViewport) return;

    function handleWheel(e: globalThis.WheelEvent) {
      e.preventDefault();
      zoomPreviewAt(
        e.clientX,
        e.clientY,
        e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP,
      );
    }

    previewViewport.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      previewViewport.removeEventListener("wheel", handleWheel);
    };
  }, [hasLayout]);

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
    } catch (err: any) {
      reportError(`Export error: ${err?.message ?? String(err)}`);
    } finally {
      setIsExporting(false);
    }
  }

  const orderedPhotos =
    layout?.tiles.flatMap((tile) => photoById.get(tile.imageId) ?? []) ?? [];
  const ratios = (
    <SegmentedControl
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
            <span className={shared.uploadBadge}>
              <UploadSimpleIcon
                aria-hidden="true"
                className={shared.uploadIcon}
              />
            </span>
            <span className={shared.heading}>
              {isLoadingFiles ? "Reading images…" : "Drop images here"}
            </span>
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
                label="Image fit"
                value={fitMode}
                options={[
                  { value: "cover", label: "Fill" },
                  { value: "contain", label: "Fit" },
                ]}
                onChange={(value) => setFitMode(value as ImageCollageFitMode)}
              />
            </div>
            <SliderField
              label="Gap"
              value={gap}
              min={0}
              max={40}
              step={1}
              unit="px"
              onChange={setGap}
            />

            <SliderField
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
              <SliderField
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

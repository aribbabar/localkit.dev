import {
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  useCallback,
  useState,
  type PointerEvent,
} from "react";
import type { CollageLayout } from "../../lib/image-collage";
import {
  DEFAULT_IMAGE_COLLAGE_MAKER_PREFERENCES,
  MAX_IMAGE_COLLAGE_VIEWER_ZOOM,
  MIN_IMAGE_COLLAGE_VIEWER_ZOOM,
} from "./preferences";
import { centerTransform, zoomToPoint, type ViewerTransform } from "./viewer";
export const ZOOM_STEP = 10;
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

function clampViewerZoom(value: number) {
  return Math.min(
    MAX_IMAGE_COLLAGE_VIEWER_ZOOM,
    Math.max(MIN_IMAGE_COLLAGE_VIEWER_ZOOM, Math.round(value)),
  );
}

export function useCollageViewport(
  layout: CollageLayout | null,
  viewerZoom: number,
  setViewerZoom: (value: number) => void,
  activeDrag: boolean,
) {
  const hasLayout = layout !== null;
  const [isPanning, setIsPanning] = useState(false);
  const [previewViewportSize, setPreviewViewportSize] =
    useState<PreviewViewportSize>({
      width: 0,
      height: 0,
    });
  const [previewTransform, setPreviewTransform] = useState<ViewerTransform>({
    offsetX: 0,
    offsetY: 0,
    scale: viewerZoom / 100,
  });
  const previewViewportRef = useRef<HTMLDivElement | null>(null);
  const viewerZoomRef = useRef(viewerZoom);
  const previewTransformRef = useRef(previewTransform);
  const panDragRef = useRef<PanDrag | null>(null);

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
    viewerZoomRef.current = viewerZoom;
  }, [viewerZoom]);

  useEffect(() => {
    previewTransformRef.current = previewTransform;
  }, [previewTransform]);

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

  return {
    previewViewportRef,
    previewTransform,
    previewBaseSize,
    isPanning,
    resetView,
    adjustViewerZoom,
    handlePreviewPanStart,
    handlePreviewPanMove,
    stopPreviewPan,
  };
}

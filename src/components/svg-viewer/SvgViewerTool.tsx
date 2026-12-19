import shared from "../ui/Shared.module.css";
import styles from "./SvgViewerTool.module.css";
import { useState, useCallback, useEffect, useMemo } from "react";
import { validateSvg, hasAnimation } from "../../lib/svg";

type BgMode = "dark" | "light" | "checker";

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <circle cx="100" cy="100" r="80" fill="#a855f7" opacity="0.8">
    <animate attributeName="r" values="80;60;80" dur="2s" repeatCount="indefinite"/>
  </circle>
  <circle cx="100" cy="100" r="50" fill="#06b6d4" opacity="0.8">
    <animate attributeName="r" values="50;70;50" dur="2s" repeatCount="indefinite"/>
  </circle>
</svg>`;

const BG_STYLES: Record<BgMode, React.CSSProperties> = {
  dark: { backgroundColor: "#0c0c1d" },
  light: { backgroundColor: "#ffffff" },
  checker: {
    backgroundImage:
      "linear-gradient(45deg, #1a1b3e 25%, transparent 25%), linear-gradient(-45deg, #1a1b3e 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1a1b3e 75%), linear-gradient(-45deg, transparent 75%, #1a1b3e 75%)",
    backgroundSize: "20px 20px",
    backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
    backgroundColor: "#0f1029",
  },
};

export default function SvgViewerTool() {
  const [svgCode, setSvgCode] = useState("");
  const [bgMode, setBgMode] = useState<BgMode>("checker");
  const [zoom, setZoom] = useState(100);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  const isPlaceholder = !svgCode;
  const displayCode = svgCode || SAMPLE_SVG;

  // Validate SVG and build a Blob URL for browser-native image rendering.
  useEffect(() => {
    const validationError = validateSvg(displayCode);
    setError(isPlaceholder ? null : validationError);

    if (validationError && !isPlaceholder) {
      setBlobUrl(null);
      return;
    }

    const blob = new Blob([displayCode], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [displayCode, isPlaceholder]);

  // Detect if SVG has animations
  const isAnimated = useMemo(() => {
    return hasAnimation(displayCode);
  }, [displayCode]);

  const handleCopy = useCallback(() => {
    if (!svgCode) return;
    navigator.clipboard.writeText(svgCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, [svgCode]);

  const handleDownload = useCallback(() => {
    if (!svgCode) return;
    const blob = new Blob([svgCode], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "image.svg";
    a.click();
    URL.revokeObjectURL(url);
  }, [svgCode]);

  const handleLoadSample = useCallback(() => {
    setSvgCode(SAMPLE_SVG);
  }, []);

  return (
    <div className={shared.fields}>
      {/* Controls bar */}
      <div className={styles.toolbar}>
        {/* Background toggle */}
        <div className={shared.inline}>
          <span className={shared.description}>Background:</span>
          <div className={shared.segments}>
            {(["dark", "light", "checker"] as BgMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setBgMode(mode)}
                className={`${styles.option} ${
                  bgMode === mode ? styles.active : styles.idle
                }`}
              >
                {mode === "checker"
                  ? "Checker"
                  : mode.charAt(0).toUpperCase() + mode.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Zoom */}
        <div className={shared.inline}>
          <span className={shared.description}>Zoom:</span>
          <button
            onClick={() => setZoom((z) => Math.max(25, z - 25))}
            className={styles.zoomButton}
          >
            -
          </button>
          <span className={styles.zoom}>{zoom}%</span>
          <button
            onClick={() => setZoom((z) => Math.min(400, z + 25))}
            className={styles.zoomButton}
          >
            +
          </button>
          <button onClick={() => setZoom(100)} className={styles.reset}>
            Reset
          </button>
        </div>
      </div>

      {/* Preview area */}
      <div
        className={styles.preview}
        style={{ minHeight: "300px", maxHeight: "500px" }}
      >
        {isPlaceholder && !blobUrl && (
          <div className={styles.overlay}>
            <svg
              className={styles.icon}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z"
              />
            </svg>
            <p className={shared.helper}>Paste SVG code below to preview</p>
            <button onClick={handleLoadSample} className={styles.browse}>
              or try a sample SVG
            </button>
          </div>
        )}
        {/* Background container behind the preview image */}
        <div
          className={styles.viewport}
          style={{
            ...BG_STYLES[bgMode],
            minHeight: "300px",
            maxHeight: "500px",
          }}
        >
          {blobUrl && (
            <img
              src={blobUrl}
              alt="SVG preview"
              className={styles.image}
              style={{
                maxWidth: "100%",
                maxHeight: "300px",
                transform: `scale(${zoom / 100})`,
                transformOrigin: "center center",
              }}
            />
          )}
        </div>
        {error && !isPlaceholder && (
          <div className={styles.footer}>{error}</div>
        )}
      </div>

      {/* SVG Code input */}
      <div>
        <div className={shared.fieldHeader}>
          <label className={shared.label}>SVG Code</label>
          <div className={shared.actions}>
            {isAnimated && !isPlaceholder && (
              <span className={styles.badge}>
                <svg
                  className={shared.smallIcon}
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M8 5v14l11-7z" />
                </svg>
                Animated
              </span>
            )}
            <button
              onClick={handleCopy}
              disabled={!svgCode}
              className={styles.action}
            >
              {copied ? (
                <>
                  <svg
                    className={shared.actionIcon}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4.5 12.75l6 6 9-13.5"
                    />
                  </svg>
                  Copied
                </>
              ) : (
                <>
                  <svg
                    className={shared.actionIcon}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9.75a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184"
                    />
                  </svg>
                  Copy
                </>
              )}
            </button>
            <button
              onClick={handleDownload}
              disabled={!svgCode}
              className={styles.action}
            >
              <svg
                className={shared.actionIcon}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                />
              </svg>
              Download
            </button>
          </div>
        </div>
        <textarea
          value={svgCode}
          onChange={(e) => setSvgCode(e.target.value)}
          placeholder={
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">...</svg>'
          }
          rows={10}
          className={styles.editor}
          spellCheck={false}
        />
      </div>
    </div>
  );
}

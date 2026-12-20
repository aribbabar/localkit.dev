import { useEffect, useRef, useState } from "react";
import type {
  QrCodeGeneratorPreferences,
  QrExportExtension,
} from "./preferences";
type QrCodeStylingInstance = {
  append: (container: HTMLElement) => void;
  download: (options: {
    name?: string;
    extension?: QrExportExtension;
  }) => Promise<void>;
};

export function useQrPreview(
  data: string,
  preferences: QrCodeGeneratorPreferences,
  logoFile: File | null,
) {
  const [isReady, setIsReady] = useState(false);
  const [status, setStatus] = useState("");
  const previewRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<QrCodeStylingInstance | null>(null);

  const logoSource = logoFile || preferences.imageUrl.trim();
  const [logo, setLogo] = useState<{
    source: string | File;
    url: string;
  } | null>(null);
  useEffect(() => {
    if (!logoSource) return;
    const controller = new AbortController();
    let url = "";
    async function loadLogo() {
      try {
        let blob: Blob;
        if (typeof logoSource === "string") {
          if (!/^https?:\/\//i.test(logoSource)) throw new Error("Invalid URL");
          const response = await fetch(logoSource, {
            signal: controller.signal,
            credentials: "omit",
            referrerPolicy: "no-referrer",
          });
          if (!response.ok) throw new Error("Logo unavailable");
          blob = await response.blob();
        } else {
          blob = logoSource;
        }
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        const image = new Image();
        image.src = url;
        await image.decode();
        if (!controller.signal.aborted) setLogo({ source: logoSource, url });
      } catch {
        if (!controller.signal.aborted)
          setLogo({ source: logoSource, url: "" });
      }
    }
    loadLogo();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
      setLogo(null);
    };
  }, [logoSource]);

  useEffect(() => {
    let cancelled = false;

    async function renderQrCode() {
      const container = previewRef.current;
      if (!container) return;

      setIsReady(false);
      setStatus("");
      container.replaceChildren();
      qrRef.current = null;
      if (!data.trim()) {
        setStatus("Enter a link or text.");
        return;
      }
      if (preferences.margin * 2 >= preferences.size) {
        setStatus("Reduce the margin or increase the size.");
        return;
      }
      try {
        const { default: QRCodeStyling } = await import("qr-code-styling");
        if (cancelled) return;

        if (logoSource) {
          if (logo?.source !== logoSource) return;
          if (!logo.url) {
            setStatus(
              "Could not load the logo. Replace or remove it in Customize.",
            );
            return;
          }
        }
        const qrCode = new QRCodeStyling({
          width: preferences.size,
          height: preferences.size,
          type: "svg",
          shape: preferences.shape,
          data: data.trim(),
          image: logoSource ? logo?.url : undefined,
          margin: preferences.margin,
          qrOptions: {
            errorCorrectionLevel: preferences.errorCorrectionLevel,
          },
          dotsOptions: {
            color: preferences.dotColor,
            type: preferences.dotType,
          },
          cornersSquareOptions: {
            color: preferences.cornerSquareColor,
            type: preferences.cornerSquareType,
          },
          cornersDotOptions: {
            color: preferences.cornerDotColor,
            type: preferences.cornerDotType,
          },
          backgroundOptions: {
            color: preferences.backgroundColor,
          },
          imageOptions: {
            crossOrigin: "anonymous",
            hideBackgroundDots: preferences.hideBackgroundDots,
            imageSize: preferences.imageSize,
            margin: preferences.imageMargin,
            saveAsBlob: true,
          },
        });

        if (logoSource) await qrCode.getRawData("svg");
        if (cancelled) return;
        qrCode.append(container);
        qrRef.current = qrCode;
        setIsReady(true);
      } catch {
        if (!cancelled) {
          setStatus("Could not render the QR code with these settings.");
        }
      }
    }

    renderQrCode();

    return () => {
      cancelled = true;
    };
  }, [data, logoSource, preferences, logo]);

  async function downloadQrCode() {
    if (!qrRef.current || !isReady) return;
    setStatus("");
    try {
      await qrRef.current.download({
        name: "localkit-qr-code",
        extension: preferences.exportExtension,
      });
    } catch {
      setStatus("Download failed. Try removing the logo or using PNG.");
    }
  }

  return {
    previewRef,
    isReady,
    status,
    logoSource,
    downloadQrCode,
    clearStatus: () => setStatus(""),
  };
}

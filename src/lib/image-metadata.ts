import exifr from "exifr";
import { sniffFormat, stripMetadata as stripBlocks } from "metadata-remover";
import type { DownloadFile } from "./files";

export interface ImageMetadata {
  raw: Record<string, unknown>;
  fields: { key: string; label: string; value: string; category: string }[];
  summary: { label: string; value: string; sensitive: boolean }[];
  hasGPS: boolean;
  previewUrl: string;
  format: ReturnType<typeof sniffFormat>;
  reencode: boolean;
  inspectionUnavailable: boolean;
}

const CAMERA_KEYS = new Set([
  "Make",
  "Model",
  "LensModel",
  "LensMake",
  "LensInfo",
  "FocalLength",
  "FocalLengthIn35mmFormat",
  "FNumber",
  "ExposureTime",
  "ISO",
  "ISOSpeedRatings",
  "ExposureProgram",
  "ExposureMode",
  "MeteringMode",
  "WhiteBalance",
  "Flash",
  "ExposureBiasValue",
  "MaxApertureValue",
  "DigitalZoomRatio",
  "ShutterSpeedValue",
  "ApertureValue",
  "BrightnessValue",
  "SceneCaptureType",
  "Contrast",
  "Saturation",
  "Sharpness",
  "SubjectDistance",
  "SubjectDistanceRange",
  "LightSource",
  "SensingMethod",
  "FileSource",
  "SceneType",
  "CustomRendered",
  "GainControl",
]);

const IMAGE_KEYS = new Set([
  "ImageWidth",
  "ImageHeight",
  "ExifImageWidth",
  "ExifImageHeight",
  "Orientation",
  "XResolution",
  "YResolution",
  "ResolutionUnit",
  "BitsPerSample",
  "ColorSpace",
  "PixelXDimension",
  "PixelYDimension",
  "PhotometricInterpretation",
  "Compression",
  "YCbCrPositioning",
  "YCbCrSubSampling",
  "ComponentsConfiguration",
  "CompressedBitsPerPixel",
]);

const DATE_KEYS = new Set([
  "DateTimeOriginal",
  "CreateDate",
  "ModifyDate",
  "DateTimeDigitized",
  "GPSDateStamp",
  "OffsetTimeOriginal",
  "OffsetTime",
  "OffsetTimeDigitized",
  "SubSecTimeOriginal",
  "SubSecTimeDigitized",
  "SubSecTime",
]);

const AUTHOR_KEYS = new Set([
  "Creator",
  "Author",
  "CameraOwnerName",
  "Artist",
  "Copyright",
  "ImageDescription",
  "XPTitle",
  "XPComment",
  "XPAuthor",
  "XPKeywords",
  "XPSubject",
  "UserComment",
  "DocumentName",
  "OwnerName",
  "BodySerialNumber",
  "CameraSerialNumber",
  "SerialNumber",
  "LensSerialNumber",
  "InternalSerialNumber",
]);

const SOFTWARE_KEYS = new Set([
  "Software",
  "ProcessingSoftware",
  "HostComputer",
  "ExifVersion",
  "FlashpixVersion",
  "InteropIndex",
  "InteropVersion",
]);

function category(key: string) {
  if (/^GPS|^(latitude|longitude)$/i.test(key)) return "Location";
  if (CAMERA_KEYS.has(key) || key.includes("SerialNumber")) return "Camera";
  if (IMAGE_KEYS.has(key)) return "Image";
  if (AUTHOR_KEYS.has(key)) return "Author";
  if (DATE_KEYS.has(key)) return "Dates";
  if (SOFTWARE_KEYS.has(key)) return "Software";
  return "Other";
}

function label(key: string) {
  if (key.startsWith("YCbCr")) return "YCbCr " + key.slice(5).toLowerCase();
  return key
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(" ")
    .map((word, i) =>
      i === 0
        ? word.charAt(0).toUpperCase() + word.slice(1)
        : /^[A-Z]+$/.test(word)
          ? word
          : word.toLowerCase(),
    )
    .join(" ");
}
function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toLocaleString();
  if (value instanceof Uint8Array || value instanceof ArrayBuffer)
    return `[Binary data, ${value instanceof Uint8Array ? value.length : value.byteLength} bytes]`;
  if (Array.isArray(value)) return value.map(formatValue).join(", ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

const SKIP_KEYS = new Set([
  "thumbnail",
  "ThumbnailOffset",
  "ThumbnailLength",
  "ThumbnailImage",
  "PreviewImage",
  "JpgFromRaw",
  "OtherImage",
  "Makerote",
  "MakerNote",
  "undefined",
]);

export function describeMetadata(raw: Record<string, unknown>) {
  const fields = Object.entries(raw).flatMap(([key, value]) => {
    if (SKIP_KEYS.has(key)) return [];
    const formatted =
      Array.isArray(value) &&
      value.length === 3 &&
      /^GPS(Latitude|Longitude)$/.test(key)
        ? `${value[0]}° ${value[1]}′ ${value[2]}″`
        : typeof value === "number" &&
            /^(latitude|longitude|GPSLatitude|GPSLongitude)$/.test(key)
          ? value.toFixed(6)
          : formatValue(value);
    return formatted
      ? [{ key, label: label(key), value: formatted, category: category(key) }]
      : [];
  });
  const hasGPS = fields.some((f) => f.category === "Location");
  const summary: ImageMetadata["summary"] = [];
  const get = (...keys: string[]) =>
    keys.map((k) => fields.find((f) => f.key === k)?.value).find(Boolean);
  function add(label: string, value?: string, sensitive = false) {
    if (value) summary.push({ label, value, sensitive });
  }
  if (hasGPS)
    add(
      "GPS location",
      get("latitude") && get("longitude")
        ? [get("latitude"), get("longitude")].join(", ")
        : "GPS data present",
      true,
    );
  for (const field of fields.filter((f) => f.key.includes("SerialNumber")))
    add(field.label, field.value, true);
  const model = get("Model"),
    make = get("Make");
  add(
    "Camera",
    model && make && !model.toLowerCase().startsWith(make.toLowerCase())
      ? make + " " + model
      : model || make,
  );
  add("Date taken", get("DateTimeOriginal", "CreateDate", "DateTimeDigitized"));
  add(
    "Author",
    get(
      "Artist",
      "Creator",
      "Author",
      "XPAuthor",
      "OwnerName",
      "CameraOwnerName",
    ),
  );
  return { fields, summary, hasGPS };
}

// exifr does not read RIFF containers.
async function readWebp(buffer: ArrayBuffer) {
  const { load } = await import("exifreader");
  const { exif, xmp, gps, iptc } = load(buffer, { expanded: true });
  const raw: Record<string, unknown> = {};
  for (const [key, tag] of Object.entries({ ...xmp, ...iptc, ...exif })) {
    if (
      !key.endsWith("IFD Pointer") &&
      key !== "_raw" &&
      tag &&
      typeof tag === "object" &&
      "description" in tag
    )
      raw[key] = tag.description;
  }
  if (gps) {
    raw.latitude = gps.Latitude;
    raw.longitude = gps.Longitude;
  }
  return raw;
}

// exifr supports silentErrors at runtime but omits it from its Options declaration.
const parseOptions = {
  silentErrors: false,
  xmp: true,
  iptc: true,
  userComment: true,
  ihdr: false,
  jfif: false,
};

export async function parseMetadata(file: File): Promise<ImageMetadata> {
  const buffer = await file.arrayBuffer();
  const format = sniffFormat(new Uint8Array(buffer));
  const supported = ["jpeg", "png", "webp"].includes(format);
  let inspectionUnavailable = false;
  let raw: Record<string, unknown>;
  try {
    raw =
      format === "webp"
        ? await readWebp(buffer)
        : ((await exifr.parse(buffer, parseOptions)) ?? {});
  } catch {
    if (!supported && !["tiff", "heic"].includes(format)) {
      const bitmap = await createImageBitmap(file).catch(() => null);
      if (!bitmap) throw new Error("Cannot open this image.");
      bitmap.close();
      raw = {};
      inspectionUnavailable = true;
    } else throw new Error("Could not read image metadata.");
  }
  const previewUrl = URL.createObjectURL(file);
  if (supported) {
    const image = new Image();
    image.src = previewUrl;
    try {
      await image.decode();
    } catch {
      URL.revokeObjectURL(previewUrl);
      throw new Error("Cannot open this image.");
    }
  }
  const reencode =
    !supported ||
    (!!raw.Orientation &&
      !["Horizontal (normal)", "top-left", 1].includes(
        raw.Orientation as string | number,
      ));
  return {
    raw,
    inspectionUnavailable,
    ...describeMetadata(raw),
    previewUrl,
    format,
    reencode,
  };
}

export async function stripMetadata(
  file: File,
  meta: ImageMetadata,
): Promise<DownloadFile> {
  const base = file.name.replace(/\.[^.]+$/, "") + "_clean.";
  if (!meta.reencode) {
    const { cleaned, format } = stripBlocks(
      new Uint8Array(await file.arrayBuffer()),
    );
    return {
      name: base + (format === "jpeg" ? "jpg" : format),
      blob: new Blob([cleaned.slice()], { type: "image/" + format }),
    };
  }
  // Bake the displayed orientation into the pixels before discarding EXIF.
  const image = new Image();
  image.src = meta.previewUrl;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.drawImage(image, 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (result) =>
        result ? resolve(result) : reject(new Error("Export failed")),
      meta.format === "jpeg" ? "image/jpeg" : "image/png",
      0.95,
    ),
  );
  return { name: base + (blob.type === "image/jpeg" ? "jpg" : "png"), blob };
}

export function cleanupMetadata(meta: ImageMetadata) {
  URL.revokeObjectURL(meta.previewUrl);
}

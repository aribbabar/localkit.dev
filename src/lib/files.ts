export interface DownloadFile {
  name: string;
  blob: Blob;
}
// Keep only the immutable Blob in React state, releasing the raw WASM output.
export function toDownloadFile({ name, blob }: DownloadFile): DownloadFile {
  return { name, blob };
}
export function formatSize(bytes: number) {
  return formatBytes(bytes, 1024);
}
export function formatDecimalSize(bytes: number) {
  return formatBytes(bytes, 1000);
}
function formatBytes(bytes: number, base: 1000 | 1024) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let unit = 0;
  while (bytes >= base && unit < units.length - 1) {
    bytes /= base;
    unit++;
  }
  return `${unit ? bytes.toFixed(1) : bytes} ${units[unit]}`;
}
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  try {
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function downloadZip(
  files: ReadonlyArray<DownloadFile>,
  filename: string,
) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const names = new Set<string>();
  for (const file of files) {
    let name = file.name;
    const dot = name.lastIndexOf(".");
    const base = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : "";
    for (let i = 2; names.has(name); i++) name = `${base} (${i})${ext}`;
    names.add(name);
    zip.file(name, file.blob);
  }
  downloadBlob(await zip.generateAsync({ type: "blob" }), filename);
}

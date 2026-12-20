import { useEffect, useState } from "react";
import ImageDropZone from "../ui/ImageDropZone";
import ImageEditor from "./ImageEditor";
import s from "./ImageRedactorApp.module.css";

export default function ImageRedactorApp() {
  const [file, setFile] = useState<File>();
  const [image, setImage] = useState<ImageBitmap>();
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    if (!file) {
      function paste(e: ClipboardEvent) {
        const f = e.clipboardData?.files[0];
        if (f) setFile(f);
      }
      window.addEventListener("paste", paste);
      return () => window.removeEventListener("paste", paste);
    }
    let disposed = false,
      bitmap: ImageBitmap | undefined;
    setError("");
    async function load(f: File) {
      if (!["image/png", "image/jpeg", "image/webp"].includes(f.type))
        throw Error();
      bitmap = await createImageBitmap(f, { imageOrientation: "from-image" });
      if (disposed) {
        bitmap.close();
        return;
      }
      if (
        bitmap.width * bitmap.height > 32000000 ||
        Math.max(bitmap.width, bitmap.height) > 16384
      ) {
        setError(
          "Choose an image up to 32 megapixels and 16,384 pixels per side.",
        );
        setFile(undefined);
        return;
      }
      setImage(bitmap);
    }
    load(file).catch(() => {
      if (!disposed) {
        setError("Couldn’t open this image. Choose a PNG, JPEG or WebP file.");
        setFile(undefined);
      }
    });
    return () => {
      disposed = true;
      bitmap?.close();
    };
  }, [file]);
  if (image && file)
    return (
      <ImageEditor
        image={image}
        name={file.name}
        close={() => {
          setImage(undefined);
          setFile(undefined);
        }}
      />
    );
  return (
    <div
      className={s.drop}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        if (!file) setFile(e.dataTransfer.files[0]);
      }}
    >
      <input
        id="redactor-file"
        type="file"
        hidden
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          setFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <ImageDropZone
        dragging={drag}
        disabled={!!file}
        onBrowse={() => document.getElementById("redactor-file")?.click()}
        subject="an image"
        formats={
          file
            ? "Opening image…"
            : "PNG, JPEG or WebP · You can also paste a screenshot"
        }
      />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

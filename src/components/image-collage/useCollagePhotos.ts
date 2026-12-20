import { useState, useRef, useEffect } from "react";
export interface CollagePhoto {
  id: string;
  file: File;
  name: string;
  size: number;
  width: number;
  height: number;
  url: string;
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

// Limit concurrent image decodes and retain the user's selection order.
export async function loadPhotos(
  files: File[],
  load = loadImageFile,
  signal?: AbortSignal,
) {
  const photos: CollagePhoto[] = [];
  let next = 0;
  let failure: unknown;
  async function consume() {
    while (next < files.length && !signal?.aborted) {
      const index = next++;
      try {
        const photo = await load(files[index]);
        if (signal?.aborted) URL.revokeObjectURL(photo.url);
        else photos[index] = photo;
      } catch (error) {
        failure ??= error;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, files.length) }, consume));
  return { photos: photos.filter(Boolean), failure };
}

export function useCollagePhotos(reportError: (message: string) => void) {
  const [photos, setPhotos] = useState<CollagePhoto[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const batch = useRef<AbortController | null>(null);
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const owned = urls.current;
    return () => {
      batch.current?.abort();
      for (const url of owned) URL.revokeObjectURL(url);
      owned.clear();
    };
  }, []);
  async function addFiles(files: File[]) {
    if (batch.current) return;
    const controller = (batch.current = new AbortController());
    setIsLoadingFiles(true);
    const loaded = await loadPhotos(
      files.filter((file) => file.type.startsWith("image/")),
      loadImageFile,
      controller.signal,
    );
    if (controller.signal.aborted) {
      for (const photo of loaded.photos) URL.revokeObjectURL(photo.url);
      return;
    }
    for (const photo of loaded.photos) urls.current.add(photo.url);
    if (loaded.failure) reportError(String(loaded.failure));
    setPhotos((prev) => [...prev, ...loaded.photos]);
    batch.current = null;
    setIsLoadingFiles(false);
  }
  function clearPhotos() {
    batch.current?.abort();
    batch.current = null;
    setIsLoadingFiles(false);
    for (const url of urls.current) URL.revokeObjectURL(url);
    urls.current.clear();
    setPhotos([]);
  }
  function removePhoto(id: string) {
    const removed = photos.find((photo) => photo.id === id);
    if (removed && urls.current.delete(removed.url))
      URL.revokeObjectURL(removed.url);
    setPhotos((prev) => prev.filter((photo) => photo.id !== id));
  }
  return { photos, isLoadingFiles, addFiles, clearPhotos, removePhoto };
}

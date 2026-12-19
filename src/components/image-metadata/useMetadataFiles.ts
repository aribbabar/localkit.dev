import { useState, useEffect, useRef } from "react";
import type { ImageMetadata } from "../../lib/image-metadata";
let metadataLib: typeof import("../../lib/image-metadata") | null = null;
export async function getMetadataLib() {
  if (!metadataLib) metadataLib = await import("../../lib/image-metadata");
  return metadataLib;
}

interface FileEntry {
  id: number;
  file: File;
  metadata: ImageMetadata | null;
  loading: boolean;
  error: string | null;
}

export function useMetadataFiles() {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const nextId = useRef(0);
  const owned = useRef(new Map<number, ImageMetadata | null>());
  function release(entry: number) {
    const metadata = owned.current.get(entry);
    if (metadata) metadataLib?.cleanupMetadata(metadata);
    owned.current.delete(entry);
  }
  function releaseAll() {
    owned.current.forEach((_, entry) => release(entry));
  }
  useEffect(() => releaseAll, []);
  async function parse(entry: FileEntry) {
    try {
      const lib = await getMetadataLib();
      const metadata = await lib.parseMetadata(entry.file);
      if (!owned.current.has(entry.id)) {
        lib.cleanupMetadata(metadata);
        return;
      }
      owned.current.set(entry.id, metadata);
      setFiles((prev) =>
        prev.map((item) =>
          item === entry ? { ...entry, loading: false, metadata } : item,
        ),
      );
    } catch (error) {
      setFiles((prev) =>
        prev.map((item) =>
          item === entry
            ? {
                ...entry,
                loading: false,
                error: error instanceof Error ? error.message : String(error),
              }
            : item,
        ),
      );
    }
  }
  function append(batch: File[]) {
    const entries = batch.map((file) => ({
      id: nextId.current++,
      file,
      loading: true,
      error: null,
      metadata: null,
    }));
    setFiles((prev) => [...prev, ...entries]);
    for (const entry of entries) {
      owned.current.set(entry.id, null);
      void parse(entry);
    }
  }
  function remove(index: number) {
    const file = files[index];
    release(file.id);
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }
  function clear() {
    releaseAll();
    setFiles([]);
  }
  return { files, append, remove, clear };
}

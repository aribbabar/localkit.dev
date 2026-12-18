import { useState, type DragEvent, type ChangeEvent } from "react";
export function useFileDrop(
  addFiles: (files: File[]) => void,
  disabled = false,
) {
  const [isDragging, setDragging] = useState(false);
  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    if (!disabled && e.target.files) addFiles(Array.from(e.target.files));
    e.target.value = "";
  }
  function handleDragOver(e: DragEvent) {
    e.preventDefault();
    setDragging(!disabled);
  }
  function handleDragLeave() {
    setDragging(false);
  }
  function handleDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (!disabled) addFiles(Array.from(e.dataTransfer.files));
  }
  return {
    isDragging,
    handleFileInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  };
}

---
title: "Path Converter"
description: "Switch between forward slashes and backslashes in one path or a list of paths."
tool: "path-converter"
accent: "teal"
icon: "ArrowsLeftRight"
lastUpdated: 2026-03-10
order: 10
---

## Convert a path

Paste a path into the input box. If it uses only one kind of slash, the converter picks the other kind for the output. For a list of paths, put each one on a separate line.

Choose **Forward slash** or **Backslash** to keep that direction while you edit. **Clear** empties both fields and restores automatic detection. **Swap** moves the output into the input and reverses the direction.

The output updates as you type. Choose **Copy** or press **Ctrl + Enter** (**Cmd + Enter** on Mac) to copy the result.

### Examples

- With forward slashes, `C:\Users\Sam\photo.jpg` becomes `C:/Users/Sam/photo.jpg`.
- With backslashes, `src/pages\index.astro` becomes `src\pages\index.astro`.
- A network path such as `\\server\share\folder` becomes `//server/share/folder` when you choose forward slashes.

## What changes?

Only the slashes change. Drive letters stay in place, so converting `C:\` gives you `C:/`. If you need a mount point like `/mnt/c/`, enter it yourself.

For a UNC network path, both leading slashes remain. If the input mixes forward slashes and backslashes, choose a direction to make them consistent.

## How it works

`src/components/path-converter/PathConverterApp.tsx` replaces the separators in the text you enter. It doesn't open files, check whether the paths exist or send them to a server. The page lives in `src/pages/tools/path-converter.astro`.

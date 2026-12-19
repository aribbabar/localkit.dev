import { serve } from "./serve";
import {
  inspectPdf,
  previewPage,
  extractTextFromFile,
  detectEntities,
  applyRedactions,
  redactPdf,
  createRedactedTextFile,
} from "../lib/redactor";
serve({
  inspectPdf,
  previewPage,
  extractTextFromFile,
  detectEntities,
  applyRedactions,
  redactPdf,
  createRedactedTextFile,
});

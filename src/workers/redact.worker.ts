import { serve } from "./serve";
import {
  extractTextFromFile,
  detectEntities,
  applyRedactions,
  redactPdf,
  createRedactedTextFile,
} from "../lib/redactor";
serve({
  extractTextFromFile,
  detectEntities,
  applyRedactions,
  redactPdf,
  createRedactedTextFile,
});

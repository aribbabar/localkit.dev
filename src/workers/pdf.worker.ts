import { serve } from "./serve";
import {
  getPageCount,
  pdfToImages,
  pdfToText,
  pdfToHtml,
  pdfToDocx,
  extractPages,
  mergePdfs,
  splitPdf,
  compressPdf,
} from "../lib/mupdf";
serve({
  getPageCount,
  pdfToImages,
  pdfToText,
  pdfToHtml,
  pdfToDocx,
  extractPages,
  mergePdfs,
  splitPdf,
  compressPdf,
});

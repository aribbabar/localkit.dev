import { serve } from "./serve";
import {
  getPageCount,
  pageThumbnails,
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
  pageThumbnails,
  pdfToImages,
  pdfToText,
  pdfToHtml,
  pdfToDocx,
  extractPages,
  mergePdfs,
  splitPdf,
  compressPdf,
});

import { serve } from "./serve";
import { convertBatch, getAvailableOutputFormats } from "../lib/imagemagick";
serve({ convertBatch, getAvailableOutputFormats });

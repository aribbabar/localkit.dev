import { serve } from "./serve";
import { convertBatch, convertFile } from "../lib/image-to-svg";
serve({ convertBatch, convertFile });

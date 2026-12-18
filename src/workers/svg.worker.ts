import { serve } from "./serve";
import { optimizeSvgBatch, optimizeSvgAsset } from "../lib/svg-optimizer";
serve({ optimizeSvgBatch, optimizeSvgAsset });

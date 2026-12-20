import { parseSheet } from "./csv";
import { profile } from "./csv-insights";
import type { Source } from "../components/csv/Import";

self.onmessage = ({
  data,
}: {
  data: { sources: Source[]; profiler: boolean };
}) => {
  try {
    const sheets = data.sources.map((x) =>
      parseSheet(x.text, x.delimiter, x.header),
    );
    self.postMessage(
      data.profiler ? { summary: profile(sheets[0]), sheets: [] } : { sheets },
    );
  } catch (error) {
    self.postMessage({ error: (error as Error).message });
  }
};

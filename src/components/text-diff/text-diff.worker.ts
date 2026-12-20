import { compareText } from "../../lib/text-diff";
self.onmessage = ({ data }) => {
  try {
    self.postMessage({
      result: compareText(data.original, data.modified, data.options),
    });
  } catch (error) {
    self.postMessage({ error: (error as Error).message });
  }
};

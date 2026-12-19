import { useState, useEffect, useRef } from "react";
import TextWorkspace from "../ui/TextWorkspace";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import {
  defaults,
  loadOptions,
  saveOptions,
  type HtmlToMdOptions,
} from "./preferences";
import styles from "./HtmlToMarkdownApp.module.css";

const example = `<h1>Weekend in Kyoto</h1>
<p>A two-day trip by <strong>train</strong> with time to explore on foot.</p>

<h2>Itinerary</h2>
<table>
  <tr><th>Day</th><th>Morning</th><th>Afternoon</th></tr>
  <tr><td>Sat</td><td>Bamboo grove</td><td>River walk</td></tr>
  <tr><td>Sun</td><td>Nishiki Market</td><td>Gion</td></tr>
</table>

<h2>Before we leave</h2>
<ul>
  <li><input type="checkbox" checked> Book the hotel</li>
  <li><input type="checkbox"> Download offline maps</li>
</ul>`;

export default function HtmlToMarkdownApp() {
  const [source, setSource] = useState("");
  const [options, setOptions] = useState(defaults);
  const [result, setResult] = useState<{ output?: string; error?: string }>({});
  const ready = useRestorePreferences(loadOptions, setOptions);
  useEffect(() => {
    if (ready) saveOptions(options);
  }, [ready, options]);
  const converter = useRef<Worker | null>(null);
  useEffect(
    () => () => {
      converter.current?.terminate();
      converter.current = null;
    },
    [],
  );
  const hasInput = !!source.trim();
  useEffect(() => {
    if (!ready || !hasInput) return;
    let running = false;
    const fail = () =>
      setResult({
        error: "Could not start the converter. Edit the HTML to retry.",
      });
    const timer = setTimeout(() => {
      try {
        const worker = (converter.current ??= new Worker(
          new URL("./convert.worker.ts", import.meta.url),
          {
            type: "module",
          },
        ));
        worker.onmessage = ({ data }) => {
          running = false;
          setResult(data);
        };
        worker.onerror = fail;
        running = true;
        worker.postMessage({ source, options });
      } catch {
        fail();
      }
    }, 120);
    return () => {
      clearTimeout(timer);
      if (running) {
        converter.current?.terminate();
        converter.current = null;
      }
    };
  }, [source, options, ready, hasInput]);

  function change(next: Partial<HtmlToMdOptions>) {
    setResult({});
    setOptions({ ...options, ...next });
  }
  const output = result.output ?? "";
  return (
    <div className={styles.converter}>
      <TextWorkspace
        inputFormat="HTML"
        source={source}
        onChange={(text) => {
          if (text === source) return;
          setResult({});
          setSource(text);
        }}
        example={example}
        accept=".html,.htm"
        output={output}
        controls={
          <div className={styles.settings}>
            <label>
              Headings
              <select
                value={options.headingStyle}
                onChange={(e) =>
                  change({
                    headingStyle: e.target
                      .value as HtmlToMdOptions["headingStyle"],
                  })
                }
              >
                <option value="atx"># Heading</option>
                <option value="setext">Underlined</option>
              </select>
            </label>
            <label>
              Bullet style
              <select
                value={options.bulletListMarker}
                onChange={(e) =>
                  change({
                    bulletListMarker: e.target
                      .value as HtmlToMdOptions["bulletListMarker"],
                  })
                }
              >
                <option value="-">-</option>
                <option value="*">*</option>
                <option value="+">+</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={options.includeImages}
                onChange={(e) => change({ includeImages: e.target.checked })}
              />
              Include images
            </label>
          </div>
        }
        status={
          <>
            <span>
              {output.length} {output.length === 1 ? "character" : "characters"}
            </span>
            <span>Powered by Rehype &amp; Remark</span>
          </>
        }
      >
        {result.error ? (
          <p role="alert" className={styles.error}>
            {result.error}
          </p>
        ) : output ? (
          <pre className={styles.output} data-markdown-output="">
            {output}
          </pre>
        ) : (
          <span className={styles.placeholder} role="status">
            {!hasInput
              ? "Markdown appears here"
              : result.output === undefined
                ? "Converting…"
                : "No convertible content"}
          </span>
        )}
      </TextWorkspace>
    </div>
  );
}

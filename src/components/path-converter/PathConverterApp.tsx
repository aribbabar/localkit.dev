import shared from "../ui/Shared.module.css";
import styles from "./PathConverterApp.module.css";
import { useState, useCallback } from "react";

type SlashDirection = "forward" | "backward";

function convert(input: string, direction: SlashDirection): string {
  if (direction === "forward") return input.replace(/\\/g, "/");
  return input.replace(/\//g, "\\");
}

function detect(input: string): SlashDirection | null {
  const hasBack = input.includes("\\");
  const hasFwd = input.includes("/");
  if (hasBack && !hasFwd) return "backward";
  if (hasFwd && !hasBack) return "forward";
  return null;
}

export default function PathConverterApp() {
  const [input, setInput] = useState("");
  const [direction, setDirection] = useState<SlashDirection>("forward");
  const [copied, setCopied] = useState(false);

  const output = convert(input, direction);
  const detected = detect(input);

  const handleInput = useCallback((val: string) => {
    setInput(val);
    setCopied(false);
    // Auto-detect and set the opposite direction
    const det = detect(val);
    if (det === "backward") setDirection("forward");
    else if (det === "forward") setDirection("backward");
  }, []);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(output).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, [output]);

  const handleSwap = useCallback(() => {
    setInput(output);
    setDirection((d) => (d === "forward" ? "backward" : "forward"));
    setCopied(false);
  }, [output]);

  return (
    <div className={shared.sections}>
      {/* Direction toggle */}
      <div className={shared.row}>
        <span className={styles.label}>Convert to:</span>
        <div className={shared.segments}>
          <button
            onClick={() => setDirection("forward")}
            className={`${styles.option} ${
              direction === "forward" ? styles.selected : styles.idle
            }`}
          >
            Forward slash <code className={styles.example}>/</code>
          </button>
          <button
            onClick={() => setDirection("backward")}
            className={`${styles.option} ${
              direction === "backward" ? styles.selected : styles.idle
            }`}
          >
            Backslash <code className={styles.example}>\</code>
          </button>
        </div>
      </div>

      {/* Input */}
      <div>
        <label className={shared.fieldLabel}>
          Input path
          {detected && (
            <span className={styles.separator}>
              (detected: {detected === "forward" ? "/" : "\\"} slashes)
            </span>
          )}
        </label>
        <textarea
          value={input}
          onChange={(e) => handleInput(e.target.value)}
          placeholder="C:\Users\me\project\src\index.ts"
          rows={3}
          className={styles.input}
          spellCheck={false}
        />
      </div>

      {/* Output */}
      <div>
        <div className={shared.fieldHeader}>
          <label className={shared.label}>Output</label>
          <div className={shared.actions}>
            <button
              onClick={handleSwap}
              disabled={!input}
              className={styles.convert}
              title="Swap input and output"
            >
              <svg
                className={shared.actionIcon}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
                />
              </svg>
              Swap
            </button>
            <button
              onClick={handleCopy}
              disabled={!output}
              className={styles.copy}
            >
              {copied ? (
                <>
                  <svg
                    className={shared.actionIcon}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4.5 12.75l6 6 9-13.5"
                    />
                  </svg>
                  Copied
                </>
              ) : (
                <>
                  <svg
                    className={shared.actionIcon}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9.75a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184"
                    />
                  </svg>
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
        <div className={styles.output}>
          {output || (
            <span className={shared.faint}>
              Converted path will appear here...
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

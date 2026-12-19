import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowsLeftRight";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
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
              <ArrowsLeftRightIcon
                aria-hidden="true"
                className={shared.actionIcon}
              />
              Swap
            </button>
            <button
              onClick={handleCopy}
              disabled={!output}
              className={styles.copy}
            >
              {copied ? (
                <>
                  <CheckIcon aria-hidden="true" className={shared.actionIcon} />
                  Copied
                </>
              ) : (
                <>
                  <CopyIcon aria-hidden="true" className={shared.actionIcon} />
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

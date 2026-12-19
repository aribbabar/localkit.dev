import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowsLeftRight";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import shared from "../ui/Shared.module.css";
import styles from "./PathConverterApp.module.css";
import { useState, useRef, useEffect } from "react";
import { isComposing } from "../../lib/keyboard";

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
  const [manual, setManual] = useState(false);
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const outputRef = useRef<HTMLTextAreaElement>(null);
  const copyRequest = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const output = convert(input, direction);

  useEffect(
    () => () => {
      copyRequest.current++;
      window.clearTimeout(timer.current);
    },
    [],
  );

  function resetCopy() {
    // A pending clipboard write can finish after the user changes the path.
    copyRequest.current++;
    window.clearTimeout(timer.current);
    setStatus("idle");
  }

  function handleInput(value: string) {
    resetCopy();
    setInput(value);
    if (!value) {
      setManual(false);
      setDirection("forward");
    } else if (!manual) {
      const detected = detect(value);
      if (detected)
        setDirection(detected === "forward" ? "backward" : "forward");
    }
  }

  function chooseDirection(next: SlashDirection) {
    resetCopy();
    setManual(true);
    setDirection(next);
  }

  async function handleCopy() {
    if (!output) return;
    resetCopy();
    const request = copyRequest.current;
    try {
      await navigator.clipboard.writeText(output);
      if (request !== copyRequest.current) return;
      setStatus("copied");
      timer.current = window.setTimeout(() => setStatus("idle"), 1500);
    } catch {
      if (request !== copyRequest.current) return;
      outputRef.current?.focus();
      outputRef.current?.select();
      setStatus("failed");
    }
  }

  return (
    <div
      className={shared.sections}
      onKeyDown={(event) => {
        if (
          output &&
          event.key === "Enter" &&
          (event.ctrlKey || event.metaKey) &&
          !isComposing(event.nativeEvent)
        ) {
          event.preventDefault();
          if (!event.repeat) void handleCopy();
        }
      }}
    >
      <div
        className={shared.segments}
        role="group"
        aria-label="Output separator"
      >
        <button
          type="button"
          className={styles.option}
          aria-pressed={direction === "forward"}
          onClick={() => chooseDirection("forward")}
        >
          Forward slash <code aria-hidden="true">/</code>
        </button>
        <button
          type="button"
          className={styles.option}
          aria-pressed={direction === "backward"}
          onClick={() => chooseDirection("backward")}
        >
          Backslash <code aria-hidden="true">\</code>
        </button>
      </div>
      <div>
        <div className={shared.fieldHeader}>
          <label htmlFor="path-input" className={shared.label}>
            Input path
          </label>
          <button
            type="button"
            className={styles.secondary}
            disabled={!input}
            onClick={() => {
              handleInput("");
              inputRef.current?.focus();
            }}
          >
            <XIcon aria-hidden="true" className={shared.actionIcon} />
            Clear
          </button>
        </div>
        <textarea
          id="path-input"
          ref={inputRef}
          value={input}
          onChange={(e) => handleInput(e.target.value)}
          placeholder="C:\Users\me\project\src\index.ts"
          rows={3}
          className={styles.field}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
        />
      </div>
      <div>
        <div className={shared.fieldHeader}>
          <label htmlFor="path-output" className={shared.label}>
            Output
          </label>
          <div className={shared.actions}>
            <button
              type="button"
              onClick={() => {
                setInput(output);
                chooseDirection(
                  direction === "forward" ? "backward" : "forward",
                );
              }}
              disabled={!input}
              className={styles.secondary}
              title="Swap input and output"
            >
              <ArrowsLeftRightIcon
                aria-hidden="true"
                className={shared.actionIcon}
              />
              Swap
            </button>
            <button
              type="button"
              onClick={handleCopy}
              disabled={!output}
              className={styles.copy}
              aria-keyshortcuts="Control+Enter Meta+Enter"
              title="Copy (Ctrl + Enter or Cmd + Enter)"
            >
              {status === "copied" ? (
                <CheckIcon aria-hidden="true" className={shared.actionIcon} />
              ) : (
                <CopyIcon aria-hidden="true" className={shared.actionIcon} />
              )}
              <span aria-live="polite">
                {status === "copied" ? "Copied" : "Copy"}
              </span>
            </button>
          </div>
        </div>
        <textarea
          id="path-output"
          ref={outputRef}
          readOnly
          value={output}
          rows={3}
          className={styles.field}
          spellCheck={false}
        />
        {status === "failed" && (
          <p role="alert" className={shared.caption}>
            Couldn’t access the clipboard. Copy the selected output manually.
          </p>
        )}
      </div>
    </div>
  );
}

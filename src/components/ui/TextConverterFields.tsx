import { useClipboard } from "../../hooks/useClipboard";
import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowsLeftRight";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import shared from "./Shared.module.css";
import styles from "./TextConverterFields.module.css";
import { useRef, useEffect, type ReactNode } from "react";
import { isComposing, onCompositionEnd } from "../../lib/keyboard";

interface Props {
  children: ReactNode;
  id: string;
  mode: string;
  input: string;
  output: string;
  inputLabel: string;
  placeholder: string;
  onInput: (value: string) => void;
  onSwap?: () => void;
}
export default function TextConverterFields({
  children,
  id,
  mode,
  input,
  output,
  inputLabel,
  placeholder,
  onInput,
  onSwap,
}: Props) {
  const { status, copy, reset: resetCopy } = useClipboard();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const outputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(resetCopy, [input, output, mode, resetCopy]);
  async function handleCopy() {
    if (output && (await copy(output)) === false) {
      outputRef.current?.focus();
      outputRef.current?.select();
    }
  }
  return (
    <div
      className={shared.sections}
      onCompositionEnd={onCompositionEnd}
      onKeyDown={(event) => {
        const composing = isComposing(event.nativeEvent);
        if (
          output &&
          event.key === "Enter" &&
          (event.ctrlKey || event.metaKey) &&
          !composing
        ) {
          event.preventDefault();
          if (!event.repeat) void handleCopy();
        }
      }}
    >
      {children}
      <div>
        <div className={shared.fieldHeader}>
          <label htmlFor={id + "-input"} className={shared.label}>
            {inputLabel}
          </label>
          <button
            type="button"
            className={styles.secondary}
            disabled={!input}
            onClick={() => {
              onInput("");
              inputRef.current?.focus();
            }}
          >
            <XIcon aria-hidden="true" className={shared.actionIcon} />
            Clear
          </button>
        </div>
        <textarea
          id={id + "-input"}
          ref={inputRef}
          value={input}
          onChange={(e) => onInput(e.target.value)}
          placeholder={placeholder}
          rows={3}
          className={styles.field}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
        />
      </div>
      <div>
        <div className={shared.fieldHeader}>
          <label htmlFor={id + "-output"} className={shared.label}>
            Output
          </label>
          <div className={shared.actions}>
            {onSwap && (
              <button
                type="button"
                onClick={onSwap}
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
            )}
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
          id={id + "-output"}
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

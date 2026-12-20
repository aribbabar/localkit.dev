import { SlidersHorizontalIcon } from "@phosphor-icons/react/dist/ssr/SlidersHorizontal";
import type { Options } from "../../lib/text-diff";
import { useEffect, useRef } from "react";
import s from "./TextDiff.module.css";
export type Display = {
  wrap: boolean;
  sync: boolean;
  highlight: boolean;
  context: "All lines" | "Collapse unchanged" | "Differences only";
};
export const initialDisplay: Display = {
  wrap: true,
  sync: true,
  highlight: true,
  context: "All lines",
};
export default function DiffSettings({
  options,
  setOptions,
  display,
  setDisplay,
  unified,
}: {
  options: Options;
  setOptions: (o: Options) => void;
  display: Display;
  setDisplay: (o: Display) => void;
  unified: boolean;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function dismiss(e: Event) {
      if (menu.current && !menu.current.contains(e.target as Node))
        menu.current.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);
  return (
    <details
      ref={menu}
      className={s.settings}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.currentTarget.open = false;
          e.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary>
        <SlidersHorizontalIcon />
        Settings
      </summary>
      <div className={s.menu}>
        <strong>Comparison</strong>
        {(
          [
            ["ignoreCase", "Ignore case"],
            ["ignoreWhitespace", "Ignore whitespace"],
            ["ignoreBlank", "Ignore blank lines"],
          ] as const
        ).map(([key, label]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={options[key]}
              onChange={(e) =>
                setOptions({ ...options, [key]: e.target.checked })
              }
            />
            {label}
          </label>
        ))}
        <strong>Display</strong>
        {(
          [
            ["highlight", "Highlight changes"],
            ["wrap", "Wrap long lines"],
            ["sync", "Synchronize scrolling"],
          ] as const
        ).map(([key, label]) => (
          <label key={key}>
            <input
              type="checkbox"
              disabled={unified && key === "sync"}
              checked={display[key]}
              onChange={(e) =>
                setDisplay({ ...display, [key]: e.target.checked })
              }
            />
            {label}
          </label>
        ))}
      </div>
    </details>
  );
}

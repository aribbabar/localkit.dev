import { useEffect, useRef, useState } from "react";
import { languages, type Language } from "../../lib/ocr";
import { scan } from "../../lib/image-redactor/detection";
import type { Mask } from "../../lib/image-redactor/geometry";
import s from "./ImageRedactorApp.module.css";

export default function DetectionPanel({
  image,
  add,
  busy,
  setBusy,
}: {
  image: ImageBitmap;
  add: (items: Awaited<ReturnType<typeof scan>>["found"]) => void;
  busy: boolean;
  setBusy: (v: boolean) => void;
}) {
  const [faces, setFaces] = useState(true),
    [personal, setPersonal] = useState(true);
  const [terms, setTerms] = useState(""),
    [language, setLanguage] = useState<Language>("eng");
  const [status, setStatus] = useState("");
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  const keywords = terms
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  async function run() {
    const controller = new AbortController();
    job.current = controller;
    setBusy(true);
    try {
      const { found, notes } = await scan(
        image,
        { faces, personal, keywords, language },
        setStatus,
        controller.signal,
      );
      controller.signal.throwIfAborted();
      if (found.length) add(found);
      setStatus(
        [found.length + " found. Check for missed details.", ...notes].join(
          " ",
        ),
      );
    } catch {
      setStatus(
        controller.signal.aborted
          ? "Scan cancelled."
          : "Scan failed. Try again or draw manually.",
      );
    } finally {
      controller.abort();
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>Auto-detect</h2>
      <div className={s.row}>
        <label>
          <input
            type="checkbox"
            disabled={busy}
            checked={faces}
            onChange={(e) => setFaces(e.target.checked)}
          />{" "}
          Faces
        </label>
        <label>
          <input
            type="checkbox"
            disabled={busy}
            checked={personal}
            onChange={(e) => setPersonal(e.target.checked)}
          />{" "}
          Personal info
        </label>
      </div>
      <input
        aria-label="Custom keywords"
        type="text"
        disabled={busy}
        placeholder="Keywords, separated by commas"
        value={terms}
        onChange={(e) => setTerms(e.target.value)}
      />
      {(personal || keywords.length > 0) && (
        <label>
          Text language
          <select
            disabled={busy}
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
          >
            {Object.entries(languages).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      )}
      {busy ? (
        <button onClick={() => job.current?.abort()}>Cancel scan</button>
      ) : (
        <button
          disabled={!faces && !personal && !keywords.length}
          onClick={run}
        >
          Scan image
        </button>
      )}
      <small role="status">{status}</small>
    </section>
  );
}

export function Review({
  masks,
  id,
  select,
  toggle,
}: {
  masks: Mask[];
  id?: number;
  select: (id: number) => void;
  toggle: (ids: number[], value: boolean) => void;
}) {
  return (
    <section>
      <h2>
        Masks ({masks.filter((m) => m.enabled).length}/{masks.length})
      </h2>
      <div className={s.list}>
        {Object.entries(Object.groupBy(masks, (m) => m.category)).map(
          ([category, items]) =>
            items && (
              <div key={category}>
                {items.length > 1 && (
                  <label>
                    <input
                      type="checkbox"
                      checked={items.every((m) => m.enabled)}
                      onChange={(e) =>
                        toggle(
                          items.map((m) => m.id),
                          e.target.checked,
                        )
                      }
                    />
                    All {category} ({items.length})
                  </label>
                )}
                {items.map((m, i) => (
                  <div className={s.row} key={m.id}>
                    <input
                      aria-label={"Enable " + category + " " + (i + 1)}
                      type="checkbox"
                      checked={m.enabled}
                      onChange={(e) => toggle([m.id], e.target.checked)}
                    />
                    <button
                      aria-pressed={m.id === id}
                      onClick={() => select(m.id)}
                    >
                      {category} {i + 1}
                      {m.uncertain ? " · Check" : ""}
                    </button>
                  </div>
                ))}
              </div>
            ),
        )}
      </div>
    </section>
  );
}

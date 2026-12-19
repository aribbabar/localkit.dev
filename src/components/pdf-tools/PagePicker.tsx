import { useEffect, useState } from "react";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { FileIcon } from "@phosphor-icons/react/dist/ssr/File";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import { formatPageRange, parsePageRange } from "../../lib/page-ranges";
import { pageThumbnails } from "../../workers/pdf";
import type { PdfDocumentProps } from "./shared";
import shared from "../ui/Shared.module.css";
import styles from "./PagePicker.module.css";

const batchSize = 6;

function Preview({ blob }: { blob: Blob | null | undefined }) {
  const url = useObjectUrl(blob);
  if (blob === null) return <FileIcon size={32} aria-hidden="true" />;
  return url ? (
    <img src={url} alt="" draggable={false} />
  ) : (
    <span className={styles.placeholder} />
  );
}

interface Props extends PdfDocumentProps {
  value: string;
  onChange: (value: string) => void;
}

export default function PagePicker({
  file,
  pageCount,
  value,
  onChange,
}: Props) {
  const [start, setStart] = useState(0);
  const [batch, setBatch] = useState<{
    start: number;
    pages: (Blob | null)[];
  }>();
  const end = Math.min(start + batchSize, pageCount);
  const selected = new Set(parsePageRange(value, pageCount));
  useEffect(() => {
    let active = true;
    pageThumbnails(file, start, batchSize)
      .then((pages) => {
        if (active) setBatch({ start, pages });
      })
      .catch(() => {
        if (active) setBatch({ start, pages: Array(batchSize).fill(null) });
      });
    return () => {
      active = false;
    };
  }, [file, start]);

  function toggle(index: number) {
    const next = new Set(selected);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    onChange(formatPageRange(next));
  }
  return (
    <div className={styles.picker}>
      <div className={styles.toolbar}>
        <div className={styles.group}>
          <h3 className={shared.heading}>Pages</h3>
          <span className={styles.count} aria-live="polite">
            {selected.size} selected
          </span>
        </div>
        <div className={styles.group}>
          <button
            type="button"
            disabled={selected.size === pageCount}
            onClick={() => onChange(pageCount === 1 ? "1" : `1-${pageCount}`)}
          >
            Select all
          </button>
          <button type="button" disabled={!value} onClick={() => onChange("")}>
            Clear
          </button>
        </div>
      </div>
      <div className={styles.grid}>
        {Array.from({ length: end - start }, (_, i) => {
          const index = start + i;
          const checked = selected.has(index);
          return (
            <button
              type="button"
              key={index}
              className={styles.page}
              aria-label={`Page ${index + 1}`}
              aria-pressed={checked}
              onClick={() => toggle(index)}
            >
              <span className={styles.sheet}>
                <Preview
                  blob={batch?.start === start ? batch.pages[i] : undefined}
                />
              </span>
              <span className={styles.number}>{index + 1}</span>
              <span className={styles.check}>
                {checked && (
                  <CheckIcon weight="bold" size={13} aria-hidden="true" />
                )}
              </span>
            </button>
          );
        })}
      </div>
      {pageCount > batchSize && (
        <div className={styles.pager}>
          <button
            type="button"
            disabled={start === 0}
            aria-label="Previous pages"
            onClick={() => setStart(start - batchSize)}
          >
            <CaretLeftIcon size={16} />
          </button>
          <span>
            {start + 1}–{end} of {pageCount}
          </span>
          <button
            type="button"
            disabled={end === pageCount}
            aria-label="Next pages"
            onClick={() => setStart(end)}
          >
            <CaretRightIcon size={16} />
          </button>
        </div>
      )}
      <label className={styles.range}>
        <span>Page range</span>
        <input
          className={shared.input}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g. 1-3, 5"
          type="text"
        />
      </label>
    </div>
  );
}

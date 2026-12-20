import { useState, useRef, useEffect, type ReactNode } from "react";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { downloadBlob } from "../../lib/files";
import {
  needsReview,
  trackEdit,
  output,
  exportText,
  type Input,
  type WordBox,
} from "../../lib/ocr";
import ImagePreview, { ImageAdjustments } from "./ImagePreview";
import shared from "../ui/Shared.module.css";
import styles from "./ImageToTextTool.module.css";

export default function ReviewWorkspace({
  item,
  update,
  busy,
  reading,
  report,
}: {
  item: Input;
  update: (change: Partial<Input>) => void;
  busy: boolean;
  reading: boolean;
  report: (error: string) => void;
}) {
  const editor = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const text = item ? output(item) : "";
  useEffect(() => setCopied(false), [item]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      editor.current?.select();
      report("Copy was blocked. Copy the selected text manually.");
    }
  }

  const [active, setActive] = useState<WordBox>();
  const [image, setImage] = useState(false);
  const mirror = useRef<HTMLDivElement>(null);
  const result = item.changed ? undefined : item.result;
  const uncertain = result?.boxes.filter(needsReview) ?? [];
  const current = active && uncertain.includes(active) ? active : undefined;
  const showImage = image || !item.result;
  const highlighted: ReactNode[] = [];
  let pos = 0;
  for (const box of uncertain) {
    highlighted.push(
      text.slice(pos, box.start),
      <mark key={box.start} data-active={box === current}>
        {box.word}
      </mark>,
    );
    pos = box.start + box.word.length;
  }
  highlighted.push(text.slice(pos));
  useEffect(() => {
    setActive(undefined);
    setImage(false);
  }, [item.result?.text, reading]);
  function focusWord(box: WordBox) {
    setActive(box);
    setImage(false);
    requestAnimationFrame(() => {
      const el = editor.current;
      if (!el || box.start < 0) return;
      el.focus({ preventScroll: true });
      el.setSelectionRange(box.start, box.start + box.word.length);
      const mark = mirror.current?.querySelector<HTMLElement>(
        'mark[data-active="true"]',
      );
      if (mark) el.scrollTop = mark.offsetTop - el.clientHeight / 2;
    });
  }
  function verify() {
    if (!current || !result) return;
    update({
      result: {
        ...result,
        boxes: result.boxes.map((box) =>
          box === current ? { ...box, verified: true } : box,
        ),
      },
    });
    const next = uncertain[(uncertain.indexOf(current) + 1) % uncertain.length];
    if (next !== current) focusWord(next);
    else setActive(undefined);
  }
  function adjust(settings: Input["settings"]) {
    setActive(undefined);
    update({ settings, changed: !!item.result });
  }
  return (
    <div className={styles.workspace} data-image={showImage}>
      {item.result && (
        <div
          className={`${shared.segments} ${styles.switcher}`}
          role="group"
          aria-label="View"
        >
          <button aria-pressed={!showImage} onClick={() => setImage(false)}>
            Text
          </button>
          <button aria-pressed={showImage} onClick={() => setImage(true)}>
            Image
          </button>
        </div>
      )}
      <ImagePreview
        item={item}
        active={active}
        disabled={busy}
        change={adjust}
        focusWord={focusWord}
      />
      <section className={`${shared.card} ${styles.output}`}>
        <div className={`${shared.toolbar} ${styles.header}`}>
          <h2 className={shared.heading}>Extracted text</h2>
          <div className={`${shared.options} ${styles.row}`}>
            <button disabled={!text} onClick={copy}>
              <CopyIcon className={shared.icon} />
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              disabled={!text}
              onClick={() => {
                const f = exportText(item);
                downloadBlob(f.blob, f.name);
              }}
            >
              <DownloadSimpleIcon className={shared.icon} />
              Save .txt
            </button>
          </div>
        </div>
        <div className={styles.editor}>
          <div className={styles.mirror} ref={mirror} aria-hidden="true">
            {highlighted}
            {text.endsWith("\n") ? "\n" : null}
          </div>
          <textarea
            ref={editor}
            aria-label="Extracted text"
            readOnly={!item.result || reading}
            onScroll={(e) => {
              if (mirror.current)
                mirror.current.scrollTop = e.currentTarget.scrollTop;
            }}
            spellCheck={false}
            value={text}
            placeholder={
              item.result
                ? "No text found. Try another layout or adjust the image."
                : "Text will appear here after extraction."
            }
            onChange={(e) => {
              if (!item.result) return;
              const edited = e.target.value;
              update({
                edited,
                result: {
                  ...item.result,
                  boxes: trackEdit(item.result.boxes, text, edited),
                },
              });
              setActive(undefined);
            }}
          />
        </div>
        <div className={`${shared.label} ${styles.footer}`}>
          <span>
            {text.match(/\S+/g)?.length ?? 0} words · {text.length} characters
          </span>
          {item.changed ? (
            <span>Image changed. Extract again to update text.</span>
          ) : (
            item.result && <span>{item.result.confidence}% OCR confidence</span>
          )}
        </div>
      </section>

      {uncertain.length > 0 && (
        <div className={styles.review}>
          <span>
            {uncertain.length} {uncertain.length === 1 ? "word" : "words"} to
            check
          </span>
          {current && (
            <>
              <strong>
                {current.word} · {Math.round(current.confidence)}%
              </strong>
              <button
                disabled={reading}
                onClick={verify}
                className={shared.secondaryButton}
              >
                Verify
              </button>
            </>
          )}
          <button
            className={shared.primary}
            onClick={() =>
              focusWord(
                uncertain[
                  current
                    ? (uncertain.indexOf(current) + 1) % uncertain.length
                    : 0
                ],
              )
            }
          >
            {current ? "Next word" : "Review words"} →
          </button>
        </div>
      )}
      <ImageAdjustments
        settings={item.settings}
        disabled={busy}
        change={adjust}
      />
    </div>
  );
}

import styles from "./CodeFormatterApp.module.css";
/** Inject line number spans into each shiki `<span class="line">` element. */
function injectLineNumbers(html: string): string {
  let lineNum = 0;
  return html.replace(/<span class="line"/g, () => {
    lineNum++;
    return `<span class="line" data-line="${lineNum}"`;
  });
}

export default function CodeImageContent({
  code,
  highlightedHtml,
  showLineNumbers,
}: {
  code: string;
  highlightedHtml: string;
  showLineNumbers: boolean;
}) {
  const lineCount = code.split("\n").length;
  const gutterChars = String(lineCount).length;

  const finalHtml = showLineNumbers
    ? injectLineNumbers(highlightedHtml)
    : highlightedHtml;

  return (
    <div
      className={showLineNumbers ? styles.numbered : undefined}
      style={{ "--gutter": gutterChars + "ch" } as React.CSSProperties}
    >
      <div
        className={styles.source}
        dangerouslySetInnerHTML={{ __html: finalHtml }}
      />
    </div>
  );
}

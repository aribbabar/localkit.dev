import { useEffect, useState } from "react";
import { ArrowSquareOutIcon } from "@phosphor-icons/react/dist/ssr/ArrowSquareOut";
import type { Source } from "./Import";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";

const destinations: Record<string, string> = {
  "csv-viewer": "Editor",
  "csv-cleaner": "Cleaner",
  "csv-validator": "Validator",
  "data-profiler": "Data Profiler",
  "csv-anonymizer": "Anonymizer",
  "csv-splitter": "Splitter",
  "csv-to-json": "CSV to JSON",
  "csv-to-sql": "CSV to SQL",
  "csv-diff": "Compare",
};

export default function OpenIn({ get }: { get: () => Source }) {
  const [target, choose] = useState("");
  const [error, report] = useState("");
  function launch() {
    report("");
    const tab = window.open("/tools/" + target + "/#transfer", "_blank");
    if (!tab) {
      report("Allow pop-ups to open another tool.");
      return;
    }
    // Only send to the tab we opened, after its React workspace has mounted.
    function ready(event: MessageEvent) {
      if (
        event.origin !== location.origin ||
        event.source !== tab ||
        event.data !== "csv-ready"
      )
        return;
      cleanup();
      tab?.postMessage({ kind: "csv-source", source: get() }, location.origin);
    }
    function cleanup() {
      window.removeEventListener("message", ready);
      clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      cleanup();
      report("Transfer timed out. Try again.");
    }, 30000);
    window.addEventListener("message", ready);
  }
  return (
    <div className={s.transfer}>
      <select
        className={ui.select}
        aria-label="Destination tool"
        value={target}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="" disabled>
          Open in…
        </option>
        {Object.entries(destinations).map(([slug, label]) => (
          <option key={slug} value={slug}>
            {label}
          </option>
        ))}
      </select>
      <button
        className={ui.secondaryButton}
        aria-label="Open in new tab"
        title="Open in new tab"
        disabled={!target}
        onClick={launch}
      >
        <ArrowSquareOutIcon size={17} />
      </button>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}

export function useTransfer(receive: (source: Source) => void) {
  useEffect(() => {
    if (location.hash !== "#transfer" || !window.opener) return;
    function accept(event: MessageEvent) {
      if (
        event.origin !== location.origin ||
        event.source !== window.opener ||
        event.data?.kind !== "csv-source"
      )
        return;
      window.removeEventListener("message", accept);
      window.opener = null;
      history.replaceState(history.state, "", location.pathname);
      receive(event.data.source);
    }
    window.addEventListener("message", accept);
    window.opener.postMessage("csv-ready", location.origin);
    return () => window.removeEventListener("message", accept);
  }, []);
}

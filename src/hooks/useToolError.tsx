import { useState } from "react";

export function useToolError() {
  const [message, reportError] = useState("");
  const errorNotice = message && (
    <div
      role="alert"
      className="col-span-full flex items-center justify-between gap-4 rounded-lg border border-accent-red p-3 text-sm break-words"
    >
      <span>{message}</span>
      <button
        type="button"
        className="underline"
        onClick={() => reportError("")}
      >
        Dismiss
      </button>
    </div>
  );
  return { errorNotice, reportError };
}

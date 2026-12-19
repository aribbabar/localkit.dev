import styles from "./useToolError.module.css";
import { useState } from "react";

export function useToolError() {
  const [message, reportError] = useState("");
  const errorNotice = message && (
    <div role="alert" className={styles.error}>
      <span>{message}</span>
      <button
        type="button"
        className={styles.retry}
        onClick={() => reportError("")}
      >
        Dismiss
      </button>
    </div>
  );
  return { errorNotice, reportError };
}

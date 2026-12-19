import styles from "./CancelProcessing.module.css";
export default function CancelProcessing({ cancel }: { cancel: () => void }) {
  return (
    <button type="button" className={styles.cancel} onClick={cancel}>
      Cancel processing
    </button>
  );
}

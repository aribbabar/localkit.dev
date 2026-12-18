export default function CancelProcessing({ cancel }: { cancel: () => void }) {
  return (
    <button type="button" className="text-sm underline" onClick={cancel}>
      Cancel processing
    </button>
  );
}

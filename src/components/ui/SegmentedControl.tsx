import shared from "./Shared.module.css";
import styles from "./SegmentedControl.module.css";

type Option = string | { value: string; label: string; ariaLabel?: string };

interface Props {
  label: string;
  options: readonly Option[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export default function SegmentedControl({
  label,
  options,
  value,
  onChange,
  disabled,
}: Props) {
  return (
    <div
      className={`${shared.segments} ${styles.group}`}
      role="group"
      aria-label={label}
    >
      {options.map((option) => {
        const item =
          typeof option === "string"
            ? { value: option, label: option }
            : option;
        return (
          <button
            type="button"
            key={item.value}
            data-value={item.value}
            aria-label={item.ariaLabel}
            aria-pressed={item.value === value}
            disabled={disabled}
            onClick={() => {
              if (value !== item.value) onChange(item.value);
            }}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

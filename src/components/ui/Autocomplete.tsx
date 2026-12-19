import styles from "./Autocomplete.module.css";
import shared from "./Shared.module.css";
import { isComposing } from "../../lib/keyboard";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

export interface AutocompleteOption {
  id: string;
  label: string;
  description?: string;
}

interface AutocompleteProps {
  id: string;
  label: string;
  options: AutocompleteOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyLabel?: string;
}

export default function Autocomplete({
  id,
  label,
  options,
  value,
  onChange,
  placeholder = "Search...",
  emptyLabel = "No matches found",
}: AutocompleteProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const suppressFocusOpenRef = useRef(false);
  const listboxId = `${id}-listbox`;
  const selectedOption = options.find((option) => option.id === value);

  useEffect(() => {
    if (!isOpen) {
      setQuery(selectedOption?.label ?? "");
    }
  }, [isOpen, selectedOption?.label]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase().replaceAll("-", " ");
    if (!normalizedQuery) return options;

    return options.filter((option) => {
      const haystack =
        `${option.label} ${option.description ?? ""}`.toLowerCase();
      const searchable = haystack.replaceAll("-", " ");
      return normalizedQuery
        .split(/\s+/)
        .every((term) => searchable.includes(term));
    });
  }, [options, query]);

  function openList() {
    setIsOpen(true);
    setActiveIndex(0);
  }

  function focusInput(openOnFocus = true) {
    suppressFocusOpenRef.current = !openOnFocus;
    inputRef.current?.focus({ preventScroll: true });

    if (!openOnFocus) {
      window.setTimeout(() => {
        suppressFocusOpenRef.current = false;
      }, 0);
    }
  }

  function closeList() {
    setIsOpen(false);
    setQuery(selectedOption?.label ?? "");
  }

  function chooseOption(option: AutocompleteOption) {
    onChange(option.id);
    setQuery(option.label);
    setIsOpen(false);
    focusInput(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (isComposing(event.nativeEvent)) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen) {
        openList();
        return;
      }

      setActiveIndex((index) =>
        Math.min(index + 1, filteredOptions.length - 1),
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && isOpen) {
      event.preventDefault();
      const option = filteredOptions[activeIndex];
      if (option) chooseOption(option);
    } else if (event.key === "Escape") {
      closeList();
    }
  }

  return (
    <div ref={rootRef} className={styles.container}>
      <label htmlFor={id} className={shared.fieldLabel}>
        {label}
      </label>
      <div className={styles.container}>
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={isOpen}
          aria-activedescendant={
            isOpen && filteredOptions[activeIndex]
              ? `${id}-option-${filteredOptions[activeIndex].id}`
              : undefined
          }
          value={isOpen ? query : (selectedOption?.label ?? query)}
          onChange={(event) => {
            setQuery(event.target.value);
            openList();
          }}
          onFocus={() => {
            if (suppressFocusOpenRef.current) return;
            openList();
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={styles.input}
        />
        <button
          type="button"
          aria-label={isOpen ? "Close model list" : "Open model list"}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (isOpen) {
              closeList();
              focusInput(false);
              return;
            }

            openList();
            focusInput();
          }}
          className={styles.toggle}
        >
          <svg
            className={`${styles.chevron} ${isOpen ? shared.expanded : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 9l6 6 6-6"
            />
          </svg>
        </button>
      </div>

      {isOpen && (
        <div id={listboxId} role="listbox" className={styles.menu}>
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option, index) => (
              <button
                key={option.id}
                id={`${id}-option-${option.id}`}
                type="button"
                role="option"
                aria-selected={option.id === value}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => chooseOption(option)}
                className={`${styles.option} ${
                  index === activeIndex ? styles.active : styles.inactive
                }`}
              >
                <span className={styles.title}>{option.label}</span>
                {option.description && (
                  <span className={styles.description}>
                    {option.description}
                  </span>
                )}
              </button>
            ))
          ) : (
            <div className={styles.empty}>{emptyLabel}</div>
          )}
        </div>
      )}
    </div>
  );
}

import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { isComposing, onCompositionEnd } from "../../lib/keyboard";
import styles from "./Autocomplete.module.css";
import shared from "./Shared.module.css";

export interface AutocompleteOption {
  id: string;
  label: string;
  description?: string;
  group?: string;
  aliases?: readonly string[];
}

interface AutocompleteProps {
  id: string;
  label: string;
  options: readonly AutocompleteOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyLabel?: string;
  className?: string;
}

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[-_\s]+/g, " ")
    .trim();
}

function filterOptions(options: readonly AutocompleteOption[], query: string) {
  const search = normalize(query);
  if (!search) return options;
  // Exact aliases take precedence over incidental substrings (e.g. cs vs CSS).
  const exact = options.filter((option) =>
    option.aliases?.some((alias) => normalize(alias) === search),
  );
  if (search.length > 1 && exact.length) return exact;
  const terms = search.split(" ");
  return options.filter((option) => {
    const text = normalize(
      [option.label, option.description, ...(option.aliases ?? [])].join(" "),
    );
    return terms.every((term) => text.includes(term));
  });
}

export default function Autocomplete({
  id,
  label,
  options,
  value,
  onChange,
  placeholder = "Search…",
  emptyLabel = "No matches found",
  className = "",
}: AutocompleteProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const activeRow = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.id === value);
  const listboxId = id + "-listbox";
  const groups = useMemo(() => {
    const groups = new Map<string, AutocompleteOption[]>();
    for (const option of filterOptions(options, query)) {
      const group = option.group ?? "";
      const items = groups.get(group) ?? [];
      items.push(option);
      groups.set(group, items);
    }
    return [...groups];
  }, [options, query]);
  const visible = useMemo(() => groups.flatMap(([, items]) => items), [groups]);
  const index = Math.max(
    0,
    visible.findIndex((option) => option.id === activeId),
  );
  const active = visible[index];

  useLayoutEffect(() => {
    const list = menu.current;
    const field = input.current;
    if (!isOpen || !list || !field) return;
    const position = () => {
      const bounds = field.getBoundingClientRect();
      const viewport = window.visualViewport;
      const above = bounds.top - (viewport?.offsetTop ?? 0);
      const below =
        (viewport?.height ?? window.innerHeight) - above - bounds.height;
      const up = below < 300 && above > below;
      list.dataset.above = String(up);
      list.style.setProperty(
        "--available",
        Math.max(80, (up ? above : below) - 14) + "px",
      );
    };
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    window.visualViewport?.addEventListener("resize", position);
    window.visualViewport?.addEventListener("scroll", position);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      window.visualViewport?.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("scroll", position);
    };
  }, [isOpen]);

  useLayoutEffect(() => {
    const row = activeRow.current;
    const list = menu.current;
    if (!row || !list) return;
    if (index === 0) list.scrollTop = 0;
    else if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (
      row.offsetTop + row.offsetHeight >
      list.scrollTop + list.clientHeight
    )
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
  }, [isOpen, active, index, query]);

  function open() {
    setQuery("");
    setActiveId(value);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    setQuery("");
    setActiveId(undefined);
  }
  function choose(option: AutocompleteOption) {
    close();
    onChange(option.id);
  }
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (isComposing(event.nativeEvent)) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) {
        open();
        return;
      }
      const next = index + (event.key === "ArrowDown" ? 1 : -1);
      if (visible[next]) setActiveId(visible[next].id);
    } else if (event.key === "Enter" && isOpen) {
      event.preventDefault();
      if (active) choose(active);
    } else if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (
      !isOpen &&
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.currentTarget.select();
    }
  }

  return (
    <div className={styles.container + " " + className}>
      <label htmlFor={id} className={shared.fieldLabel}>
        {label}
      </label>
      <div className={styles.control}>
        <input
          ref={input}
          id={id}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listboxId : undefined}
          aria-activedescendant={
            isOpen && active ? id + "-option-" + active.id : undefined
          }
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="none"
          className={styles.input}
          placeholder={placeholder}
          value={isOpen ? query : (selected?.label ?? "")}
          onFocus={open}
          onClick={() => {
            if (!isOpen) open();
          }}
          onBlur={close}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveId(undefined);
            setOpen(true);
          }}
          onCompositionEnd={onCompositionEnd}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          tabIndex={-1}
          className={styles.toggle}
          aria-label={(isOpen ? "Close " : "Open ") + label + " list"}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (isOpen) close();
            else {
              input.current?.focus();
              open();
            }
          }}
        >
          <CaretDownIcon
            aria-hidden="true"
            className={styles.chevron + " " + (isOpen ? shared.expanded : "")}
          />
        </button>
        {isOpen && (
          <div
            ref={menu}
            className={styles.menu}
            role="listbox"
            id={listboxId}
            aria-label={label}
            onMouseDown={(event) => event.preventDefault()}
          >
            {groups.length === 0 && (
              <div className={styles.empty} role="status">
                {emptyLabel}
              </div>
            )}
            {groups.map(([group, items]) => (
              <div
                key={group}
                role={group ? "group" : undefined}
                aria-label={group || undefined}
              >
                {group && (
                  <div aria-hidden="true" className={styles.group}>
                    {group}
                  </div>
                )}
                {items.map((option) => (
                  <div
                    key={option.id}
                    id={id + "-option-" + option.id}
                    ref={option === active ? activeRow : null}
                    role="option"
                    aria-selected={option.id === value}
                    className={styles.option}
                    data-active={option === active}
                    onClick={() => choose(option)}
                  >
                    <span>
                      <span className={styles.title}>{option.label}</span>
                      {option.description && (
                        <span className={styles.description}>
                          {option.description}
                        </span>
                      )}
                    </span>
                    {option.id === value && (
                      <CheckIcon size={16} aria-hidden="true" />
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

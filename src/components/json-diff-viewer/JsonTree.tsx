import { TreeStructureIcon } from "@phosphor-icons/react/dist/ssr/TreeStructure";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/ssr/MagnifyingGlass";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { LinkSimpleIcon } from "@phosphor-icons/react/dist/ssr/LinkSimple";
import { useState, useMemo } from "react";
import { composite, pointer, type Json } from "../../lib/json-utils";
import s from "./Json.module.css";

type Node = { path: string; key: string; value: Json; depth: number };
export default function JsonTree({
  value,
  copy,
  invalid,
}: {
  value?: Json;
  copy: (text: string) => void;
  invalid: boolean;
}) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(true);
  const [exceptions, setExceptions] = useState(new Set<string>());
  const [limit, setLimit] = useState(200);
  const filter = query.trim().toLowerCase();
  const rows = useMemo(() => {
    const list: Node[] = [];
    function visit(item: Json, key: string, path: string, depth: number) {
      const group = composite(item);
      if (
        !filter ||
        key.toLowerCase().includes(filter) ||
        (!group && String(item).toLowerCase().includes(filter))
      )
        list.push({ key, path, value: item, depth });
      if (group && (filter || expanded !== exceptions.has(path)))
        for (const [name, child] of Object.entries(item))
          visit(child, name, pointer(path, name), depth + 1);
    }
    if (value !== undefined) visit(value, "$", "", 0);
    return list;
  }, [value, expanded, exceptions, filter]);
  function all(open: boolean) {
    setExpanded(open);
    setExceptions(new Set());
    setLimit(200);
  }
  return (
    <div className={s.panel}>
      <div className={s.head}>
        <strong>Tree view</strong>
        <label className={s.search}>
          <MagnifyingGlassIcon />
          <input
            type="search"
            aria-label="Search keys and values"
            placeholder="Search tree"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(200);
            }}
          />
        </label>
      </div>
      <div className={s.tree}>
        {!rows.length && (
          <div className={s.empty}>
            <TreeStructureIcon />
            {invalid
              ? "Fix the JSON to view the tree."
              : value === undefined
                ? "Open JSON to explore its structure."
                : "No matching keys or values."}
          </div>
        )}
        {rows.slice(0, limit).map(({ key, path, value: item, depth }) => {
          const group = composite(item),
            open = expanded !== exceptions.has(path);
          const size = group ? Object.keys(item).length : 0;
          return (
            <div
              className={s.branch}
              key={path}
              style={{ paddingLeft: 12 + (filter ? 0 : depth * 18) }}
              title={path || "$"}
            >
              {group && size > 0 && !filter ? (
                <button
                  aria-label={(open ? "Collapse " : "Expand ") + key}
                  aria-expanded={open}
                  onClick={() => {
                    const next = new Set(exceptions);
                    if (!next.delete(path)) next.add(path);
                    setExceptions(next);
                  }}
                >
                  {open ? <CaretDownIcon /> : <CaretRightIcon />}
                </button>
              ) : (
                <span className={s.indent} />
              )}
              <span className={s.key}>
                {filter && path ? path : key || '""'}
              </span>
              {group ? (
                <span>
                  {Array.isArray(item) ? "[" + size + "]" : "{" + size + "}"}
                </span>
              ) : (
                <>
                  :
                  <span
                    className={typeof item === "string" ? s.string : s.literal}
                  >
                    {JSON.stringify(item)}
                  </span>
                </>
              )}
              <div className={s.tools}>
                <button
                  title="Copy value"
                  aria-label={"Copy value " + path}
                  onClick={() => copy(JSON.stringify(item, null, 2))}
                >
                  <CopyIcon />
                </button>
                <button
                  title="Copy JSON Pointer"
                  aria-label={"Copy path " + path}
                  onClick={() => copy(path)}
                >
                  <LinkSimpleIcon />
                </button>
              </div>
            </div>
          );
        })}
        {rows.length > limit && (
          <button onClick={() => setLimit(limit + 200)}>Show more</button>
        )}
      </div>
      <div className={s.foot}>
        <span>
          {rows.length} {filter ? "matches" : "visible"}
        </span>
        <button disabled={!!filter || !rows.length} onClick={() => all(true)}>
          Expand all
        </button>
        <button disabled={!!filter || !rows.length} onClick={() => all(false)}>
          Collapse all
        </button>
      </div>
    </div>
  );
}

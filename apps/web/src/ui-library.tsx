import { useEffect, useRef, useState } from "react";
import { CloseIcon as X } from "@/components/icons/editing";
import {
  OpenExternalIcon as ArrowUpRight,
  ChevronRightIcon as ChevronRight,
  MenuIcon as Menu,
  SearchIcon as Search,
} from "@/components/icons/navigation";
import { MoonIcon as Moon, SunIcon as Sun } from "@/components/icons/system";
import logo from "./assets/logo.svg";
import { Button } from "./components/ui/button";
import { Kbd } from "./components/ui/kbd";
import { catalog } from "./library/catalog";
import { Overview } from "./library/overview";
import { Reference } from "./library/reference";
import "./library/library.css";

const groups = [...new Set(catalog.map((entry) => entry.group))];
const aliases: Record<string, string> = {
  header: "export, zoom, undo, redo, panel toggles, new file",
  inspector: "properties panel",
  "tool-dock": "bottom toolbar",
  "effect-picker": "shadow, glow, extrusion",
  layers: "layer tree",
};
const rank = (item: (typeof catalog)[number], term: string) => {
  if (!term || item.title.toLowerCase() === term) {
    return 0;
  }
  if (item.title.toLowerCase().includes(term)) {
    return 1;
  }
  if (aliases[item.slug]?.includes(term)) {
    return 2;
  }
  return 3;
};
const currentPage = () => location.hash.slice(1) || "overview";

export const UiLibrary = () => {
  const [page, setPage] = useState(currentPage);
  const [dark, setDark] = useState(
    () => localStorage.getItem("pp-library-theme") === "dark"
  );
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const active = catalog.find((item) => item.slug === page);
  const term = query.trim().toLowerCase();
  const results = catalog
    .filter((item) =>
      `${item.title} ${item.path} ${item.group} ${item.description} ${aliases[item.slug] ?? ""}`
        .toLowerCase()
        .includes(term)
    )
    .sort((a, b) => rank(a, term) - rank(b, term));
  const sections = term
    ? [...new Set(results.map((item) => item.group))]
    : groups;
  useEffect(() => {
    const navigate = () => {
      setPage(currentPage());
      setOpen(false);
      setQuery("");
    };
    const keydown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search.current?.select();
      }
      if (e.key === "Escape") {
        setQuery("");
        setOpen(false);
        search.current?.blur();
      }
    };
    window.addEventListener("hashchange", navigate);
    window.addEventListener("keydown", keydown);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("keydown", keydown);
    };
  }, []);
  useEffect(() => {
    document.title = `${active?.title ?? "UI Library"} · PunchPress`;
    document
      .querySelector(".lib-nav [aria-current]")
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <div className={`pp-container pp-theme__${dark ? "dark" : "light"}`}>
      <div className="library">
        <header className="lib-top">
          <Button
            aria-label="Browse components"
            className="lib-mobile"
            onClick={() => setOpen(!open)}
            size="icon-toolbar"
            variant="ghost"
          >
            {open ? <X /> : <Menu />}
          </Button>
          <a className="lib-logo" href="#overview">
            <img alt="" height={26} src={logo} width={26} />
            <strong>PunchPress</strong>
            <span>/</span> UI Library
          </a>
          <div className="lib-search">
            <Search size={15} />
            <input
              aria-label="Search components"
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && results.length) {
                  location.hash = results[0].slug;
                  setQuery("");
                  setOpen(false);
                  search.current?.blur();
                }
              }}
              placeholder="Search components…"
              ref={search}
              type="search"
              value={query}
            />
            <Kbd>⌘ K</Kbd>
          </div>
          <a className="lib-back" href="/">
            Open editor <ArrowUpRight size={14} />
          </a>
          <Button
            aria-label={dark ? "Light mode" : "Dark mode"}
            onClick={() => {
              localStorage.setItem("pp-library-theme", dark ? "light" : "dark");
              setDark(!dark);
            }}
            size="icon-toolbar"
            title={dark ? "Light mode" : "Dark mode"}
            variant="ghost"
          >
            {dark ? <Sun /> : <Moon />}
          </Button>
        </header>
        <nav aria-label="Components" className="lib-nav" data-open={open}>
          {!query && (
            <a aria-current={active ? undefined : "page"} href="#overview">
              Overview
            </a>
          )}
          {query && <div className="lib-count">{results.length} results</div>}
          {sections.map((group) => {
            const items = results.filter((entry) => entry.group === group);
            return items.length ? (
              <details key={query ? `search-${group}` : group} open>
                <summary>
                  <ChevronRight size={13} />
                  {group}
                  <span>{items.length}</span>
                </summary>
                {items.map((item) => (
                  <a
                    aria-current={item === active ? "page" : undefined}
                    href={`#${item.slug}`}
                    key={item.slug}
                  >
                    {item.title}
                  </a>
                ))}
              </details>
            ) : null;
          })}
          {results.length === 0 && (
            <Button onClick={() => setQuery("")} variant="outline">
              Clear search
            </Button>
          )}
        </nav>
        <main className="lib-main" key={page}>
          <article>
            {active ? (
              <Reference dark={dark} entry={active} />
            ) : (
              <Overview dark={dark} />
            )}
          </article>
        </main>
      </div>
    </div>
  );
};

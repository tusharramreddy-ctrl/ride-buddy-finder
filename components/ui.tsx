"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { ArrowLeft, CircleAlert, CircleCheck, Ellipsis, Info, LoaderCircle, X } from "lucide-react";

// ---------- Buttons ----------

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "dark";
export type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent shadow-sm hover:bg-accent-hover",
  secondary: "border border-field/60 bg-surface text-ink hover:border-field hover:bg-surface-2",
  ghost: "text-ink-2 hover:bg-surface-2 hover:text-ink",
  danger: "text-danger hover:bg-danger-soft",
  // "dark" is the inverted button, used for decisive confirms (delete, report).
  dark: "bg-inverse text-on-inverse hover:opacity-90",
};
const SIZES: Record<ButtonSize, string> = { sm: "h-10 px-3.5 text-sm", md: "h-11 px-4 text-sm", lg: "h-12 px-5 text-base" };

// Shared class string, so links that act like buttons look and feel identical.
export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra = "") {
  return `press inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-55 ${SIZES[size]} ${VARIANTS[variant]} ${extra}`;
}

export function Button({ variant = "primary", size = "md", loading, disabled, children, className = "", ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
    >
      {loading && <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  children,
  className = "",
  active,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={`press inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-2.5 text-sm font-medium disabled:opacity-50 ${active ? "text-accent-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"} ${className}`}
    >
      {children}
    </button>
  );
}

// "← Home" style back link at the top of a page.
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
    >
      <ArrowLeft aria-hidden className="h-4 w-4" /> {children}
    </Link>
  );
}

// ---------- Page structure ----------

// One page-title pattern for every screen: condensed display heading, an
// optional one-line lede, and room for actions on the right.
export function PageHeader({
  title,
  lede,
  actions,
  back,
}: {
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <header>
      {back && <div className="mb-2">{back}</div>}
      <div className="flex items-end justify-between gap-4">
        <h1 className="font-display text-4xl font-extrabold uppercase leading-[0.95] text-balance sm:text-5xl">{title}</h1>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {lede && <p className="mt-2 max-w-prose text-ink-2">{lede}</p>}
    </header>
  );
}

// ---------- Surfaces & labels ----------

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-surface shadow-sm ${className}`}>{children}</section>;
}

export function DemoBadge({ label = "Demo" }: { label?: string }) {
  return (
    <span className="inline-flex h-5 items-center rounded-full border border-line-strong bg-surface-2 px-2 text-xs font-semibold text-muted">
      {label}
    </span>
  );
}

export function Chip({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "accent" }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${tone === "accent" ? "bg-accent-soft text-accent-ink" : "bg-surface-2 text-ink-2"}`}
    >
      {children}
    </span>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="font-display text-xl font-bold uppercase leading-tight tracking-wide text-ink">{children}</h2>
      {action}
    </div>
  );
}

// Instrument-cluster readout: small label, condensed number.
export function Stat({
  label,
  value,
  icon,
  tone = "surface",
  className = "",
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  tone?: "surface" | "asphalt";
  className?: string;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <p
        className={`flex items-center gap-1.5 text-xs font-medium ${tone === "asphalt" ? "text-on-asphalt-muted" : "text-muted"}`}
      >
        {icon}
        {label}
      </p>
      <p
        className={`nums mt-0.5 truncate font-display text-2xl font-bold leading-tight ${tone === "asphalt" ? "text-on-asphalt" : "text-ink"}`}
      >
        {value}
      </p>
    </div>
  );
}

// ---------- Avatars ----------

const AVATAR_COLOURS = ["#2f4858", "#33658a", "#55433b", "#3d5a40", "#6b4e71", "#7a5c3a", "#4a4e69", "#2d6a4f"];

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function Avatar({ name, src, seed, size = 40 }: { name: string; src?: string | null; seed?: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const bg = AVATAR_COLOURS[hashString(seed ?? name) % AVATAR_COLOURS.length];
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-full object-cover ring-1 ring-black/5"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className="inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: bg, fontSize: size * 0.38 }}
    >
      {initials || "?"}
    </span>
  );
}

// ---------- Form fields ----------

export const inputClass =
  "w-full rounded-xl border border-field/70 bg-surface px-3.5 py-2.5 text-base text-ink transition-colors placeholder:text-muted hover:border-field focus:border-accent-ink focus:outline-none focus:ring-3 focus:ring-accent/30 disabled:bg-surface-2";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}

export function FieldError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-sm text-danger">
      <CircleAlert aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

// Pill styles shared by ChoicePills and pill-shaped links.
export function pillClass(on = false, extra = "") {
  return `press inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium ${on ? "border-selected-border bg-selected text-on-selected" : "border-field/50 bg-surface text-ink-2 hover:border-field hover:text-ink"} ${extra}`;
}

export function ChoicePills<T extends string>({
  options,
  value,
  onChange,
  multiple,
  label,
}: {
  options: readonly { id: T; label: string; hint?: string }[];
  value: T | T[] | null;
  onChange: (v: T) => void;
  multiple?: boolean;
  label: string;
}) {
  const isOn = (id: T) => (Array.isArray(value) ? value.includes(id) : value === id);
  return (
    <div role={multiple ? "group" : "radiogroup"} aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role={multiple ? "checkbox" : "radio"}
          aria-checked={isOn(o.id)}
          title={o.hint}
          onClick={() => onChange(o.id)}
          className={pillClass(isOn(o.id))}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Larger selectable card for a choice with a title and a description.
export function radioCardClass(on: boolean, extra = "") {
  return `press rounded-xl border p-3 text-left ${on ? "border-selected-border bg-selected text-on-selected" : "border-field/50 bg-surface hover:border-field"} ${extra}`;
}

// ---------- Tabs ----------

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: readonly { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`-mb-px min-h-11 border-b-2 px-3.5 text-sm font-semibold transition-colors ${value === t.id ? "border-accent text-ink" : "border-transparent text-muted hover:border-line-strong hover:text-ink"}`}
        >
          {t.label}
          {t.count !== undefined && <span className="nums ml-1.5 text-xs font-medium text-muted">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ---------- Menu ----------

export type MenuAction = { label: string; icon: ReactNode; onSelect: () => void; danger?: boolean };

// Small accessible overflow menu: arrow keys move, Escape and outside clicks close.
export function ActionMenu({ label, items, triggerClassName = "" }: { label: string; items: MenuAction[]; triggerClassName?: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    wrap.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function onMenuKey(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const els = [...(wrap.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [])];
    const i = els.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "ArrowDown" ? (i + 1) % els.length : (i - 1 + els.length) % els.length;
    els[next]?.focus();
  }

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        className={`press inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink aria-expanded:bg-surface-2 aria-expanded:text-ink ${triggerClassName}`}
      >
        <Ellipsis aria-hidden className="h-5 w-5" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKey}
          className="absolute right-0 top-11 z-30 min-w-48 origin-top-right animate-pop-in overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-md"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium focus:outline-none ${item.danger ? "text-danger hover:bg-danger-soft focus-visible:bg-danger-soft" : "text-ink hover:bg-surface-2 focus-visible:bg-surface-2"}`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- States ----------

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center">
      {icon && (
        <span aria-hidden className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-2 text-ink-2">
          {icon}
        </span>
      )}
      <p className="font-semibold text-ink">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorMessage({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex animate-fade-in items-start gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
      <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "accent" }) {
  return (
    <p className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${tone === "accent" ? "bg-accent-soft text-ink" : "bg-info-soft text-ink-2"}`}>
      <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm text-muted">
      <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" />
      {label}
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`skeleton block rounded-lg ${className}`} />;
}

// A list placeholder: avatar + two lines, repeated.
export function ListSkeleton({ rows = 3, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 p-1">
          <Skeleton className="h-10 w-10 !rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- Toasts ----------

type Toast = { id: number; text: string; tone: "success" | "error" | "info" };
let toasts: Toast[] = [];
const toastListeners = new Set<() => void>();
let toastId = 0;

export function toast(text: string, tone: Toast["tone"] = "success") {
  const t = { id: ++toastId, text, tone };
  toasts = [...toasts, t];
  toastListeners.forEach((l) => l());
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    toastListeners.forEach((l) => l());
  }, 3200);
}

export function Toaster() {
  const list = useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toasts,
    () => toasts,
  );
  return (
    // Sits above the bottom nav and the floating Ask button on phones.
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-36 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {list.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex max-w-md animate-rise-in items-center gap-2.5 rounded-full bg-inverse px-4 py-2.5 text-sm font-medium text-on-inverse shadow-lg"
        >
          {t.tone === "error" ? (
            <CircleAlert aria-hidden className="h-4 w-4 shrink-0 text-inverse-accent" />
          ) : t.tone === "info" ? (
            <Info aria-hidden className="h-4 w-4 shrink-0 text-inverse-accent" />
          ) : (
            <CircleCheck aria-hidden className="h-4 w-4 shrink-0 text-inverse-accent" />
          )}
          {t.text}
        </div>
      ))}
    </div>
  );
}

// ---------- Dialog ----------

export function Dialog({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className={`m-auto w-[calc(100%-2rem)] rounded-2xl border border-line bg-surface p-0 text-ink shadow-lg open:animate-rise-in ${wide ? "max-w-2xl" : "max-w-lg"}`}
    >
      {open && (
        <div className="max-h-[85dvh] overflow-y-auto overscroll-contain">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface/95 py-2.5 pl-5 pr-3 backdrop-blur">
            <h2 className="font-display text-2xl font-bold uppercase leading-tight tracking-wide">{title}</h2>
            <IconButton label="Close" onClick={onClose}>
              <X className="h-5 w-5" />
            </IconButton>
          </div>
          <div className="p-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

// Standard footer row for dialog actions.
export function DialogActions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-wrap justify-end gap-2">{children}</div>;
}

// ---------- Network helper ----------

// Calls one of our API routes and always comes back with either data or a
// friendly message. It never throws, so screens can't crash on a bad response.
export async function postJson<T>(
  url: string,
  body: unknown,
): Promise<{ ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> }> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json) return { ok: true, data: json as T };
    return {
      ok: false,
      error: json?.error ?? "Something went wrong on our side. Please try again.",
      fieldErrors: json?.fieldErrors,
    };
  } catch {
    return { ok: false, error: "We couldn't reach the server. Check your internet connection and try again." };
  }
}

// ---------- Time ----------

export function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d`;
  return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

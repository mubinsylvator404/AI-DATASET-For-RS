import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SessionStatus } from "../types";
import { Badge, Button } from "./ui";

export function PageHead({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>{text && <p className="mt-1 max-w-2xl text-muted">{text}</p>}</div>
      {children}
    </div>
  );
}

export function Pager({ page, limit, total, onPage }: { page: number; limit: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-muted">
      <span>{total ? `${(page - 1) * limit + 1}–${Math.min(page * limit, total)} of ${total.toLocaleString()}` : "0 results"}</span>
      <div className="flex items-center gap-2">
        <Button look="secondary" className="!px-3" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="size-4" aria-hidden /></Button>
        <span>Page {page} of {pages}</span>
        <Button look="secondary" className="!px-3" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="size-4" aria-hidden /></Button>
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()} aria-label={title}
      className="m-auto max-h-[88dvh] w-[min(46rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/50">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-3">
        <h2 className="text-lg font-bold">{title}</h2>
        <button type="button" onClick={() => ref.current?.close()} className="inline-flex size-10 items-center justify-center rounded-lg hover:bg-sunken" aria-label="Close"><X className="size-5" aria-hidden /></button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

export const th = "px-4 py-3 text-left text-sm font-semibold text-muted whitespace-nowrap";
export const td = "px-4 py-3 align-top";

export const StatusBadge = ({ status }: { status?: SessionStatus | null }) =>
  status === "completed" ? <Badge tone="good">Completed</Badge>
    : status === "in_progress" ? <Badge>In progress</Badge>
      : status === "abandoned" ? <Badge tone="warn">Abandoned</Badge> : <Badge tone="warn">Not started</Badge>;

export const dateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "–";

/** Waits for a pause in typing before searching. */
export function useDebounced<T>(value: T, ms = 300) {
  const [slow, setSlow] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSlow(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return slow;
}
export const query = (values: Record<string, string | number>) =>
  new URLSearchParams(Object.entries(values).filter(([, v]) => v !== "").map(([k, v]) => [k, String(v)])).toString();

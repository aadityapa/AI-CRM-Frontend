/**
 * Stop emails for chosen logins (14 Dec 2026).
 *
 * User ask: "some logins — test accounts — we need to stop the ZeptoMail email
 * for them; give one thing in Admin where I can choose which login stops
 * emails." Access Control ▸ Users ▸ "Stop emails". Server: `GET / POST
 * /api/email-stops` (routers/crm/email_flows.py) over the per-login flag the
 * Users list's Emails chip already flips; since today the stop is by address
 * too (services/email_block.py), so NO mail reaches a stopped login —
 * notifications, candidate mail, invites, password resets. Bells in the app
 * still show; the login still works.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { BellOff, FlaskConical, Mail, MailX, Search } from "lucide-react";
import { crmGet, crmPost } from "../../api";
import { Modal, ErrorBox } from "../ui";
import { DialogHero } from "../dialogKit";

export type StopRow = { id: number; name: string; email: string; username: string; active: boolean; stopped: boolean; looks_test: boolean };
export type StopFilter = "all" | "test" | "stopped" | "sending";

/** The rows a filter + search shows. PURE. */
export function filterStops(rows: StopRow[], filter: StopFilter, q: string): StopRow[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    if (filter === "test" && !r.looks_test) return false;
    if (filter === "stopped" && !r.stopped) return false;
    if (filter === "sending" && r.stopped) return false;
    const hay = `${r.name} ${r.email} ${r.username}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

const CHIP = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold";

export function EmailStopDialog({ onClose, onChanged, notify }: {
  onClose: () => void;
  /** The ids whose email is stopped now (the Users list's chips follow). */
  onChanged: (stopped: Set<number>) => void;
  notify: (m: string, k?: "ok" | "err") => void;
}) {
  const [rows, setRows] = useState<StopRow[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<StopFilter>("all");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await crmGet<StopRow[]>("/api/email-stops");
      setRows(r.data || []);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const shown = useMemo(() => filterStops(rows || [], filter, q), [rows, filter, q]);
  const counts = useMemo(() => ({
    all: rows?.length || 0,
    test: rows?.filter((r) => r.looks_test).length || 0,
    stopped: rows?.filter((r) => r.stopped).length || 0,
    sending: rows?.filter((r) => !r.stopped).length || 0,
  }), [rows]);

  const apply = async (ids: number[], paused: boolean) => {
    if (!ids.length) return;
    setBusy(true);
    try {
      const r = await crmPost<{ changed: number[] }>("/api/email-stops", { user_ids: ids, paused });
      notify(r.message || "Saved");
      setRows((prev) => {
        const next = (prev || []).map((x) => (ids.includes(x.id) ? { ...x, stopped: paused } : x));
        onChanged(new Set(next.filter((x) => x.stopped).map((x) => x.id)));
        return next;
      });
      setPicked(new Set());
    } catch (e) {
      notify((e as Error).message || "Could not save", "err");
    } finally { setBusy(false); }
  };

  const allShownPicked = shown.length > 0 && shown.every((r) => picked.has(r.id));
  const togglePick = (id: number) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const pickedRows = (rows || []).filter((r) => picked.has(r.id));
  const pickedSending = pickedRows.filter((r) => !r.stopped).map((r) => r.id);
  const pickedStopped = pickedRows.filter((r) => r.stopped).map((r) => r.id);

  const FILTERS: { key: StopFilter; label: string }[] = [
    { key: "all", label: `All logins · ${counts.all}` },
    { key: "test", label: `Look like test accounts · ${counts.test}` },
    { key: "stopped", label: `Emails stopped · ${counts.stopped}` },
    { key: "sending", label: `Emails on · ${counts.sending}` },
  ];

  return (
    <Modal title="Stop emails for logins" ariaLabel="Stop emails for logins" xl onClose={onClose}
      hero={(
        <DialogHero tone="rose" icon={MailX} eyebrow="Access Control · emails"
          title="Choose which logins get no email"
          subtitle="A stopped login gets nothing from Karnex Orbit — notifications, candidate mail, interview invites, password resets. They can still sign in, and the bell in the app still shows."
          chips={<span className={`${CHIP} bg-white/20 text-white`}><BellOff size={12} /> {counts.stopped} stopped now</span>} />
      )}>
      {error && <ErrorBox error={error} onRetry={load} />}
      {!rows && !error && <p className="text-sm text-muted">Loading logins…</p>}
      {rows && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" onClick={() => setFilter(f.key)} aria-pressed={filter === f.key}
                className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${filter === f.key
                  ? "bg-rose-600 text-white ring-rose-600" : "bg-surface-2 text-secondary ring-subtle hover:bg-surface-1"}`}>
                {f.label}
              </button>
            ))}
            <label className="relative ml-auto min-w-[14rem] flex-1 sm:flex-none">
              <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email…" aria-label="Search logins"
                className="h-9 w-full rounded-control border border-subtle bg-surface-1 pl-8 pr-3 text-sm text-primary" />
            </label>
          </div>

          {counts.test > 0 && filter !== "test" && (
            <p className="flex flex-wrap items-center gap-2 rounded-control bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
              <FlaskConical size={14} aria-hidden /> {counts.test} login{counts.test === 1 ? "" : "s"} look like test accounts (name or email says test, demo, dummy, sample or QA).
              <button type="button" className="font-bold underline" onClick={() => setFilter("test")}>Show them</button>
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 rounded-control border border-subtle bg-surface-2 px-3 py-2 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold text-secondary">
              <input type="checkbox" checked={allShownPicked} disabled={!shown.length}
                onChange={() => setPicked((p) => {
                  const n = new Set(p);
                  if (allShownPicked) shown.forEach((r) => n.delete(r.id)); else shown.forEach((r) => n.add(r.id));
                  return n;
                })} />
              Select all shown ({shown.length})
            </label>
            <span className="text-muted">{picked.size ? `${picked.size} selected` : "Tick logins, or use the switch on a row"}</span>
            <span className="ml-auto flex flex-wrap gap-2">
              <button type="button" disabled={busy || !pickedSending.length} onClick={() => void apply(pickedSending, true)}
                className="inline-flex items-center gap-1 rounded-control bg-rose-600 px-3 py-1.5 font-bold text-white hover:bg-rose-700 disabled:opacity-40">
                <MailX size={13} /> Stop emails{pickedSending.length ? ` for ${pickedSending.length}` : ""}
              </button>
              <button type="button" disabled={busy || !pickedStopped.length} onClick={() => void apply(pickedStopped, false)}
                className="inline-flex items-center gap-1 rounded-control bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-40">
                <Mail size={13} /> Turn back on{pickedStopped.length ? ` for ${pickedStopped.length}` : ""}
              </button>
            </span>
          </div>

          <ul className="max-h-[55vh] divide-y divide-subtle overflow-y-auto rounded-card border border-subtle">
            {!shown.length && <li className="p-4 text-sm text-muted">No login matches.</li>}
            {shown.map((r) => (
              <li key={r.id} className={`flex flex-wrap items-center gap-3 px-3 py-2.5 ${r.stopped ? "bg-rose-50/60 dark:bg-rose-950/20" : ""}`}>
                <input type="checkbox" checked={picked.has(r.id)} onChange={() => togglePick(r.id)} aria-label={`Select ${r.name}`} />
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${r.stopped
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200" : "bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200"}`}>
                  {(r.name || "?").slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-primary">{r.name}</span>
                    {r.looks_test && <span className={`${CHIP} bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200`}><FlaskConical size={11} /> Test?</span>}
                    {!r.active && <span className={`${CHIP} bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300`}>Deactivated</span>}
                  </span>
                  <span className="block truncate text-xs text-muted">{r.email || r.username || "No email on record"}</span>
                </span>
                <button type="button" role="switch" aria-checked={!r.stopped} disabled={busy}
                  aria-label={r.stopped ? `Turn emails back on for ${r.name}` : `Stop emails for ${r.name}`}
                  onClick={() => void apply([r.id], !r.stopped)}
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ring-1 disabled:opacity-50 ${r.stopped
                    ? "bg-rose-600 text-white ring-rose-600" : "bg-emerald-50 text-emerald-800 ring-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-200 dark:ring-emerald-700"}`}>
                  {r.stopped ? <><MailX size={13} /> Emails stopped</> : <><Mail size={13} /> Emails on</>}
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted">Saved at once. Mail already waiting to go out to a stopped login is dropped too.</p>
        </div>
      )}
    </Modal>
  );
}

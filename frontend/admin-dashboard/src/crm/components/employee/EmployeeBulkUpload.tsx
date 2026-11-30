/**
 * Employees ▸ Bulk upload (rebuilt 30 Nov 2026).
 *
 * The flow the user asked for: download the Employees Excel (every field, the
 * missing key details highlighted) → fill the blanks → upload → the missing
 * details land on the records. The server matches each row (Karnex ID →
 * Official Email → Employee Code), fills only BLANK details unless "Also update
 * details that differ" is ticked, never erases with a blank cell, and adds new
 * rows as new employees. A preview (dry run) shows exactly what will change
 * before anything is saved.
 */
import { useRef, useState } from "react";
import {
  AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Info, RefreshCw, ShieldAlert, Upload, UserPlus, Users, X,
} from "lucide-react";

import { Modal } from "../ui";
import { crmUpload } from "../../api";
import { CrmLink } from "../../routerHooks";
import { DialogActions, DialogFailure, DialogHero, DialogSection } from "../dialogKit";

export type BulkMode = "fill" | "overwrite";

type RowRef = { row: number; id?: number; label: string };
export type BulkResult = {
  mode: BulkMode;
  dry_run?: boolean;
  created: (RowRef & { fields: string[] })[];
  updated: (RowRef & { fields: string[]; matched_by?: string | null })[];
  unchanged: RowRef[];
  kept: (RowRef & { fields: string[] })[];
  failed: (RowRef & { error: string })[];
  skipped: (RowRef & { reason: string })[];
  ignored_columns: string[];
  fields_filled: number;
  columns: string[];
  summary: string;
};

export type DownloadKind = "missing" | "all" | "template";

export const DOWNLOADS: { key: DownloadKind; label: string; hint: string; url: string; file: string }[] = [
  { key: "missing", label: "Employees with missing details", hint: "Working people whose key details are not all filled — the quickest list to complete.",
    url: "/api/employees/export?status=active&missing_only=true", file: "employees-missing-details.xlsx" },
  { key: "all", label: "Every employee", hint: "The whole directory, every field — to check or correct anything.",
    url: "/api/employees/export", file: "employees.xlsx" },
  { key: "template", label: "Blank sheet for new people", hint: "Same columns, no rows — one row per new employee.",
    url: "/api/employees/import-template", file: "employee-import-template.xlsx" },
];

/** A file is an Employees Excel when it ends in .xlsx. PURE. */
export function fileProblem(file: File | null): string | null {
  if (!file) return "Choose the Excel file";
  if (!/\.xlsx$/i.test(file.name)) return "Upload the Employees Excel (.xlsx) — save it as .xlsx in Excel";
  if (file.size > 10 * 1024 * 1024) return "The file is larger than 10 MB";
  return null;
}

/** What the save will do, in one line. PURE. */
export function changeCount(r: BulkResult | null): number {
  if (!r) return 0;
  return r.updated.length + r.created.length;
}

export function EmployeeBulkUploadModal({ onClose, onDone, download, notify }: {
  onClose: () => void;
  onDone: () => void;
  download: (url: string, file: string) => Promise<void>;
  notify: (msg: string, kind?: "ok" | "err") => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<BulkMode>("fill");
  const [preview, setPreview] = useState<BulkResult | null>(null);
  const [saved, setSaved] = useState<BulkResult | null>(null);
  const [busy, setBusy] = useState<"" | "preview" | "save">("");
  const [downloading, setDownloading] = useState<DownloadKind | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const pick = (f: File | null) => {
    setFile(f); setPreview(null); setErr(f ? fileProblem(f) : null);
  };

  const run = async (dry: boolean) => {
    const problem = fileProblem(file);
    if (problem || !file) { setErr(problem); return; }
    setBusy(dry ? "preview" : "save"); setErr(null);
    try {
      const res = await crmUpload<BulkResult>("/api/employees/bulk-import", file,
        { mode, dry_run: dry ? "true" : "false" });
      if (dry) setPreview(res.data);
      else {
        setSaved(res.data);
        notify(res.message || res.data.summary, res.data.failed.length ? "err" : "ok");
        onDone();
      }
    } catch (e: any) {
      setErr(e?.message || "Upload failed");
    } finally {
      setBusy("");
    }
  };

  const doDownload = async (d: (typeof DOWNLOADS)[number]) => {
    setDownloading(d.key);
    try { await download(d.url, d.file); notify(`Downloaded ${d.file}`); }
    catch (e: any) { notify(e?.message || "Download failed", "err"); }
    finally { setDownloading(null); }
  };

  const hero = (
    <DialogHero tone="emerald" icon={FileSpreadsheet} eyebrow="Employees · Excel"
      title={saved ? "Upload saved" : "Fill missing details from Excel"}
      subtitle="Download the sheet, type the missing details into the amber cells, upload it back — Orbit fills them in."
      flow={{ steps: ["Download", "Fill the blanks", "Upload & check", "Save"], current: saved ? 4 : preview ? 3 : file ? 2 : 0 }} />
  );

  if (saved) {
    return (
      <Modal title="Bulk upload employees" onClose={onClose} xl hero={hero}>
        <div className="space-y-4">
          <ResultView r={saved} done />
          <div className="flex justify-end gap-2">
            <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl border border-subtle px-4 text-sm font-semibold text-secondary hover:bg-surface-2"
              onClick={() => { setSaved(null); setPreview(null); setFile(null); }}>
              <RefreshCw className="h-4 w-4" aria-hidden /> Upload another file
            </button>
            <button type="button" className="inline-flex h-10 items-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700" onClick={onClose}>Done</button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Bulk upload employees" onClose={onClose} xl hero={hero} dirty={!!file && !saved}>
      <div className="space-y-4">
        <DialogSection n={1} tone="emerald" title="Download the Excel" hint="Every field on the Employees record is a column. Amber cells are key details still missing.">
          <div className="grid gap-2 md:grid-cols-3">
            {DOWNLOADS.map((d) => (
              <button key={d.key} type="button" onClick={() => void doDownload(d)} disabled={!!downloading}
                className="group flex flex-col items-start gap-1 rounded-card border border-subtle bg-surface-1 p-3 text-left transition hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-60 dark:hover:bg-emerald-950/30">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  <Download className="h-4 w-4 text-emerald-600" aria-hidden />
                  {downloading === d.key ? "Downloading…" : d.label}
                </span>
                <span className="text-xs text-muted">{d.hint}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            Keep the Karnex ID column as it is — it is how each row finds its employee. Dropdowns list the
            departments, designations and managers; the "How to use" sheet explains the rest.
          </p>
        </DialogSection>

        <DialogSection n={2} tone="emerald" title="Upload the filled file" done={!!file && !fileProblem(file)}>
          <div
            role="button" tabIndex={0}
            onClick={() => input.current?.click()}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.current?.click(); } }}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0] || null); }}
            className={`flex cursor-pointer items-center gap-3 rounded-card border-2 border-dashed p-4 transition ${
              drag ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-subtle hover:border-emerald-400"}`}
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
              <Upload className="h-5 w-5" aria-hidden />
            </span>
            {file ? (
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-primary">{file.name}</div>
                <div className="text-xs text-muted">{(file.size / 1024).toFixed(0)} KB · click to choose another</div>
              </div>
            ) : (
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-primary">Drop the Excel here, or click to choose it</div>
                <div className="text-xs text-muted">.xlsx · up to 10 MB</div>
              </div>
            )}
            {file && (
              <button type="button" aria-label="Remove file" className="rounded-full p-1.5 text-muted hover:bg-surface-2"
                onClick={(e) => { e.stopPropagation(); pick(null); }}>
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
            <input ref={input} type="file" accept=".xlsx" className="hidden"
              onChange={(e) => { pick(e.target.files?.[0] || null); e.target.value = ""; }} />
          </div>

          <fieldset className="mt-3 grid gap-2 sm:grid-cols-2">
            <legend className="sr-only">What to do with details already on the record</legend>
            {([
              ["fill", "Fill only the missing details", "Blank details on the record are filled. Anything already there stays — differences are listed."],
              ["overwrite", "Also update details that differ", "Use this when the sheet has the corrected values. Blank cells still never erase."],
            ] as [BulkMode, string, string][]).map(([key, label, hint]) => (
              <label key={key} className={`flex cursor-pointer items-start gap-2 rounded-card border p-3 ${
                mode === key ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-subtle"}`}>
                <input type="radio" name="bulk-mode" className="mt-1" checked={mode === key}
                  onChange={() => { setMode(key); setPreview(null); }} />
                <span>
                  <span className="block text-sm font-semibold text-primary">{label}</span>
                  <span className="block text-xs text-muted">{hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </DialogSection>

        {preview && (
          <DialogSection n={3} tone="emerald" title="Check before saving" hint="Nothing is saved yet. This is what the upload will do.">
            <ResultView r={preview} />
          </DialogSection>
        )}

        <DialogFailure message={err} />
        <DialogActions
          onCancel={onClose}
          tone="emerald"
          busy={!!busy}
          busyLabel={busy === "preview" ? "Reading the file…" : "Saving…"}
          icon={preview ? CheckCircle2 : FileSpreadsheet}
          label={preview ? (changeCount(preview) ? `Save ${changeCount(preview)} employee${changeCount(preview) === 1 ? "" : "s"}` : "Nothing to save") : "Check the file"}
          disabled={!file || !!fileProblem(file) || (!!preview && changeCount(preview) === 0)}
          onConfirm={() => void run(!preview)}
          hint={preview ? <button type="button" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
            onClick={() => void run(true)}>Check again</button> : "We show what will change first — nothing is saved until you confirm."}
        />
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ results */

function Stat({ icon: Icon, n, label, tone }: { icon: typeof Users; n: number; label: string; tone: string }) {
  return (
    <div className={`rounded-card border border-subtle p-3 ${n ? tone : "opacity-60"}`}>
      <div className="flex items-center gap-2 text-2xl font-bold"><Icon className="h-5 w-5" aria-hidden />{n}</div>
      <div className="text-xs font-semibold">{label}</div>
    </div>
  );
}

function PersonLine({ r, done, children }: { r: RowRef; done?: boolean; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-subtle py-1.5 text-sm last:border-0">
      <span className="w-14 shrink-0 text-xs text-muted">Row {r.row}</span>
      {done && r.id ? (
        <CrmLink to={`employees/${r.id}`} className="font-semibold text-brand-600 hover:underline dark:text-brand-300">{r.label}</CrmLink>
      ) : <span className="font-semibold text-primary">{r.label}</span>}
      {children}
    </li>
  );
}

function Chips({ items, tone }: { items: string[]; tone: string }) {
  return (
    <span className="flex flex-wrap gap-1">
      {items.map((f) => <span key={f} className={`rounded-full px-2 py-px text-[11px] font-semibold ${tone}`}>{f}</span>)}
    </span>
  );
}

const LIST_MAX = 60;

function ResultView({ r, done }: { r: BulkResult; done?: boolean }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        <Stat icon={CheckCircle2} n={r.updated.length} label={done ? "Updated" : "Will be updated"} tone="bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" />
        <Stat icon={UserPlus} n={r.created.length} label={done ? "Added" : "Will be added"} tone="bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300" />
        <Stat icon={Users} n={r.unchanged.length} label="Nothing new" tone="bg-slate-50 text-slate-700 dark:bg-slate-900/50 dark:text-slate-300" />
        <Stat icon={Info} n={r.kept.length} label="Kept as on record" tone="bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" />
        <Stat icon={AlertTriangle} n={r.failed.length + r.skipped.length} label="Problems" tone="bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300" />
      </div>
      <p className="text-sm font-semibold text-primary">
        {r.fields_filled} detail{r.fields_filled === 1 ? "" : "s"} {done ? "filled" : "will be filled"} · {r.summary}
      </p>
      {r.ignored_columns.length > 0 && (
        <p className="flex items-start gap-1.5 rounded-card bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          Your role can only view these columns, so they were not read: {r.ignored_columns.join(", ")}.
        </p>
      )}
      {r.failed.length > 0 && (
        <Block title={`Could not use (${r.failed.length})`} tone="text-rose-700 dark:text-rose-300">
          {r.failed.slice(0, LIST_MAX).map((x) => (
            <PersonLine key={`f${x.row}`} r={x}><span className="text-rose-700 dark:text-rose-300">{x.error}</span></PersonLine>
          ))}
        </Block>
      )}
      {r.updated.length > 0 && (
        <Block title={`${done ? "Updated" : "Will be updated"} (${r.updated.length})`} tone="text-emerald-700 dark:text-emerald-300">
          {r.updated.slice(0, LIST_MAX).map((x) => (
            <PersonLine key={`u${x.row}`} r={x} done={done}>
              <Chips items={x.fields} tone="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" />
            </PersonLine>
          ))}
        </Block>
      )}
      {r.created.length > 0 && (
        <Block title={`${done ? "Added" : "Will be added"} (${r.created.length})`} tone="text-sky-700 dark:text-sky-300">
          {r.created.slice(0, LIST_MAX).map((x) => (
            <PersonLine key={`c${x.row}`} r={x} done={done}>
              <span className="text-xs text-muted">{x.fields.length} details</span>
            </PersonLine>
          ))}
        </Block>
      )}
      {r.kept.length > 0 && (
        <Block title={`Different from the record — kept (${r.kept.length})`} tone="text-amber-700 dark:text-amber-300"
          note={r.mode === "fill" ? "Tick \"Also update details that differ\" to replace these with the sheet's values." : undefined}>
          {r.kept.slice(0, LIST_MAX).map((x) => (
            <PersonLine key={`k${x.row}`} r={x} done={done}>
              <Chips items={x.fields} tone="bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200" />
            </PersonLine>
          ))}
        </Block>
      )}
      {r.skipped.length > 0 && (
        <Block title={`Skipped (${r.skipped.length})`} tone="text-muted">
          {r.skipped.slice(0, LIST_MAX).map((x) => (
            <PersonLine key={`s${x.row}`} r={x}><span className="text-xs text-muted">{x.reason}</span></PersonLine>
          ))}
        </Block>
      )}
    </div>
  );
}

function Block({ title, tone, note, children }: { title: string; tone: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-card border border-subtle bg-surface-1 px-3 py-2">
      <div className={`text-xs font-bold uppercase tracking-wide ${tone}`}>{title}</div>
      {note && <div className="text-xs text-muted">{note}</div>}
      <ul className="mt-1 max-h-56 overflow-y-auto">{children}</ul>
    </div>
  );
}

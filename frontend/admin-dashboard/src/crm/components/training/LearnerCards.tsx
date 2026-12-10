/**
 * Training at a glance — the visual pieces (10 Dec 2026):
 *  - `ProgressRing`     — overall % around the person's initials
 *  - `ModuleBar`        — one segment per module (done · on it · locked · late)
 *  - `ScoreSpark`       — the last five test scores as little bars
 *  - `CourseHoverCard`  — hover (or click / focus) a course to see inside it: every module and
 *                         every file with its status and test score, where they are now
 *  - `CourseView`       — the course-wise view: per course, module by module, how many finished,
 *                         are on it now, or have not reached it
 */
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle, BookOpen, CheckCircle2, ChevronRight, Circle, ClipboardCheck, FileText, Hourglass,
  Image as ImageIcon, Lock, Music, PlayCircle, Presentation, Sheet, Users, Video, XCircle,
} from "lucide-react";
import { CrmLink } from "../../router";
import { fmtDateShort } from "../../../lib/datetime";
import {
  agoText, dueText, scoreBg, scoreTone, STATE_LOOK,
  type CourseSummary, type LearnerCourse, type LearnerFile, type LearnerModule, type LearnerRow, type LearnerTest,
} from "./learnerModel";

/* ------------------------------------------------------------------ ring */
export function ProgressRing({ pct, color, size = 44, children }: { pct: number; color: string; size?: number; children?: React.ReactNode }) {
  const stroke = 4;
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct));
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-slate-200 dark:stroke-slate-700" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={color}
          strokeDasharray={len} strokeDashoffset={len * (1 - p / 100)} strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 400ms ease-out" }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center">{children}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ module bar */
/** PURE. How much of one module is done, 0–1 (a module with no files counts its own test). */
export function moduleFill(m: LearnerModule): number {
  if (m.status === "done") return 1;
  if (m.status === "locked") return 0;
  const steps = m.files_total + (m.final_test || m.final_required ? 1 : 0);
  return steps ? Math.min(1, m.files_done / steps) : 0;
}

export function ModuleBar({ modules, fallbackPct, tone }: { modules?: LearnerModule[]; fallbackPct: number; tone: string }) {
  if (!modules || modules.length === 0) {
    return (
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(0, Math.min(100, fallbackPct))}%` }} />
      </div>
    );
  }
  return (
    <div className="flex h-2 w-full gap-[3px]" aria-hidden>
      {modules.map((m) => {
        const fill = moduleFill(m);
        const color = m.status === "done" ? "bg-emerald-500" : m.overdue ? "bg-rose-500" : "bg-sky-500";
        return (
          <div key={`${m.position}-${m.module_id}`}
            className={`relative h-full min-w-[6px] flex-1 overflow-hidden rounded-full bg-surface-2 ${m.status === "open" ? "ring-1 ring-sky-400/70" : ""} ${m.overdue && m.status !== "done" ? "ring-1 ring-rose-400" : ""}`}
            style={{ flexGrow: Math.max(1, m.files_total) }}>
            <div className={`h-full ${color}`} style={{ width: `${fill * 100}%` }} />
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ score spark */
export function ScoreSpark({ tests }: { tests: LearnerTest[] }) {
  const last = [...tests].slice(0, 5).reverse();
  if (!last.length) return null;
  return (
    <div className="flex h-7 items-end gap-[3px]" aria-label="Last test scores">
      {last.map((t, i) => (
        <span key={i} title={`${t.test} · ${t.score ?? "—"}% · ${t.at ? fmtDateShort(t.at) : ""}\n${t.course} › ${t.module}`}
          className={`w-2 rounded-sm ${scoreBg(t.score)}`} style={{ height: `${Math.max(12, t.score ?? 0)}%` }} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ hover card */
const KIND_ICON: Record<string, typeof FileText> = {
  pdf: FileText, video: Video, audio: Music, image: ImageIcon, slides: Presentation, word: FileText,
  sheet: Sheet, text: FileText, other: FileText,
};

function FileLine({ f, current }: { f: LearnerFile; current: boolean }) {
  const Icon = KIND_ICON[f.kind || "other"] || FileText;
  const scored = f.attempts > 0 && f.last_score != null;
  return (
    <li className={`flex items-center gap-2 rounded-md px-2 py-1 ${current ? "bg-sky-50 ring-1 ring-inset ring-sky-200 dark:bg-sky-500/10 dark:ring-sky-500/30" : ""}`}>
      {f.status === "done" ? <CheckCircle2 size={13} className="shrink-0 text-emerald-500" />
        : f.status === "open" ? <PlayCircle size={13} className="shrink-0 text-sky-500" />
          : <Lock size={12} className="shrink-0 text-slate-400" />}
      <Icon size={12} className="shrink-0 text-muted" />
      <span className={`min-w-0 flex-1 truncate ${f.status === "locked" ? "text-muted" : "text-primary"}`} title={f.name}>{f.name}</span>
      {current && <span className="shrink-0 rounded-full bg-sky-600 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-[#fff]">Here</span>}
      {scored ? (
        <span className={`shrink-0 text-[11px] font-bold tabular-nums ${scoreTone(f.last_score)}`}
          title={`Test: last ${f.last_score}% · best ${f.best_score ?? "—"}% · ${f.attempts} attempt${f.attempts === 1 ? "" : "s"}`}>
          {f.last_score}%{f.attempts > 1 ? <span className="ml-0.5 font-normal text-muted">×{f.attempts}</span> : null}
        </span>
      ) : f.test_waiting ? (
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] text-amber-700 dark:text-amber-300"><Hourglass size={10} /> test coming</span>
      ) : f.status === "open" ? (
        <span className="shrink-0 text-[10px] text-sky-700 dark:text-sky-300">{f.opened_at ? "watching" : "not opened"}</span>
      ) : null}
    </li>
  );
}

function ModuleBlock({ m, startOpen }: { m: LearnerModule; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const icon = m.status === "done" ? <CheckCircle2 size={15} className="text-emerald-500" />
    : m.status === "open" ? <PlayCircle size={15} className="text-sky-500" /> : <Lock size={14} className="text-slate-400" />;
  return (
    <li className="relative pl-6">
      <span className="absolute left-0 top-0.5">{icon}</span>
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-start gap-2 text-left" aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-[12.5px] font-semibold ${m.status === "locked" ? "text-muted" : "text-primary"}`}>
            <span className="mr-1 text-muted">{m.position}.</span>{m.title}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10.5px] text-muted">
            <span>{m.files_done}/{m.files_total} files</span>
            {m.label && <span>· {m.label}</span>}
            {m.final_waiting && <span className="text-amber-700 dark:text-amber-300">· module test being prepared</span>}
            {m.overdue && m.status !== "done" && <span className="font-semibold text-rose-600">· overdue</span>}
            {m.done_at && <span>· done {fmtDateShort(m.done_at)}</span>}
          </span>
        </span>
        {m.final_test && m.attempts > 0 && m.last_score != null && (
          <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ring-subtle ${scoreTone(m.last_score)}`}
            title="Module test score">
            Module test {m.last_score}%
          </span>
        )}
        <ChevronRight size={13} className={`mt-0.5 shrink-0 text-muted transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      {open && m.files.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-[11.5px]">
          {m.files.map((f) => <FileLine key={f.key} f={f} current={m.status === "open" && m.current_file === f.key} />)}
        </ul>
      )}
    </li>
  );
}

export type HoverTarget = { person: LearnerRow; course: LearnerCourse; rect: DOMRect; pinned: boolean };

const CARD_W = 400;

export function CourseHoverCard({ target, personHref, onEnter, onLeave, onClose }: {
  target: HoverTarget;
  personHref: (id: number, sec: "training" | "tests") => string;
  onEnter: () => void; onLeave: () => void; onClose: () => void;
}) {
  const { person, course: c, rect } = target;
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: -9999, top: -9999 });
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxH = Math.min(600, vh - 16);
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 400;
    let left = rect.right + 12;
    if (left + CARD_W > vw - 8) left = rect.left - CARD_W - 12;
    if (left < 8) left = Math.max(8, Math.min(vw - CARD_W - 8, rect.left));
    let top = rect.top - 12;
    if (top + h > vh - 8) top = vh - h - 8;
    setPos({ left, top: Math.max(8, top) });
  }, [rect, vw, vh, c.id]);

  const modules = c.modules || [];
  const scored = modules.flatMap((m) => m.files).filter((f) => f.attempts > 0).length
    + modules.filter((m) => m.final_test && m.attempts > 0).length;
  const due = c.status === "Active" ? dueText(c.due_date) : null;
  const tone = c.status === "Completed" ? STATE_LOOK.completed : c.overdue ? STATE_LOOK.overdue : c.percent ? STATE_LOOK.in_progress : STATE_LOOK.not_started;

  return createPortal(
    <div ref={ref} data-course-card role="dialog" aria-label={`${c.title} — ${person.name}`}
      onMouseEnter={onEnter} onMouseLeave={onLeave}
      onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
      style={{ position: "fixed", left: pos.left, top: pos.top, width: CARD_W, maxHeight: maxH, zIndex: 1000 }}
      className="flex flex-col overflow-hidden rounded-card border border-subtle bg-surface-1 text-xs text-primary shadow-modal">
      {/* header */}
      <div className="relative bg-gradient-to-br from-indigo-600 via-sky-600 to-teal-500 px-4 py-3 text-[#fff]">
        <div className="flex items-start gap-3">
          <ProgressRing pct={c.percent} color="#ffffff" size={46}>
            <span className="text-[11px] font-bold">{c.percent}%</span>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] opacity-80">{person.name}</div>
            <div className="truncate text-[15px] font-bold leading-tight" title={c.title}>{c.title}</div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px]">
              <span className="rounded-full bg-[#fff]/20 px-2 py-0.5 font-semibold">{c.status === "Completed" ? "Completed" : tone.label}</span>
              <span className="opacity-90">{c.done}/{c.total} modules · {c.files_done}/{c.files_total} files</span>
            </div>
          </div>
          {target.pinned && (
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 text-[#fff]/80 hover:bg-[#fff]/15 hover:text-[#fff]">
              <XCircle size={16} />
            </button>
          )}
        </div>
      </div>

      {/* facts */}
      <div className="grid grid-cols-3 divide-x divide-subtle border-b border-subtle text-center">
        {[
          { l: "Test average", v: c.average_score == null ? "—" : `${c.average_score}%`, cls: scoreTone(c.average_score) },
          { l: "Tests taken", v: String(scored), cls: "text-primary" },
          { l: c.status === "Completed" ? "Finished" : "Due", v: c.status === "Completed" ? (c.completed_at ? fmtDateShort(c.completed_at) : "—") : (due || "No due date"),
            cls: c.overdue ? "text-rose-600" : "text-primary" },
        ].map((x) => (
          <div key={x.l} className="px-2 py-2">
            <div className={`text-[13px] font-bold tabular-nums ${x.cls}`}>{x.v}</div>
            <div className="text-[10px] text-muted">{x.l}</div>
          </div>
        ))}
      </div>

      {/* where they are */}
      {c.status === "Active" && (
        <div className={`flex items-start gap-2 border-b border-subtle px-4 py-2 ${c.waiting_test ? "bg-amber-50 dark:bg-amber-500/10" : "bg-sky-50/70 dark:bg-sky-500/10"}`}>
          {c.waiting_test ? <Hourglass size={14} className="mt-0.5 shrink-0 text-amber-600" /> : <PlayCircle size={14} className="mt-0.5 shrink-0 text-sky-600" />}
          <div className="min-w-0 text-[11.5px]">
            <div className="font-semibold">{c.current_module ? `Now on: ${c.current_module}` : "Has not opened the course yet"}</div>
            {c.current_step && <div className="truncate text-secondary" title={c.current_step}>{c.current_step}</div>}
            {c.waiting_test && <div className="text-amber-700 dark:text-amber-300">Waiting for the test to be ready — they cannot move on until it is.</div>}
          </div>
        </div>
      )}

      {/* modules */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {modules.length === 0 ? (
          <p className="text-muted">No module detail yet — open the person to see the course.</p>
        ) : (
          <ul className="space-y-2.5">
            {modules.map((m) => <ModuleBlock key={`${m.position}-${m.module_id}`} m={m} startOpen={m.status === "open"} />)}
          </ul>
        )}
      </div>

      {/* footer */}
      <div className="flex items-center gap-2 border-t border-subtle bg-surface-2 px-4 py-2 text-[11px]">
        <span className="min-w-0 flex-1 truncate text-muted">
          {c.assigned_by_name ? `Given by ${c.assigned_by_name}` : "Given"}{c.created_at ? ` · ${fmtDateShort(c.created_at)}` : ""}
          {c.last_activity ? ` · last active ${agoText(c.last_activity)}` : ""}
        </span>
        <CrmLink to={personHref(person.employee_id, "training")} className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-600 hover:underline">
          <BookOpen size={12} /> Open
        </CrmLink>
        <CrmLink to={personHref(person.employee_id, "tests")} className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-600 hover:underline">
          <ClipboardCheck size={12} /> Answers
        </CrmLink>
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ course view */
export function CourseView({ courses, onPick }: { courses: CourseSummary[]; onPick: (courseId: number) => void }) {
  if (!courses.length) return null;
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {courses.map((c) => {
        const most = Math.max(1, ...c.modules.map((m) => m.done + m.here + m.ahead));
        return (
          <section key={c.course_id} className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised">
            <header className="flex items-start gap-3 border-b border-subtle px-4 py-3">
              <ProgressRing pct={c.average_percent} color={c.overdue ? "#f43f5e" : "#0ea5e9"} size={46}>
                <span className="text-[11px] font-bold tabular-nums">{c.average_percent}%</span>
              </ProgressRing>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-bold text-primary" title={c.title}>{c.title}</h3>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-secondary">
                  <span className="inline-flex items-center gap-1"><Users size={11} /> {c.people} {c.people === 1 ? "person" : "people"}</span>
                  <span className="text-emerald-600 dark:text-emerald-300">{c.completed} completed</span>
                  {c.overdue > 0 && <span className="inline-flex items-center gap-0.5 font-semibold text-rose-600"><AlertTriangle size={11} /> {c.overdue} overdue</span>}
                  {c.not_started > 0 && <span className="text-amber-700 dark:text-amber-300">{c.not_started} not started</span>}
                  {c.waiting > 0 && <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300"><Hourglass size={11} /> {c.waiting} waiting for a test</span>}
                  <span>avg score <b className={scoreTone(c.average_score)}>{c.average_score == null ? "—" : `${c.average_score}%`}</b></span>
                </div>
              </div>
              <button type="button" onClick={() => onPick(c.course_id)}
                className="shrink-0 rounded-control px-2.5 py-1 text-[11px] font-semibold text-brand-600 ring-1 ring-inset ring-subtle hover:bg-surface-2">
                See people
              </button>
            </header>
            <div className="px-4 py-3">
              <div className="mb-2 flex items-center gap-3 text-[10px] text-muted">
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-emerald-500" /> finished</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-sky-500" /> on it now</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-slate-300 dark:bg-slate-600" /> not reached</span>
              </div>
              {c.modules.length === 0 ? <p className="text-xs text-muted">No module detail.</p> : (
                <ul className="space-y-1.5">
                  {c.modules.map((m) => {
                    const total = m.done + m.here + m.ahead;
                    const w = (n: number) => `${(n / most) * 100}%`;
                    return (
                      <li key={`${m.position}-${m.title}`} className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-2 text-[11px]">
                        <span className="truncate text-secondary" title={m.title}><span className="text-muted">{m.position}.</span> {m.title}</span>
                        <span className="flex h-3.5 overflow-hidden rounded-sm bg-surface-2"
                          title={`${m.done} finished · ${m.here} on it now${m.here_names.length ? ` (${m.here_names.join(", ")})` : ""} · ${m.ahead} not reached`}>
                          <span className="h-full bg-emerald-500" style={{ width: w(m.done) }} />
                          <span className="h-full bg-sky-500" style={{ width: w(m.here) }} />
                          <span className="h-full bg-slate-300 dark:bg-slate-600" style={{ width: w(m.ahead) }} />
                        </span>
                        <span className="w-16 text-right tabular-nums text-muted">
                          {m.here > 0 ? <b className="text-sky-700 dark:text-sky-300">{m.here} here</b> : <><Circle size={8} className="mr-0.5 inline text-emerald-500" />{m.done}/{total}</>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

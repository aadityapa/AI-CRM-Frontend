import { lazyRetry } from "./lib/lazyRetry";
import { PageErrorBoundary } from "./components/PageErrorBoundary";
import { Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { BarChart3, Briefcase, Database, LayoutTemplate, Sigma, Users, Terminal, Shield } from "lucide-react";
import { PlatformTopBar } from "./components/platform-nav/PlatformTopBar";
import { SupportWidget } from "./components/support/SupportWidget";
import { SessionKeeper } from "./components/SessionKeeper";
import { ForcePasswordChange } from "./components/ForcePasswordChange";
import { useSpotlight } from "./crm/components/motion3d";
import { getAuthToken, getStoredAuthUser } from "./lib/authSession";
import { initAppHistory, pushAppHistory } from "./lib/appHistory";
import { isEmployeeOnlyRoles } from "./lib/employeeLogin";

// 23 Oct 2026: number this tab's first entry so Back never leaves the app.
initAppHistory();
import { navButtonMotion, pageSurfaceMotion, routeSurfaceKey } from "./lib/motionPresets";
import {
  canAccessInterviewView,
  defaultLanding,
  hasCrmAccess,
  ivTabKey,
  tabVisible,
  type InterviewView,
} from "./lib/rbac";
import type { CandidateReportReturnTarget } from "./pages/CandidateReportPage";

const HrDashboard = lazyRetry(() => import("./pages/HrDashboard").then((m) => ({ default: m.HrDashboard })));
const TemplatesPage = lazyRetry(() => import("./pages/Templates").then((m) => ({ default: m.TemplatesPage })));
const CandidatesPage = lazyRetry(() => import("./pages/Candidates").then((m) => ({ default: m.CandidatesPage })));
const AtsPage = lazyRetry(() => import("./pages/ATS").then((m) => ({ default: m.AtsPage })));
const TemplateFormPage = lazyRetry(() => import("./pages/TemplateForm").then((m) => ({ default: m.TemplateFormPage })));
const CandidateInterviewsPage = lazyRetry(() =>
  import("./pages/CandidateInterviews").then((m) => ({ default: m.CandidateInterviewsPage })),
);
const CandidateReportPage = lazyRetry(() => import("./pages/CandidateReportPage").then((m) => ({ default: m.CandidateReportPage })));
const AiCostsPage = lazyRetry(() => import("./pages/InterviewCosts").then((m) => ({ default: m.AiCostsPage })));
const IntegrityLogsPage = lazyRetry(() => import("./pages/IntegrityLogs").then((m) => ({ default: m.IntegrityLogsPage })));
const UpcomingInterviewsPage = lazyRetry(() => import("./pages/UpcomingInterviews").then((m) => ({ default: m.UpcomingInterviewsPage })));
const QuestionBankPage = lazyRetry(() => import("./pages/QuestionBank").then((m) => ({ default: m.QuestionBankPage })));
const CrmApp = lazyRetry(() => import("./crm/CrmApp"));
const HrSetupPage = lazyRetry(() => import("./pages/HrSetup").then((m) => ({ default: m.HrSetupPage })));
const MyAiReportsPage = lazyRetry(() => import("./pages/MyAiReports").then((m) => ({ default: m.MyAiReportsPage })));

type View = InterviewView;

type NavExtras = { reportInterviewId?: string; reportReturnTo?: CandidateReportReturnTarget };

type NavDef = { target: View; label: string; icon: LucideIcon; active: (v: string) => boolean };

/** All possible primary nav items. Actual visibility is decided by RBAC below.
 * (hrSetup is excluded too — it opens via the scheduler button, not primary nav.) */
const NAV_DEFS: Record<Exclude<View, "templateForm" | "candidateReport" | "candidateInterviews" | "upcomingInterviews" | "hrSetup">, NavDef> = {
  dashboard: { target: "dashboard", label: "Dashboard", icon: BarChart3, active: (v) => v === "dashboard" || v === "candidateInterviews" || v === "upcomingInterviews" },
  templates: { target: "templates", label: "Templates", icon: LayoutTemplate, active: (v) => v === "templates" || v === "templateForm" },
  candidates: { target: "candidates", label: "Reports", icon: Users, active: (v) => v === "candidates" || v === "candidateReport" },
  ats: { target: "ats", label: "ATS", icon: Sigma, active: (v) => v === "ats" },
  // View key stays `promptLogs` (saved tab grants + bookmarks); the page is the AI cost report since 28 Sep 2026.
  promptLogs: { target: "promptLogs", label: "AI Costs", icon: Terminal, active: (v) => v === "promptLogs" },
  integrityLogs: { target: "integrityLogs", label: "Integrity", icon: Shield, active: (v) => v === "integrityLogs" },
  questionBank: { target: "questionBank", label: "Question Bank", icon: Database, active: (v) => v === "questionBank" },
  crm: { target: "crm", label: "CRM", icon: Briefcase, active: (v) => v === "crm" },
};

/** Ordered platform nav (CRM + Question Bank appended separately, per role). */
const PLATFORM_NAV_ORDER: View[] = ["dashboard", "templates", "candidates", "ats", "promptLogs", "integrityLogs"];

/** `/api/me` says this login may take the RMG screening decision (built-in RMG,
 *  Admin/CEO, or a template / custom role holding the approval — e.g. GM). */
function isScreener(body: any): boolean {
  const approvals = body?.data?.approvals ?? body?.approvals;
  return Array.isArray(approvals) && approvals.includes("profile.rmg_screening");
}

/** `/api/me` says this is an employee-only login (Employee + Interviewer, 25 Nov
 *  2026): its Reports tab is "My AI reports" — its own interviews, nobody else's. */
function isEmployeeOnlyBody(body: any): boolean {
  const d = body?.data ?? body ?? {};
  return isEmployeeOnlyRoles(d.roles, d.display_roles);
}

function readInitialView(): {
  view: View | null;
  candidateId: string;
  reportInterviewId: string;
  reportReturnTo: CandidateReportReturnTarget;
} {
  try {
    const params = new URLSearchParams(window.location.search);
    const v = params.get("view") || "";
    const cid = params.get("cid") || "";
    const iid = params.get("iid") || "";
    const ret: CandidateReportReturnTarget = params.get("ret") === "dashboard" ? "dashboard" : "candidates";
    if (v === "candidateReport" && cid) {
      return { view: "candidateReport", candidateId: cid, reportInterviewId: iid, reportReturnTo: ret };
    }
    if (v === "candidateInterviews" && cid) {
      return { view: "candidateInterviews", candidateId: cid, reportInterviewId: "", reportReturnTo: "candidates" };
    }
    const known: View[] = ["ats", "templates", "dashboard", "candidates", "promptLogs", "integrityLogs", "upcomingInterviews", "questionBank", "hrSetup", "crm"];
    if (known.includes(v as View)) {
      return { view: v as View, candidateId: "", reportInterviewId: "", reportReturnTo: "candidates" };
    }
  } catch (_) {}
  return { view: null, candidateId: "", reportInterviewId: "", reportReturnTo: "candidates" };
}

function pushNav(view: View, candidateId: string, extras: NavExtras = {}) {
  try {
    const params = new URLSearchParams(window.location.search);
    params.delete("iid");
    params.delete("ret");

    if (view === "candidateReport" && candidateId) {
      params.set("view", "candidateReport");
      params.set("cid", candidateId);
      if (extras.reportInterviewId) params.set("iid", extras.reportInterviewId);
      if (extras.reportReturnTo === "dashboard") params.set("ret", "dashboard");
    } else if (view === "candidateInterviews" && candidateId) {
      params.set("view", "candidateInterviews");
      params.set("cid", candidateId);
    } else {
      params.delete("cid");
      if (view && view !== "templateForm") {
        params.set("view", view);
      } else {
        params.delete("view");
      }
    }
    const qs = params.toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    pushAppHistory(url);
  } catch (_) {}
}

function PageFallback() {
  // Token .shimmer skeleton (tokens.css) — degrades to an opacity pulse under
  // prefers-reduced-motion. Layout mirrors a typical page: title, KPIs, panel.
  return (
    <div className="min-h-[42vh] w-full px-4 py-8 sm:px-6 lg:px-8" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="mx-auto max-w-[1600px] space-y-4" aria-hidden>
        <div className="shimmer h-8 w-48 rounded-control" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="shimmer h-28 rounded-card" />
          ))}
        </div>
        <div className="shimmer h-64 rounded-panel" />
      </div>
    </div>
  );
}

function AccessDenied({ onHome }: { onHome: () => void }) {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border border-[var(--kx-border)] bg-[var(--kx-surface)] p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-orange-500/25">
          <Shield className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-extrabold text-[var(--kx-text)]">Access restricted</h2>
        <p className="mt-2 text-sm text-[var(--kx-text-muted)]">
          Your role doesn’t have access to this screen. If you think this is a mistake, ask an Admin to review your role assignment.
        </p>
        <button
          onClick={onHome}
          className="btn-depth mt-5 inline-flex items-center gap-2 rounded-control bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white"
        >
          Go to my home screen
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const reduceMotion = useReducedMotion();
  // Drives the single global .fx-spotlight layer (rAF-throttled; no-op on
  // touch / reduced motion).
  useSpotlight();
  const initial = useMemo(() => readInitialView(), []);
  const [view, setView] = useState<View>(initial.view ?? "dashboard");
  const [candidateId, setCandidateId] = useState<string>(initial.candidateId);
  const [reportInterviewId, setReportInterviewId] = useState<string>(initial.reportInterviewId);
  const [reportReturnTo, setReportReturnTo] = useState<CandidateReportReturnTarget>(initial.reportReturnTo);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(() => !!getStoredAuthUser()?.is_super_admin);

  // CRM roles drive RBAC. null = still loading; [] = no CRM role (legacy HR user).
  const [roles, setRoles] = useState<string[] | null>(null);
  const [rolesLoaded, setRolesLoaded] = useState(false);
  // Per-user tab-access override (null = no override → full role-based access).
  const [tabAccess, setTabAccess] = useState<string[] | null>(null);
  // An Admin/CEO reset is waiting for the user's own password (7 Oct 2026): the
  // server refuses every CRM call but the change, so render ONLY that screen.
  const [mustChange, setMustChange] = useState<{ name: string } | null>(null);
  // Holds the RMG screening approval (a GM custom role has no built-in role):
  // the RMG Desk's "Open report" lands on the AI report page.
  const [screener, setScreener] = useState(false);
  const [employeeOnly, setEmployeeOnly] = useState(false);

  // Fetch super-admin flag (question bank) and CRM roles (RBAC) once on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/auth/me", {
          headers: { Authorization: `Bearer ${getAuthToken()}` },
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setIsSuperAdmin(!!data?.user?.is_super_admin);
        }
      } catch {
        /* ignore */
      }
    })();
    (async () => {
      try {
        const res = await fetch("/api/me", {
          headers: { Authorization: `Bearer ${getAuthToken()}` },
          cache: "no-store",
        });
        if (res.ok) {
          const body = await res.json();
          const r = (body?.data?.roles ?? body?.roles ?? []) as string[];
          if (!cancelled) setRoles(Array.isArray(r) ? r : []);
          const ta = (body?.data?.tab_access ?? body?.tab_access ?? null) as string[] | null;
          if (!cancelled) setTabAccess(Array.isArray(ta) ? ta : null);
          if (!cancelled) setScreener(isScreener(body));
          if (!cancelled) setEmployeeOnly(isEmployeeOnlyBody(body));
          if (!cancelled && body?.data?.must_change_password) {
            setMustChange({ name: String(body?.data?.full_name || body?.data?.username || "") });
          }
        } else {
          // CRM unconfigured / no profile → legacy mode (no gating).
          if (!cancelled) setRoles([]);
        }
      } catch {
        if (!cancelled) setRoles([]);
      } finally {
        if (!cancelled) setRolesLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Live access refresh (17 Aug 2026): role/tab changes used to need a
  // re-login. Silent refetch every 5 min + on focus (throttled); state only
  // updates when the payload changed. Failures ignored — never logs out.
  useEffect(() => {
    let lastAt = 0;
    const refresh = async () => {
      if (Date.now() - lastAt < 30_000) return;
      lastAt = Date.now();
      try {
        const res = await fetch("/api/me", {
          headers: { Authorization: `Bearer ${getAuthToken()}` },
          cache: "no-store",
        });
        if (!res.ok) return;
        const body = await res.json();
        const r = (body?.data?.roles ?? body?.roles ?? []) as string[];
        const ta = (body?.data?.tab_access ?? body?.tab_access ?? null) as string[] | null;
        setRoles((prev) =>
          JSON.stringify(prev) === JSON.stringify(r) ? prev : (Array.isArray(r) ? r : []));
        setTabAccess((prev) =>
          JSON.stringify(prev) === JSON.stringify(ta) ? prev : (Array.isArray(ta) ? ta : null));
        setScreener(isScreener(body));
        setEmployeeOnly(isEmployeeOnlyBody(body));
      } catch {
        /* ignore */
      }
    };
    const iv = window.setInterval(refresh, 5 * 60_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(iv);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  // RBAC engages only when the user has at least one CRM role assigned. Legacy
  // HR users (no CRM role) keep the full, pre-RBAC navigation so nothing breaks.
  const rbacActive = !!roles && roles.length > 0;
  const effRoles = roles ?? [];

  // A CRM Access Template contributes only `crm:` keys to me.tab_access — it
  // says NOTHING about the Interview Platform. Consulting that list for `iv:`
  // views locked every templated user (e.g. an RMG on a CRM template) out of
  // Templates/Reports/ATS entirely: the membership check failed and every
  // click bounced to the landing page. Interview views therefore only honour
  // tab_access when it explicitly carries at least one `iv:` key (a per-user
  // Edit Tab Access override); otherwise they fall back to role defaults.
  const ivTabAccess = tabAccess && tabAccess.some((k) => String(k).startsWith("iv:"))
    ? tabAccess
    : null;

  // An employee-only login gets ONE platform tab: Reports = "My AI reports" (its own).
  const platformViews: View[] = employeeOnly ? ["candidates"] : rbacActive
    ? PLATFORM_NAV_ORDER.filter((v) =>
        tabVisible(ivTabAccess, ivTabKey(v as InterviewView), canAccessInterviewView(effRoles, v)),
      )
    : PLATFORM_NAV_ORDER;
  const canCrm = rbacActive ? hasCrmAccess(effRoles) : true;
  // Admin / HR / TA can open the HR Setup scheduler to invite candidates for interviews.
  const canSchedule = !rbacActive || effRoles.includes("Admin") || effRoles.includes("HR") || effRoles.includes("TA");
  const openScheduler = () => goView("hrSetup");

  const isViewAllowed = (v: View): boolean => {
    if (!rbacActive) return true;
    if (v === "crm") return canCrm;
    // 25 Nov 2026: an employee reads only their own AI reports (the "candidates"
    // view renders My AI reports for them) — every staff page is closed.
    if (employeeOnly) return v === "candidates";
    if (v === "questionBank") return isSuperAdmin; // Admin/super-admin only
    // Detail views are NOT separately manageable tabs (they never appear in the
    // Edit Tab Access modal). They must inherit the tab-grant of their parent —
    // otherwise a per-user override that grants "Templates" (but can't list
    // "templateForm") bounces the user to the landing page the moment they click
    // Create Template. Role authority still checks the view ITSELF, so e.g.
    // hrSetup keeps its own TA/HR role rule while riding Dashboard's tab grant.
    // A screener (GM) reviews AI L1 results from the RMG Desk; the report
    // detail page is part of that job even without the Reports tab.
    if ((v === "candidateReport" || v === "candidateInterviews") && screener) return true;
    // RMG / GM author the interview templates and their question banks (11 Oct
    // 2026 — HR does not); a GM's Interview Platform grant is view-only, so the
    // screener check admits it here, mirroring the server's template author gate.
    if ((v === "templates" || v === "templateForm") && screener) return true;
    const parentTab: View =
      v === "candidateReport" || v === "candidateInterviews" ? "candidates"
      : v === "upcomingInterviews" || v === "hrSetup" ? "dashboard"
      : v === "templateForm" ? "templates"
      : v;
    return tabVisible(
      ivTabAccess,
      ivTabKey(parentTab as InterviewView),
      canAccessInterviewView(effRoles, v),
    );
  };

  // "Create template" from the CRM Template Requests page asks for the CREATE
  // form directly (sessionStorage flag) — landing on the Templates list and
  // clicking Create again was a pointless extra hop for RMG.
  useEffect(() => {
    if (view !== "templates") return;
    let wanted = false;
    try {
      wanted = sessionStorage.getItem("crm_open_template_form") === "1";
      if (wanted) sessionStorage.removeItem("crm_open_template_form");
    } catch { /* ignore */ }
    if (wanted && isViewAllowed("templateForm")) {
      setEditingJobId(null);
      setView("templateForm");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  // Once roles are known, choose/validate the landing view.
  useEffect(() => {
    if (!rolesLoaded) return;
    const landing = rbacActive ? defaultLanding(effRoles) : "dashboard";
    // No explicit (valid) view in the URL → send the user to their home screen.
    if (initial.view == null) {
      setView(landing);
      pushNav(landing, "");
      return;
    }
    // Explicit view present but not permitted for this role → redirect home.
    if (!isViewAllowed(initial.view)) {
      setView(landing);
      pushNav(landing, "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolesLoaded]);

  // Guard against in-session navigation to a now-disallowed view.
  useEffect(() => {
    if (!rolesLoaded || !rbacActive) return;
    if (!isViewAllowed(view)) {
      const landing = defaultLanding(effRoles);
      setView(landing);
      pushNav(landing, "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, rolesLoaded]);

  // 11 Dec 2026: an employee-only login has no top-bar tabs — its reports live under
  // My growth ▸ Reports & tests in the sidebar; the "candidates" view stays allowed
  // for old links.
  const navItems: NavDef[] = employeeOnly ? [] : [
    ...platformViews.map((v) => NAV_DEFS[v as keyof typeof NAV_DEFS]).filter(Boolean)
      .map((d) => (employeeOnly && d.target === "candidates" ? { ...d, label: "My AI reports" } : d)),
    ...(isSuperAdmin && isViewAllowed("questionBank") ? [NAV_DEFS.questionBank] : []),
    ...(canCrm ? [NAV_DEFS.crm] : []),
  ];

  const surfaceKey = routeSurfaceKey(view, candidateId);
  const pageMotion = pageSurfaceMotion(surfaceKey, !!reduceMotion);
  const navMotion = navButtonMotion(!!reduceMotion);

  useEffect(() => {
    const onPop = () => {
      const next = readInitialView();
      const resolved = next.view ?? (rbacActive ? defaultLanding(effRoles) : "dashboard");
      setView(isViewAllowed(resolved) ? resolved : (rbacActive ? defaultLanding(effRoles) : "dashboard"));
      setCandidateId(next.candidateId);
      setReportInterviewId(next.reportInterviewId);
      setReportReturnTo(next.reportReturnTo);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolesLoaded, roles]);

  const goView = (v: View, cid = "") => {
    if (!isViewAllowed(v)) return;
    setView(v);
    setCandidateId(cid);
    setReportInterviewId("");
    setReportReturnTo("candidates");
    pushNav(v, cid);
  };

  const goCandidateReport = (cid: string, interviewId?: string, ret: CandidateReportReturnTarget = "candidates") => {
    if (!isViewAllowed("candidateReport")) return;
    setView("candidateReport");
    setCandidateId(cid);
    setReportInterviewId(interviewId || "");
    setReportReturnTo(ret);
    pushNav("candidateReport", cid, { reportInterviewId: interviewId, reportReturnTo: ret });
  };

  const openHrFlow = (focus: "template" | "invite") => {
    const origin = window.location.origin;
    const url = `${origin}/?focus=${encodeURIComponent(focus)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  // Wait for RBAC to resolve before rendering to avoid a flash of disallowed nav.
  if (!rolesLoaded) {
    return (
      <div className="relative isolate min-h-screen bg-surface-0 text-primary">
        <div aria-hidden className="fx-aurora" />
        <PageFallback />
      </div>
    );
  }

  if (mustChange) return <ForcePasswordChange name={mustChange.name} />;

  const showViewInBody = isViewAllowed(view) ? view : (rbacActive ? defaultLanding(effRoles) : "dashboard");

  return (
    <div className="relative isolate min-h-screen overflow-x-clip bg-surface-0 text-primary transition-colors duration-200">
      {/* Aurora ambience — single fixed indigo/violet/cyan mesh behind ALL
          content (tokens.css .fx-aurora; z-index -1 inside this isolated
          root) + the ONE global mouse-follow spotlight (useSpotlight above). */}
      <div aria-hidden className="fx-aurora" />
      <div aria-hidden className="fx-spotlight" />
      <SessionKeeper />
      <SupportWidget />
      <PlatformTopBar
        navItems={navItems}
        view={view}
        onNavigate={(target) => goView(target as View)}
        canSchedule={canSchedule}
        onSchedule={openScheduler}
        canCrm={canCrm}
        roles={effRoles}
        tabAccess={tabAccess}
        rbacActive={rbacActive}
        navMotion={navMotion}
        employee={employeeOnly}
      />

      <PageErrorBoundary resetKey={String(surfaceKey)}>
      <Suspense fallback={<PageFallback />}>
        <AnimatePresence mode="wait">
          <motion.div
            key={surfaceKey}
            className="min-h-[calc(100vh-4rem)] min-w-0"
            variants={pageMotion.variants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={pageMotion.transition}
          >
            {showViewInBody === "dashboard" ? (
              <HrDashboard
                onCreateTemplate={() => {
                  if (!isViewAllowed("templateForm")) return;
                  setEditingJobId(null);
                  setView("templateForm");
                }}
                onInviteCandidate={() => openHrFlow("invite")}
                onViewCandidateReport={(cid, iid) => goCandidateReport(cid, iid, "dashboard")}
                onViewAllCandidates={() => goView("candidates")}
                onViewAllUpcoming={() => goView("upcomingInterviews")}
              />
            ) : showViewInBody === "candidateReport" && candidateId ? (
              <CandidateReportPage
                candidateId={candidateId}
                initialInterviewId={reportInterviewId}
                returnTo={reportReturnTo}
                onBack={() => goView(reportReturnTo === "dashboard" ? "dashboard" : "candidates")}
              />
            ) : showViewInBody === "candidateInterviews" ? (
              <CandidateInterviewsPage
                candidateId={candidateId}
                onBack={() => goView("dashboard")}
                onOpenCandidateReport={(iid) => goCandidateReport(candidateId, iid, "dashboard")}
              />
            ) : showViewInBody === "templates" ? (
              <TemplatesPage
                onCreateTemplate={() => {
                  setEditingJobId(null);
                  setView("templateForm");
                }}
                onEditTemplate={(jobId) => {
                  setEditingJobId(jobId);
                  setView("templateForm");
                }}
              />
            ) : showViewInBody === "candidates" && employeeOnly ? (
              <MyAiReportsPage />
            ) : showViewInBody === "candidates" ? (
              <CandidatesPage onOpenCandidateReport={(cid, iid) => goCandidateReport(cid, iid, "candidates")} />
            ) : showViewInBody === "templateForm" ? (
              <TemplateFormPage jobId={editingJobId} onDone={() => setView("templates")} onOpenHrSetup={() => openHrFlow("template")} />
            ) : showViewInBody === "promptLogs" ? (
              <AiCostsPage roles={effRoles} />
            ) : showViewInBody === "integrityLogs" ? (
              <IntegrityLogsPage />
            ) : showViewInBody === "questionBank" ? (
              <QuestionBankPage />
            ) : showViewInBody === "upcomingInterviews" ? (
              <UpcomingInterviewsPage onBack={() => goView("dashboard")} />
            ) : showViewInBody === "hrSetup" ? (
              <HrSetupPage />
            ) : showViewInBody === "crm" ? (
              <CrmApp />
            ) : isViewAllowed("ats") ? (
              <AtsPage />
            ) : (
              <AccessDenied onHome={() => goView(rbacActive ? defaultLanding(effRoles) : "dashboard")} />
            )}
          </motion.div>
        </AnimatePresence>
      </Suspense>
      </PageErrorBoundary>
    </div>
  );
}

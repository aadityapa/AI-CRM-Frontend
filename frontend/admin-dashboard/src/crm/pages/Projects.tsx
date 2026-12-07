/** Projects — list (status tabs) + detail (Overview, Team, Timesheet,
 * PO & Invoices, Communication Matrix) incl. one-click "Create PO". */
import { lazyRetry } from "../../lib/lazyRetry";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarPlus, CalendarX2, FolderKanban, Pencil, Plus, Receipt, Trash2, UserPlus } from "lucide-react";
import { RELEASE_ROLES, ReleaseCell, TeamReleaseDialog, releaseSummary } from "../components/ReleasePlanPanel";
import { HERO_BTN_SOLID, PageHeader } from "../components/PageHeader";
import { crmDelete, crmGet, crmPost, crmPut, qs } from "../api";
import type { Meta } from "../api";
import { useHasRole } from "../CrmApp";
import { useCanAct, useSubTabs } from "../useAccess";
import { CrmLink, crmNavigate, useCrmParams } from "../routerHooks";
import { CrmBreadcrumb } from "../components/CrmBreadcrumb";
import { DataTable } from "../components/DataTable";
import { CustomerGroupedList, ViewToggle, useGroupView } from "../components/CustomerGroupedList";
import { fetchAllMaster } from "../lib/fetchAllMaster";
import type { Column, ColumnFilterValue } from "../components/DataTable";
import { RowActions, afterListDelete } from "../components/RowActions";
import {
  ActionError, ConfirmModal, EmptyState, ErrorBox, Field, Modal, Spinner, StatusBadge, Tabs,
  btnPrimary, btnSecondary, inputCls, useToast,
} from "../components/ui";
import { TeachingEmpty } from "../components/TeachingEmpty";
import { CreateProjectWizard, EditProjectWizard } from "../components/EditProjectWizard";
import { SectionHeaderBanner, WizardField } from "../components/wizard";
import { LOCATIONS, RateHistory } from "./ProjectEmployees";
import { BILLING_UNITS, BILLING_UNIT_REQUIRED } from "../lib/billingUnits";
import { ChangeEndDateButton, CloseProjectButton, ProjectClosureBanner } from "../components/ProjectClosure";
import type { ProjectClosure } from "../components/ProjectClosure";
import { useChangeEffect, usePageTab, useSessionState } from "../lib/pageState";
import { WorkMonth } from "../components/WorkMonth";
import { ProjectMilestonesTab } from "../components/ProjectMilestones";
import { billingModelOf } from "../lib/milestones";
import { currencyOf, fmtMoney, symbolOf } from "../lib/currency";
import { useEmployeeOptions } from "../lib/employeeOptions";
import { SearchableSelect } from "../components/SearchableSelect";

/* ------------------------------------------------------------ types & consts */

type Project = {
  id: number;
  opportunity_id: number;
  customer_id: number;
  name: string;
  billing_cycle_start_day: number;
  billing_cycle_end_day: number;
  billing_frequency: string;
  recurring_billing?: boolean | null;
  max_billable_hours_day: number | null;
  max_billable_hours_month: number | null;
  max_billable_days_month: number | null;
  no_billing_period_days: number | null;
  holidays_billable?: boolean | null;
  weekoff_billable?: boolean | null;
  hours_required_half_day?: number | null;
  hours_required_full_day?: number | null;
  hours_required_half_day_comp_off?: number | null;
  hours_required_full_day_comp_off?: number | null;
  is_max_billable_hours_per_day?: boolean | null;
  is_max_billable_hours_per_month?: boolean | null;
  is_max_billable_days_per_month?: boolean | null;
  is_initial_no_billing_period?: boolean | null;
  initial_no_billing_qty?: number | null;
  initial_no_billing_period?: string | null;
  status: string;
  /** "TM" (timesheets) or "SOW" (milestones) — 0167. */
  billing_model?: string | null;
  /** INR | USD — the project's currency (0174). */
  currency?: string | null;
  /** Last working day (25 Sep 2026) — set only through "Close project". */
  end_date?: string | null;
  closure?: ProjectClosure | null;
  created_at: string | null;
};

type TeamMember = {
  id: number;
  pe_id?: number;
  employee_id: number;
  employee_name: string | null;
  employee_email: string | null;
  onboarding_date: string | null;
  experience_years: number | null;
  work_mode: string | null;
  billing_rate: number | null;
  billing_unit: string;
  rates?: import("./ProjectEmployees").RateRowOut[];
  is_active: boolean;
  is_exit?: boolean;
  exit_date?: string | null;
  /** Planned release the customer gave (0152) — a plan, not an exit. */
  release_date?: string | null;
};

type CommEntry = {
  id: number;
  name: string;
  role: string | null;
  responsible_person: string | null;
  email: string | null;
  phone: string | null;
  type: string;
};

type EffectivePolicy = {
  holidays_billable: boolean; weekoff_billable: boolean; leave_billable: boolean; comp_off_billable: boolean;
  hours_required_half_day: number | null; hours_required_full_day: number | null; working_hours_per_day: number | null;
  is_max_billable_hours_per_day: boolean; max_billable_hours_per_day: number | null;
  is_max_billable_hours_per_month: boolean; max_billable_hours_per_month: number | null;
  is_max_billable_days_per_month: boolean; max_billable_days_per_month: number | null;
};

/** A cap set on the project prints as-is; one inherited from the branch/customer
 *  is labelled so nobody edits the project looking for it. */
function capValue(own: number | null | undefined, inherited: number | null | undefined, enabled?: boolean | null) {
  if (own != null) return String(own);
  if (inherited != null && enabled !== false) return `${inherited} (from branch policy)`;
  return "No cap";
}

function billableSummary(p: EffectivePolicy) {
  const on = [
    p.holidays_billable && "Holidays", p.weekoff_billable && "Week-offs",
    p.leave_billable && "Leave", p.comp_off_billable && "Comp-off",
  ].filter(Boolean) as string[];
  return on.length ? on.join(", ") : "Worked days only";
}

type ProjectDetail = Project & {
  /** Project override → branch → customer default, resolved server-side. */
  effective_policy?: EffectivePolicy | null;
  customer_name?: string | null;
  opportunity_title?: string | null;
  branch_id?: number | null;
  branch_name?: string | null;
  team: TeamMember[];
  communication_matrix: CommEntry[];
};

const PROJECT_STATUSES = ["Active", "Completed", "On_Hold"];
const WORK_MODES = ["Remote", "Onsite", "Hybrid"];
const COMM_TYPES = ["Customer", "Internal"];
const TS_STATUSES = ["Draft", "Submitted", "Approved", "Rejected"];
const MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : "—");
const pretty = (s?: string | null) => (s ? String(s).replace(/_/g, " ") : "—");
const numOrUndef = (s: string) => (s.trim() === "" ? undefined : Number(s));

/* ============================================================ PROJECT HUB

   The sidebar's Timesheets entry became THIS hub (Aug 2026): everything
   project-related — the projects themselves, their employees, timesheets,
   purchase orders and invoices — lives behind one entry. Embeds are lazy so
   the chunks stay split and no import cycles form. */
const LazyProjectEmployees = lazyRetry(() =>
  import("./ProjectEmployees").then((m) => ({ default: m.ProjectEmployeesPage })));
const LazyTimesheets = lazyRetry(() =>
  import("./Timesheets").then((m) => ({ default: m.TimesheetsListPage })));
const LazyTimesheetImport = lazyRetry(() =>
  import("./Timesheets").then((m) => ({ default: m.TimesheetImportModal })));
const LazyPurchaseOrders = lazyRetry(() =>
  import("./Finance").then((m) => ({ default: m.PurchaseOrdersPage })));
/* Invoices left the hub (26 Nov 2026, user ask): the sidebar's Invoices page is
   the one place for them. An old `?hub=invoices` link is sent there. */
const HUB_TABS = ["projects", "employees", "timesheets", "pos"] as const;

/* ================================================================ LIST PAGE */

export function ProjectsListPage() {
  const [tab, setTab] = usePageTab<string>("status", "Active", PROJECT_STATUSES as readonly string[]);
  const [rows, setRows] = useState<Project[]>([]);
  const [meta, setMeta] = useState<Meta | undefined>();
  const [page, setPage] = useSessionState("prj.page", 1);
  const [search, setSearch] = useSessionState("prj.search", "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [opps, setOpps] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [showNew, setShowNew] = useState(false);
  // "hub", not "tab": the embedded Timesheets page owns `tab`.
  const [hubTab, setHubTab] = usePageTab<string>("hub", "projects", HUB_TABS as readonly string[]);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("hub") === "invoices") crmNavigate("invoices");
  }, []);
  /* Hub-tab visibility mirrors each embedded page's own rules. */
  const peRole = useHasRole("Sales", "Sales_Head", "HR", "Finance");
  const canPE = useCanAct("project-employees", "view", peRole);
  const tsRole = useHasRole("HR", "Finance", "RMG", "Sales", "Sales_Head", "TA");
  const canTs = useCanAct("timesheets", "view", tsRole);
  const finRole = useHasRole("Finance", "Sales", "Sales_Head");
  const canPos = useCanAct("pos", "view", finRole);
  // Deep-link create (hub "New …" buttons): ?create=1 opens the dialog once,
  // then strips the flag so refresh / back never reopen it.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("create") === "1") {
      setShowNew(true);
      sp.delete("create");
      window.history.replaceState(window.history.state, "", `${window.location.pathname}?${sp.toString()}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canCreate = useCanAct("projects", "create", useHasRole("Sales_Head", "Finance"));
  const [toast, showToast] = useToast();
  /* Customer filter (25 Aug 2026): server-side — the list is paginated. */
  const [customerFilter, setCustomerFilter] = useState("");
  const [customerOpts, setCustomerOpts] = useState<{ id: number; name: string }[]>([]);
  /* Header column filters (4 Sep 2026): Name → search, Customer → the same
     server-side customer filter as the dropdown, Opportunity and Billing
     frequency → their own server params. */
  const [colFilters, setColFilters] = useState<Record<string, ColumnFilterValue>>({});
  const onColumnFilter = (key: string, v: ColumnFilterValue | null) => {
    if (key === "name") { setSearch(v?.text || ""); setPage(1); return; }
    if (key === "customer") { setCustomerFilter(v?.value || ""); return; }
    setColFilters((prev) => {
      const next = { ...prev };
      if (v) next[key] = v;
      else delete next[key];
      return next;
    });
    setPage(1);
  };
  const columnFilterValues = useMemo<Record<string, ColumnFilterValue>>(() => ({
    ...colFilters,
    name: search ? { text: search } : {},
    customer: customerFilter ? { value: customerFilter } : {},
  }), [colFilters, search, customerFilter]);
  useEffect(() => {
    crmGet<any[]>("/api/customers/names?status=Active")
      .then((r) => setCustomerOpts((r.data || []).map((c: any) => ({ id: c.id, name: c.name }))
        .sort((a: any, b: any) => a.name.localeCompare(b.name))))
      .catch(() => {});
  }, []);

  // CUSTOMER-WISE VIEW (14 Sep 2026, user request — same as Purchase Orders):
  // the grouped layout fetches the whole status tab so every customer's
  // section is complete; the flat table stays server-paged.
  const [view, setView] = useGroupView();
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        status: tab, search,
        customer_id: customerFilter || undefined,
        opportunity_id: colFilters.opportunity?.value || undefined,
        billing_frequency: colFilters.billing_frequency?.value || undefined,
        billing_model: colFilters.billing_model?.value || undefined,
      };
      if (view === "customer") {
        setRows(await fetchAllMaster<Project>("/api/projects", params));
        setMeta(undefined);
      } else {
        const res = await crmGet<Project[]>(`/api/projects${qs({ ...params, page, limit: 20 })}`);
        setRows(res.data || []);
        setMeta(res.meta);
      }
    } catch (e: any) {
      setError(e?.message || "Failed to load projects");
    } finally {
      setLoading(false);
    }
  }, [tab, page, search, customerFilter, colFilters, view]);
  useEffect(() => { load(); }, [load]);
  useChangeEffect(() => { setPage(1); }, [customerFilter]);

  useEffect(() => {
    crmGet<any[]>("/api/opportunities?limit=100").then((r) => setOpps(r.data || [])).catch(() => {});
    crmGet<any[]>("/api/customers/names").then((r) => setCustomers(r.data || [])).catch(() => {});
  }, []);

  const customerName = useMemo(() => {
    const m = new Map<number, string>();
    customers.forEach((c) => m.set(c.id, c.name));
    return (id: number) => m.get(id) || `#${id}`;
  }, [customers]);
  const oppTitle = useMemo(() => {
    const m = new Map<number, string>();
    opps.forEach((o) => m.set(o.id, o.title));
    return (id: number) => m.get(id) || `#${id}`;
  }, [opps]);

  const columns: Column<Project>[] = [
    { key: "name", label: "Name", render: (r) => <span className="font-semibold">{r.name}</span>,
      filter: { type: "text", placeholder: "Project name…" } },
    { key: "customer", label: "Customer",
      filter: { type: "select", options: customerOpts.map((c) => ({ value: String(c.id), label: c.name })) },
      render: (r) => {
      // Logo-style initials chip before the name (redesign mock).
      const name = customerName(r.customer_id);
      const initials = name.replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean)
        .slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?";
      return (
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden
            className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-brand-600/10 text-[9px] font-bold text-brand-700 ring-1 ring-inset ring-brand-600/20 dark:text-brand-300"
          >
            {initials}
          </span>
          <span className="font-medium">{name}</span>
        </span>
      );
    } },
    // Null-safe: projects created without a sales opportunity show a dash.
    { key: "opportunity", label: "Opportunity",
      filter: { type: "select", options: opps.map((o) => ({ value: String(o.id), label: `${o.opp_id ? `${o.opp_id} — ` : ""}${o.title}` })) },
      render: (r) => (r.opportunity_id ? oppTitle(r.opportunity_id) : "—") },
    { key: "billing_model", label: "Billed by", render: (r) => <BillingModelChip model={r.billing_model} />,
      filter: { type: "select", options: [{ value: "TM", label: "T&M — timesheets" }, { value: "SOW", label: "SOW — milestones" }] } },
    { key: "billing_frequency", label: "Billing frequency",
      render: (r) => (billingModelOf(r.billing_model) === "SOW" ? <span className="text-muted">By milestone</span> : pretty(r.billing_frequency)),
      filter: { type: "select", options: ["Monthly", "Bi_Weekly", "Weekly", "Quarterly", "Yearly"]
        .map((v) => ({ value: v, label: pretty(v) })) } },
    { key: "status", label: "Status", render: (r) => (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <StatusBadge status={r.status} />
        {r.closure?.state === "scheduled" && r.end_date && (
          <span className="whitespace-nowrap text-[11px] font-semibold text-warning" title="Last working day">
            closes {fmtDate(r.end_date)}
          </span>
        )}
      </span>
    ) },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={FolderKanban}
        accent="teal"
        eyebrow="Delivery hub"
        title="Projects"
        subtitle="Projects, the people deployed on them, their timesheets, purchase orders, invoices and money received — one hub per engagement."
        stats={hubTab === "projects" && !loading ? [
          ...(view === "customer"
            ? [{ label: rows.length === 1 ? "project" : "projects", value: rows.length }]
            : meta ? [{ label: meta.total === 1 ? "project" : "projects", value: meta.total }] : []),
          { label: "status", value: pretty(tab) },
        ] : undefined}
        actions={hubTab === "projects" && canCreate ? (
          <button className={HERO_BTN_SOLID} onClick={() => setShowNew(true)}>
            <Plus size={15} /> New Project
          </button>
        ) : undefined}
      >
      <Tabs
        tabs={[
          { key: "projects", label: "Projects" },
          ...(canPE ? [{ key: "employees", label: "Project Employees" }] : []),
          ...(canTs ? [{ key: "timesheets", label: "Timesheets" }] : []),
          ...(canPos ? [{ key: "pos", label: "Purchase Orders" }] : []),
        ]}
        active={hubTab}
        onChange={setHubTab}
      />
      {hubTab === "projects" && (
      /* Status filter as a segmented pill group (redesign mock, 28 Aug 2026)
          — reads as a filter over one list, not as three separate pages. */
      <div className="mt-3 inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-control bg-surface-2 p-1 ring-1 ring-inset ring-subtle">
        {PROJECT_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => { setTab(s); setPage(1); }}
            className={`rounded-control px-3.5 py-1.5 text-sm font-semibold transition-colors duration-micro ease-smooth ${
              tab === s
                ? "bg-surface-1 text-brand-600 shadow-sm dark:text-brand-300"
                : "text-muted hover:text-primary"
            }`}
          >
            {pretty(s)}
          </button>
        ))}
      </div>
      )}
      </PageHeader>
      {hubTab !== "projects" ? (
        <React.Suspense fallback={<Spinner label="Loading…" />}>
          {hubTab === "employees" && canPE && <LazyProjectEmployees embedded />}
          {hubTab === "timesheets" && canTs && <LazyTimesheets embedded />}
          {hubTab === "pos" && canPos && <LazyPurchaseOrders embedded />}
        </React.Suspense>
      ) : (
      <>
      {error ? (
        <ErrorBox error={error} onRetry={load} />
      ) : view === "customer" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input className="input-recessed !w-64 rounded-control px-3 py-2 text-sm" placeholder="Search project or customer…"
              value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search projects" />
            <ViewToggle view={view} onChange={setView} />
            <span className="ml-auto text-xs text-muted">{rows.length} project{rows.length === 1 ? "" : "s"}</span>
          </div>
          <CustomerGroupedList<Project>
            rows={rows}
            loading={loading}
            columns={columns.filter((c) => c.key !== "customer")}
            customerId={(r) => r.customer_id}
            customerName={(r) => customerName(r.customer_id)}
            noun="project"
            summary={(rs) => (
              <>
                <span>Active <span className="font-semibold text-primary tnum">{rs.filter((r) => r.status === "Active").length}</span></span>
                <span>Monthly <span className="font-semibold text-primary tnum">{rs.filter((r) => r.billing_frequency === "Monthly").length}</span></span>
              </>
            )}
            onRowClick={(r) => crmNavigate(`projects/${r.id}`)} rowHref={(r: any) => `projects/${r.id}`}
            rowKey={(r) => r.id}
            empty={<TeachingEmpty page="projects" />}
            rowActions={canCreate ? (r) => (
              <RowActions
                entity="project"
                itemLabel={r.name}
                onView={() => crmNavigate(`projects/${r.id}`)}
                onEdit={() => crmNavigate(`projects/${r.id}`)}
                deleteUrl={`/api/projects/${r.id}`}
                onDeleted={() => afterListDelete(r.id, setRows, load)}
                notify={showToast}
                canEdit
                canDelete
                colored
              />
            ) : undefined}
          />
        </div>
      ) : (
        <DataTable<Project>
          columns={columns}
          rows={rows}
          meta={meta}
          loading={loading}
          search={search}
          onSearch={(q) => { setSearch(q); setPage(1); }}
          onPage={setPage}
          onRowClick={(r) => crmNavigate(`projects/${r.id}`)} rowHref={(r: any) => `projects/${r.id}`}
          columnFilters={columnFilterValues}
          onColumnFilter={onColumnFilter}
          filters={
            <>
              <select className="input-recessed !w-52 rounded-control px-3 py-2 text-sm"
                value={customerFilter} onChange={(e) => setCustomerFilter(e.target.value)}
                title="Filter by customer">
                <option value="">All customers</option>
                {customerOpts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <ViewToggle view={view} onChange={setView} />
            </>
          }
          headerRight={meta ? (
            <span className="whitespace-nowrap text-xs font-medium text-muted">
              {meta.total} project{meta.total === 1 ? "" : "s"}, page {meta.page}/{Math.max(1, meta.pages || 1)}
            </span>
          ) : undefined}
          emptyMessage={<TeachingEmpty page="projects" />}
          rowActions={canCreate ? (r) => (
            <RowActions
              entity="project"
              itemLabel={r.name}
              onView={() => crmNavigate(`projects/${r.id}`)}
              onEdit={() => crmNavigate(`projects/${r.id}`)}
              deleteUrl={`/api/projects/${r.id}`}
              onDeleted={() => afterListDelete(r.id, setRows, load)}
              notify={showToast}
              canEdit
              canDelete
              colored
            />
          ) : undefined}
        />
      )}
      {showNew && (
        <CreateProjectWizard
          onClose={() => setShowNew(false)}
          onSaved={(p) => { setShowNew(false); crmNavigate(`projects/${p.id}`); }}
          notify={showToast}
        />
      )}
      </>
      )}
      {toast}
    </div>
  );
}

/* ================================================================ DETAIL PAGE */

export function ProjectDetailPage() {
  const { id } = useCrmParams();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = usePageTab<string>("tab", "overview");
  // Each project tab is a sub-tab a template / custom role can switch off (22 Oct 2026).
  const pageSub = useSubTabs("projects");
  // A SOW project bills by milestone (30 Nov 2026): Milestones replaces Timesheet.
  const isSow = billingModelOf(project?.billing_model) === "SOW";
  const projTabKeys = ["overview", "team", isSow ? "milestones" : "timesheets", "finance", "comm"]
    .filter((k) => pageSub.allowed(k === "milestones" ? "timesheets" : k));
  const shownTab = projTabKeys.includes(tab) ? tab : (projTabKeys[0] || "");
  const [toast, showToast] = useToast();
  // 5 Nov 2026 — release / extension live on the green band, one click for the
  // Sales Manager (Sales Manager · Sales Head · RMG · GM, the server's gate).
  const canRelease = useHasRole(...RELEASE_ROLES);
  const [releaseMode, setReleaseMode] = useState<"release" | "extension" | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await crmGet<ProjectDetail>(`/api/projects/${id}`);
      setProject(res.data);
    } catch (e: any) {
      setError(e?.message || "Failed to load project");
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!project) return <Spinner label="Loading project…" />;

  const crumbs = [
    { label: "Customers", to: "customers" },
    ...(project.customer_id
      ? [{ label: project.customer_name || `Customer #${project.customer_id}`, to: `customers/${project.customer_id}` }]
      : []),
    ...(project.branch_id
      ? [{ label: project.branch_name || `Branch #${project.branch_id}`, to: `branch-policy/${project.branch_id}` }]
      : []),
    { label: project.name },
  ];

  const liveTeam = (project.team || []).filter((t) => !t.is_exit);
  const release = releaseSummary(liveTeam);
  const showRelease = canRelease && project.closure?.state !== "closed" && liveTeam.length > 0;

  return (
    <div className="space-y-4">
      <CrmBreadcrumb items={crumbs} />
      <PageHeader
        icon={FolderKanban}
        accent="teal"
        eyebrow={`${isSow ? "SOW project" : "T&M project"}${project.customer_name ? ` · ${project.customer_name}` : ""}`}
        title={project.name}
        subtitle={project.branch_name ? <>Branch: {project.branch_name}</> : undefined}
        stats={[
          { label: "status", value: pretty(project.status || "—") },
          ...(project.team ? [{ label: project.team.length === 1 ? "person on the team" : "people on the team", value: project.team.length }] : []),
          ...(liveTeam.length ? [{ label: release.label, value: release.value }] : []),
        ]}
        actions={showRelease ? (
          <>
            <button type="button" className={HERO_BTN_RELEASE} onClick={() => setReleaseMode("release")}
              title="Record the last working day the customer gave — for one person or the whole team">
              <CalendarX2 size={16} aria-hidden /> {release.planned ? "Change release date" : "Release date"}
            </button>
            <button type="button" className={HERO_BTN_EXTEND} onClick={() => setReleaseMode("extension")}
              disabled={release.planned === 0}
              title={release.planned === 0 ? "Record a release date first — an extension moves it later" : "The customer extended the team — move the release date later"}>
              <CalendarPlus size={16} aria-hidden /> Extension
            </button>
          </>
        ) : undefined}
      />
      {releaseMode && (
        <TeamReleaseDialog projectId={project.id} projectName={project.name} initialMode={releaseMode}
          team={liveTeam.map((t) => ({
            pe_id: t.pe_id ?? t.id, employee_name: t.employee_name || `Employee #${t.employee_id}`,
            release_date: t.release_date, onboarding_date: t.onboarding_date, is_exit: t.is_exit,
          }))}
          onClose={() => setReleaseMode(null)}
          onDone={(msg) => { setReleaseMode(null); showToast(msg); load(); }} />
      )}
      <ProjectClosureBanner projectId={project.id} closure={project.closure} onCancelled={load} notify={showToast} />
      <Tabs
        tabs={[
          { key: "overview", label: "Overview" },
          { key: "team", label: "Team", count: project.team?.length },
          { key: "timesheets", label: "Timesheet" },
          { key: "milestones", label: "Milestones" },
          { key: "finance", label: "PO & Invoices" },
          { key: "comm", label: "Communication Matrix", count: project.communication_matrix?.length },
        ].filter((t) => projTabKeys.includes(t.key))}
        active={shownTab}
        onChange={setTab}
      />
      {shownTab === "overview" && <OverviewTab project={project} reload={load} showToast={showToast} />}
      {shownTab === "team" && <TeamTab project={project} reload={load} showToast={showToast} />}
      {shownTab === "comm" && <CommMatrixTab project={project} reload={load} showToast={showToast} />}
      {shownTab === "timesheets" && <ProjectTimesheetsTab project={project} />}
      {shownTab === "milestones" && (
        <ProjectMilestonesTab projectId={project.id} projectName={project.name}
          customerName={project.customer_name} notify={showToast} />
      )}
      {shownTab === "finance" && <FinanceTab project={project} />}
      {toast}
    </div>
  );
}

/* Release buttons on the project band (5 Nov 2026). Solid, coloured, readable on
   the teal gradient in both themes (literal hex — the dark theme remaps tokens). */
const HERO_BTN_RELEASE =
  "inline-flex items-center gap-1.5 rounded-control bg-[#fff7ed] px-3.5 py-2 text-sm font-bold text-[#c2410c] "
  + "shadow-raised ring-1 ring-inset ring-[#fdba74] transition-colors hover:bg-[#ffedd5] "
  + "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50";
const HERO_BTN_EXTEND =
  "inline-flex items-center gap-1.5 rounded-control bg-[#ecfdf5] px-3.5 py-2 text-sm font-bold text-[#047857] "
  + "shadow-raised ring-1 ring-inset ring-[#6ee7b7] transition-colors hover:bg-[#d1fae5] "
  + "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-60";

/* ---------------------------------------------------------------- Overview */

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-0.5 text-sm font-semibold text-primary">{value ?? "—"}</div>
    </div>
  );
}

function OverviewTab({
  project, reload, showToast,
}: {
  project: ProjectDetail;
  reload: () => void;
  showToast: (msg: string, kind?: "ok" | "err") => void;
}) {
  const canEdit = useCanAct("projects", "edit", useHasRole("Sales_Head", "Finance"));
  const canPo = useCanAct("pos", "create", useHasRole("Finance"));
  const [showEdit, setShowEdit] = useState(false);
  const [showPo, setShowPo] = useState(false);
  const [createdPo, setCreatedPo] = useState<{ id: number; po_number: string } | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {canEdit && (
          <button className={btnSecondary} onClick={() => setShowEdit(true)}>
            <Pencil size={15} /> Edit project
          </button>
        )}
        <CloseProjectButton projectId={project.id} projectName={project.name} closure={project.closure}
                            onClosed={reload} notify={showToast} />
        <ChangeEndDateButton projectId={project.id} closure={project.closure} onChanged={reload} notify={showToast} />
        {/* Create PO removed from the project page (user decision, 27 Aug
            2026) — POs are raised from the Purchase Orders tab, where the
            full wizard (addresses, GST, employee) lives. */}
      </div>
      {createdPo && (
        <div className="rounded-card border border-success/30 bg-success-soft px-4 py-3 text-sm text-success">
          Purchase order <span className="font-bold">{createdPo.po_number}</span> created.{" "}
          <CrmLink to={`pos/${createdPo.id}`} className="font-semibold underline">View PO</CrmLink>
        </div>
      )}
      <div className="glass fx-gradient-border grid grid-cols-1 gap-4 rounded-card p-5 sm:grid-cols-2 xl:grid-cols-3">
        <Info label="Customer" value={project.customer_name || `#${project.customer_id}`} />
        <Info label="Opportunity" value={project.opportunity_title || (project.opportunity_id ? `#${project.opportunity_id}` : "— (not linked to a sales opportunity)")} />
        <Info label="Status" value={<StatusBadge status={project.status} />} />
        <Info label="Last working day" value={project.end_date ? fmtDate(project.end_date) : "— (open-ended)"} />
        <Info label="Billed by" value={<BillingModelChip model={project.billing_model} />} />
        <Info label="Currency" value={currencyOf(project.currency) === "USD" ? "$ US dollars" : "₹ Rupees"} />
        {billingModelOf(project.billing_model) !== "SOW" && (<>
        <Info label="Billing cycle" value={`Day ${project.billing_cycle_start_day} – ${project.billing_cycle_end_day}`} />
        <Info label="Billing frequency" value={pretty(project.billing_frequency)} />
        <Info label="Max billable hrs/day" value={capValue(project.max_billable_hours_day, project.effective_policy?.max_billable_hours_per_day, project.effective_policy?.is_max_billable_hours_per_day)} />
        <Info label="Max billable hrs/month" value={capValue(project.max_billable_hours_month, project.effective_policy?.max_billable_hours_per_month, project.effective_policy?.is_max_billable_hours_per_month)} />
        <Info label="Max billable days/month" value={capValue(project.max_billable_days_month, project.effective_policy?.max_billable_days_per_month, project.effective_policy?.is_max_billable_days_per_month)} />
        <Info label="Working hrs/day" value={project.effective_policy?.working_hours_per_day ?? "—"} />
        <Info label="Full / half day (hrs)" value={project.effective_policy ? `${project.effective_policy.hours_required_full_day ?? "—"} / ${project.effective_policy.hours_required_half_day ?? "—"}` : "—"} />
        <Info label="Billable" value={project.effective_policy ? billableSummary(project.effective_policy) : "—"} />
        </>)}
        {project.branch_name && <Info label="Branch policy" value={project.branch_name} />}
        <Info label="Created" value={fmtDate(project.created_at)} />
      </div>
      {showEdit && (
        <EditProjectWizard
          initial={project}
          onClose={() => setShowEdit(false)}
          onSaved={() => { setShowEdit(false); reload(); }}
          notify={showToast}
          onDatesChanged={reload}
        />
      )}
      {showPo && (
        <CreatePoModal
          projectId={project.id}
          onClose={() => setShowPo(false)}
          onDone={(po) => {
            setShowPo(false);
            setCreatedPo({ id: po.id, po_number: po.po_number });
            showToast(`PO ${po.po_number} created`);
          }}
          onError={(m) => showToast(m, "err")}
        />
      )}
    </div>
  );
}

/** Standard GST slabs — mirrors the Purchase Orders tab's full form. */
const PO_TAX_SLABS = [0, 5, 12, 18, 25, 30] as const;

function CreatePoModal({
  projectId, onClose, onDone, onError,
}: {
  projectId: number;
  onClose: () => void;
  onDone: (po: any) => void;
  onError: (msg: string) => void;
}) {
  /* Same fields as the Purchase Orders tab's form MINUS customer / branch /
     contact — those derive from the project (that's the point of creating the
     PO from here). PO number is auto-sequenced server-side. */
  const [totalValue, setTotalValue] = useState("");
  const [taxSlab, setTaxSlab] = useState("");
  const [interState, setInterState] = useState(false);
  const [poType, setPoType] = useState("Regular PO");
  const [receivedDate, setReceivedDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const v = Number(totalValue);
  const slabN = taxSlab === "" ? null : Number(taxSlab);
  const gstAmt = slabN != null && v > 0 ? Math.round(v * slabN) / 100 : 0;
  const fmt = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

  const submit = async () => {
    if (!totalValue.trim() || !(v > 0)) {
      setError("PO value must be greater than 0");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError("PO End Date cannot be before PO Start Date");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const res = await crmPost(`/api/projects/${projectId}/create-po`, {
        total_value: v,
        tax_slab: numOrUndef(taxSlab),
        inter_state: interState,
        po_type: poType,
        received_date: receivedDate || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        payment_terms: paymentTerms.trim() || undefined,
      });
      onDone(res.data);
    } catch (e: any) {
      const msg = e?.message || "Failed to create PO";
      setError(msg);        // inline — the field error slot doubles as the server's reason
      onError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={<span className="sr-only">Create Purchase Order</span>}
      onClose={onClose}
      wide
      scopeClassName="crm-wizard wiz-noise"
      bodyClassName="!px-0 !py-0 sm:!px-0 sm:!py-0"
    >
      {/* Same shell as the Map Employee wizard, so the two popups feel like
          one product rather than two eras of it. */}
      <div className="crm-wizard wiz-noise min-h-full w-full bg-[color:var(--wiz-bg)] px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto w-full max-w-2xl">
          <SectionHeaderBanner
            title="Create Purchase Order"
            description="Customer, branch, contact and PO number come from this project — the full value is allocated here."
            icon={<Receipt size={20} aria-hidden />}
          />
          <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
            <WizardField label="PO value" required error={error} icon="hash" filled={v > 0}>
              <input type="number" min={0} step="0.01" className={inputCls} value={totalValue}
                onChange={(e) => setTotalValue(e.target.value)} placeholder="0.00" />
            </WizardField>
            <WizardField label="PO type" icon="hash">
              <select className={inputCls} value={poType} onChange={(e) => setPoType(e.target.value)}>
                <option value="Regular PO">Regular PO</option>
                <option value="Open PO">Open PO</option>
              </select>
            </WizardField>
            <WizardField label="Tax slab (%)" icon="hash" filled={taxSlab !== ""}>
              <select className={inputCls} value={taxSlab} onChange={(e) => setTaxSlab(e.target.value)}>
                <option value="">No GST</option>
                {PO_TAX_SLABS.map((s) => <option key={s} value={s}>{s}%</option>)}
              </select>
            </WizardField>
            <WizardField label="Received date" icon="calendar" filled={!!receivedDate}>
              <input type="date" className={inputCls} value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} />
            </WizardField>
            <WizardField label="PO start date" icon="calendar" filled={!!startDate}>
              <input type="date" className={inputCls} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </WizardField>
            <WizardField label="PO end date" icon="calendar" filled={!!endDate}>
              <input type="date" className={inputCls} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </WizardField>
            <div className="sm:col-span-2">
              <WizardField label="Payment terms" icon="hash" filled={!!paymentTerms.trim()}>
                <input className={inputCls} value={paymentTerms} placeholder="e.g. Net 30 Days"
                  onChange={(e) => setPaymentTerms(e.target.value)} />
              </WizardField>
            </div>
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm font-semibold text-primary">
            <input type="checkbox" checked={interState} onChange={(e) => setInterState(e.target.checked)} />
            Inter-state (IGST instead of CGST/SGST)
          </label>
          {v > 0 && slabN != null && (
            <div className="mt-4 rounded-card border border-[color:var(--wiz-border)] bg-surface-1/70 px-4 py-3 text-sm backdrop-blur-sm">
              <div className="flex justify-between"><span className="text-muted">PO value</span><span className="font-semibold text-primary">{fmt(v)}</span></div>
              <div className="flex justify-between">
                <span className="text-muted">{interState ? `IGST ${slabN}%` : `CGST ${slabN / 2}% + SGST ${slabN / 2}%`}</span>
                <span className="font-semibold text-primary">{fmt(gstAmt)}</span>
              </div>
              <div className="mt-1 flex justify-between border-t border-subtle pt-1">
                <span className="font-bold text-primary">Total incl. GST</span>
                <span className="font-bold text-primary">{fmt(v + gstAmt)}</span>
              </div>
            </div>
          )}
          <div className="mt-6 flex items-center gap-3 border-t border-[color:var(--wiz-border)] pt-5">
            <button className={`${btnSecondary} h-10 rounded-xl`} onClick={onClose} disabled={busy}>Cancel</button>
            <button className={`${btnPrimary} btn-gradient ml-auto h-10 rounded-xl px-4`} onClick={submit} disabled={busy}>
              {busy ? "Creating…" : "Create PO"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ---------------------------------------------------------------- Team */

function TeamTab({
  project, reload, showToast,
}: {
  project: ProjectDetail;
  reload: () => void;
  showToast: (msg: string, kind?: "ok" | "err") => void;
}) {
  const canManage = useCanAct("project-employees", "edit", useHasRole("Sales_Head", "HR"));
  const [showAssign, setShowAssign] = useState(false);
  const [editRow, setEditRow] = useState<TeamMember | null>(null);
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const rows = project.team || [];
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [
        r.employee_name,
        r.employee_email,
        r.employee_id,
        r.work_mode,
        r.billing_rate,
        r.billing_unit,
        r.onboarding_date,
        r.is_active ? "active" : "inactive",
      ].some((v) => String(v ?? "").toLowerCase().includes(q)),
    );
  }, [project.team, search]);

  const columns: Column<TeamMember>[] = [
    {
      key: "employee_name",
      label: "Employee",
      render: (r) => (
        <span className="font-semibold text-brand-600 dark:text-brand-300">
          {r.employee_name || `#${r.employee_id}`}
        </span>
      ),
    },
    { key: "onboarding_date", label: "Onboarding", render: (r) => fmtDate(r.onboarding_date) },
    { key: "work_mode", label: "Work mode", render: (r) => pretty(r.work_mode) },
    {
      key: "billing_rate", label: "Billing rate",
      /* The whole Commercial Details history, not just today's number — each
         rate with its derived validity and a Current badge. */
      render: (r) => (r.rates?.length
        ? <RateHistory rates={r.rates} unit={r.billing_unit} compact currency={project.currency} />
        : (r.billing_rate != null ? `${fmtMoney(r.billing_rate, project.currency)} / ${pretty(r.billing_unit)}` : "—")),
    },
    { key: "is_active", label: "Active", render: (r) => <StatusBadge status={r.is_active ? "Active" : "Inactive"} /> },
    {
      key: "release_date", label: "Planned release",
      render: (r) => (
        <ReleaseCell peId={r.pe_id ?? r.id} employeeName={r.employee_name || `Employee #${r.employee_id}`}
          releaseDate={r.release_date} onboardingDate={r.onboarding_date}
          isExit={!!r.is_exit} onSaved={reload} toast={showToast} />
      ),
    },
    ...(canManage
      ? [{
          key: "actions", label: "",
          render: (r: TeamMember) => (
            <button
              className={btnSecondary}
              onClick={(e) => { e.stopPropagation(); setEditRow(r); }}
            >
              <Pencil size={13} /> Edit
            </button>
          ),
        } as Column<TeamMember>]
      : []),
  ];

  return (
    <div className="space-y-3">
      {canManage && project.closure?.state !== "closed" && (
        <div className="flex flex-wrap justify-end gap-2">
          <button className={btnPrimary} onClick={() => setShowAssign(true)}>
            <UserPlus size={15} /> Assign employee
          </button>
        </div>
      )}
      <DataTable<TeamMember>
        columns={columns}
        rows={filtered}
        search={search}
        onSearch={setSearch}
        emptyMessage={search.trim() ? "No employees match your search" : "No employees assigned"}
        searchPlaceholder="Search team…"
        onRowClick={(r) => crmNavigate(`project-employees/${r.pe_id ?? r.id}`)} rowHref={(r: any) => `project-employees/${r.pe_id ?? r.id}`}
      />
      {showAssign && (
        <AssignEmployeeModal
          projectId={project.id}
          currency={project.currency}
          takenIds={(project.team || []).filter((m) => m.is_active).map((m) => m.employee_id)}
          onClose={() => setShowAssign(false)}
          onDone={() => { setShowAssign(false); showToast("Employee assigned to project"); reload(); }}
          onError={(m) => showToast(m, "err")}
        />
      )}
      {editRow && (
        <EditTeamModal
          projectId={project.id}
          row={editRow}
          onClose={() => setEditRow(null)}
          onDone={() => { setEditRow(null); showToast("Project employee updated"); reload(); }}
          onError={(m) => showToast(m, "err")}
        />
      )}
    </div>
  );
}

function AssignEmployeeModal({
  projectId, currency, takenIds = [], onClose, onDone, onError,
}: {
  projectId: number;
  currency?: string | null;
  takenIds?: number[];
  onClose: () => void;
  onDone: () => void;
  onError: (msg: string) => void;
}) {
  // 5 Dec 2026: EVERY employee (the old `?limit=100` left Manjeet Singh out).
  const { options: empOptions, loading: empLoading, error: empError } = useEmployeeOptions();
  const employeeChoices = useMemo(
    () => empOptions.filter((o) => !takenIds.includes(o.id)).map((o) => ({ value: String(o.id), label: o.label })),
    [empOptions, takenIds],
  );
  const [employeeId, setEmployeeId] = useState("");
  const [onboardingDate, setOnboardingDate] = useState("");
  const [experienceYears, setExperienceYears] = useState("");
  const [workMode, setWorkMode] = useState("");
  const [billingRate, setBillingRate] = useState("");
  const [billingUnit, setBillingUnit] = useState("");   // no default — see lib/billingUnits
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!employeeId) errs.employee = "Employee is required";
    if (billingRate.trim() === "" || Number(billingRate) < 0) errs.rate = "Billing rate is required";
    if (!billingUnit) errs.unit = BILLING_UNIT_REQUIRED;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await crmPost(`/api/projects/${projectId}/employees`, {
        employee_id: Number(employeeId),
        onboarding_date: onboardingDate || undefined,
        experience_years: numOrUndef(experienceYears),
        work_mode: workMode || undefined,
        billing_rate: Number(billingRate),
        billing_unit: billingUnit,
      });
      onDone();
    } catch (e: any) {
      const msg = e?.message || "Failed to assign employee";
      setErrors((p) => ({ ...p, _server: msg }));   // inline — e.g. 409 "already on this project"
      onError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Assign Employee" onClose={onClose} fullScreen>
      <div className="space-y-3">
        <ActionError error={errors._server} />
        <Field label="Employee" required error={errors.employee || empError}>
          <SearchableSelect value={employeeId} onChange={setEmployeeId} options={employeeChoices}
            placeholder={empLoading ? "Loading every employee…" : `Search ${employeeChoices.length} employees by name or Emp ID…`} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Onboarding date">
            <input type="date" className={inputCls} value={onboardingDate} onChange={(e) => setOnboardingDate(e.target.value)} />
          </Field>
          <Field label="Experience (years)">
            <input type="number" min={0} max={99} className={inputCls} value={experienceYears} onChange={(e) => setExperienceYears(e.target.value)} />
          </Field>
        </div>
        <Field label="Work mode">
          <select className={inputCls} value={workMode} onChange={(e) => setWorkMode(e.target.value)}>
            <option value="">Not set</option>
            {WORK_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={`Billing rate (${symbolOf(currency)} — the project's currency)`} required error={errors.rate}>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">{symbolOf(currency)}</span>
              <input type="number" min={0} className={`${inputCls} !pl-7`} value={billingRate} onChange={(e) => setBillingRate(e.target.value)} />
            </div>
          </Field>
          <Field label="Rate is priced per" required error={errors.unit}>
            <select className={inputCls} value={billingUnit} onChange={(e) => setBillingUnit(e.target.value)}>
              <option value="">Select unit…</option>
              {BILLING_UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
            </select>
          </Field>
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button className={btnSecondary} onClick={onClose} disabled={busy}>Cancel</button>
        <button className={btnPrimary} onClick={submit} disabled={busy}>{busy ? "Assigning…" : "Assign"}</button>
      </div>
    </Modal>
  );
}

function EditTeamModal({
  projectId, row, onClose, onDone, onError,
}: {
  projectId: number;
  row: TeamMember;
  onClose: () => void;
  onDone: () => void;
  onError: (msg: string) => void;
}) {
  /* No bare "Billing rate" box anymore. That field PUT a rate with no date,
     and the backend minted a new rate row on every save — which is exactly
     how team members ended up with three rates all starting the same day.
     Rates here now work like the Map Employee wizard's Commercial Details:
     a new rate needs its own Effective From date, and the previous rate's
     end is derived automatically. */
  const [workMode, setWorkMode] = useState(row.work_mode || "");
  const [isActive, setIsActive] = useState(row.is_active);
  const [newRateDate, setNewRateDate] = useState("");
  const [newRateValue, setNewRateValue] = useState("");
  const [rateError, setRateError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ratesDirty, setRatesDirty] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await crmPut(`/api/projects/${projectId}/employees/${row.id}`, {
        work_mode: workMode || null,
        is_active: isActive,
      });
      onDone();
    } catch (e: any) {
      const msg = e?.message || "Failed to update project employee";
      setSaveError(msg);
      onError(msg);
    } finally {
      setBusy(false);
    }
  };

  const addRate = async () => {
    if (!newRateDate || !(Number(newRateValue) > 0)) {
      setRateError("Enter the billing start date and a rate above zero");
      return;
    }
    if ((row.rates || []).some((r) => r.effective_from?.slice(0, 10) === newRateDate)) {
      setRateError("A rate already starts on that date — pick a different Effective From, or edit the existing row on the mapping page");
      return;
    }
    setRateError("");
    setBusy(true);
    const today = new Date().toISOString().slice(0, 10);
    try {
      const res = await crmPost(`/api/projects/employees/${row.id}/rates`, {
        effective_from: newRateDate,
        rate: Number(newRateValue),
        is_current_rate: newRateDate <= today,
      });
      // Show the new row immediately without waiting for the parent reload.
      row.rates = [...(row.rates || []), (res as any).data].sort(
        (a: any, b: any) => String(a.effective_from).localeCompare(String(b.effective_from)));
      setNewRateDate("");
      setNewRateValue("");
      setRatesDirty(true);
    } catch (e: any) {
      const msg = e?.message || "Failed to add rate";
      setRateError(msg);    // inline, in the rate block's own error slot
      onError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Edit — ${row.employee_name || `Employee #${row.employee_id}`}`} onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Location">
            <select className={inputCls} value={workMode} onChange={(e) => setWorkMode(e.target.value)}>
              <option value="">Not set</option>
              {LOCATIONS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </Field>
          <Field label="Active on project">
            <select className={inputCls} value={isActive ? "1" : "0"} onChange={(e) => setIsActive(e.target.value === "1")}>
              <option value="1">Yes</option>
              <option value="0">No</option>
            </select>
          </Field>
        </div>

        <div className="rounded-card border border-subtle bg-surface-2/50 p-3">
          <div className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
            Commercial Details — rate history
          </div>
          <RateHistory rates={row.rates} unit={row.billing_unit} />
          <div className="mt-3 border-t border-subtle pt-3">
            <div className="mb-1 text-xs font-semibold text-secondary">Add new rate</div>
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Billing start date" required>
                <input type="date" className={inputCls} value={newRateDate}
                  onChange={(e) => { setNewRateDate(e.target.value); setRateError(""); }} />
              </Field>
              <Field label={`Rate (${pretty(row.billing_unit) || "per unit"})`} required>
                <input type="number" min={0} step="0.01" className={inputCls} value={newRateValue}
                  placeholder="0.00" onChange={(e) => { setNewRateValue(e.target.value); setRateError(""); }} />
              </Field>
              <button type="button" className={`${btnSecondary} !py-1.5`} disabled={busy} onClick={addRate}>
                <Plus size={14} /> Add rate
              </button>
            </div>
            {rateError && <div className="mt-2 text-xs font-semibold text-danger" role="alert">{rateError}</div>}
            <p className="mt-2 text-[11px] text-muted">
              The previous rate ends automatically the day before this one starts. To correct or
              delete an existing rate, open the mapping and use Commercial Details → Edit rates.
            </p>
          </div>
        </div>
        <ActionError error={saveError} />
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button className={btnSecondary} onClick={busy ? undefined : () => { if (ratesDirty) onDone(); onClose(); }} disabled={busy}>
          {ratesDirty ? "Close" : "Cancel"}
        </button>
        <button className={btnPrimary} onClick={submit} disabled={busy}>{busy ? "Saving…" : "Save"}</button>
      </div>
    </Modal>
  );
}

/* ---------------------------------------------------------------- Communication matrix */

function CommMatrixTab({
  project, reload, showToast,
}: {
  project: ProjectDetail;
  reload: () => void;
  showToast: (msg: string, kind?: "ok" | "err") => void;
}) {
  const canManage = useCanAct("project-employees", "edit", useHasRole("Sales_Head", "HR"));
  const [showAdd, setShowAdd] = useState(false);
  const [deleteRow, setDeleteRow] = useState<CommEntry | null>(null);
  const [busy, setBusy] = useState(false);

  const doDelete = async () => {
    if (!deleteRow) return;
    setBusy(true);
    try {
      await crmDelete(`/api/projects/${project.id}/communication-matrix/${deleteRow.id}`);
      showToast("Communication matrix entry deleted");
      setDeleteRow(null);
      reload();
    } catch (e: any) {
      showToast(e?.message || "Failed to delete entry", "err");
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<CommEntry>[] = [
    { key: "name", label: "Name", render: (r) => <span className="font-semibold">{r.name}</span> },
    { key: "role", label: "Role" },
    { key: "responsible_person", label: "Responsible" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "type", label: "Type", render: (r) => <StatusBadge status={r.type} /> },
    ...(canManage
      ? [{
          key: "actions", label: "",
          render: (r: CommEntry) => (
            <button
              className="rounded-control p-1.5 text-danger hover:bg-danger-soft"
              onClick={() => setDeleteRow(r)}
              aria-label="Delete entry"
            >
              <Trash2 size={15} />
            </button>
          ),
        } as Column<CommEntry>]
      : []),
  ];

  return (
    <div className="space-y-3">
      {canManage && (
        <div className="flex justify-end">
          <button className={btnPrimary} onClick={() => setShowAdd(true)}>
            <Plus size={15} /> Add entry
          </button>
        </div>
      )}
      <DataTable<CommEntry> columns={columns} rows={project.communication_matrix || []} emptyMessage="No communication matrix entries" />
      {showAdd && (
        <AddCommEntryModal
          projectId={project.id}
          onClose={() => setShowAdd(false)}
          onDone={() => { setShowAdd(false); showToast("Communication matrix entry added"); reload(); }}
          onError={(m) => showToast(m, "err")}
        />
      )}
      {deleteRow && (
        <ConfirmModal
          title="Delete entry"
          message={<>Delete communication matrix entry <b>{deleteRow.name}</b>? This cannot be undone.</>}
          confirmLabel="Delete"
          danger
          busy={busy}
          onConfirm={doDelete}
          onClose={() => setDeleteRow(null)}
        />
      )}
    </div>
  );
}

function AddCommEntryModal({
  projectId, onClose, onDone, onError,
}: {
  projectId: number;
  onClose: () => void;
  onDone: () => void;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [responsible, setResponsible] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState("Customer");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await crmPost(`/api/projects/${projectId}/communication-matrix`, {
        name: name.trim(),
        role: role.trim() || undefined,
        responsible_person: responsible.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        type,
      });
      onDone();
    } catch (e: any) {
      const msg = e?.message || "Failed to add entry";
      setError(msg);        // inline, in the Name field's error slot
      onError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Add Communication Matrix Entry" onClose={onClose} fullScreen>
      <div className="space-y-3">
        <Field label="Name" required error={error}>
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Role">
            <input className={inputCls} value={role} onChange={(e) => setRole(e.target.value)} />
          </Field>
          <Field label="Responsible person">
            <input className={inputCls} value={responsible} onChange={(e) => setResponsible(e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Email">
            <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Phone">
            <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </div>
        <Field label="Type">
          <select className={inputCls} value={type} onChange={(e) => setType(e.target.value)}>
            {COMM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button className={btnSecondary} onClick={onClose} disabled={busy}>Cancel</button>
        <button className={btnPrimary} onClick={submit} disabled={busy}>{busy ? "Adding…" : "Add entry"}</button>
      </div>
    </Modal>
  );
}

/* ---------------------------------------------------------------- Timesheets tab */

function ProjectTimesheetsTab({ project }: { project: ProjectDetail }) {
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState<Meta | undefined>();
  const [page, setPage] = useState(1);
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [toast, showToast] = useToast();

  const employeeName = useMemo(() => {
    const m = new Map<number, string>();
    (project.team || []).forEach((t) => t.employee_name && m.set(t.employee_id, t.employee_name));
    return (id: number) => m.get(id) || `#${id}`;
  }, [project.team]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await crmGet<any[]>(
        `/api/projects/${project.id}/timesheets${qs({ month, year, status, employee_id: employeeId, include_missing: 1, page, limit: 20 })}`,
      );
      setRows(res.data || []);
      setMeta(res.meta);
    } catch (e: any) {
      setError(e?.message || "Failed to load timesheets");
    } finally {
      setLoading(false);
    }
  }, [project.id, month, year, status, employeeId, page]);
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [
        employeeName(r.employee_id),
        MONTHS[(r.month || 1) - 1],
        r.year,
        r.status,
      ].some((v) => String(v ?? "").toLowerCase().includes(q)),
    );
  }, [rows, search, employeeName]);

  /** Create the sheet for one due (employee, month) — full day grid included. */
  const createSheet = async (r: any) => {
    const key = `${r.employee_id}-${r.year}-${r.month}`;
    setCreating(key);
    try {
      const res = await crmPost("/api/timesheets", {
        project_id: project.id, employee_id: r.employee_id,
        month: r.month, year: r.year, generate_days: true,
      });
      showToast(res.message || `Timesheet created for ${MONTHS[(r.month || 1) - 1]} ${r.year}`);
      await load();
    } catch (e: any) {
      showToast(e?.message || "Failed to create the timesheet", "err");
    } finally {
      setCreating(null);
    }
  };

  const dueRows = rows.filter((r) => !r.id);
  const createAllDue = async () => {
    setCreating("all");
    let ok = 0, failed = 0;
    for (const r of dueRows) {
      try {
        await crmPost("/api/timesheets", {
          project_id: project.id, employee_id: r.employee_id,
          month: r.month, year: r.year, generate_days: true,
        });
        ok += 1;
      } catch {
        failed += 1;
      }
    }
    showToast(`${ok} timesheet(s) created${failed ? ` · ${failed} failed` : ""}`, failed ? "err" : "ok");
    setCreating(null);
    await load();
  };

  const columns: Column<any>[] = [
    { key: "employee", label: "Employee", render: (r) => employeeName(r.employee_id) },
    { key: "period", label: "Month", render: (r) => <WorkMonth label={r.month_label || `${MONTHS[(r.month || 1) - 1]} ${r.year ?? ""}`} period={r.period_label} /> },
    { key: "status", label: "Status", render: (r) => (
      r.id ? <StatusBadge status={r.status} /> : (
        // Synthetic "Due" row: the month is owed (employee was onboarded) but
        // no timesheet exists yet — the gap the old list silently hid.
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-semibold text-danger ring-1 ring-inset ring-subtle">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" aria-hidden />
          Due — not created
        </span>
      )
    ) },
    { key: "submitted_at", label: "Submitted", render: (r) => fmtDate(r.submitted_at) },
    { key: "approved_at", label: "Approved", render: (r) => fmtDate(r.approved_at) },
    {
      key: "actions", label: "",
      // One click closes the gap (user request, 27 Aug 2026): a due month
      // gets its sheet created right here, day grid generated by policy.
      render: (r) => !r.id ? (
        <button
          type="button"
          className={`${btnSecondary} !px-3 !py-1.5 text-xs`}
          disabled={creating !== null}
          onClick={(e) => { e.stopPropagation(); void createSheet(r); }}
        >
          {creating === `${r.employee_id}-${r.year}-${r.month}` ? "Creating…" : "Create"}
        </button>
      ) : null,
    },
  ];

  if (error) return <ErrorBox error={error} onRetry={load} />;
  return (
    <>
    <DataTable<any>
      columns={columns}
      rows={filtered}
      meta={meta}
      headerRight={meta ? <span className="whitespace-nowrap text-xs font-medium text-muted">{meta.total} {meta.total === 1 ? "timesheet" : "timesheets"}, page {meta.page}/{Math.max(1, meta.pages || 1)}</span> : undefined}
      loading={loading}
      onPage={setPage}
      search={search}
      onSearch={setSearch}
      onRowClick={(r) => { if (r.id) crmNavigate(`timesheets/${r.id}`); }}
      rowHref={(r: any) => (r.id ? `timesheets/${r.id}` : null)}
      emptyMessage={search.trim() ? "No timesheets match your search" : "No timesheets for this project"}
      searchPlaceholder="Search timesheets…"
      filters={
        <>
          {/* Server-side, unlike the text search: an employee's older sheets
              may sit on later pages, and the review flow is per-person. */}
          <select className={`${inputCls} !w-44`} value={employeeId} onChange={(e) => { setEmployeeId(e.target.value); setPage(1); }}>
            <option value="">All employees</option>
            {(project.team || [])
              .filter((t) => t.employee_name)
              .map((t) => <option key={t.employee_id} value={t.employee_id}>{t.employee_name}</option>)}
          </select>
          <select className={`${inputCls} !w-36`} value={month} onChange={(e) => { setMonth(e.target.value); setPage(1); }}>
            <option value="">All months</option>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <input
            type="number" placeholder="Year" className={`${inputCls} !w-28`}
            value={year} onChange={(e) => { setYear(e.target.value); setPage(1); }}
          />
          <select className={`${inputCls} !w-40`} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {TS_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            <option value="Due">Due (not created)</option>
          </select>
          {dueRows.length > 0 && (
            <button
              type="button"
              className={`${btnPrimary} !px-3 !py-2 text-xs`}
              disabled={creating !== null}
              onClick={() => void createAllDue()}
              title="Create every due timesheet shown on this page, with the day grid generated"
            >
              {creating === "all" ? "Creating…" : `Create all due (${dueRows.length})`}
            </button>
          )}
          <button
            type="button"
            className={`${btnSecondary} !px-3 !py-2 text-xs`}
            onClick={() => setShowImport(true)}
            title="Bulk-upload historic timesheet data from Excel for an employee on this project"
          >
            Import Excel
          </button>
        </>
      }
    />
    {showImport && (
      <React.Suspense fallback={null}>
        <LazyTimesheetImport
          projects={[{ id: project.id, name: project.name }]}
          initialProjectId={String(project.id)}
          onClose={() => setShowImport(false)}
          onDone={() => load()}
          notify={showToast}
        />
      </React.Suspense>
    )}
    {toast}
    </>
  );
}

/* ---------------------------------------------------------------- POs & Invoices tab */

const PO_STATUSES = ["Active", "Exhausted", "Cancelled"];
const INVOICE_PAYMENT_STATUSES = ["Unpaid", "Partially_Paid", "Paid"];

function FinanceTab({ project }: { project: ProjectDetail }) {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [pos, setPos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Filters — same treatment as the Timesheet tab, per section.
  const [poSearch, setPoSearch] = useState("");
  const [poStatus, setPoStatus] = useState("");
  const [invSearch, setInvSearch] = useState("");
  const [invStatus, setInvStatus] = useState("");
  const [invMonth, setInvMonth] = useState("");
  const [invYear, setInvYear] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      crmGet<any[]>(`/api/invoices${qs({ project_id: project.id, limit: 100 })}`),
      // Project-scoped (27 Aug 2026): only POs allocated here or raised for
      // this project's mapped employees — not the customer's whole PO book.
      crmGet<any[]>(`/api/purchase-orders${qs({ project_id: project.id, limit: 100 })}`).catch(() => ({ data: [] as any[] })),
    ])
      .then(([inv, po]) => {
        if (cancelled) return;
        setInvoices(inv.data || []);
        setPos((po as any).data || []);
      })
      .catch((e: any) => !cancelled && setError(e?.message || "Failed to load finance data"))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [project.id, project.customer_id]);

  // Both lists are already scoped (this project / this customer) and capped at
  // 100, so the filters run client-side — no round trip per keystroke.
  const filteredPos = useMemo(() => {
    const q = poSearch.trim().toLowerCase();
    return pos.filter((r) =>
      (!poStatus || r.status === poStatus) &&
      (!q || [r.po_number, r.po_type, r.payment_terms]
        .some((v) => String(v ?? "").toLowerCase().includes(q))),
    );
  }, [pos, poSearch, poStatus]);

  const filteredInvoices = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return invoices.filter((r) => {
      if (invStatus && r.payment_status !== invStatus) return false;
      if (invMonth || invYear) {
        const d = r.invoice_date ? new Date(r.invoice_date) : null;
        if (!d || Number.isNaN(d.getTime())) return false;
        if (invMonth && d.getMonth() + 1 !== Number(invMonth)) return false;
        if (invYear && d.getFullYear() !== Number(invYear)) return false;
      }
      return !q || [r.invoice_number, r.po_number, r.timesheet_period]
        .some((v) => String(v ?? "").toLowerCase().includes(q));
    });
  }, [invoices, invSearch, invStatus, invMonth, invYear]);

  if (error) return <ErrorBox error={error} />;
  if (loading) return <Spinner label="Loading POs & invoices…" />;

  return (
    <div className="space-y-5">
      <section>
        <h2 className="mb-2 text-sm font-bold text-primary">
          Purchase orders <span className="font-normal text-muted">(allocated to this project or its employees)</span>
        </h2>
        {pos.length === 0 ? (
          <EmptyState message="No purchase orders allocated to this project yet" />
        ) : (
          <DataTable<any>
            columns={[
              {
                key: "po_number", label: "PO number",
                render: (r) => (
                  <CrmLink to={`pos/${r.id}`} className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
                    {r.po_number}
                  </CrmLink>
                ),
              },
              { key: "po_type", label: "Type", render: (r) => pretty(r.po_type) },
              { key: "received_date", label: "Received", render: (r) => fmtDate(r.received_date) },
              { key: "end_date", label: "End date", render: (r) => fmtDate(r.end_date) },
              { key: "total_value", label: "Total", render: (r) => r.total_value ?? "—" },
              { key: "balance_value", label: "Balance", render: (r) => r.balance_value ?? "—" },
              { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
            ]}
            rows={filteredPos}
            search={poSearch}
            onSearch={setPoSearch}
            searchPlaceholder="Search PO number / type / terms…"
            emptyMessage={poSearch.trim() || poStatus ? "No POs match these filters" : "No purchase orders"}
            filters={
              <select className={`${inputCls} !w-36`} value={poStatus} onChange={(e) => setPoStatus(e.target.value)}>
                <option value="">All statuses</option>
                {PO_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            }
          />
        )}
      </section>
      <section>
        <h2 className="mb-2 text-sm font-bold text-primary">Invoices</h2>
        {invoices.length === 0 ? (
          <EmptyState message="No invoices for this project" />
        ) : (
          <DataTable<any>
            columns={[
              {
                key: "invoice_number", label: "Invoice",
                render: (r) => (
                  <CrmLink to={`invoices/${r.id}`} className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
                    {r.invoice_number}
                  </CrmLink>
                ),
              },
              { key: "month_label", label: "For month", render: (r) => <WorkMonth label={r.month_label} period={r.period_label} /> },
              { key: "employee", label: "Employee", render: (r) => r.employee || <span className="text-muted">—</span> },
              { key: "invoice_date", label: "Date", render: (r) => fmtDate(r.invoice_date) },
              { key: "due_date", label: "Due", render: (r) => fmtDate(r.due_date) },
              { key: "grand_total", label: "Grand total", render: (r) => r.grand_total ?? "—" },
              { key: "balance_amount", label: "Balance", render: (r) => r.balance_amount ?? "—" },
              { key: "payment_status", label: "Payment", render: (r) => <StatusBadge status={r.payment_status} /> },
            ]}
            rows={filteredInvoices}
            search={invSearch}
            onSearch={setInvSearch}
            searchPlaceholder="Search invoice / PO number…"
            emptyMessage={
              invSearch.trim() || invStatus || invMonth || invYear
                ? "No invoices match these filters" : "No invoices for this project"
            }
            filters={
              <>
                <select className={`${inputCls} !w-36`} value={invMonth} onChange={(e) => setInvMonth(e.target.value)}>
                  <option value="">All months</option>
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
                <input
                  type="number" placeholder="Year" className={`${inputCls} !w-28`}
                  value={invYear} onChange={(e) => setInvYear(e.target.value)}
                />
                <select className={`${inputCls} !w-40`} value={invStatus} onChange={(e) => setInvStatus(e.target.value)}>
                  <option value="">All payment statuses</option>
                  {INVOICE_PAYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
                  ))}
                </select>
              </>
            }
          />
        )}
      </section>
    </div>
  );
}

/** T&M / SOW chip on the projects list (30 Nov 2026). */
function BillingModelChip({ model }: { model?: string | null }) {
  const sow = billingModelOf(model) === "SOW";
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${sow
      ? "bg-teal-50 text-teal-800 ring-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:ring-teal-900"
      : "bg-indigo-50 text-indigo-800 ring-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:ring-indigo-900"}`}
      title={sow ? "SOW — billed by milestone, no timesheets" : "T&M — billed from timesheets"}>
      {sow ? "SOW · milestones" : "T&M · timesheets"}
    </span>
  );
}

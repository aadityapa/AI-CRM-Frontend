/** Karnex CRM shell: role-based sidebar + notifications bell + mini-router outlet.
 * Depth system: glass header bar, opaque E1 sidebar (so the sheen nav pill never
 * sits inside glass), E2 notifications dropdown, E3 mobile nav drawer.
 * Desktop sidebar: expanded (~240px) or collapsed ICON RAIL (~64px)
 * (localStorage `crm.sidebar.collapsed`); mobile keeps the overlay drawer. */
import React, { Suspense, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft, ArrowRight, Bell, Menu, PanelLeftClose, PanelLeftOpen, Volume2, VolumeX, X,
} from "lucide-react";
import { APP_NAME } from "../lib/brand";
import { isEmployeeOnlyRoles } from "../lib/employeeLogin";
import { HISTORY_EVENT, canGoBack, canGoForward } from "../lib/appHistory";
import { PageErrorBoundary } from "../components/PageErrorBoundary";
import { crmGet, crmPost, CrmApiError } from "./api";
import { CrmLink, CrmRouter, crmNavigate, isPushNavigation, readCrmPath } from "./routerHooks";
import { CRM_ROUTES } from "./routes";
import { CRM_NAV, EMPLOYEE_INTERVIEWER_ONLY, EMPLOYEE_NAV, type CrmNavItem } from "./nav";
import { ErrorBox, Spinner } from "./components/ui";
import { MOTION_DUR, MOTION_EASE_OUT } from "./components/motion3d";
import { SidebarUserBlock } from "./components/SidebarUserBlock";
import { isSuperAdmin } from "../lib/rbac";
import { performAdminLogout } from "../lib/adminLogout";
import { canApprove, crmTabVisibleFromMe, type EffectiveAccess } from "./useAccess";
import { fmtDateTime12 } from "../lib/datetime";

export { CRM_NAV } from "./nav";

/* Shared :focus-visible ring (tokens.css --focus-ring, readable on glass). */
const focusRing = "focus-visible:outline-none focus-visible:shadow-focus-ring";

/** Desktop sidebar collapse — persisted across reloads. Mobile uses the drawer instead. */
const SIDEBAR_COLLAPSED_KEY = "crm.sidebar.collapsed";
const SIDEBAR_WIDTH_PX = 220; // compact desktop shell for normal 100% zoom
const SIDEBAR_RAIL_WIDTH_PX = 60; // slightly tighter collapsed rail

/** Fixed flyout label for the collapsed icon rail (escapes overflow:hidden ancestors). */
function RailFlyout({
  label,
  anchor,
}: {
  label: string;
  anchor: DOMRect | null;
}) {
  if (!anchor || typeof document === "undefined") return null;
  return createPortal(
    <div
      role="tooltip"
      className="pointer-events-none fixed z-[60] -translate-y-1/2 whitespace-nowrap rounded-control border border-subtle bg-surface-3 px-2.5 py-1 text-xs font-semibold text-primary shadow-e2"
      style={{ top: anchor.top + anchor.height / 2, left: anchor.right + 8 }}
    >
      {label}
    </div>,
    document.body,
  );
}
function readSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
}

function writeSidebarCollapsed(collapsed: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? "true" : "false");
  } catch {
    /* private mode / quota */
  }
}

export type Me = {
  id: number; username: string; full_name: string; email: string; roles: string[];
  // Per-user tab-access override (Admin/CEO managed). null/undefined = no override.
  tab_access?: string[] | null;
  field_access?: Record<string, string[]> | null;
  access?: EffectiveAccess;
  /** Approval actions this user may perform (server-computed by the same
   *  function the gate uses — see useCanApprove). */
  approvals?: string[];
  is_superadmin?: boolean;
  is_ceo?: boolean;
  /** The roles the user actually HOLDS — no implied ones (29 Sep 2026). A Sales
   *  Manager's `roles` carry "Sales" for role checks; the chips print this. */
  display_roles?: string[];
  /** A manager rung (Sales Manager) / Sales Head / Admin — works the whole team. */
  sees_team?: boolean;
  /** The candidate stages this login sees (13 Oct 2026, Access Control ▸ Roles);
   *  null = every stage. The stage chips show only these. */
  candidate_stages?: string[] | null;
  /** A Hiring Manager who sees ONLY the positions assigned to them (22 Oct 2026). */
  hiring_manager_scoped?: boolean;
  /** Holds the Hiring Manager role at all (23 Oct 2026) — scoped or not. */
  is_hiring_manager?: boolean;
  /** An employee login that is the reporting manager of active people (27 Nov 2026) — gets My team. */
  manages_people?: boolean;
};

const BUILT_IN_ROLES = ["CEO", "Admin", "Sales_Head", "Sales", "RMG", "TA", "HR", "Finance"];

/** The role chips: what the user holds, highest rung first. */
export function displayRoles(me: Pick<Me, "roles" | "display_roles">): string[] {
  const held = me.display_roles?.length ? me.display_roles : me.roles;
  const rank = (r: string) => {
    const i = ["CEO", "Admin", "Sales_Head"].indexOf(r);
    if (i >= 0) return i;
    if (!BUILT_IN_ROLES.includes(r)) return 3;          // custom roles (Sales Manager, GM) come next
    return 4 + BUILT_IN_ROLES.indexOf(r);
  };
  return [...held].sort((a, b) => rank(a) - rank(b));
}

/** The one role the greeting names — the highest rung held. */
export function roleTitle(me: Pick<Me, "roles" | "display_roles">): string {
  const top = displayRoles(me)[0];
  return top ? top.replace(/_/g, " ") : "";
}
const MeCtx = createContext<Me | null>(null);

/** Test / story helper — wrap CRM pages that call useMe / useHasRole. */
export function CrmMeProvider({ value, children }: { value: Me; children: React.ReactNode }) {
  return <MeCtx.Provider value={value}>{children}</MeCtx.Provider>;
}

export function useMe(): Me {
  const me = useContext(MeCtx);
  if (!me) throw new Error("useMe outside CrmApp");
  return me;
}
/** useMe without the throw — for widgets also rendered outside CrmApp (tests, stories). */
export function useMeMaybe(): Me | null {
  return useContext(MeCtx);
}
export function useHasRole(...roles: string[]): boolean {
  const me = useMe();
  return isSuperAdmin(me.roles) || roles.some((r) => me.roles.includes(r));
}

type NavItem = CrmNavItem;

/** Whether a sidebar item should highlight for the current CRM path. */
export function crmNavItemActive(path: string, itemPath: string): boolean {
  if (itemPath === "") return path === "";
  // Opportunities workspace owns both opportunity + requirement list/detail deep links.
  if (itemPath === "opportunities") {
    return (
      path === "opportunities" ||
      path.startsWith("opportunities/") ||
      path === "requirements" ||
      path.startsWith("requirements/")
    );
  }
  // A training plan page belongs to Bench & Deployed (its Training tab, 25 Nov 2026).
  if (itemPath === "bench" && path.startsWith("training/")) return true;
  return path === itemPath || path.startsWith(itemPath + "/");
}

const NAV = CRM_NAV;

/* ---------------- notification chime (18 Aug 2026) ----------------
 * Synthesised with WebAudio instead of shipping an audio file: no asset to
 * download, no format juggling, and nothing to fail silently on a LAN with a
 * cold cache. Two soft notes, ~0.2s total, with an envelope so it never
 * clicks. Browsers block audio until the user has interacted with the page —
 * logging in counts, so by the time a notification lands we're allowed.
 * Wrapped in try/catch: a browser that refuses audio must never break the
 * notification itself. */
const SOUND_KEY = "crm.notify.sound";
const soundEnabled = () => {
  try { return window.localStorage.getItem(SOUND_KEY) !== "off"; } catch { return true; }
};

let _audioCtx: AudioContext | null = null;
function playChime(soft = false) {
  if (!soundEnabled()) return;
  try {
    const Ctor = window.AudioContext
      || (window as any).webkitAudioContext as typeof AudioContext | undefined;
    if (!Ctor) return;
    _audioCtx = _audioCtx || new Ctor();
    const ctx = _audioCtx;
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const peak = soft ? 0.05 : 0.12;
    [[880, 0], [1174.7, 0.09]].forEach(([freq, at]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + at);
      gain.gain.exponentialRampToValueAtTime(peak, now + at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + at);
      osc.stop(now + at + 0.16);
    });
  } catch { /* audio is a nicety, never a requirement */ }
}

type Popup = { key: string; title: string; message?: string; link?: string; summary?: boolean };

/** Rows the bell keeps / shows. */
const BELL_LIMIT = 15;
/** How often a VISIBLE tab asks `/api/notifications/summary` (7 Oct 2026 —
 *  was a 30 s list poll from every tab, hidden ones included). */
const BELL_POLL_MS = 60_000;
/** A focus / visibility kick is ignored this soon after the last poll. */
const BELL_FOCUS_GAP_MS = 15_000;

/** In-app Back / Forward (29 Sep 2026): the same as the browser's buttons —
 *  every page, tab and filter chip is in the address, so each step returns to
 *  exactly what was on screen. Alt + ← / → work too (the browser's own keys).
 *  Where the Navigation API exists the buttons also know when there is nowhere
 *  to go; elsewhere they stay enabled and simply do nothing at the ends. */
function HistoryButtons() {
  // 23 Oct 2026: the app's OWN history position (`lib/appHistory`) — Back stops
  // at the page this tab entered the app on (it used to leave for the login /
  // the previous site), Forward knows its end in every browser, and a click
  // that re-opens the page on screen no longer adds a dead entry.
  const [, rerender] = useState(0);
  useEffect(() => {
    const bump = () => rerender((n) => n + 1);
    window.addEventListener("popstate", bump);
    window.addEventListener(HISTORY_EVENT, bump);
    return () => {
      window.removeEventListener("popstate", bump);
      window.removeEventListener(HISTORY_EVENT, bump);
    };
  }, []);
  const canBack = canGoBack();
  const canForward = canGoForward();
  const cls = "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-subtle bg-surface-1 text-primary shadow-e1 transition-colors duration-base ease-smooth hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <span className="crm-print-hide inline-flex items-center gap-1" role="group" aria-label="History">
      <button type="button" className={cls} onClick={() => window.history.back()} disabled={!canBack}
        title="Back (Alt + ←)" aria-label="Back">
        <ArrowLeft size={17} strokeWidth={2.25} />
      </button>
      <button type="button" className={cls} onClick={() => window.history.forward()} disabled={!canForward}
        title="Forward (Alt + →)" aria-label="Forward">
        <ArrowRight size={17} strokeWidth={2.25} />
      </button>
    </span>
  );
}

export function NotificationsBell() {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [unread, setUnread] = useState(0);
  /* On-screen alerts: the badge alone is easy to miss on a second monitor. */
  const [popups, setPopups] = useState<Popup[]>([]);
  const [muted, setMuted] = useState(() => !soundEnabled());
  /* Newest notification id already shown (7 Oct 2026). The 30-second poll asks
     the server only for rows newer than this (`since_id`) — usually none — instead
     of re-reading the whole list; it also replaces an ever-growing Set of seen ids. */
  const newestIdRef = useRef<number | null>(null);
  const firstLoadRef = useRef(true);

  const dismissPopup = useCallback((key: string) => {
    setPopups((p) => p.filter((x) => x.key !== key));
  }, []);
  const pushPopup = useCallback((p: Popup) => {
    setPopups((prev) => [...prev.filter((x) => x.key !== p.key), p].slice(-3));
    window.setTimeout(() => dismissPopup(p.key), p.summary ? 12_000 : 9_000);
  }, [dismissPopup]);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelPos, setPanelPos] = useState<{ top: number; right: number } | null>(null);

  /** `full` re-reads the 15 newest (first load, opening the panel, after marking
   *  read); a poll asks only for what arrived after the newest id already shown. */
  const load = async (full = true) => {
    try {
      const since = newestIdRef.current;
      const incremental = !full && since != null;
      const res = await crmGet<any[]>(
        `/api/notifications?limit=${BELL_LIMIT}${incremental ? `&since_id=${since}` : ""}`,
      );
      const rows = (res.data || []).filter(
        (n: any) => n && n.id != null && String(n.title || "").trim() !== "",
      );
      setItems((prev) => incremental ? [...rows, ...prev].slice(0, BELL_LIMIT) : rows);
      const unreadCount = (res.meta as any)?.unread_count ?? 0;
      setUnread(unreadCount);

      // What arrived since the last poll? Anything newer than the newest id
      // already shown — so a notification announces itself exactly once.
      const fresh = rows.filter((n: any) => !n.is_read && (since == null || n.id > since));
      const top = rows.reduce((m: number, n: any) => Math.max(m, Number(n.id) || 0), since ?? 0);
      if (top > 0) newestIdRef.current = top;

      if (firstLoadRef.current) {
        // Just logged in (or reloaded): one summary card, one soft chime —
        // never a burst of one card per pending item.
        firstLoadRef.current = false;
        if (unreadCount > 0) {
          pushPopup({
            key: "summary",
            title: `${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}`,
            message: rows.find((n: any) => !n.is_read)?.title || "Open the bell to review them.",
            summary: true,
          });
          playChime(true);
        }
        return;
      }

      if (fresh.length) {
        playChime();
        // Cap the stack: three cards is a nudge, ten is a wall.
        fresh.slice(0, 3).forEach((n: any) => pushPopup({
          key: String(n.id),
          title: String(n.title || "Notification"),
          message: n.message ? String(n.message) : undefined,
          link: n.link ? String(n.link) : undefined,
        }));
      }
    } catch {
      /* CRM may be unconfigured */
    }
  };
  /** The poll (7 Oct 2026): one `/summary` read — `{unread_count, latest_id}`,
   *  two index lookups, no row bodies. The list is fetched only when
   *  `latest_id` moved past the newest row already shown; a badge change on
   *  its own (read in another tab) just updates the count. */
  const poll = async () => {
    if (firstLoadRef.current) { await load(true); return; }
    try {
      const res = await crmGet<{ unread_count?: number; latest_id?: number | null }>("/api/notifications/summary");
      const latest = Number(res.data?.latest_id ?? 0) || 0;
      if (latest > (newestIdRef.current ?? 0)) {
        await load(false);
      } else {
        setUnread(Number(res.data?.unread_count ?? 0) || 0);
      }
    } catch {
      /* CRM may be unconfigured */
    }
  };
  useEffect(() => {
    void load();
    // Only a tab the user can see polls: a hidden tab has nobody to show a
    // card to, and the panel re-reads the list when it opens. Coming back to
    // the tab polls at once (throttled, like useRefetchOnFocus) so what landed
    // while they were in email shows without waiting for the next tick.
    let last = Date.now();
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      last = Date.now();
      void poll();
    };
    const kick = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - last < BELL_FOCUS_GAP_MS) return;
      tick();
    };
    const t = window.setInterval(tick, BELL_POLL_MS);
    window.addEventListener("focus", kick);
    document.addEventListener("visibilitychange", kick);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("focus", kick);
      document.removeEventListener("visibilitychange", kick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Opening the panel re-reads the list, so read state changed elsewhere (another
  // tab, a bell link opened on a phone) is current when the user looks.
  useEffect(() => {
    if (open) void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const placePanel = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPanelPos({
      top: Math.round(r.bottom + 8),
      right: Math.round(Math.max(8, window.innerWidth - r.right)),
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    placePanel();
    const onResize = () => placePanel();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointer = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (rootRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
    };
  }, [open, placePanel]);

  const markRead = async (id: number) => {
    try {
      await crmPost(`/api/notifications/${id}/read`);
      load();
    } catch { /* ignore */ }
  };

  /**
   * Open the record a notification is about.
   *
   * The backend has always set a deep link ("/admin?view=crm&p=profiles/42"),
   * but this panel only ever rendered the title and message — so a notification
   * saying "RMG Review: Bibin P S" left the reader to go and find Bibin by hand.
   * That is the difference between an alert and a to-do.
   *
   * Only same-origin CRM links are followed. `link` is server-generated today,
   * but treating a stored string as a navigation target without checking is how
   * an open-redirect appears later.
   *
   * `tab` alone is carried through, so a link can point at a specific tab
   * ("…&p=profiles/42&tab=ai"). Everything else in the stored string is
   * dropped, and `p` is truncated at any "?" it decodes to — otherwise a `p`
   * value could smuggle its own query suffix through crmUrl and set arbitrary
   * sibling params (view, cid, iid) on the way past.
   */
  const openNotification = async (n: any) => {
    const link = String(n?.link || "").trim();
    if (!n?.is_read) void markRead(n.id);
    if (!link) return;
    setOpen(false);

    const crmPath = link.match(/[?&]p=([^&]+)/);
    if (crmPath && link.includes("view=crm")) {
      let path: string;
      try {
        // A malformed % sequence in a stored link throws URIError. Falling back
        // to the raw match keeps the click doing something instead of silently
        // dying inside an async handler.
        path = decodeURIComponent(crmPath[1]);
      } catch {
        path = crmPath[1];
      }
      path = path.split("?")[0].split("#")[0];
      const tab = (link.match(/[?&]tab=([a-zA-Z0-9_-]+)(?:&|$)/) || [])[1];
      // `q` = the search term a notification wants prefilled (8 Sep 2026) —
      // forwarded only after decoding + re-encoding, never as raw text.
      const rawQ = (link.match(/[?&]q=([^&#]+)/) || [])[1];
      let q = "";
      if (rawQ) {
        try { q = decodeURIComponent(rawQ).slice(0, 120); } catch { q = ""; }
      }
      // RMG Desk deep links (28 Sep 2026): `task` = a task category key,
      // `focus` = the candidate profile id — both validated to their shape.
      const task = (link.match(/[?&]task=([a-z_]{1,32})(?:&|$)/) || [])[1];
      const focus = (link.match(/[?&]focus=(\d{1,10})(?:&|$)/) || [])[1];
      // Talent Pool saved-search alerts (17 Oct 2026): `saved` = the search id.
      const saved = (link.match(/[?&]saved=(\d{1,10})(?:&|$)/) || [])[1];
      const extra = [tab ? `tab=${tab}` : "", q ? `q=${encodeURIComponent(q)}` : "",
        task ? `task=${task}` : "", focus ? `focus=${focus}` : "", saved ? `saved=${saved}` : ""].filter(Boolean);
      if (extra.length) path += `?${extra.join("&")}`;
      crmNavigate(path);
      return;
    }
    // Bare CRM paths ("/requirements/19", "timesheets/7") — many backend
    // notifications store links in this short form. Navigate in-place when the
    // first segment is a real CRM route; a full-page assign on these hit the
    // backend directly and 404'd for every role (seen live 25 Aug 2026).
    const bare = link.replace(/^\/+/, "").split("?")[0].split("#")[0];
    const bareHead = bare.split("/")[0];
    if (!link.startsWith("//") && bareHead
        && CRM_ROUTES.some((r) => r.pattern === bareHead || r.pattern.startsWith(`${bareHead}/`))) {
      crmNavigate(bare);
      return;
    }
    // Other in-app links (e.g. the interview report) are relative paths on this
    // origin. Anything absolute or protocol-relative is ignored.
    if (link.startsWith("/") && !link.startsWith("//")) {
      window.location.assign(link);
    }
  };

  const panel = open && panelPos && typeof document !== "undefined"
    ? createPortal(
      /* Portaled to body — must NOT sit inside the glass header (backdrop-filter
         compositing paints a white ghost rectangle over the list on Chromium). */
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-label="Notifications"
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduce ? { duration: MOTION_DUR.fast } : { duration: MOTION_DUR.base, ease: MOTION_EASE_OUT }}
        style={{ top: panelPos.top, right: panelPos.right }}
        className="elev-2 fixed z-[80] flex w-80 max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-panel bg-surface-2"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-subtle bg-surface-2 px-4 py-2.5">
          <span className="text-sm font-bold text-primary">Notifications</span>
          <span className="flex items-center gap-3">
            {/* A sound nobody can switch off becomes a complaint. */}
            <button
              type="button"
              aria-label={muted ? "Turn notification sound on" : "Turn notification sound off"}
              title={muted ? "Sound off" : "Sound on"}
              className={`rounded-control p-1 text-muted hover:text-primary ${focusRing}`}
              onClick={() => {
                const next = !muted;
                setMuted(next);
                try { window.localStorage.setItem(SOUND_KEY, next ? "off" : "on"); } catch { /* ignore */ }
                if (!next) playChime(true);   // preview when switching on
              }}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <button
              type="button"
              className={`rounded-control text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300 ${focusRing}`}
              onClick={async () => { await crmPost("/api/notifications/read-all").catch(() => {}); load(); }}
            >
              Mark all read
            </button>
          </span>
        </div>
        <div className="max-h-80 overflow-y-auto overscroll-contain bg-surface-2">
          {items.length === 0 && (
            <div className="px-4 py-6 text-center text-sm text-muted">No notifications</div>
          )}
          <ul className="divide-y divide-subtle m-0 list-none p-0">
            {items.map((n) => (
              <li key={n.id} className="bg-surface-2">
                <button
                  type="button"
                  onClick={() => void openNotification(n)}
                  title={n.link ? "Open this candidate" : undefined}
                  className={`block w-full bg-surface-2 px-4 py-2.5 text-left transition-colors duration-base ease-smooth hover:bg-surface-1 focus:outline-none focus-visible:bg-surface-1 ${
                    n.is_read ? "opacity-60" : ""
                  } ${n.link ? "cursor-pointer" : ""}`}
                >
                  <div className="text-sm font-semibold text-primary">{n.title}</div>
                  {n.message ? <div className="text-xs text-muted">{n.message}</div> : null}
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted">
                    <span>{n.created_at ? fmtDateTime12(n.created_at) : ""}</span>
                    {n.link && (
                      <span className="font-semibold text-brand-600 dark:text-brand-300">
                        Open →
                      </span>
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </motion.div>,
      document.body,
    )
    : null;

  /* On-screen alert stack — portaled to body, top-right under the header.
   * z-[90] sits above the page but below modals (z-[200]), so a dialog is
   * never covered by a toast. Clicking one opens the record it is about. */
  const alerts = typeof document !== "undefined" && popups.length > 0
    ? createPortal(
      <div className="fixed right-4 top-20 z-[90] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        <AnimatePresence initial={false}>
          {popups.map((p) => (
            <motion.div
              key={p.key}
              role="status"
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.97 }}
              transition={{ duration: MOTION_DUR.base, ease: MOTION_EASE_OUT }}
              className="elev-3 overflow-hidden rounded-panel border border-subtle bg-surface-1"
            >
              <div className="flex items-start gap-2 px-3.5 py-3">
                <Bell size={15} className="mt-0.5 shrink-0 text-brand-600 dark:text-brand-300" />
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    dismissPopup(p.key);
                    if (p.summary) { setOpen(true); return; }
                    const row = items.find((n) => String(n.id) === p.key);
                    if (row) void openNotification(row);
                  }}
                >
                  <div className="text-sm font-semibold text-primary">{p.title}</div>
                  {p.message && <div className="mt-0.5 text-xs text-muted line-clamp-2">{p.message}</div>}
                  <div className="mt-1 text-[11px] font-semibold text-brand-600 dark:text-brand-300">
                    {p.summary ? "Open notifications →" : "Open →"}
                  </div>
                </button>
                <button
                  type="button"
                  aria-label="Dismiss"
                  className={`shrink-0 rounded-control p-1 text-muted hover:bg-surface-2 hover:text-primary ${focusRing}`}
                  onClick={() => dismissPopup(p.key)}
                >
                  <X size={14} />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>,
      document.body,
    )
    : null;

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`relative rounded-control p-2 text-muted transition-all duration-base ease-smooth hover:bg-surface-1 hover:text-primary active:scale-90 ${focusRing}`}
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell size={18} />
        {unread > 0 && (
          <motion.span
            key={unread}
            initial={reduce ? false : { scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 22 }}
            className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white shadow-e1"
          >
            {unread > 99 ? "99+" : unread}
          </motion.span>
        )}
      </button>
      {panel}
      {alerts}
    </div>
  );
}

/** Role-filtered nav links, shared by the desktop sidebar and the mobile drawer.
 * `variant="drawer"` uses ≥44px touch targets and its own layoutId.
 * `collapsed` (desktop rail only): icon-only + flyout label on hover/focus. */
/** A small chip beside a sidebar entry (employee sidebar, 11 Dec 2026). */
export type NavBadge = { text: string; tone: "red" | "green" | "amber" };
const NAV_BADGE_CLS: Record<NavBadge["tone"], string> = {
  red: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
  green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
};

/**
 * The employee sidebar's chips (11 Dec 2026): "Log today" on My work until today is
 * logged, the number of AI reports, "N fit" on Open positions, and the interviews
 * waiting for feedback. Re-read when data changes and every 5 minutes while visible.
 */
function useEmployeeBadges(enabled: boolean, takesInterviews: boolean): Record<string, NavBadge> {
  const [badges, setBadges] = useState<Record<string, NavBadge>>({});
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const read = async () => {
      const next: Record<string, NavBadge> = {};
      try {
        const h = await crmGet<{ logged_today: boolean; roles_good_fit: number; interviews_done: number }>("/api/my-workspace/home");
        if (h.data) {
          if (!h.data.logged_today) next["my-work"] = { text: "Log today", tone: "red" };
          if (h.data.interviews_done) next["my-reports"] = { text: String(h.data.interviews_done), tone: "green" };
          if (h.data.roles_good_fit) next["opportunities"] = { text: `${h.data.roles_good_fit} fit`, tone: "green" };
        }
      } catch { /* no chip */ }
      try {
        // The manager's leave queue (11 Dec 2026): requests from their people still open.
        const t = await crmGet<unknown[]>("/api/leave/team?status=pending");
        const c = ((t.meta || {}) as { counts?: { pending?: number } }).counts?.pending || 0;
        if (c) next["my-leave"] = { text: String(c), tone: "amber" };
      } catch { /* no chip */ }
      try {
        // A mentor sees "My mentees" (the entry is hidden for everyone else).
        const m = await crmGet<{ this_week_done: boolean }[]>("/api/my-workspace/mentees");
        const rows = m.data || [];
        if (rows.length) {
          const due = rows.filter((r) => !r.this_week_done).length;
          next["my-mentees"] = due ? { text: `${due} due`, tone: "red" } : { text: "✓", tone: "green" };
        }
      } catch { /* no chip */ }
      if (takesInterviews) {
        try {
          const r = await crmGet<unknown[]>("/api/my-interviews?scope=pending");
          const c = ((r.meta || {}) as { counts?: { pending?: number } }).counts?.pending ?? (r.data || []).length;
          if (c) next["my-interviews"] = { text: String(c), tone: "red" };
        } catch { /* no chip */ }
      }
      if (alive) setBadges(next);
    };
    void read();
    const onChange = () => { void read(); };
    window.addEventListener("crm:desk-changed", onChange);
    const t = window.setInterval(() => { if (document.visibilityState === "visible") void read(); }, 300_000);
    return () => { alive = false; window.removeEventListener("crm:desk-changed", onChange); window.clearInterval(t); };
  }, [enabled, takesInterviews]);
  return badges;
}

/** "Tech Lead · Emp 300" under the employee's name in the sidebar card (11 Dec 2026). */
function useEmployeeCardLine(enabled: boolean): string {
  const [line, setLine] = useState("");
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    crmGet<{ designation: string | null; employee_code: string | null } | null>("/api/my-workspace")
      .then((r) => {
        if (!alive || !r.data) return;
        setLine([r.data.designation, r.data.employee_code ? `Emp ${r.data.employee_code}` : null].filter(Boolean).join(" · "));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [enabled]);
  return line;
}

function CrmNavLinks({
  items,
  path,
  variant,
  reduce,
  collapsed = false,
  badges,
  light = false,
}: {
  items: NavItem[];
  path: string;
  roles: string[];
  variant: "sidebar" | "drawer";
  reduce: boolean;
  collapsed?: boolean;
  badges?: Record<string, NavBadge>;
  /** The employee frame (11 Dec 2026): a light sidebar with a soft blue pill. */
  light?: boolean;
}) {
  const drawer = variant === "drawer";
  const rail = !drawer && collapsed;
  return (
    <>
      {items.map((n, i) => {
        const heading = !rail && n.group && n.group !== items[i - 1]?.group ? n.group : null;
        return (
          <React.Fragment key={n.path || "home"}>
            {heading && (
              <div className={`px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-muted ${i === 0 ? "pt-1" : "pt-4"}`}>{heading}</div>
            )}
            <CrmNavLinkItem
              item={n}
              active={crmNavItemActive(path, n.path)}
              drawer={drawer}
              rail={rail}
              reduce={reduce}
              badge={badges?.[n.path]}
              light={light}
            />
          </React.Fragment>
        );
      })}
    </>
  );
}

function CrmNavLinkItem({
  item,
  active,
  drawer,
  rail,
  reduce,
  badge,
  light = false,
}: {
  item: NavItem;
  active: boolean;
  drawer: boolean;
  rail: boolean;
  reduce: boolean;
  badge?: NavBadge;
  light?: boolean;
}) {
  const Icon = item.icon;
  const label = item.label;
  const [flyout, setFlyout] = useState<DOMRect | null>(null);

  const showFlyout = (el: HTMLElement) => {
    if (rail) setFlyout(el.getBoundingClientRect());
  };
  const hideFlyout = () => setFlyout(null);

  return (
    <>
      <CrmLink
        to={item.path}
        aria-label={rail ? label : undefined}
        onMouseEnter={(e) => showFlyout(e.currentTarget)}
        onMouseLeave={hideFlyout}
        onFocus={(e) => showFlyout(e.currentTarget)}
        onBlur={hideFlyout}
        className={`group relative flex items-center rounded-control text-sm font-semibold transition-all duration-base ease-smooth ${focusRing} ${
          rail ? "justify-center px-0 py-2" : "gap-2.5 px-3"
        } ${
          drawer ? "min-h-[44px] py-2.5" : rail ? "" : "py-2"
        } ${
          active
            ? light ? "text-indigo-700 dark:text-[#fff]" : "text-white"
            : `text-secondary hover:bg-surface-2 ${drawer || rail ? "" : "hover:translate-x-0.5"}`
        } ${light && !rail ? "text-[15px]" : ""}`}
      >
        {active && (
          /* Active pill: v3 indigo→violet gradient + soft bloom, animated
             layoutId slide. White text is AA on both stops (6.29 / 5.71). */
          <motion.span
            layoutId={drawer ? "crm-nav-active-drawer" : "crm-nav-active"}
            className={light ? "emp-nav-pill absolute inset-0 rounded-xl" : "nav-pill-gradient absolute inset-0 rounded-control"}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
            aria-hidden
          />
        )}
        {light && !rail ? (
          <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all duration-base ${
            active ? "bg-gradient-to-br from-indigo-500 to-purple-600 text-[#fff] shadow-[0_6px_14px_-6px_rgba(99,102,241,.9)]" : "text-muted group-hover:text-primary"}`}>
            <Icon size={16} className="transition-transform duration-base ease-smooth group-hover:scale-110" />
          </span>
        ) : <Icon size={16} className="relative z-10 transition-transform duration-base ease-smooth group-hover:scale-110" />}
        {!rail && <span className="relative z-10">{label}</span>}
        {!rail && badge && (
          <span className={`relative z-10 ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${NAV_BADGE_CLS[badge.tone]}`}>{badge.text}</span>
        )}
        {rail && badge && <span aria-hidden className="absolute right-1 top-1 z-10 h-2 w-2 rounded-full bg-rose-500" />}
      </CrmLink>
      {rail && <RailFlyout label={label} anchor={flyout} />}
    </>
  );
}

/**
 * A panel-only login (the "Interviewer" custom role): no built-in role, and My
 * Interviews is the only tab beside the Dashboard. Since 10 Oct 2026 such a
 * login lands on its OWN dashboard (`PanelDashboard`) instead of being sent
 * straight to My Interviews, and never sees the hiring control tower.
 */
export function isPanelOnlyLogin(me: Me): boolean {
  if (me.roles.some((r) => BUILT_IN_ROLES.includes(r))) return false;
  if (!crmTabVisibleFromMe(me, "my-interviews", false, false)) return false;
  return !NAV.some((n) => n.path !== "" && n.path !== "my-interviews"
    && crmTabVisibleFromMe(me, n.path, n.roles.some((r) => me.roles.includes(r)), false));
}

/**
 * An employee-only login (the seeded "Employee" role, 23 Nov 2026): no built-in
 * role and My Workspace is its only page — the Dashboard IS My Workspace.
 */
export function isWorkspaceOnlyLogin(me: Me): boolean {
  if (me.roles.some((r) => BUILT_IN_ROLES.includes(r))) return false;
  if (!crmTabVisibleFromMe(me, "my-workspace", false, false)) return false;
  return !NAV.some((n) => n.path !== "" && n.path !== "my-workspace"
    && crmTabVisibleFromMe(me, n.path, n.roles.some((r) => me.roles.includes(r)), false));
}

/** Roles an employee-only login may hold (26 Nov 2026) — mirror of the server's
 *  `services/employee_scope.EMPLOYEE_ONLY_ROLES`. */
export { EMPLOYEE_ONLY_ROLES } from "../lib/employeeLogin";

/**
 * An employee-only login (26 Nov 2026): it HOLDS the "Employee" role and nothing
 * else but the "Interviewer" panel role. Whatever its role grants, Opportunities
 * shows the employee view — open roles with their JD and Apply — never the Sales
 * pipeline, customers, budgets or commercials (the server refuses those too).
 * PURE.
 */
export function isEmployeeOnlyLogin(me: Pick<Me, "roles" | "display_roles"> | null | undefined): boolean {
  if (!me) return false;
  return isEmployeeOnlyRoles(me.roles, me.display_roles);
}

export default function CrmApp() {
  const reduce = useReducedMotion();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState("");
  const [path, setPath] = useState(readCrmPath());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      writeSidebarCollapsed(next);
      return next;
    });
  };

  useEffect(() => {
    const onPop = () => setPath(readCrmPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  /* Scroll memory (29 Sep 2026, "Back must work properly"): the scroll offset of
   * every address is remembered while you read it; the browser's Back / Forward
   * puts you back where you were (retrying while the page's data loads), and a
   * NEW page opens at the top. Desktop scrolls <main>, phones scroll the window. */
  const mainRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const positions = new Map<string, number>();
    const scroller = (): { get: () => number; set: (y: number) => void; height: () => number } => {
      // Decided by CSS, not by the current height: while a page is still loading
      // its data <main> is short, yet it is still the element that will scroll.
      const m = mainRef.current;
      const y = m ? getComputedStyle(m).overflowY : "visible";
      if (m && (y === "auto" || y === "scroll")) {
        return { get: () => m.scrollTop, set: (y) => { m.scrollTop = y; }, height: () => m.scrollHeight - m.clientHeight };
      }
      return {
        get: () => window.scrollY,
        set: (y) => window.scrollTo(0, y),
        height: () => document.documentElement.scrollHeight - window.innerHeight,
      };
    };
    let frame = 0;
    // Keyed by the address AT the moment of scrolling: a tab switch changes it
    // with pushState (no event), and each tab keeps its own offset.
    const remember = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; positions.set(window.location.search, scroller().get()); });
    };
    let restoreTimer = 0;
    const onPop = () => {
      window.clearInterval(restoreTimer);
      if (isPushNavigation()) {
        const s = scroller();
        requestAnimationFrame(() => s.set(0));
        return;
      }
      // Read BEFORE the new page renders — its layout change fires scroll events.
      const target = positions.get(window.location.search);
      if (target == null) return;
      const started = Date.now();
      restoreTimer = window.setInterval(() => {
        const s = scroller();
        s.set(target);
        // Stop once we got there, or after the page had 2.5 s to load its data.
        if (Math.abs(s.get() - target) < 2 || Date.now() - started > 2500) window.clearInterval(restoreTimer);
      }, 80);
    };
    // Capture phase on the document: element scrolls do not bubble, and <main>
    // does not exist yet while the shell is still loading the login.
    document.addEventListener("scroll", remember, { capture: true, passive: true });
    window.addEventListener("popstate", onPop);
    // A user scroll ends a pending restore (never fight the reader).
    const stop = () => window.clearInterval(restoreTimer);
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    return () => {
      document.removeEventListener("scroll", remember, { capture: true });
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.clearInterval(restoreTimer);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // Admin-authored copy overrides (status tooltips, empty-state text).
  // Fire-and-forget: the built-in copy is already correct, overrides just
  // customise it, so nothing waits on this request.
  useEffect(() => {
    import("./lib/statusHelp").then(({ setUiTextOverrides }) => {
      crmGet<Record<string, string>>("/api/ui-text")
        .then((r) => setUiTextOverrides(r.data))
        .catch(() => {});
    });
  }, []);

  useEffect(() => {
    // Live access refresh (17 Aug 2026): when an admin changes a user's roles
    // or Access Template, the user used to need a full re-login to see it.
    // Now /api/me is silently refetched every 5 minutes and on window focus
    // (throttled); state updates ONLY when the payload actually changed, so
    // nothing re-renders in the normal case. Transient refresh failures are
    // ignored — a background hiccup must never log anyone out.
    let last = "";
    let lastAt = 0;
    crmGet<Me>("/api/me")
      .then((r) => {
        last = JSON.stringify(r.data);
        lastAt = Date.now();
        setMe(r.data);
      })
      .catch((e) => {
        // 401 = session missing/expired — send user to login instead of a dead CRM shell.
        if (e instanceof CrmApiError && e.status === 401) {
          void performAdminLogout();
          return;
        }
        const msg = String(e?.message || "");
        if (/authentication required|unauthorized|please login/i.test(msg)) {
          void performAdminLogout();
          return;
        }
        setError(msg || "Failed to load CRM profile");
      });
    const refresh = () => {
      if (Date.now() - lastAt < 30_000) return;
      lastAt = Date.now();
      crmGet<Me>("/api/me")
        .then((r) => {
          const next = JSON.stringify(r.data);
          if (last && next !== last) setMe(r.data);
          last = next;
        })
        .catch(() => {});
    };
    const iv = window.setInterval(refresh, 5 * 60_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(iv);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  // Mobile drawer: close on navigation and on Escape.
  useEffect(() => {
    setDrawerOpen(false);
  }, [path]);
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  // Employee sidebar chips — called before any early return (hooks rule).
  const badgeEmployee = !!me && isEmployeeOnlyLogin(me);
  const navBadges = useEmployeeBadges(badgeEmployee, badgeEmployee && crmTabVisibleFromMe(me!, "my-interviews", false, false));
  const employeeCardLine = useEmployeeCardLine(badgeEmployee);
  // The employee frame (11 Dec 2026): the bell moves into the platform's top bar
  // (App renders an empty slot there); the CRM header bar is hidden on desktop.
  const [bellSlot, setBellSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!badgeEmployee) { setBellSlot(null); return; }
    setBellSlot(document.getElementById("kx-topbar-bell-slot"));
  }, [badgeEmployee]);
  if (error) {
    return (
      <div className="p-6">
        <ErrorBox error={`${APP_NAME} unavailable: ${error}`} onRetry={() => window.location.reload()} />
      </div>
    );
  }
  if (!me) return <Spinner label={`Loading ${APP_NAME}…`} />;
  if (!me.roles.length) {
    return (
      <div className="p-6">
        <ErrorBox error="No CRM role is assigned to your account. A role is what lets you into the CRM and decides what you see. Ask an Admin to add one in Access Control ▸ Users ▸ Edit Roles." />
      </div>
    );
  }

  // The Customer page is the hub (Aug 2026): these pages exist as tabs inside
  // every customer, so anyone who can open Customers reaches them customer-
  // first and their sidebar entries disappear — the rail stays short. Users
  // WITHOUT Customers access (Finance, RMG, HR, employees) keep the global
  // entries: for them the sidebar is the only road to those pages.
  // "opportunities" is NOT here although the hub covers it: that sidebar
  // entry is also the Requirements workspace (cross-customer sourcing for
  // TA/RMG), which no customer tab replaces.
  // "timesheets" left the set in Aug 2026: it became the attendance hub
  // hosting Payroll, My Leave and Leave Applications — personal tabs no
  // customer tab replaces, so the global entry stays for everyone.
  // "projects" is deliberately NOT here any more: it became the project hub
  // (PE / Timesheets / POs / Invoices tabs) replacing the Timesheets entry.
  // "invoices" left the set on 20 Nov 2026 (user ask): it is its own entry under
  // Projects for everyone who reads invoices.
  const HUB_COVERED = new Set([
    "project-employees", "holidays",
    "pos",
  ]);
  const customersRoleOk = isSuperAdmin(me.roles)
    || (NAV.find((n) => n.path === "customers")?.roles || []).some((r) => me.roles.includes(r));
  const hasCustomersAccess = crmTabVisibleFromMe(me, "customers", customersRoleOk, false);

  // An employee-only login gets ONE fixed sidebar (27 Nov 2026) — see nav.EMPLOYEE_NAV.
  const employeeOnly = isEmployeeOnlyLogin(me);
  const takesInterviews = employeeOnly && crmTabVisibleFromMe(me, "my-interviews", false, false);
  const visible = employeeOnly
    ? EMPLOYEE_NAV.filter((n) => (takesInterviews || !EMPLOYEE_INTERVIEWER_ONLY.has(n.path))
      && (n.path !== "my-team" || !!me.manages_people)
      && (n.path !== "my-mentees" || !!navBadges["my-mentees"]))
    : NAV.filter((n) => {
    const roleOk = isSuperAdmin(me.roles) || n.roles.some((r) => me.roles.includes(r));
    const mandatory = n.path === "";
    if (hasCustomersAccess && HUB_COVERED.has(n.path)) return false;
    // Admin/CEO reach Template Requests inside Opportunities (sub-tab after
    // Applicants, 26 Aug 2026) — their sidebar entry hides. TA/RMG keep it:
    // for them it is a primary work queue, not an oversight view.
    if (n.path === "template-requests" && isSuperAdmin(me.roles)) return false;
    // The RMG Desk follows the approval the server gates it on, so a GM
    // (custom role) sees it and a templated RMG without the approval does not.
    // 25 Nov 2026: each of these six pages is also a tab in Access Control ▸ Roles &
    // permissions — a configured role decides by its tick (B-V2 migration 0161 wrote
    // the pages each role saw before); otherwise the rule below decides.
    if (n.path === "screening-desk") {
      return crmTabVisibleFromMe(me, "screening-desk", canApprove(me, "profile.rmg_screening"), false);
    }
    // Talent Pool: its tab grant, or the screening approval (the server's
    // `screener_or` — a GM custom role is admitted the same way).
    // Bench & Deployed (23 Nov 2026): its tab grant, RMG by role, or a screener (GM).
    if (n.path === "bench") {
      return crmTabVisibleFromMe(me, "bench", roleOk, false) || canApprove(me, "profile.rmg_screening");
    }
    // My Workspace: every employee's own page — never Admin / CEO.
    if (n.path === "my-workspace") {
      return !isSuperAdmin(me.roles) && crmTabVisibleFromMe(me, "my-workspace", roleOk, false);
    }
    if (n.path === "talent-pool") {
      return crmTabVisibleFromMe(me, "talent-pool", roleOk, false) || canApprove(me, "profile.rmg_screening");
    }
    // Careers Applications: TA · RMG by role, or whoever screens as RMG (GM) — the
    // server's `screener_or(gated_read("requirements", "TA", "RMG"))`.
    if (n.path === "careers-applications") {
      return crmTabVisibleFromMe(me, "careers-applications",
        crmTabVisibleFromMe(me, "requirements", roleOk, false) || canApprove(me, "profile.rmg_screening"), false);
    }
    // Received Amount is a Finance desk entry only (19 Oct 2026, user rule) — every other
    // login (Admin / CEO included) reaches received amounts from the customer branch page.
    if (n.path === "received-amounts" || n.path === "received-tds") {
      return !isSuperAdmin(me.roles) && crmTabVisibleFromMe(me, n.path, me.roles.includes("Finance"), false);
    }
    // Company leave (11 Dec 2026): HR's Leave Desk follows the Leave Applications grant
    // (the server's gate); "My leave" is every staff login's own leave — never Admin / CEO.
    if (n.path === "leave-desk") return crmTabVisibleFromMe(me, "leave-applications", roleOk, false);
    if (n.path === "my-leave") return !isSuperAdmin(me.roles) && roleOk;
    // Expenses (4 Nov 2026): Finance + Admin / CEO by role — the server's gate.
    if (n.path === "expenses") {
      return crmTabVisibleFromMe(me, "expenses", me.roles.includes("Finance") || isSuperAdmin(me.roles), false);
    }
    // E-invoices (21 Oct 2026): Finance + every Sales rung + Admin / CEO, and a
    // templated login only while its template opens Invoices (the server gate).
    if (n.path === "invoices") return roleOk && crmTabVisibleFromMe(me, "invoices", roleOk, false);
    // E-invoices reads the invoice list, so it also needs Invoices (View).
    if (n.path === "e-invoices") {
      return crmTabVisibleFromMe(me, "e-invoices", roleOk, false) && crmTabVisibleFromMe(me, "invoices", roleOk, false);
    }
    // Merged Opportunities workspace: show if either opportunities OR requirements tab is allowed.
    if (n.path === "opportunities") {
      return (
        crmTabVisibleFromMe(me, "opportunities", roleOk, mandatory) ||
        crmTabVisibleFromMe(me, "requirements", roleOk, mandatory)
      );
    }
    return crmTabVisibleFromMe(me, n.path, roleOk, mandatory);
  });

  // A login whose ONLY page is My Interviews (the Interviewer custom role:
  // no built-in role, one granted tab) opens on it — the Dashboard would be
  // a single tile pointing there (7 Oct 2026).

  return (
    <MeCtx.Provider value={me}>
      {/* Desktop (md+): fixed app-shell — the shell itself never scrolls; only
          <main> does. Sidebar + platform bar + CRM header stay pinned without
          relying on position:sticky (which ancestor overflow rules defeat). */}
      <div className="relative flex min-h-[calc(100vh-4rem)] min-w-0 overflow-x-clip md:h-[calc(100vh-4rem)] md:overflow-hidden">
        {/* Aurora ambience + spotlight — no-ops while nested in the platform
            shell (the `.fx-aurora ~ * .fx-aurora` / `.fx-spotlight` dedup
            rules hide them), active if the CRM shell is ever mounted
            standalone. Pure gradients, zero blur.
            NOTE: no `isolate` here — a stacking context on this root would
            trap the fixed drawer (z-50) / page modals below the platform
            header (z-30). */}
          <div aria-hidden className="fx-aurora crm-print-hide" />
        <div aria-hidden className="fx-spotlight crm-print-hide" />
        {/* Desktop sidebar — v3 floating inset glass panel (approved .glass
            surface; the active pill is an opaque gradient, so nothing glossy
            nests inside the glass). Width animates 240 ↔ 64 (icon rail);
            mobile uses the drawer below — this aside stays md+ only. */}
        <motion.aside
          className="crm-print-hide hidden shrink-0 flex-col overflow-hidden md:flex md:h-full"
          initial={false}
          animate={{ width: sidebarCollapsed ? SIDEBAR_RAIL_WIDTH_PX : SIDEBAR_WIDTH_PX }}
          transition={reduce ? { duration: 0 } : { duration: MOTION_DUR.slow, ease: MOTION_EASE_OUT }}
        >
          <div className={`flex h-full min-h-0 w-full min-w-0 flex-col ${employeeOnly ? "" : sidebarCollapsed ? "p-1" : "p-1.5"}`}>
            <div className={employeeOnly
              ? "emp-side flex h-full min-h-0 flex-col overflow-hidden border-r border-subtle bg-surface-1"
              : "kx-chrome-navy glass flex h-full min-h-0 flex-col overflow-hidden rounded-panel"}>
              {!employeeOnly && <div
                className={`flex items-center border-b border-subtle ${
                  sidebarCollapsed ? "flex-col gap-0.5 px-0.5 py-1" : "justify-between gap-1 px-2 py-1.5"
                }`}
              >
                {sidebarCollapsed ? (
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-control bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-900 dark:text-brand-200"
                    aria-hidden
                  >
                    K
                  </span>
                ) : (
                  <span className="truncate px-1 text-sm font-bold text-primary">Karnex</span>
                )}
                <button
                  type="button"
                  onClick={toggleSidebarCollapsed}
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-muted transition-colors duration-base ease-smooth hover:bg-surface-1 hover:text-primary ${focusRing}`}
                  aria-label={sidebarCollapsed ? "Expand menu" : "Collapse menu"}
                  title={sidebarCollapsed ? "Expand menu" : "Collapse menu"}
                  aria-expanded={!sidebarCollapsed}
                  aria-controls="crm-desktop-sidebar"
                >
                  {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
                </button>
              </div>}
              <nav
                id="crm-desktop-sidebar"
                className={`flex flex-1 flex-col gap-0.5 overflow-y-auto ${
                  sidebarCollapsed ? "px-0.5 py-1" : employeeOnly ? "px-4 py-5" : "p-2.5"
                }`}
              >
                <CrmNavLinks
                  items={visible}
                  path={path}
                  roles={me.roles}
                  variant="sidebar"
                  reduce={!!reduce}
                  collapsed={sidebarCollapsed}
                  badges={navBadges}
                  light={employeeOnly}
                />
                {employeeOnly && !sidebarCollapsed && (
                  <div className="mt-6">
                    <SidebarUserBlock subtitle={employeeCardLine || undefined} />
                  </div>
                )}
              </nav>
              {(!employeeOnly || sidebarCollapsed) && (
                <div className={`border-t border-subtle ${sidebarCollapsed ? "p-1" : "p-2.5"}`}>
                  <SidebarUserBlock compact={sidebarCollapsed} rail={sidebarCollapsed} />
                </div>
              )}
            </div>
          </div>
        </motion.aside>
        <div className="min-w-0 flex-1 overflow-x-hidden md:flex md:min-h-0 md:flex-col">
          {/* Glass header bar (E1 glass; nothing glossy nested inside it) with
              the v3 gradient hairline along its bottom edge. */}
          <div className={`crm-print-hide kx-chrome-navy glass fx-hairline-b flex min-w-0 items-center justify-between gap-3 border-x-0 border-t-0 px-3 py-2 sm:px-4 ${employeeOnly && bellSlot ? "md:hidden" : ""}`}>
            <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-primary">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className={`btn-depth -ml-1 inline-flex h-11 w-11 items-center justify-center rounded-control text-secondary md:hidden ${focusRing}`}
                aria-label="Open CRM navigation"
                aria-haspopup="dialog"
                aria-expanded={drawerOpen}
              >
                <Menu size={18} />
              </button>
              {/* Desktop sidebar toggle — also in the header (rail toggle is in
                  the sidebar). Hidden on mobile (drawer). */}
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                className={`btn-depth -ml-1 hidden h-9 w-9 shrink-0 items-center justify-center rounded-control border border-subtle bg-surface-1 text-primary shadow-e1 transition-colors duration-base ease-smooth hover:bg-surface-2 hover:text-primary md:inline-flex ${focusRing}`}
                aria-label={sidebarCollapsed ? "Expand menu" : "Collapse menu"}
                title={sidebarCollapsed ? "Expand menu" : "Collapse menu"}
                aria-expanded={!sidebarCollapsed}
                aria-controls="crm-desktop-sidebar"
              >
                {sidebarCollapsed ? <PanelLeftOpen size={18} strokeWidth={2.25} /> : <PanelLeftClose size={18} strokeWidth={2.25} />}
              </button>
              <HistoryButtons />
              <span className="truncate">{APP_NAME}</span>
              <span className="hidden flex-wrap items-center gap-1 lg:flex">
                {displayRoles(me).map((r) => (
                  <span
                    key={r}
                    className="rounded-full border border-subtle bg-brand-100 px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-900 dark:text-brand-200"
                  >
                    {r.replace(/_/g, " ")}
                  </span>
                ))}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {/* With the employee frame the bell lives in the platform top bar (portal below). */}
              {!(employeeOnly && bellSlot) && <NotificationsBell />}
              <span className="md:hidden">
                <SidebarUserBlock compact />
              </span>
            </div>
          </div>

          {/* Mobile navigation — E3 slide-in drawer (backdrop, Escape/nav close,
              ≥44px touch targets). Replaces the old horizontal strip. */}
          <AnimatePresence>
            {drawerOpen && (
              <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="CRM navigation">
                <motion.div
                  className="absolute inset-0 bg-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: MOTION_DUR.base }}
                  onClick={() => setDrawerOpen(false)}
                />
                <motion.aside
                  className="kx-chrome-navy elev-3 absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col rounded-r-panel"
                  initial={reduce ? { opacity: 0 } : { x: "-100%" }}
                  animate={reduce ? { opacity: 1 } : { x: 0 }}
                  exit={reduce ? { opacity: 0 } : { x: "-100%" }}
                  transition={reduce ? { duration: MOTION_DUR.base } : { duration: MOTION_DUR.slow, ease: MOTION_EASE_OUT }}
                >
                  <div className="flex items-center justify-between border-b border-subtle px-4 py-3">
                    <span className="text-sm font-bold text-primary">{APP_NAME}</span>
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(false)}
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-control text-muted transition-colors duration-base ease-smooth hover:bg-surface-1 hover:text-primary ${focusRing}`}
                      aria-label="Close navigation"
                    >
                      <X size={18} />
                    </button>
                  </div>
                  <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3">
                    <CrmNavLinks items={visible} path={path} roles={me.roles} variant="drawer" reduce={!!reduce} badges={navBadges} />
                    {/* the drawer keeps the navy look: it slides over the page */}
                  </nav>
                  <div className="border-t border-subtle p-3">
                    <SidebarUserBlock />
                  </div>
                </motion.aside>
              </div>
            )}
          </AnimatePresence>

          {employeeOnly && bellSlot && createPortal(<span className="kx-chrome-navy inline-flex"><NotificationsBell /></span>, bellSlot)}
          <main ref={mainRef} className={`min-w-0 overflow-x-hidden md:min-h-0 md:flex-1 md:overflow-y-auto ${employeeOnly ? "emp-area p-3 sm:p-5 xl:px-8 xl:py-7" : "p-3 sm:p-4 xl:p-5"}`}>
            <PageErrorBoundary resetKey={path}>
            <Suspense fallback={<Spinner />}>
              <motion.div
                key={path}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reduce ? { duration: MOTION_DUR.base } : { duration: MOTION_DUR.slow, ease: MOTION_EASE_OUT }}
              >
                <CrmRouter routes={CRM_ROUTES} fallback={<ErrorBox error={`Page not found: ${path}`} />} />
              </motion.div>
            </Suspense>
            </PageErrorBoundary>
          </main>
        </div>
      </div>
    </MeCtx.Provider>
  );
}

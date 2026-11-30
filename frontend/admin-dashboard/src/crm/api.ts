/** CRM API client — wraps the app's authFetch and unwraps the CRM envelope
 * {success, data, message, errors, meta}. Throws Error(message) on failure. */
import { authFetch, invalidateApiCache } from "../api/client";
import { clearAuthSession, getAuthToken } from "../lib/authSession";

export type Meta = { page: number; limit: number; total: number; pages: number };

export class CrmApiError extends Error {
  status: number;
  errors: unknown[];
  constructor(message: string, status: number, errors: unknown[] = []) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

/* Humanized validation errors (17 Aug 2026): users used to read raw pydantic
 * text like "details.tm_billing_rate: value is not a valid decimal". Field
 * keys become Title Case words and the common pydantic messages become plain
 * sentences. Unknown messages pass through untouched — never hide detail. */
const PYDANTIC_MSGS: [RegExp, string][] = [
  [/field required|missing/i, "is required"],
  [/value is not a valid (decimal|float|number)|invalid number|valid number/i, "must be a number"],
  [/value is not a valid integer|valid integer/i, "must be a whole number"],
  [/invalid datetime|valid datetime|invalid date|valid date/i, "must be a valid date"],
  [/value is not a valid email|valid email/i, "must be a valid email address"],
  [/string should have at least (\d+) character/i, "must be at least $1 characters"],
  [/ensure this value is greater than or equal to (\S+)/i, "must be $1 or more"],
  [/input should be greater than or equal to (\S+)/i, "must be $1 or more"],
  [/ensure this value is less than or equal to (\S+)/i, "must be $1 or less"],
  [/input should be less than or equal to (\S+)/i, "must be $1 or less"],
  [/none is not an allowed value/i, "cannot be empty"],
  [/value is not a valid boolean/i, "must be Yes or No"],
];

function humanizeFieldKey(loc: string): string {
  // "details.tm_billing_rate" → "Tm Billing Rate"; drop structural prefixes.
  const leaf = loc.split(".").filter((p) => p && p !== "details" && !/^\d+$/.test(p));
  const label = (leaf[leaf.length - 1] || loc).replace(/_/g, " ").trim();
  return label.replace(/\b\w/g, (c) => c.toUpperCase());
}

function humanizeMsg(msg: string): string {
  for (const [re, out] of PYDANTIC_MSGS) {
    const m = msg.match(re);
    if (m) return out.replace(/\$(\d)/g, (_, i) => m[Number(i)] ?? "");
  }
  return msg;
}

/**
 * The bare FastAPI answer for a route the server does not have (30 Nov 2026).
 * It only reaches a screen when the dashboard is newer than the backend — the
 * backend was not restarted / deployed after an update — so say that instead
 * of "Not Found".
 */
export const ROUTE_MISSING_MESSAGE =
  "This screen needs a newer server — the backend has not been restarted or updated since this feature "
  + "was added. Restart the backend (or deploy the latest backend) and try again.";

export function isRouteMissing(body: unknown, status: number): boolean {
  if (status !== 404 || !body || typeof body !== "object") return false;
  const b = body as Record<string, unknown>;
  return b.detail === "Not Found" && b.success === undefined;
}

/** Turn FastAPI/CRM error bodies into a single human-readable string. */
function formatApiError(body: unknown, status: number): string {
  if (isRouteMissing(body, status)) return ROUTE_MISSING_MESSAGE;
  if (typeof body === "string" && body.trim()) return body;
  if (!body || typeof body !== "object") return `Request failed (${status})`;
  const b = body as Record<string, unknown>;
  if (typeof b.message === "string" && b.message.trim()) return b.message;
  const detail = b.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  // Structured detail ({message, ...payload}) — e.g. the duplicate-applicant
  // 409, which carries who applied and the profile id alongside the text.
  if (detail && typeof detail === "object" && !Array.isArray(detail)
      && typeof (detail as any).message === "string") {
    return (detail as any).message;
  }
  if (Array.isArray(detail)) {
    const parts = detail.map((item) => {
      if (!item || typeof item !== "object") return String(item);
      const row = item as { loc?: unknown[]; msg?: string };
      const loc = Array.isArray(row.loc)
        ? row.loc.filter((p) => p !== "body").join(".")
        : "";
      const msg = humanizeMsg(row.msg || "Invalid value");
      // "must be…" phrasing reads as a sentence after the field label.
      return loc ? `${humanizeFieldKey(loc)} ${msg}` : msg;
    });
    if (parts.length) return parts.join("; ");
  }
  return `Request failed (${status})`;
}

async function request<T = any>(path: string, init?: RequestInit): Promise<{ data: T; meta?: Meta; message: string }> {
  const res = await authFetch(path, init);
  let body: any = null;
  const text = await res.text();
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok || (body && typeof body === "object" && body.success === false)) {
    const msg = formatApiError(body, res.status);
    // An Admin reset this user's password while they were signed in (7 Oct 2026):
    // reload so the shell shows the "Set your own password" screen.
    if (res.status === 403 && typeof msg === "string" && msg.startsWith("PASSWORD_CHANGE_REQUIRED")
        && typeof window !== "undefined") {
      window.location.reload();
    }
    // Object detail rides along in errors[0] so callers can read structured
    // payloads (e.g. duplicate_profile on the applicant 409).
    const errs = body?.errors
      || (Array.isArray(body?.detail) ? body.detail
        : body?.detail && typeof body.detail === "object" ? [body.detail] : []);
    throw new CrmApiError(msg, res.status, errs);
  }
  const method = (init?.method || "GET").toUpperCase();
  if (method !== "GET" && !NO_DESK_ANNOUNCE.test(path)) announceDeskChange();
  if (body && typeof body === "object" && "data" in body) {
    return { data: body.data as T, meta: body.meta as Meta | undefined, message: body.message || "" };
  }
  return { data: body as T, meta: undefined, message: "" };
}

/** 23 Oct 2026 (user report: dashboard queues were not "real time"): every
 *  successful change tells the open work desks / dashboards to re-read
 *  (`useDeskData({live})` listens — same tab directly, other tabs of this
 *  browser through storage). Ticks and preferences move no work. */
export const DESK_CHANGED_EVENT = "crm:desk-changed";
const NO_DESK_ANNOUNCE = /\/desk\/marks|\/table-preferences|\/notifications/;

export function announceDeskChange(): void {
  try {
    window.dispatchEvent(new Event(DESK_CHANGED_EVENT));
    window.localStorage.setItem(DESK_CHANGED_EVENT, String(Date.now()));
  } catch { /* storage may be blocked — the same-tab event already went */ }
}

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const crmGet = <T = any>(path: string) => request<T>(path, { method: "GET" });
export const crmPost = <T = any>(path: string, body?: unknown) =>
  request<T>(path, {
    method: "POST",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
export const crmPut = <T = any>(path: string, body?: unknown) =>
  request<T>(path, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
export const crmPatch = <T = any>(path: string, body?: unknown) =>
  request<T>(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
export const crmDelete = <T = any>(path: string) => request<T>(path, { method: "DELETE" });

/** Multipart upload (file + extra form fields). Progress callback optional (XHR-based). */
export function crmUpload<T = any>(
  path: string,
  file: File,
  fields: Record<string, string> = {},
  onProgress?: (pct: number) => void,
): Promise<{ data: T; message: string }> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    const xhr = new XMLHttpRequest();
    xhr.open("POST", path);
    const token = getAuthToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    if (onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
      };
    }
    xhr.onload = () => {
      let body: any = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        body = xhr.responseText;
      }
      if (xhr.status === 401 && token) {
        // Same as authFetch: a dead session signs out instead of a dead button.
        clearAuthSession();
        invalidateApiCache();
        window.setTimeout(() => window.location.reload(), 0);
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.success !== false) {
        resolve({ data: body?.data as T, message: body?.message || "" });
      } else {
        reject(new CrmApiError(String(body?.detail || body?.message || `Upload failed (${xhr.status})`), xhr.status));
      }
    };
    xhr.onerror = () => reject(new CrmApiError("Network error during upload", 0));
    xhr.send(form);
  });
}

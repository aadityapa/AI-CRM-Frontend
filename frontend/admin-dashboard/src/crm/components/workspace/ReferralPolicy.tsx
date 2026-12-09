/**
 * The Refer-a-friend policy document (9 Dec 2026).
 *
 * User ask: HR adds the Referral Policy; employees can READ it on the Refer a
 * friend page — no edit, no download. Server: `/api/referral-policy`
 * (routers/crm/referral_policy.py): HR / Admin / CEO add, replace or remove;
 * every login reads it through `/view`, drawn here page by page with
 * `FilePreviewPane viewOnly` (no Download, no copy, no right-click).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpenCheck, Eye, FileText, Lock, RefreshCw, ShieldCheck, Trash2, Upload, Users,
} from "lucide-react";
import { crmDelete, crmGet } from "../../api";
import { authFetch } from "../../../api/client";
import { ConfirmModal, Modal, btnPrimary, btnSecondary, useToast } from "../ui";
import { DialogHero, WhatHappens } from "../dialogKit";
import { FilePreviewPane } from "../FileUpload";
import { fmtDateShort } from "../../../lib/datetime";

type Toast = (m: string, k?: "ok" | "err") => void;
export type Policy = {
  name: string; ext: string; size: number; uploaded_by: string; uploaded_at: string; version: number;
};
type PolicyMeta = { can_manage?: boolean; accepted?: string[]; max_mb?: number };

const ACCEPT = ".pdf,.docx,.png,.jpg,.jpeg";

/** PURE: "1.2 MB" / "640 KB". */
export function sizeText(bytes: number | null | undefined): string {
  if (!bytes) return "";
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** PURE: the client twin of the server's file rule. */
export function policyFileProblem(file: File | null, maxMb = 15): string | null {
  if (!file) return "Pick the policy file.";
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!["pdf", "docx", "png", "jpg", "jpeg"].includes(ext)) return "Use a PDF (best), Word (.docx) or an image.";
  if (file.size > maxMb * 1024 * 1024) return `The file is larger than ${maxMb} MB.`;
  return null;
}

export function useReferralPolicy() {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [meta, setMeta] = useState<PolicyMeta>({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      const r = await crmGet<Policy | null>("/api/referral-policy");
      setPolicy(r.data || null); setMeta((r.meta || {}) as PolicyMeta);
    } catch (e) { setError((e as Error).message); } finally { setLoaded(true); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { policy, meta, loaded, error, load };
}

/** The read-only viewer. The `v` query keeps a replaced policy from showing an old copy. */
export function PolicyViewer({ policy, onClose }: { policy: Policy; onClose: () => void }) {
  return (
    <Modal title="Referral policy" onClose={onClose} xl bodyClassName="p-0">
      <DialogHero tone="purple" icon={BookOpenCheck} eyebrow="Refer a friend" title="Referral policy"
        subtitle={`Added by ${policy.uploaded_by} · ${fmtDateShort(policy.uploaded_at)}${policy.version > 1 ? ` · version ${policy.version}` : ""}`}
        chips={<span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold"><Lock size={11} /> Read only</span>} />
      <div className="p-4">
        <FilePreviewPane url={`/api/referral-policy/view?v=${policy.version}`} title={`${policy.name}`} viewOnly />
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
          <ShieldCheck size={12} /> This document is for reading inside Orbit only — ask HR if you have a question about it.
        </p>
      </div>
    </Modal>
  );
}

/** HR's add / replace dialog. */
export function PolicyUploadDialog({ current, maxMb = 15, onClose, onSaved, toast }: {
  current: Policy | null; maxMb?: number; onClose: () => void; onSaved: () => void; toast: Toast;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const problem = policyFileProblem(file, maxMb);
  const submit = async () => {
    if (problem || !file) return;
    setBusy(true);
    try {
      const fd = new FormData(); fd.append("file", file);
      const res = await authFetch("/api/referral-policy", { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body?.success === false) throw new Error(body?.detail || body?.message || `Request failed (${res.status})`);
      toast(body?.message || "Referral policy saved");
      onSaved(); onClose();
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  return (
    <Modal title={current ? "Replace the referral policy" : "Add the referral policy"} onClose={onClose} medium bodyClassName="p-0" dirty={!!file}>
      <DialogHero tone="purple" icon={Upload} eyebrow="HR · Refer a friend"
        title={current ? "Replace the referral policy" : "Add the referral policy"}
        subtitle="Employees read it on the Refer a friend page — they cannot edit or download it."
        flow={{ steps: ["HR adds the policy", "Employees read it", "They refer friends"], current: 0 }} />
      <div className="space-y-4 p-5">
        {current && (
          <div className="flex items-center gap-2 rounded-card border border-subtle bg-surface-2 px-3 py-2 text-xs text-secondary">
            <FileText size={14} className="text-purple-600" />
            <span>Now: <b className="text-primary">{current.name}</b> · {sizeText(current.size)} · added by {current.uploaded_by} on {fmtDateShort(current.uploaded_at)}</span>
          </div>
        )}
        <button type="button" onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) setFile(f); }}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed px-4 py-8 text-center transition-colors ${
            drag ? "border-purple-500 bg-purple-50 dark:bg-purple-950/30" : "border-subtle hover:border-purple-400 hover:bg-surface-2"}`}>
          <Upload size={22} className="text-purple-600" />
          {file ? (
            <span className="text-sm font-semibold text-primary">{file.name} <span className="font-normal text-muted">· {sizeText(file.size)}</span></span>
          ) : (
            <span className="text-sm text-secondary"><b className="text-primary">Drop the policy here</b> or click to pick it</span>
          )}
          <span className="text-[11px] text-muted">PDF works best · Word (.docx) or an image also fine · up to {maxMb} MB</span>
        </button>
        <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <WhatHappens tone="purple" items={[
          { icon: Users, text: "Every employee sees a “Read the referral policy” card on Refer a friend." },
          { icon: Lock, text: "They can only read it — no Download button, no copy, no right-click." },
          ...(current ? [{ icon: RefreshCw, text: "The old file is replaced; everyone sees the new one at once." }] : []),
        ]} />
        <div className="flex items-center justify-end gap-2 border-t border-subtle pt-3">
          {file && problem && <span className="mr-auto text-xs text-rose-600">{problem}</span>}
          <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={!!problem || busy} onClick={() => void submit()}>
            <Upload size={14} /> {busy ? "Saving…" : current ? "Replace policy" : "Add policy"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** The card on the Refer a friend page — every login reads it; HR also manages it. */
export function ReferralPolicyCard({ toast, compact }: { toast: Toast; compact?: boolean }) {
  const { policy, meta, loaded, load } = useReferralPolicy();
  const [view, setView] = useState(false);
  const [upload, setUpload] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const canManage = !!meta.can_manage;
  if (!loaded) return null;
  if (!policy && !canManage && compact) return null;
  const remove = async () => {
    try { const r = await crmDelete("/api/referral-policy"); toast(r.message || "Removed"); await load(); }
    catch (e) { toast((e as Error).message, "err"); }
    setConfirmDel(false);
  };
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-card border border-purple-200 bg-gradient-to-r from-purple-50 via-white to-fuchsia-50 p-4 shadow-raised dark:border-purple-900 dark:from-purple-950/40 dark:via-surface-1 dark:to-fuchsia-950/30">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-card bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white shadow-raised">
        <BookOpenCheck size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold text-primary">Referral policy</h3>
          {policy && <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:bg-purple-900/50 dark:text-purple-200"><Lock size={10} /> Read only</span>}
        </div>
        {policy ? (
          <p className="mt-0.5 text-xs text-secondary">
            How referrals work, who is eligible and the referral bonus. Updated {fmtDateShort(policy.uploaded_at)} by {policy.uploaded_by}.
          </p>
        ) : (
          <p className="mt-0.5 text-xs text-muted">
            {canManage ? "No policy added yet — add it so employees know how referrals work." : "HR has not added the referral policy yet."}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {policy && (
          <button type="button" className={btnPrimary} onClick={() => setView(true)}>
            <Eye size={14} /> Read the policy
          </button>
        )}
        {canManage && (
          <>
            <button type="button" className={btnSecondary} onClick={() => setUpload(true)}>
              <Upload size={14} /> {policy ? "Replace" : "Add policy"}
            </button>
            {policy && (
              <button type="button" className={btnSecondary} onClick={() => setConfirmDel(true)} aria-label="Remove the policy" title="Remove the policy">
                <Trash2 size={14} />
              </button>
            )}
          </>
        )}
      </div>
      {view && policy && <PolicyViewer policy={policy} onClose={() => setView(false)} />}
      {upload && <PolicyUploadDialog current={policy} maxMb={meta.max_mb} toast={toast} onClose={() => setUpload(false)} onSaved={() => void load()} />}
      {confirmDel && (
        <ConfirmModal title="Remove the referral policy?" message="Employees will no longer see it on Refer a friend."
          confirmLabel="Remove" danger onConfirm={() => void remove()} onClose={() => setConfirmDel(false)} />
      )}
    </div>
  );
}

/** HR's door to the policy from the Employees page header (HR / Admin / CEO). */
export function ReferralPolicyButton({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const [toastEl, toast] = useToast();
  return (
    <>
      {toastEl}
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <BookOpenCheck size={15} aria-hidden /> Referral policy
      </button>
      {open && (
        <Modal title="Referral policy" onClose={() => setOpen(false)} medium>
          <p className="mb-3 text-sm text-secondary">
            The policy employees read on <b>Refer a friend</b>. Only HR, Admin and CEO can add, replace or remove it;
            employees can only read it in Orbit.
          </p>
          <ReferralPolicyCard toast={toast} />
        </Modal>
      )}
    </>
  );
}

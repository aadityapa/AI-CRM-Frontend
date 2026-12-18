# CLAUDE.md — Karnex frontend (AI-Interview-Model-F-V2)

## 0. Project at a glance — READ FIRST, UPDATE ON EVERY CHANGE

> **Standing rule (user, 29 Oct 2026):** every change or update must also update §0 here and §0 in
> `F:\AI-Interview-Model-B-V2\CLAUDE.md`, which holds the full version (what the project is, stack, decisions, made,
> remaining). Do it in the same session, beside the dated note.

**Last updated:** 18 Dec 2026, final, later (band cards follow the Customer Ledger: **Customer approved revenue** big = Grand Total with GST (Ex. Tax in the small line), **Received amount** = bank + TDS deducted + adjusted on approved invoices (ring = % of approved revenue), **Due** = approved revenue − received; server half in B-V2; the Due = ledger balance deploy is LIVE; **commit, push and deploy**). Before: 18 Dec 2026, final (the **Due** card shows the Customer Ledger's balance — cash still to collect — with "TDS certificates pending ₹x" under it (Finance band and the Customer tab); the Due page lists only invoices with a balance, certificate-only invoices in their own table; server half in B-V2; the Customer approved revenue deploy is LIVE; **commit, push and deploy**). Before: 18 Dec 2026, very last ("How the period unfolded" band: Revenue card shows the invoice count ("362 invoices", "Open all 362 invoices"); new card **Customer approved revenue** (opens `insights/billed?scope=approved`); the Due card is labelled **Due** and shows Total Due big (Bank · TDS · Ex. Tax under it), also on the Customer tab; the band is the same component for every login that has the Finance tab; server half in B-V2; the Date wise deploy is LIVE; **commit, push and deploy**). Before: 18 Dec 2026, last (**Dashboard ▸ Date wise** — a fourth choice beside Month · Quarter · Financial year (default): quick dates + From / To with ‹ › (`controlTower.RangeStepper`, `PeriodSwitcher range`), every CEO tab and drill page follows it; **Recruiter Productivity redesigned** for RMG / GM — gradient header with the headline numbers, funnel, podium leaderboard, insight cards, recruiter cards with rings, heat-map table; same figures; server half in B-V2; **commit, push and deploy**). Before: 18 Dec 2026, very latest (a dollar tax invoice has **two copies** — the sheet page shows **USD Invoice | Rupees Invoice** buttons (`components/invoice/rupeeInvoice.ts`: `canShowRupeeCopy`, `toRupeeInvoice`, `copyStem`; `?copy=inr`; the PDF of the rupee copy saves `…_INR.pdf`), the invoice page has **View Rupees Invoice**, and the Customer Ledger shows such an invoice in rupees with "USD 8,640.00 at ₹91.9857 · in ₹" under the number; server half in B-V2; **commit, push and deploy**). Before: 18 Dec 2026, latest (TDS dialog ▸ Partially Paid: an amount that clears what is left is accepted and settles the invoice in full — no ₹1 left due; **commit, push and deploy**). Before: 18 Dec 2026, later (Recruiter Productivity: **Today** and **Yesterday** period presets, for both views — `presetRange`; a one-day window prints one date; **commit, push and deploy**). Before: 18 Dec 2026 (Reports ▸ **Recruiter Productivity in two views** — Graph view (team flow Applied → Joined, "Worth a look" notes, compare recruiters on any column, a card per recruiter; click a recruiter to focus the page) and Table view (search, click-to-sort headers, shaded bars, team total, definitions); columns renamed for RMG / TA / GM; people with no work hidden by default; server labels in B-V2; **commit, push and deploy**). Before: 17 Dec 2026, very latest (Reports ▸ Customer Ledger: under the Total row a **TDS closing** row — opening TDS pending + TDS deducted − received (Form 16A) = closing TDS pending from client — and a **Closing balance** row; the Excel gets the same rows; server half in B-V2; **commit, push and deploy**). Before: 17 Dec 2026, latest (UI only, no server change: **an invoice whose TDS is already on record opens the payment dialog too** — ticking it in Map invoices / Add received amount used to skip the dialog (Aptiv: TDS put in from Received TDS before the cash); now it asks **Paid in full** (cash = the open balance, no new TDS) or **Partially Paid** (cash only, the rest stays due), and a "Paid in full or part?" link sits beside the TDS chip; see the dated note; **commit, push and deploy**). Before: 17 Dec 2026, night, very last (Received TDS / invoice TDS details show the extra TDS typed above an invoice's TDS — "+ extra ₹x · TDS in plus"; server half + migration 0180 in B-V2; **commit, push and deploy**). Before: 17 Dec 2026, night, last (Received TDS: typing more TDS than entered is accepted — the TDS received becomes the typed total, Save stays on, an amber note says so; `tdsPlan` returns `raised`; vitest 5 pass; **commit, push and deploy**). Before: 17 Dec 2026, night, later (UI only: the TDS dialog's **TDS received · Form 16A in hand** card is removed — choices are Paid Amount (TDS pending) · Partially Paid; received TDS is recorded on the Received TDS page; **commit, push and deploy**). Before: 17 Dec 2026, night (Received TDS: **Branch** choice on Add received TDS and the entry pop-up (invoices filtered to that branch, `invoicesOfBranch`), **TDS in plus** — typing more than an invoice's TDS settles its TDS and keeps the rest with the customer (`tdsPlan` → `extra` / `plus`), the customer's plus shown with **Use it** (`TdsPlusNote`, `plusForBranch`), a purple banner + branch chips / Branch filter on the list; server half in B-V2; vitest 16 pass, tsc green; **commit, push and deploy**). Before: 17 Dec 2026, evening (TDS dialog works the cash out from the **invoice total** — `fromInvoiceTotal` (PURE): Invoice total − received − TDS already booked − the TDS now, never less a stale "Settle in full"; the strips, aside and green box say "Invoice total ₹x − TDS ₹y", an amber note names a stale settlement; server half + migration 0179 in B-V2; **commit, push and deploy**). Before: 17 Dec 2026 (dashboards update within ~10 s of a change on ANY login: `DeskWidgets.watchVersion` polls `/api/dashboard/data-version` every 10 s while visible, shared by every open dashboard; `useDeskData(url, {watch: true})` on the CEO dashboard + drill pages, and the Billing Tracker, Invoice approvals and its badge re-read on a change; a quiet re-read no longer cancels the read in flight; **commit, push and deploy**). Before: 16 Dec 2026, night, final (**fix: the Customer Ledger took the app down** — `CustomerLedgerReport` built `filters` as a new object every render, so `query` → `load` → the fetch effect re-ran after every response: an endless stream of `/invoice-ledger` requests from one open tab; `filters` is now `useMemo`'d; `crm/api.ts` gains a request-storm guard (`isRequestStorm`, >20 identical GETs in 10 s refused in the browser); server rate-limits the ledger; **commit, push and deploy**). Before: 16 Dec 2026, night, very latest (UI text only: the first TDS card reads **Paid Amount (TDS pending)**; **commit, push and deploy**). Before: 16 Dec 2026, night, latest (UI text only: the TDS dialog's "Paid less TDS" card is renamed **TDS pending · Form 16A awaited**, beside **TDS received · Form 16A in hand** and **Partially Paid**; **commit, push and deploy**). Before: 16 Dec 2026, night, after the last (TDS dialog: a third card **TDS received · Form 16A in hand** between Paid less TDS and Partially Paid — the TDS (rate or the exact / extra amount from the Form 16A) goes into Received TDS as a new entry or is taken from one already there, marked received at once; server half in B-V2; **commit, push and deploy**). Before: 16 Dec 2026, night, very last (UI only, no server change: TDS dialog — **0% · No TDS** in Partially Paid (rate 0 = cash only) and in Paid less TDS; the bank cash and the TDS are shown apart — "From the received amount (bank)" vs "TDS — not in the received amount · map it in Received TDS"; button "Map ₹x from the bank"; **commit, push and deploy**). Before: 16 Dec 2026, night, last (UI only, no server change: **TDS is always on the Basic Amount** — the TDS dialog's "Invoice total" and "Amount received" choices are removed (TDS on the GST-inclusive total, and "whatever is left after the cash", both booked the wrong TDS); step 2 shows "TDS = Basic × rate · cash to receive = Basic + GST − TDS"; a customer paying part goes through Partially Paid; **commit, push and deploy**). Before: 16 Dec 2026, late night (UI only, no server change: **"Part payment" is now "Partially Paid" and records the TDS** — the TDS dialog's card reads Partially Paid; it books the TDS on the Basic Amount now (pending from client; "No TDS" or TDS already booked = cash only) and measures the cash against Basic + GST − TDS; the invoice reads Partially paid and the next map makes it Paid; **commit, push and deploy**). Before: 16 Dec 2026, night (UI text only: the TDS dialog shows its working — the base card reads "TDS on ₹1,68,000 → 10% = ₹16,800", the aside "Open balance − TDS · i.e. Basic + GST − TDS", the button "Map ₹x cash · TDS ₹y pending"; **commit, push and deploy**). Before: 16 Dec 2026, evening, last (UI only: the TDS dialog redesigned — the **No TDS** card is gone (a small "Customer paid the full balance with no TDS? Map without TDS" link keeps that path), the choices are icon cards `ChoiceCard`: Paid less TDS · Part payment, and Basic Amount · Invoice total · Amount received; **commit, push and deploy**). Before: 16 Dec 2026, evening, later (UI only: ticking an invoice in Add received amount / Map invoices opens the orange **TDS dialog** (Yes TDS · No TDS · Part payment, Basic Amount / Invoice total / Amount received) straight away — the green "How much did … pay" pop-up is no longer shown (`TdsDeductionModal` = `TdsDetailedModal`); **commit, push and deploy**). Before: 16 Dec 2026, evening (UI only, no server change: the TDS / payment pop-ups say **Basic Amount** instead of "Value before GST" — `crm/components/invoice/TdsDeduction.tsx` user-visible text only; **commit, push and deploy**). Before: 16 Dec 2026, later (Dashboard: **no tile rows on the Finance and Customer tabs** for any login; the blue band's cards (`HeadStat` with `to` → a new tab; `MoneyStoryChart statLinks`, `StoryStat.to`) open Revenue / Received / Due invoices and the new **Predicted** page (projects & people behind the prediction); Ready to bill · target · gross margin are chips on the invoice strip; server half in B-V2; **commit, push and deploy**). Before: 16 Dec 2026 (Customer Ledger: approval switch Customer approved (default) · Not approved yet · All invoices with counts, "Not approved" chip on lines in the all view, amber banner on the not-approved view; CSV / Excel download exactly the view; server half in B-V2; **commit, push and deploy**). Before: 15 Dec 2026, evening, deploy (**DEPLOYED to production** — backend 00ef91b → 267bcf5, frontend b531832 → d3ed547 (Finance tiles open their records, no graphs; Overdue / DSO / PO cover tiles removed; Customer tab follows the Customer Ledger; Due counts an invoice only after customer approval); no migration (0178); dashboard `index-BWTjJbdB.js`; both workers rolled, nginx restarted; DB (316 employees) / interview store / S3 / https / TLS all PASS; server reboot for kernel updates still to plan; rollback tag `predeploy-20261215-190654` in both repos). Before: 15 Dec 2026, latest (Finance tab: the **Overdue tile is removed** (grid `xl:grid-cols-5`); the Total Due tile shows "+ ₹x awaiting customer approval — not in Due" from the server's new `money.awaiting_approval` — Due now counts an invoice only after Sales confirms the customer's approval (server half in B-V2); **commit, push and deploy**). Before: 15 Dec 2026, last (the Dashboard's Customer tab agrees with the Customer Ledger — counted by invoice date and the PO's customer on the server; the Customer tab's tiles and bars open Billed / Collected with `basis=invoice`, which `insightLink` / `CeoInsightPage` carry; server half in B-V2; **commit, push and deploy**). Before: 15 Dec 2026, later (no migration, restart + `rebuild_all.bat`: **every Dashboard Finance tile opens the records behind it, no graphs** — the Finance drill pages carry `charts: []` (`drilldown` forces it for `tab == "finance"`); Revenue → the Billed page (every invoice, Revenue (Ex. Tax) adds up to the tile); **Received (Ex. Tax)** → `billed?scope=received` (`_received_page`: the invoices money came in against, Received (Ex. Tax) column = the tile); **Total Due** → `billed?scope=due` (`_due_page`: invoices with money still to come, Total Due column = the tile, + a table of receipts not yet mapped); **Overdue** → ONLY the invoices past their due date (`_overdue_page`, balance = the tile); **Ready to bill** → the new drill page `ready` (`m_ready`: approved timesheets with no invoice, amount = the tile); a month opened from the dashboard still narrows the table; **commit, push and deploy**). Before: 15 Dec 2026 (no migration, restart + `rebuild_all.bat`: the **DSO** and **PO cover** tiles are removed from the Dashboard Finance tab for every login (the row is 6 tiles); the **Received / Collected** and **Outstanding / Overdue** drill pages show no charts — `ceo_drilldown.m_collected` / `m_outstanding` return `charts: []` and no longer link DSO / PO in `related`; tiles and tables unchanged; the DSO / PO drill pages and the Revenue report keep theirs; **commit, push and deploy**). Before: 14 Dec 2026, evening, deploy (**DEPLOYED to production** — backend 8f9e359 → 00ef91b, frontend 68c566c → b531832 (stop emails per login, My team AI reports, long-weekend tip removed); no migration (0178); dashboard `index-CEX52hXJ.js`; workers rolled, nginx restarted; DB / interview store / S3 / https / TLS all PASS; server reboot for kernel updates still to plan; rollback tag `predeploy-20261214-142602` in both repos). Before: 14 Dec 2026, evening (Access Control ▸ Users: **Stop emails** button → `EmailStopDialog`; the Emails column reads On / Stopped; server half in B-V2; **commit, push and deploy**). Before: 14 Dec 2026, later (My team ▸ person: new **AI reports** and **Applications** sections, skill plans under Training — `MyInterviewReports` / `InterviewReportModal` / `MyApplications` / `MyTraining` take `base` + `who`; server half in B-V2; **commit, push and deploy**). Before: 14 Dec 2026, after deploy (UI only, no server change: the "Make a long weekend" tip is removed from the employee Leave page — `MyLeaveDesk` no longer renders `LongWeekendTip`; the component stays in `employee/extras.tsx`, unused; **commit, push and deploy**). Before: 14 Dec 2026, deploy (**DEPLOYED to production** — backend 5bec65d → 8f9e359, frontend 6714422 → 68c566c (employee redesign steps 1–2, company leave + Leave Desk, holiday calendar, mentors, readiness meter); pg_dump backup `/srv/karnex/backups/karnex-predeploy-20261214-114139.dump` (59 MB), migrations 0175 → 0178 ([0177] found 'Unapproved Absence' already present — nothing renamed; [0178] copied 1 company-wide holiday), dashboard `index-5SpthB63.js`, both workers rolled, nginx config valid + restarted; /readyz on :2020 / :2021, CRM DB (314 employees, 0178), interview store on Postgres, S3 put/get/sign/delete, https /healthz · /admin/ · /careers 200, /api/me 401, TLS to 5 Feb 2027, no app-log errors — ALL CHECKS PASSED. Run through EC2 Instance Connect; the server shows "System restart required" (kernel updates) — not done, plan a reboot window. Rollback tag `predeploy-20261214-114139` in both repos). Before: 13 Dec 2026, later (UI only, no server change: **employee redesign, step 2** — every remaining mock-up piece: Home AI-score area chart, My work 14-week heatmap + hours-per-week bars + a Board | List task view (To do · Doing · Done, Start / Done / Reopen through the same task route), Leave month calendar + "Make a long weekend" tip, Learning "Continue learning" card, Reports topic radar + icon tiles, Refer-a-friend 4 steps under a new hero, My team "N things need you today" strip; all in `crm/pages/employee/extras.tsx` (`extras.test.ts` 5 — not run here, no rollup binary); device tsc green, eslint 0 errors). Before: 13 Dec 2026 (UI only, no server change: **employee area redesign, step 1** from the approved Day / Night mock-ups — every employee page opens with a gradient hero (`employee/parts.PageTitle` + `HeroStat`, `HERO_BG`, `HeroOrbit`), pill tabs with icons (`UnderTabs`), soft cards and icon stat tiles, a light/dark ambient background (`.emp-area`), a gradient active pill in the employee sidebar, and a Day / Night switch in the top bar; My work / Reports show live figures in the hero; My profile has a cover band; device tsc green, eslint 0 errors; vite build not run here — run `rebuild_all.bat`). Before: 11 Dec 2026, evening (**Holiday calendar** — `crm/pages/leave/HolidayCalendar.tsx`: Leave Desk tab "Holiday calendar" for HR (add / edit / remove, Upload Excel with a preview, Add national days, the official calendar file) and Leave ▸ Holiday calendar for every employee (their office's holidays, list or year-at-a-glance, next holiday, view / download the file); the Leave page's holidays panel is a compact "Next holidays" card; server half + migration 0178 in B-V2; device tsc green). Before: 11 Dec 2026, latest (Leave Desk section buttons readable in day mode — they sat on the white strip under the header in white text; now the usual pills: selected blue, others grey). Before: 11 Dec 2026, last ("Additional Leaves" shown as **Unapproved Absence** in red — balance card, Apply button, Apply dialog card (no warning box), requests, Leave Desk; `leaveModel.leaveLabel` / `isAbsence` / `absenceText`; B-V2 migration 0177; device tsc green). Before: 11 Dec 2026, late night (UI for B-V2 migration 0176: **Leave** page `my-leave` (balances · Apply leave · my requests · the manager's Team requests with Approve / Reject), HR **Leave Desk** `leave-desk` (Requests · On leave · Leave policies by role · Balances + Adjust), the **Ready for a project** meter + **My mentor** on Home, **Readiness & mentor** section on Bench / My team person pages, **My mentees** `my-mentees`; device tsc green, eslint 0 errors; vitest / vite build not run here — run `rebuild_all.bat`). Before: 11 Dec 2026, night (UI only, no server change: **the employee area now matches the mock-ups** — one top bar (search + bell + account; the CRM bar is gone on desktop for an employee), a light sidebar with the name card under the links (designation · Emp ID, not the email), pages use the full width; Home: Interviews I take shown by the My Interviews grant, 4 cards fill a row, 0% positions hidden, empty AI-scores placeholder, overdue red only when > 0; My profile ▸ Career journey per mock-up 2 (Time with Karnex · Between projects · Finish your profile on the right, "Add to your story" under the journey); Reports empty state with stats + 3 steps; device tsc green, eslint 0 errors; vite build NOT run here — run `rebuild_all.bat`). Before: 11 Dec 2026, evening (UI only, no server change: **the employee area redesigned from the four approved mock-ups** — sidebar in groups My day (Home · My work) · My growth (Reports & tests · Learning) · My career (My profile · Open positions · Refer a friend) · My team · Interviewer, with live badges; new pages `my-work` · `my-reports` · `my-learning` · `my-profile` (`crm/pages/EmployeeArea.tsx`), a new Home (`EmployeeDashboard.tsx`), Open positions as a list with My applications + Refer beside it; old `my-workspace?tab=` links redirect; no top-bar tabs for an employee; tsc green on the device, vite build NOT run here — run `rebuild_all.bat`). Before: 11 Dec 2026, latest (folders restored from GitHub after a PC restart emptied them; today's fixes re-applied — **commit and push**). Before: 11 Dec 2026, later (My history: the journey card printed "Jan 2026 – Present · 1 yr · 11 months" — `EmployeeHistory.spanText` counted calendar months inclusively; it now counts whole months to the day after the last day, and the bench card shows that one length (no second `daysText`); the Experience card starts from `karnex_start` (trainee joined date when earlier) and says "(trainee) · full-time from …"). Before: 11 Dec 2026 (My AI reports lists AI interviews run from the Interview Platform under the employee's own emails — `EmployeePortal.InterviewRow.kind` += `platform`, id may be a string, report URL encodes it; server half in B-V2). Before: 10 Dec 2026, deploy (**DEPLOYED to production** — frontend 6714422 live). Before: 10 Dec 2026, later (training overview redesign — hover (or click / Tab to) a course on Bench & Deployed ▸ Training plans or My Team ▸ Training → `CourseHoverCard`: every module and file inside with status, test score and attempts, where the person is now ("Here"), due / late, given by, last active, Open / Answers; course bars have one segment per module; person avatar is a progress ring; "Needs attention" chips (waiting for a test · scoring below 50% · no activity 7+ days); sort (8 ways); People | Courses switch (`CourseView`: per course, module by module, finished · on it now (names on hover) · not reached; "See people" filters); CSV of what is shown; **Remind** button (DecisionDialog with note picks); score sparkline of the last 5 tests; skeleton while loading; re-reads every 60 s while visible. Files `training/learnerModel.ts` (types + PURE helpers, `learnerModel.test.ts`), `training/LearnerCards.tsx`, `LearnersOverview.tsx` rewritten; tsc green, eslint 0 errors; vitest and a visual render not run here (no npm network). Before: 10 Dec 2026 (**training at a glance** — `crm/components/training/LearnersOverview.tsx`: Bench & Deployed ▸ Training plans opens on **Courses & test scores** (Skill plans one click away, `?sub=`), My Team gets **People | Training · courses & tests** (`?view=`); one row a person — state chip, overall %, every course with a bar, modules / files done and where they are, overdue / due / test being prepared, average · best · last test score; tiles filter by state, search + course filter; a row opens the person on Training courses, **Test results** on their answers; tsc green; server half in B-V2). Before: 9 Dec 2026, deploy (**DEPLOYED to production**: frontend e6a6080 live, dashboard `index-BCvad0zQ.js`, all checks passed — details in B-V2 §0). Before: 9 Dec 2026, last (**Trainee joined date** on the employee Job details card — shown and counted only for a trainee (`employeeFields.isTrainee`: designation Trainee or employment type Intern; kept once recorded), the header reads "Joined as trainee · Full-time from …", tenure from `karnexStart`; Bench person page shows both dates; server half + migration 0175 in B-V2). Before: 9 Dec 2026, latest (My Workspace ▸ **My details** — `crm/components/workspace/MyDetails.tsx`: skills chips with quick add, contact (official email locked), Before Karnex and Education with add / edit / remove dialogs, a completeness ring; RMG's empty cards now say the employee adds them there. **Referral policy** — `crm/components/workspace/ReferralPolicy.tsx`: a card on Refer a friend ("Read the policy" → read-only viewer, `FilePreviewPane viewOnly` = no Download / copy / right-click), HR manages it from the same card and from Employees ▸ header "Referral policy"; server half in B-V2). Before: 9 Dec 2026, later (UI only, no server change: the Dashboard drops its old chart panels — Finance tab loses Predicted revenue · Net revenue · TDS collection · Who we bill · Cash flow · Receivables ageing · Billing by engagement type (tiles, invoice strip and "How the year unfolded" stay); the Hiring control tower and the Executive / Requirements overview role sections are no longer on any Dashboard (`CrmDashboard.tsx`, `CeoDashboard.tsx`; `HiringControlTower.tsx` / `FinanceForecastPanels.tsx` stay for the CEO Sales tab and types). Before: 9 Dec 2026 (training Office files open as a PDF — `LearningParts.OfficeAsPdf`, "Try the Office viewer instead" fallback; **Reports ▸ Candidate Billing Data** — `crm/pages/reports/CandidateBillingReport.tsx`: period month / quarter / FY / custom / all, client · resource · branch · project · Sales owner · only my deals · timesheet status · invoiced, group by, totals, Copy table / CSV / Excel; server half in B-V2). Before: 7 Dec 2026, deploy 2b ("My test results" follows Training: a role that ticks My Workspace sub-tabs one by one hid the new `tests` key — `MyWorkspace.allowedSecs` now admits `tests` when `training` is allowed; hot-patched + rebuilt on EC2, `index-CuVbKk2W.js`; push this change). Before: 7 Dec 2026, deploy 2 (**deployed**: frontend dedca04 live, dashboard `index-Brkub2Fo.js` — training tests written by themselves, My test results tab; details in B-V2 §0). Before: 7 Dec 2026, end (My Workspace gains its own **My test results** tab right after Training (`?tab=tests`, sub-tab key `tests` in Access Control) — every test the employee took, question by question; Training is the courses only). Before: 7 Dec 2026, last (training module viewer: a file without its test shows "Writing your test…" with a spinner and re-reads every 10 s — **Take the test** appears by itself, with a toast; no button to press; server writes the test at once, videos transcribed). Before: 7 Dec 2026, latest (training module viewer: no "Mark as done" — a file without an approved test shows "I've finished it — get my test" then "Test being prepared"; My Workspace ▸ Training shows the employee's own **Test results**, question by question; dist NOT rebuilt here — run `rebuild_all.bat`). Before: 7 Dec 2026, later (**deployed to production**: frontend 374b425 live on karnexgroup.com, dashboard `index-C3Q5fxB1.js`, all checks passed — details in B-V2 §0 / the 7 Dec note). Before: 7 Dec 2026 (no frontend change: the production deploy script `ops/deploy_production.sh` in B-V2 pulls this repo on the server and rebuilds `dist/` there — see B-V2 `CLAUDE.md`). Before: 6 Dec 2026, later (**Test results tab** after Training courses on Bench & Deployed ▸ person and My Team ▸ person — every test, question by question, `crm/components/training/TestResults.tsx`; dist `assets/index-DhvgwWWE.js`). Before: 6 Dec 2026 (**module test over every file**: Courses ▸ module dialog step 3 "Module test — 5 new questions from every file" (required on 2+ file modules, questions grouped "From <file>", Draft module test with AI); the learner sees a "Module test — all files" step after the last file and "being prepared" until RMG approves; dist `assets/index-mQoiHNj_.js`). Before: 5 Dec 2026, last (the "Export of services · under LUT · no GST" tag under the invoice title removed — `InvoiceHeader` + `.exportTag` CSS; dist `assets/index-Boio1H3u.js`). Before: 5 Dec 2026, latest (a zero-rated / export invoice prints an "Export of Services" box and Sub Total · GST not applicable · Total Amount Payable instead of CGST / SGST / IGST 0 % rows; no tax-in-words). Before: 5 Dec 2026, later (**$ on a dollar timesheet, working people only, State can be added**: the timesheet's Invoice Details, Payment breakdown, split editor and Raise Proforma print the project's currency (`crm/lib/sheetCurrency.ts`; round-off hidden for $); project mapping pickers list only WORKING employees (`?is_active=true`); the printed invoice drops blank GSTIN / PAN / State lines (`BuyerCard.partyTaxLines`); every State / Province picker has the + Add like City / Country). Before: 5 Dec 2026 (**project currency + team changes + self-filling PO shares**: the PO's "Employees on this PO" split the value equally by themselves until an amount is typed ("Split equally again" restores it); Assign employee / Map employee / Leave Applications / branch tab list EVERY employee (`crm/lib/employeeOptions.ts` — the old `?limit=100` hid Manjeet Singh); New / Edit project ask **Which currency does the project bill in?** (`ProjectCurrencyChooser`), rates show $ on a dollar project; Edit project gains a **Team** step (`crm/components/ProjectTeamStep.tsx`: Change employee with a reason, Remove, Add employee — each saves at once); PO cards say "Not the project's currency"; server half + migration 0174 in B-V2). Before: 4 Dec 2026, later (**₹ / $ PO, GST 0 %, one PO divided**: the PO form's Commercial Details has a **₹ Rupees / $ Dollars** choice, GST 0 % hides Supply and says no tax (LUT), and **Employees on this PO** divides the PO value between people (Split equally); the PO page shows the currency and each person's share used / left; invoices print in $ (sheet, words, LUT line) and Generate original invoice / New invoice / milestone invoice ask the **$ → ₹ rate** (`crm/components/invoice/ExchangeRateField.tsx`); Raise Proforma's PO cards say "In $", "GST 0 % · LUT" and the employee's share; Add received amount takes ₹ / $; Settings ▸ Invoice ▸ LUT number; `crm/lib/currency.ts`; server half + migration 0173 in B-V2). Before: 4 Dec 2026 (**training files open one by one**: the module viewer lists the files in order with done ✓ / open / locked (no link) and the one thing to do under the open file — Take the test / Mark as done; the next file and the next module open only after that; Courses ▸ module dialog has a test per file (+ key points for videos) and an optional module test — server half + migration 0172 in B-V2). Before: 3 Dec 2026 (**training library**: Bench & Deployed ▸ **Courses** — OneDrive card (connected? folder, Sync), courses and modules, module dialog with files, key points and the test (Draft with AI · edit · Approve) — `crm/pages/TrainingLibrary.tsx`; **Give training** + progress on the bench person page (Training courses) and My Team person page (Training); the employee's Training tab shows each course module by module, files open inside Orbit, test after each module, next opens — `crm/components/training/LearningParts.tsx`; server half + migration 0171 in B-V2). Before: 2 Dec 2026, latest (no frontend change: C-2026-00054 still "Closed" — its position was closed by hand before the deal was reactivated; server migration 0170 reopens it, see B-V2). Before: 2 Dec 2026, later (Customer Ledger shows Invoice Date · Invoice No. · Employee (+ PO) · Work month · money columns only; Reports has no Financial Reports card; a drill page opened from a month bar counts its status chips over that month only — `scopedSegments`; `dist/` `assets/index-BvKmgcan.js`). Before: 2 Dec 2026 (no frontend change: a deal reactivated to Active now reopens its position on the server — the list's "Closed" for C-2026-00054 came from the requirement; migration 0169 in B-V2). Before: 1 Dec 2026 (the payment pop-up is SIMPLE: one box "How much did HARMAN pay for INV-…?" prefilled with what is left on the received amount, one-tap amounts, and the app works out Paid in full / TDS taken off (a rest that matches 10 % / 2 % / 1 % / 5 % TDS is picked as TDS by itself) / Coming later (part payment); the old three-card view is behind "Other ways"; no server change). Before: 30 Nov 2026, latest-final (the TDS pop-up asks **What did the customer pay?** — Yes TDS · No TDS · **Part payment — rest later**: the typed amount is mapped as cash with no TDS, a table splits it into GST / value before GST from the invoice and says what stays due and what to expect next at 10 % / 2 % TDS; "Amount received" warns when the TDS would be over 20 % and offers the part payment; the invoice page shows **Value before GST and GST — received and due** and a "Paid for" column; server half + migration 0168 in B-V2). Before: 30 Nov 2026, after final (Access Control ▸ Users ▸ Manage ▸ **Employees record** offers same-name records and a "Find their Employees record" search; a bare FastAPI 404 now reads "This screen needs a newer server…" instead of "Not Found" — `crm/api.isRouteMissing`; server half in B-V2). Before: 30 Nov 2026, final (the TDS pop-up's **Amount received** accepts any amount — no "part payment" refusal — and its Section box is gone; server half in B-V2). Before: 30 Nov 2026, latest (**T&M or SOW project** — New Project asks "How is this project billed?" (T&M with timesheet / SOW without timesheet, `EditProjectWizard.BillingModelChooser`), a SOW project gets a Milestones step (quick fill: contract value split equally or by %) and no leave / billing-property steps; Edit project starts with the same choice; a SOW project's **Milestones** tab replaces Timesheet (`crm/components/ProjectMilestones.tsx`: summary band, timeline cards, add / edit / delete for Sales, **Generate invoice** for Finance — number, dates, PO cards, no Rate / Qty); the hand-raised invoice dialog has no Qty either — Description + Amount; server half + migration 0167 in B-V2). Before: 30 Nov 2026, last (the TDS pop-up's third card **Amount received · you type it** — Finance types what hit the bank, the rest is the TDS, that amount is locked as the invoice's cash in Add received amount and Map invoices; server half in B-V2). Before: 30 Nov 2026, later (**SOW / PO billing** — the PO page has a **Billing plan** card (`crm/components/invoice/BillingPlanCard.tsx`: four tiles, rows with state chips + their invoice, Edit plan with "Equal monthly invoices" / milestone % quick fill, **Raise invoice** per row); one invoice dialog `crm/components/invoice/ManualInvoiceDialog.tsx` for Invoices ▸ New invoice and a plan row — the **invoice number is typed** (checked while typed, "Use the next number" chip), lines with descriptions, dates, PO balance before / after; Pending work gains "PO billing due" (Finance lane); PURE `crm/lib/billingPlan.ts`; server half + migration 0166 in B-V2). Before: 30 Nov 2026 (**Employees ▸ Bulk upload fills missing details** — `crm/components/employee/EmployeeBulkUpload.tsx`: download (missing-details sheet · every employee · blank sheet) → drop the filled .xlsx → "Fill only the missing details" / "Also update details that differ" → **Check the file** (dry run: will be updated with the fields · added · kept · problems) → Save; server half in B-V2). Before: 28 Nov 2026 (**My history = the career journey** — one timeline of Karnex projects, the person's own entries and bench gaps by year, profile-strength ring + checklist, skills, "how your bench is counted"; `crm/components/workspace/CareerJourney.tsx`; `BenchParts.standingOf` — a project the person recorded ends the bench everywhere (server half in B-V2)). Before: 27 Nov 2026, night (**the employee portal, round 2 + the Customer Ledger** — Open positions: no "ask TA" line, and **Read the job description** shows the JD file RMG / the customer attached, inline; **Refer a friend** is its own page (no workspace strip) and the referrals show on the Employees record / Bench ▸ History; the **Employee Dashboard** redesigned (hero with a "where you stand" card — week log · resume · tasks rings, streak — tiles, next steps, team snapshot); **My team** page for a reporting manager (`crm/pages/MyTeam.tsx`, sidebar entry on `/api/me.manages_people`); Reports ▸ **Customer Ledger** is its own card again — one line per invoice by invoice date with a CA's filters (`crm/pages/reports/CustomerLedgerReport.tsx`); server half in B-V2). Before: 27 Nov 2026, evening (**the employee portal round** — every employee-only login gets ONE fixed sidebar (Dashboard · Open positions · My Workspace · Refer a friend, + My Interviews / Interview Calendar for an Interviewer; `nav.EMPLOYEE_NAV`); Open positions cards and the JD dialog show location · work mode · band · openings with a location filter, and an imported / empty JD reads "being written" instead of "Imported from Zoho …"; My Workspace ▸ **My history** = the person's own projects / jobs / education / certificates (add · edit · remove) beside the Karnex timeline, and ▸ **Refer a friend**; the same entries show on Bench & Deployed ▸ History and the Employees record ▸ Project History where Admin / CEO correct or remove them; Access Control ▸ Users ▸ Manage gains an **Employees record** card (link / create / unlink — fixes "Your login is not linked"); `crm/components/workspace/EmployeeHistory.tsx`; server half + migration 0165 in B-V2). Before: 27 Nov 2026, later (no frontend change: the backend's `.env` loader now accepts quoted values — see B-V2). Before: 27 Nov 2026 (no frontend change: a converted Proforma no longer carries its PI number and the Assign TAs / HM load card counts only active positions — server only, migration 0164, see B-V2). Before: 26 Nov 2026, latest (a failed sign-in answers 401 / 400 / 403 / 409 now — `core.js::apiFetch` does not sign out or reload on a 401 from `/auth/login` / `/auth/register`, so the message stays; `app.js?v=61`; server half in B-V2). Before: 26 Nov 2026, last (the candidate never sees how many questions the interview has: the question strip shows only the questions asked so far, every "Question N of M" became "Question N", the rules page and skill picker name the kinds without counts, live voice is not told the total; `app.js?v=60`; no server change). Before: 26 Nov 2026, Employees round (the list opens on **Working**; the deployment dropdown lists Management / Internal staff / every bench group and **On the bench** leaves them out, with a "looks like management — Review & move" banner, tick-and-move and a Groups button; the employee page: richer header (based at / works at, tenure, deployment), Job details with **Based location** + Work location and no Profile type, Experience Details gone, compact empty states, and an HR-only **Joining Documents** tab — `crm/components/employee/JoiningDocuments.tsx`; server half + migration 0163 in B-V2). Before: 26 Nov 2026, after the bug-fix round (Invoices ▸ Pending work redesigned — Sales / GM / Finance lanes, a progress rail per row, waiting chips with counts, More filters + removable filter chips, Group by customer / project / employee / month, rows per page; **Projects ▸ Invoices tab removed** — the sidebar's Invoices page is the one place, `?hub=invoices` goes there). Before: 26 Nov 2026, bug-fix round (an invoice number exists once: the Generate original invoice and Request a change dialogs check the number while it is typed — "already present in the tool — <invoice> · Open it", Generate / Send disabled — `crm/components/invoice/InvoiceNumberCheck.tsx`; the security / billing fixes are server-side, B-V2). Before: 26 Nov 2026, very last (**Invoices ▸ Pending work** tab, right after All — every timesheet and Proforma not yet a tax invoice, by step, with filters; `crm/components/invoice/PendingWorkPanel.tsx`; server half in B-V2). Before: 26 Nov 2026, latest (an employee-only login: top-bar **Reports = "My AI reports"** (own interviews only, `pages/MyAiReports.tsx`), every other platform page closed; its **Dashboard is about the person** — `crm/pages/dashboard/EmployeeDashboard.tsx`; `lib/employeeLogin.ts`; server half in B-V2). Before: 26 Nov 2026, later (an employee-only login (Employee + Interviewer) gets **Open positions** on every Opportunities route — role + JD + Apply, no customer / budget / commercials; `crm/employeeRoutes.tsx`, `crm/pages/EmployeeOpportunities.tsx`; server half in B-V2). Before: 25 Nov 2026, night (no frontend change: other PCs on the LAN were blocked by Windows Firewall; B-V2 `start_app.bat` now opens port 2020 through `scripts/lan_access.ps1` — see B-V2 `CLAUDE.md`). Before: 25 Nov 2026, evening (the F-V2 `frontend/` folder was deleted on the machine at 16:32 on 25 Nov and restored (admin-dashboard src from a same-day working copy, the rest from git `d53fa6b`); phone-interview runtime rewritten (`js/phone_mode.js`, `app.js?v=59`), stray rules markup removed again, `dist/` rebuilt — see the dated note). Before: 26 Nov 2026 (**My Workspace = the employee's dashboard** — Home · Open positions (name + JD, Apply with the Karnex resume) · My applications · AI interviews (own reports) · Training, beside Daily activity · Tasks · Resume · History; `crm/components/workspace/EmployeePortal.tsx`; server half in B-V2). Before: 25 Nov 2026, very last (Access Control ▸ Users: **Permissions from** is a multi-pick — tick several custom roles, e.g. Employee + Interviewer, `crm/components/access/RolesPickerCell.tsx`; saves through `POST /api/users/{id}/roles`; no server change). Before: 25 Nov 2026, last (Access Control lists **RMG Desk · Careers Applications · E-invoices · Received Amount · Received TDS · Expenses** as tabs and the sidebar follows a configured role's tick; sub-tabs for Dashboard · Bench · My Workspace · Customers ▸ Received TDS · Candidates ▸ Interview readiness; the Admin Finance tab loses its three dials; server half + migration 0161 in B-V2). Before: 25 Nov 2026, latest (Reports: the **Customer Ledger** card is gone — it is the second view of the **Revenue / Customer Ledger** card (`?sub=ledger`; an old `?tab=customer_ledger` link still opens it); the Revenue page lost every chart and dial — tiles, alerts, Invoice tracker and the tables only; UI only). Before: 25 Nov 2026, later (**Bench & Deployed ▸ Insights** — bench cost a day, 30+ days, roll-offs matched to positions, skill gap, Share resume; **Bench ▸ Training** tab + plan page `training/:id` — skills, tasks, AI practice / re-interview scheduled from the plan, before → after, positions to place; bench person page **AI interview · Start training · Share resume**; Interview readiness **Start training**; Talent Pool **Ready to place · Keep up to date · Duplicates** + "Email N about new roles"; Dashboard **Bench today** card; server half + migration 0160 in B-V2). Before: 25 Nov 2026 (**phone interviews per template**: Template ▸ "Devices the candidate may use" switch (`components/interview-template/DeviceSettings.tsx`); the candidate page switches to a phone layout and phone anti-cheating (`js/phone_mode.js`, `app.js?v=59`); Integrity row chip "On a phone"; sidebar / pages say **RMG Desk** instead of Screening Desk; stray duplicate rules markup removed from `index.html`). Before: 24 Nov 2026, latest-last (**Edit project ▸ Project Start Date** replaces the last-working-day step: the current start, a new date with "1 / 3 / 6 months earlier", who moves, the server's preview of the Draft timesheets it opens, Update start date — `crm/components/ProjectStartDate.tsx`; server half in B-V2). Before: 24 Nov 2026, after closing (**Edit project ▸ Project Dates** — the first step of the Edit wizard shows the last working day with **Change last working day** / **Set last working day**; `ProjectClosure.ProjectDatesBody`). Before: 24 Nov 2026, closing ("Tax Invoice (PDF)" / Download PDF save `<Employee>_<number>.pdf` like the Word file — `fileStem` reads the server's `file_stem`; Customers ▸ customer ▸ **Received Amount by branch** — branch cards + receipts grouped by branch, a card narrows the list, `crm/pages/receipts/BranchSummary.tsx`). Before: 24 Nov 2026, final (project page **Change last working day** beside Edit project — a later day brings the team back and opens Draft timesheets; invoice page **Correct amounts** / **Undo correction** for Admin / CEO — `crm/components/invoice/CorrectAmounts.tsx`; server half + migration 0159 in B-V2). Before: 24 Nov 2026, latest (Talent Pool **Cards | List** switch — a comfortable table view of the same people, a row opens the full card; UI only). Before: 24 Nov 2026, last (Revenue page ▸ **Invoice tracker** — Finance's sheet columns, one row per tax invoice, customer groups + totals, Received / Not Received chips, search, Download Excel; `crm/pages/reports/InvoiceTrackerPanel.tsx`; server half in B-V2). Before: 24 Nov 2026, later (Talent Pool search like a job board — "Added in" chips with counts, experience / current CTC / expected CTC ranges, notice, "only people with a mobile", Newest added; cards show mobile (call · copy), notice / LWD and when added; **Skill groups** on the Groups tab; every reject dialog asks the candidate's skillset (`crm/components/RejectSkills.tsx`); **Suggested Candidates** for RMG / GM with interview-with-us chips and four new filters; **Candidates ▸ Interview readiness** tab — `crm/pages/candidates/InterviewReadiness.tsx`; server half in B-V2). Before: 24 Nov 2026 (Bench & Deployed: **Groups** tab, "Move to group" / "Change group" on every card and person page, tick several and move, a purple "look like management or internal staff — Review & move" banner, Groups manager; Talent Pool: **Groups** mode with a compare table against the group's position, "Add to group", "+ Skill", "Check fit & apply" and bulk "Apply N to a position…" for TA **and RMG / GM**; server half + migration 0158 in B-V2). Before: 23 Nov 2026 (sidebar **Bench & Deployed** for RMG / GM / CEO — Bench | Deployed tabs, person page with Overview · History · Tasks · Daily activity · Resume; **My Workspace** for every employee login — daily log, tasks, resume, history; one resume editor with a live preview in the company format and Word / PDF downloads; server half + migration 0157 in B-V2). Before: 21 Nov 2026 (Finance tab: "N invoices in FY … · Paid · Partially paid · Unpaid" strip tied to the Invoices tabs, naming the invoices of the period before; Partially paid tab hint says cash only; server half in B-V2). Before: 20 Nov 2026, end (Move to another branch works on a receipt already mapped to invoices — the dialog says the invoices stay mapped and keep their branch; server half in B-V2). Before: 20 Nov 2026, latest (Employees list: "Employment Type" column + filter; New Employee asks Full-Time · Part-Time · Contract / Consultant · Intern). Before: 20 Nov 2026, closing (Invoices list: tick invoices of one customer / press **Map** on a row / "Map money to these N" on a customer group → `MapMoneyDialog` puts cash from Received Amount and TDS from Received TDS on them in one step; the CEO money board reads **Received (Ex. Tax) · Due (Ex. Tax)** beside Revenue (Ex. Tax); server half in B-V2). Before: 20 Nov 2026, latest-final (Admin / CEO delete an employee in one step from the Employees list; the delete dialog says what goes with them; server half in B-V2). Before: 20 Nov 2026, after final (Invoices opens on an **All** tab with a Stage filter + every other filter; **Invoices** in the sidebar right under Projects; `stage` takes a CSV; no migration, restart). Before: 20 Nov 2026, final (Map invoices: searching any invoice number shows it even when it is billed to another branch or customer, with why and a Move receipt & tick / Map anyway button; server half in B-V2). Before: 20 Nov 2026, very last (CEO Finance tab: the cash view shows **Paid this period's invoices · Paid earlier invoices · Still on account** with a line tying it to the work-month Received; Total Due says "₹x received, not mapped · really owed ≈ ₹y" and how much TDS is expected; the cash ÷ billed ratio is gone; the CEO dashboard, drill pages, Revenue report and Financial Reports re-read every minute and at once after a change — `crm/lib/useDataChanged.ts`). Before: 20 Nov 2026, last (invoice step 4 is **Admin / CEO approval** — payment + TDS checklist, Approve &
close / Undo; Dashboard tab **Invoice approvals** for Admin / CEO with a ready-count badge; server half + migration 0156
in B-V2). Before: 20 Nov 2026, latest (**Received TDS** page + customer tab; "Invoices settled" column gone from
Received Amount; the invoice's Record payment / Record TDS replaced by links; amount per invoice on Add received amount;
"Settle small balances…" on the Partially paid tab; server half + migration 0155 in B-V2). Before: 20 Nov 2026, later (Reports ▸ **Customer Ledger** for Finance / Admin / CEO with
Financial year · Month · Custom dates · All time; **Settle in full** on a partly paid invoice; "Part of this amount pays an
earlier financial year" on Add / Edit received amount; server half + migration 0154 in B-V2). Before: 20 Nov 2026 (TDS chip pop-up: **Undo "received"** with a reason; Admin unmaps / deletes an invoice with received TDS in one step, the dialogs say so; server half in B-V2). Before: 18 Nov 2026, latest (an AI L1 reads **In Review** on every screen until RMG / GM Select / Reject /
Hold — `crm/lib/aiDecision.ts`; the Integrity tab's "What happened" lists each warning, the one that ended the
interview, why it happened and what to tell the candidate (Copy message); closing / reloading the interview page no
longer submits it; `app.js?v=58`; server half in B-V2). Before: 18 Nov 2026, very last (a live interview closed when a TA joined from the same browser: the
interview tab and the dashboard shared one set of localStorage auth keys — an interview link now keeps its own
session in sessionStorage (`kxInvite.*`, `auth/session.js`); the Rules page redesigned (`rules-v4`); `app.js?v=57`).
Earlier the same evening: (candidate interview screen: the two-column layout — question + AI stage left,
camera · status · Skip / Send right — on EVERY laptop / PC from 641 px wide, sizes follow the window (camera up to
64 % of the height, question type scales, tiers for narrow / short / very short / big screens); `app.js?v=56`).
Earlier 18 Nov: (Send Response / Skip Question were off-screen on 761–1200 px wide or short windows — the camera now
shrinks instead of the buttons; `app.js?v=55`). Earlier 18 Nov: (no frontend
change — the AI Costs "password authentication failed" error was the
backend building its database URL without encoding the password; fixed in B-V2, restart the backend). Before:
13 Nov 2026 (anti-cheating checks per template on the candidate page — headphone beep test,
lighting, gesture check, eye calibration, room scan, random gesture prompts, headphone / light / reading monitors —
and the Integrity lobby, real-time silent watch and Terminate; `app.js?v=54`; server half in B-V2). Before: 12 Nov 2026, later ("How the year unfolded" no longer fakes Inc Tax = Ex. Tax and zeros when the
backend is older than 6 Nov — it shows only billed / collected / predicted and an amber "update the server" notice).
Before: 12 Nov 2026 (Edit applicant's name / email / phone now update the candidate everywhere — the
dialog says so; an upload for a known candidate toasts the name on record; server half in B-V2). Before: 8 Nov 2026,
last (gross margin / people cost hidden while `track_people_cost` is false — Finance tile
"Ready to bill", dial "Overdue share"; same on the Customer tab and the Revenue report). Before: 8 Nov 2026, later (Finance tab PO cover says "team bills ₹x / month"; the Revenue report's Coming up panel names the basis; server: cost stops at today, cover by the deployed team — B-V2). Before: 8 Nov 2026 (Customer, Sales, People and the Billing Tracker open with the Finance tab's story chart — `StoryChart`, one gradient per tab; the Finance tab's "Cash received month" view uses it too). Before: 7 Nov 2026 ("How the year unfolded" is the interactive `MoneyStoryChart` — gradient columns,
Predicted as a dashed line, forecast band, month spotlight, month strip; a month click opens the Billed page carrying
the ticks; the Billed page redesigned: money board, the same chart, column chooser). Before: 6 Nov 2026, later ("How the year unfolded" speaks the CEO's ten money words with Show presets;
Finance tiles Revenue (Ex. Tax) · Received (Bank + TDS) · Total Due; no fake "vs last FY"). Earlier 6 Nov: (careers form reads CTC in lakhs — "10 L", "10.5", "10,00,000" — with a live hint;
new **Careers Applications** tab for TA / RMG / GM). Before: 5 Nov 2026, last (the unmapped-money panel shows to Finance only, not Admin / CEO; Margin · Expenses ·
Net revenue removed from "How the year unfolded"). Before that: (CEO Finance tab: "In Received Amount, not mapped yet" panel, "Counted by: Work
month / Cash received month" switch and a "Collected changed after the month closed" note on "How the year unfolded";
careers post lists every switched-on position; HM candidate card off; move a receipt's branch). Later 5 Nov: "What
happened" diagnosis panel on the Integrity row; TA's "Applied by = me" keeps self-applied careers candidates. Earlier
5 Nov: month bars on drill pages narrow the table to that month; Release date / Extension on the
green project band; workload hover card + suggested pick in Assign TAs / HM; careers channel on Applied Candidates +
channel analysis; "Build Karnex JD" + PDF / Word download. Run late on 5 Nov (shell back): `tsc` green, vitest 392 —
only the two known failures (`brand.test`, `opportunitySchema` "Remote").
Earlier: 4 Nov 2026, later (Received excl. GST beside billed, Predicted every month, bank / TDS tiles +
filters on the Finance drill pages, release date on the Project Team tab + Project Employees list + team release).
Earlier the same day: release / extension panel, Expenses page, predicted revenue · net revenue · TDS on the
Finance tab, Internal / External candidate, Reopen & resume, clean careers cities. **State:** `tsc` green;
vitest green on the touched files; nothing committed since `f807e80`.

**Project:** **Karnex Orbit**, Karnex's AI interview platform plus the staffing CRM/ERP. This repo is its two front-ends.

**Stack:**
- **Admin dashboard:** `/admin`, React 18 + Vite 5 + TypeScript + Tailwind 3 + recharts. It has its own query-param
  router (`?view=` / `?p=`).
- **Candidate interview runtime:** `/`, vanilla ES modules in `frontend/js`, cache-busted by `app.js?v=N` (now 59).
  MediaPipe is self-hosted under `frontend/vendor`.
- The backend is FastAPI on the same origin (see B-V2).

**Front-end decisions that hold:**
- Shared atoms live in `crm/components/controlTower.tsx` (Tile, Panel, FilteredBars, Speedometer). CEO charts are
  grouped bars with series and row ticks; nothing is stacked.
- Dialogs use `crm/components/dialogKit.tsx`; wizards use `crm/components/wizard/`.
- Every lazy import uses `lazyRetry`.
- History: always `pushAppHistory`; never a bare `pushState` or a `replaceState(null)`.
- Never `${inputCls} w-N`; use `CONTROL` or `!w-N`.
- Customer pickers are active-only (`useActiveCustomers`).
- The public careers page (`frontend/careers.html` + `js/careers.js`) is vanilla, builds every node with
  `textContent`, and never names a customer.
- A search never reads "nothing" while the server holds a match: Invoices jumps to the tab that has it
  (`tabsWithMatches`); Received Amount shows the invoice the term names (`InvoiceSearchHits`).
- The UI never guesses permissions: it follows `/api/me` and the server's `meta.can_*`.
- A clickable row that hosts a dialog checks `isOwnDomClick`. A clickable list passes `rowHref`.
- Record Payment's Received Amount link is optional (default "Don't link"); every payment can be reversed from the
  invoice's Payment History (`crm/components/invoice/PaymentLink.tsx`). The dialog is
  `crm/components/invoice/RecordPaymentDialog.tsx`; each credit on account opens its own Map invoices in place.
- Finance filters have a Branch: `ScopeFilterBar` takes `branchId` / `onBranch` (projects follow the branch); the
  Customer ledger and Who owes us pick a branch per customer.
- Internal / External: `crm/lib/internalCandidate.tsx` (`isCompanyEmail`, `effectiveType`, `CandidateTypeChip`)
  is the one client rule; the server decides.
- Every dashboard chart is clickable: a new `FilteredBars` passes `barLink` (a CRM path) or `onBarClick` (an in-place
  filter).

- Anti-cheating checks live in `js/proctoring_logic.js` (PURE, node-tested) + `proctoring_checks.js` (screens) +
  `interview_proctoring.js` (during the interview); every candidate overlay builds nodes with `textContent` and
  draws icons as SVG, never emoji (a missing-glyph box on PCs without an emoji font).

**Remaining (front-end):**
- Commit; add `.gitattributes`.
- Add `/apply` and `/book` to `vite.config.ts` and `vercel-build.mjs`.
- P1 hours-cap parity.
- Retire the old `crm/taxInvoice/` generator.
- §9 access backlog: pages gated by role only.
- Swallowed catches that blank dropdowns.
- Clickable charts are still missing on the Revenue report, Financial Reports and the HR (interview) dashboard.
- No CI; contrast check not wired.
- Candidate runtime item still open in §10: #5, the pre-login device-id mismatch.

---

Working notes for AI assistants. **Rewritten 18 Aug 2026**, **re-verified 20 Aug 2026** from a full
mechanical scan of both repos (route extraction, per-page API-call inventory, gate-hook census,
token-layer diff, prefix three-way diff, typecheck run). Numbers below were measured.

Companion file: `F:\AI-Interview-Model-B-V2\CLAUDE.md` (backend, FastAPI).

> **Corrections to the previous edition** — `MANAGEABLE_TABS` has **28** entries, not 24. The design
> tokens moved to **v4 royal blue** (`--brand-600 #2563eb`); the old "indigo `#4f46e5`" note and both
> `DESIGN-DECISIONS.md` and `DEPTH_SYSTEM.md` are behind. `frontend/admin/` is no longer a committed
> build. `HUB_COVERED` is 4 entries, not 6.
>
> **Changes since, verified 20 Aug 2026** — `SessionKeeper.tsx` **is now committed**, so a fresh clone
> compiles (old §9-20 closed ✅). `Requirements.tsx` is **3,513** lines, `Opportunities.tsx` **1,800**,
> total **78,898**. `tsc --noEmit` is **still green**. The 39 CRM routes, 17 sidebar entries, 28
> `MANAGEABLE_TABS` keys, 4-entry `HUB_COVERED` and the route-ordering invariant all re-checked and
> unchanged. **The §10 highest-value fix #2 (dead scheduled-wait retry) has been fixed** — see §10.

---

## 1. Two front-ends in one repo

| App | Path | Served at | Stack |
| --- | --- | --- | --- |
| **Admin dashboard** — HR reporting + the whole Karnex CRM | `frontend/admin-dashboard/` | `/admin/` | React 18 + Vite 5 + TS 5 + Tailwind 3 — **78,898 lines / 200 files** (133 tsx + 60 ts + 7 css) |
| **Candidate/HR runtime** — the live interview | `frontend/index.html` + `frontend/js/` | `/` | vanilla ES modules — **27 JS files / 10,200 lines** + a 7,875-line HTML file |

Both call the backend over **relative paths on the same origin**. There is no configurable API base URL
in app code — origin resolution happens in the Vite proxy (dev) or Vercel rewrites (prod). Both share
the same `localStorage` auth keys: `authUser`, `authToken`, `authTokenExpiryIst`.

**Working tree, 20 Aug 2026:** branch `wip/profiles-users-admin`, head **`f807e80`**
("Improve opportunity costing UI, requirements, session keep-alive, and CRM polish").
Nothing merged to `main`.

⚠️ **`git status` reports ~90 modified paths but only 7 have real changes.** The rest is pure CRLF
line-ending churn — `git diff --numstat` shows identical add/delete counts for whole files.
**Always review this repo with `git diff --ignore-all-space`.** A `.gitattributes` with
`* text=auto` would end this permanently; the backend repo has the same problem, worse (170 vs 6).

### In-flight work (uncommitted, 20 Aug 2026) — 7 files, +415/−54

(The 7th is the regenerated `admin-dashboard/dist/index.html`, which is build output — see §9-21.)

| File | What it adds |
| --- | --- |
| `crm/pages/Opportunities.tsx` (+217) | The Suggested Candidates **"Email selected"** flow — multi-select, search/filter, a no-email pre-count, and `POST /api/opportunities/{id}/email-candidates`. Uses `realEmail()` from `crm/lib/candidateEmail.ts` so `@import.karnex.in` placeholders are never mailed. |
| `crm/pages/CrmDashboard.tsx` (+76) | The **TA tracking** widget over the new `GET /api/dashboards/ta-tracking`. |
| `crm/pages/Requirements.tsx` (+89) · `ScheduleAiInterviewModal.tsx` | Surface the backend's new specific "no interview template" 400 instead of a generic failure. |
| `frontend/js/app.js` (+14) · `frontend/index.html` (+64) | Candidate-runtime: the scheduled-wait countdown and startup status now also write `#inviteWelcomeSubtitle`, the hero the candidate actually sees — **and `startInviteCountdown`'s `onDone` was changed from `() => { proceedWithInviteLogin(); }` to `() => proceedWithInviteLogin()`, which fixes §10 highest-value fix #2** (the retry was unreachable because the arrow returned `undefined`). |

**Added 20 Aug 2026 (same working tree)** — the editable candidate email and tab deep-linking:

| File | What it adds |
| --- | --- |
| `crm/pages/Opportunities.tsx` | The per-row **Email** button was a raw `mailto:` link — it handed the recruiter off to whatever the OS had registered (nothing, on the reporting machine) and left no outbox record. It now opens the **same composer as "Email selected"**, scoped to one candidate via `emailTargets` (deliberately *not* the checkbox `selected` set, so a row send can't disturb a bulk selection in progress). Both paths prefill from `GET /api/opportunities/{id}/candidate-email-template`, offer clickable `{{placeholder}}` chips, and preview against the first recipient. The modal opens only **after** the template resolves — opening first and filling in later silently overwrites anything typed in the gap. Bulk sends list every recipient by name (selections survive a filter change, so the count alone is not checkable) and untick who was mailed on success. |
| `crm/pages/Profiles.tsx` | `ProfileDetailPage` gains **`?tab=` deep linking** — `initialProfileTab()` on mount, a `popstate` listener for in-place navigation, `selectTab()` writing back with **`replaceState`** (five tab clicks should not cost five Backs). `PROFILE_TAB_LABELS` is now the single source for both the `<Tabs>` bar and the deep-link allow-list. `load()` also names the profile and distinguishes a 404 from a 500, and clears `detail` on id change so 42 → 99 doesn't render 42's header while 99 loads. |
| `crm/CrmApp.tsx` | `openNotification` forwards **only** `tab`, and truncates the decoded `p` at any `?`/`#` — otherwise a `p` value could smuggle its own query suffix through `crmUrl` and set arbitrary sibling params (`view`, `cid`, `iid`). `decodeURIComponent` is now guarded: a malformed `%` in a stored link used to throw `URIError` inside an async handler, so the click did nothing and the failure was invisible. |
| `crm/router.tsx` | `tab` added to `CRM_FILTER_KEYS`, so it is cleared on every navigation for the same reason the list filters are — it means nothing to the next page. |

Also 20 Aug: `Requirements.tsx` hides the four reference cards (Requirement Details · Budget by
Experience · Skills · Job Description) **on the Applicants tab only** (user decision — that tab is a
candidate list; the other tabs keep them because Resumes needs the JD at hand). The matching backend
change (B-V2 §1) makes every uploaded/applied resume create a Sourcing profile, so the Applicants tab
now shows everyone, not just candidates with a scheduled AI interview.

**The preview in the composer mirrors the server renderer exactly** (one pass, all five tokens,
case- and space-insensitive, unknown tokens left intact). A preview that substitutes a *subset* of
what the server does is worse than none: the recruiter "fixes" a token that was working.

Its backend half is the uncommitted files in `B-V2` (§1 there). The **email path now has 28 tests**
on this repo's server side; the CRM UI and the two dashboards still have none, and the new endpoints
bypass Access Templates — see the B-V2 note before committing.

---

**September 2026 (uncommitted, see B-V2 `CLAUDE.md` dated notes for the server halves):** Settings ▸ Invoice /
Backup / Support Tickets tabs (`crm/pages/CrmSettings.tsx` reads `?tab=`; `pages/settings/BackupTab.tsx`);
`components/support/SupportWidget.tsx` mounted in `App.tsx`; `crm/pages/SupportTickets.tsx` (routes `support-tickets`,
`support-tickets/:id`, no sidebar entry); `crm/components/CustomerGroupedList.tsx` (`CustomerGroupedList`, `ViewToggle`,
`useGroupView` → `localStorage["crm.hub.view"]`) used by Projects · Project Employees · Timesheets · Invoices · Customer
Received Amount; Employees list "Emp ID" column + Profile Workflow `employee_ref`; Profiles/Candidates/Applied
Candidates TA + date + customer filters (`load` deps must list every filter field — a missed dep left the date filter
inert); Timesheets "Apply half-day leave", `lopCoverByRow`, `comp_off_covers_lop` mirror; `CustomerFormModal`
"Loss of Pay in the same month" checkbox; invoice tagline removed from `components/invoice/InvoiceHeader.tsx`.
**14 Sep 2026 — interview times:** the Applied Candidates "Schedule AI L1 Interview" dialog (`Requirements.tsx`,
`scheduleWhen`) now sends `scheduled_at` (datetime-local, IST wall clock, `"T"`→`" "`) — it used to send nothing and
the server stamped the click time. `ScheduleAiInterviewModal` and the manual-round `f2fWhen` inputs already send the
typed wall clock; never `toISOString()` a datetime-local value on these paths (the interview-rounds form in
`Profiles.tsx:3655` does, deliberately — the server converts it back with `ist_naive`).

**16 Sep 2026 — candidate runtime voice + answer capture (see B-V2 `CLAUDE.md` for the server half):** new
`js/question_voice.js` (`speakQuestion(text, {onStart, onStatus})` — server stream → server blob → browser
`speechSynthesis` en-IN; resolves when speech ENDS; `cancelQuestionVoice()`), new `js/speech_transcribe.js` (the one
`/candidate/transcribe` client; throws `TranscribeUnavailableError` on 5xx so callers can tell "service down" from
"silence"), `#candidateVoiceNotice` under the question shows any fallback. `interview_auto_advance.js`: browser
`SpeechRecognition` (en-IN) starts whenever Silero fails to load. `candidate.js`: auto-skip refused while recorded audio
exists and transcription is down; capture snapshot read before `stopAutoAdvanceTurn()`; pre-POST section of
`submitCandidateAnswer` guarded so `_answerSubmitInFlight` cannot wedge; 409 body no longer read twice.
`index.html` `app.js?v=26`.
**16 Sep 2026 (later) — pre-interview polish:** `#screenInviteNotYet` + `showInviteNotYetScreen()` (app.js; countdown, auto re-lookup); `resume` banner in `proceedWithInviteLogin`; `device_test.js` guided mic script (`MIC_STEPS`) + 5 s chime (`_playSpeakerTone`); `js/recording_badge.js` → `#recordingBadge`; Rules/Device Check full-page override CSS block "Pre-interview screens v2" placed AFTER the original rules (order matters — same specificity). `app.js?v=27`.
**16 Sep 2026 (evening) — one-click Send/Skip + resume clock:** `candidate.js` `_pressInFlight` entry lock + `_releasePress()`, `turn` form field on `/answer`, `speech_blocked` 409 → `_startAutoAdvanceForTurn(isWarmup, {autoSkip:false})`; `interview_auto_advance.js` `_autoSkipOffForTurn`; `state.interviewClockSynced` gates the countdown until `time_remaining_sec` arrives. `app.js?v=28`.

**18 Sep 2026 — CEO Revenue report (Reports ▸ Revenue, Admin/CEO only):** `crm/pages/reports/RevenueReport.tsx`
renders `GET /api/reports/revenue?month=YYYY-MM` (all maths server-side; see B-V2 `CLAUDE.md` for the definitions).
Month picker (`<input type="month">` + ‹ ›, `max` = current month, `?month=` honoured on load), four `Kpi` cards with
`Delta` MoM/YoY chips (`text-success` / `text-danger`), recharts `ComposedChart` (bar billed + line collected, palette
from `design-system/tokens`), customer table (share bars, `CrmLink` to `customers/:id`, amber concentration banner
≥ 50 %), ageing table ("90+ days" in danger) + "Who owes us most", Coming up (PO cover < 2 months in danger) /
Efficiency / Leakage panels. `CrmReports.tsx`: `REVENUE_TAB` appended only when `useHasRole()` (Admin/CEO — not
template-widenable), `initialTab()` reads `?tab=` (the dashboard tile links `reports?tab=revenue`), `HOSTED_TABS`
(`financial`, `revenue`) bypass the shared DataTable fetch / CSV export, and a deep link to a tab the user cannot see
resolves to Opportunities (`requestedTab` → `tab`). No new route, nav entry or `MANAGEABLE_TABS` key.
**v2 (same day):** `AlertsStrip` (server `alerts[]`, bad/warn) sits above the KPIs; `TargetsModal` writes
`PUT /api/reports/revenue/targets` three times (this month's override · default monthly · FY) and refetches; target + FY
panels use `Attainment` bars (≥100 green, ≥80 amber, else red); `Gross margin` table (amber note when
`heads_without_ctc`), `Forecast` table (PO cover Yes/No, roll-off names in the cell title), DSO / days-to-pay tiles at
the top of Ageing, `Billing by dimension` (`DimTable` × 3), and the "Excel pack" button streams
`/api/reports/revenue/export.xlsx` through `authFetch` (same blob pattern as BackupTab). `?month=YYYY-MM` deep link is
honoured (the month-close email uses it). Building on the Linux mount: Tailwind's scan hits EMFILE — copy
`src/`, `index.html`, `package.json`, `vite.config.ts`, `tsconfig*.json`, `tailwind.config.cjs`, `postcss.config.cjs`,
`public/` to `/tmp`, symlink `node_modules`, then `vite build --outDir` with the `/tmp/rl` native binaries (§7).

**21 Sep 2026 — positions (headcount) + RMG approval (server half in B-V2 `CLAUDE.md`):**
`crm/pages/Opportunities.tsx` gains a **Positions** column — `PositionsCell` renders "open / total" from
the list endpoint's `positions_open` / `positions_total` (green when nothing is left to source, an amber
"Change" badge when `positions_change_pending`), "—" when the opportunity has no requirement yet.
Deliberately **not sortable**: the value is derived per page. `crm/components/PositionsPanel.tsx` is the
ONE panel, mounted **twice**: under the overview strip on the requirement page (`Requirements.tsx`) and
above the tab strip on the **opportunity detail page** (`Opportunities.tsx`, gated on
`opp.requirement_id`). ⚠️ The opportunity mount is not a convenience — **a Sales login has no route to
the requirement page at all** (the Requirements sub-tab was removed Aug 2026 and `visibleOpportunitySubTabs`
gives Sales only pipeline / sow / applicants), so without it Sales cannot request a change. It shows:
open / filled / total,
"Change positions" for Sales / Sales Head / Admin, an amber pending banner carrying Approve + Reject
(RMG / Admin) and Withdraw (the requester), and a collapsible decision history. The panel **never guesses
from roles** — `GET /api/requirements/{id}/position-requests` returns `can_request` / `can_approve` /
`is_requester` / `min_positions` / `change_blocked` in `meta` and the UI renders that. `PositionChangeModal`
(± stepper clamped to the joined floor, reason ≥ 10 chars) and `PositionDecisionModal` (note required on
reject) POST to the request / approve / reject / cancel endpoints. `PendingPositionChangesPanel` stays in `Requirements.tsx` (list-page only) above
RMG's Engineering Review Queue and links each waiting change to its requirement (deciding happens there —
one place, not two). A failed load renders the reason, never an empty space. ⚠️ The panel's copy says
**opportunity, never "requirement"** — Sales has no Requirements page, so the internal noun must not
leak; the server enforces the same rule (`test_no_user_facing_message_says_requirement`). Positions are
also scoped like the opportunity, not like the requirement: every Sales user opens every deal, so a
colleague's opportunity no longer answers "Requirement not found" (that was the first bug report).
An approved change also writes back to the opportunity, so **Time & Material Details ▸ Positions (Count)
no longer disagrees with the panel** — `onChanged={reloadOpp}` re-fetches `/api/opportunities/{id}`, so
the card updates without a page reload (server half + the RFI-scaling rule: B-V2 `CLAUDE.md`).

**21 Sep 2026 — Revenue report v3 (Reports ▸ Revenue; server half in B-V2 `CLAUDE.md`):**
`crm/pages/reports/RevenueReport.tsx` gains `PeriodSwitcher` (Month · Quarter · Financial year, a
segmented control — not three tabs, because every panel reads the same payload) and `FilterBar`
(customer → project; the project list is scoped to the chosen customer and `pickCustomer` drops a
project belonging to someone else, so the pair can never describe an empty intersection). **The month
input is the ANCHOR at every zoom** (`aria-label` becomes "Anchor month"), ‹ › step by `meta.months`
(1/3/12) so "previous" is always the previous period of the same kind, and "next" is disabled by
comparing today against `period_start`/`period_end` rather than by a month string. `query` is one
memo shared by the fetch AND the Excel pack, so a filtered view can never export unfiltered; the
download is named from `period_key`. Two new panels — **Revenue by project** (billed · share · change ·
heads · cost · margin, linking to `projects/:id` and `customers/:id`) and **Revenue by employee**
(traceable billing · avg per billing head · deployed-with-no-billing count and their cost; a "No
billing" chip on those rows; the `unlinked_billed` warn banner states plainly that manual invoices are
NOT in the table). `Delta` renders a bare "—" when it has no label (a table cell), never "n/a" on its
own. `monthLabelOf()` labels the Targets modal with the ANCHOR month — targets are stored per month, so
the modal must never be titled with the quarter/FY name. `?period=`, `?customer_id=`, `?project_id=`
are honoured on load alongside `?month=`. `trend` title, KPI sub-lines, margin/efficiency/leakage copy
and the concentration banner are all period-aware. No new route, nav entry or `MANAGEABLE_TABS` key.

**21 Sep 2026 (later) — Revenue page redesign + two CSS traps worth knowing:**
the CEO reported the page "glitching". Two of the three faults were real CSS bugs, not taste:
⚠️ **(1) `inputCls` ends in `w-full`.** Appending `w-40` / `w-52` after it does NOT win — both are
single-class selectors, and the generated sheet emits `.w-40`, `.w-52`, THEN `.w-full`, so `w-full`
applies. That is what stretched the month picker and both filter selects edge-to-edge. Anything that
needs its own width must not use `inputCls`; `RevenueReport.tsx` now has a local `CONTROL` constant
with no width. **Check any `${inputCls} w-N` in this repo — they are all lying.**
⚠️ **(2) An alpha modifier on a `var()` token compiles to NOTHING.** `bg-surface-2/60`,
`border-success/30`, `dark:bg-brand-600/20` produce no rule at all, because the theme maps colours to
bare `var(--x)` with no `<alpha-value>` channel. They fail silently — the element simply has no
background. Verified against the built CSS: `.bg-surface-2\/60` does not exist. `BranchWizardModal.tsx`
(`bg-surface-2/40`, `/30`, `/20`) and `AskAiPanel.tsx:138` (`hover:bg-surface-2/60`) are **already
shipping dead classes**. Use tokens at full strength.
Layout: title + period switcher + date stepper + actions + filters now live in ONE `<header>` card
(the old loose flex row wrapped onto three lines at laptop width). `DateStepper` joins ‹ · month · ›
into a single bordered unit so they can never wrap apart. `AlertsStrip` is one card with a "Needs
attention" header, a count, an "N urgent" chip and a **show-more past `ALERTS_VISIBLE`=3** — a stack of
full-width banners was the loudest thing on the page and pushed the KPIs below the fold. `Panel` gained
a bordered header strip + an optional `action` slot and is `h-full` flex so side-by-side panels align.
Tables bleed to the panel edge via `tableWrap`; ⚠️ its `-mb-5` cancels the body padding BELOW the table,
so a panel with a note AFTER the table uses `tableWrapMid` (forecast, ageing, by-employee) or the rows
slide under the paragraph. `thCls` is sticky, and the long project/employee tables scroll inside the
panel (`tableWrapTall`, `max-h-[26rem]`) so the header earns its keep.

**21 Sep 2026 (later still) — full filter lists + Cash flow panel:** `FilterBar` now receives
EVERY customer/project (server change, B-V2 `CLAUDE.md`) and splits them into `<optgroup>`s —
"Billed in this period" / "No billing in this period" — with `(inactive)` appended rather than the row
being dropped. ⚠️ **Never filter an option out of these dropdowns**: the CEO reading two names where he
knows there are dozens reported it as a bug, and "why did this account bill nothing?" is a question the
page must be able to answer. New **Cash flow — next 3 months** panel, placed directly under the alerts
and ABOVE the trend: it is the only panel about the future, and every other one is about a period that
already closed. Four stats (expected in at our pace / people cost out / net position / days paid late),
two "fastest lever" chips (overdue to chase, approved-but-uninvoiced to raise), a month table showing
both the on-terms and at-our-pace columns, and the biggest expected inflows with overdue chips. It is
labelled "as of <today>" because it ignores the selected period by design.

**22 Sep 2026 — closed opportunities leave TA's queue (server half in B-V2 `CLAUDE.md`):**
⚠️ **TA's "Opportunities" sidebar entry does not render the opportunity list.** `OpportunitiesWorkspace`
builds its tab strip from `PIPELINE_TAB_ROLES` / `APPLICANTS_TAB_ROLES` (Admin · Sales · Sales_Head),
so a pure TA gets ZERO tabs and the `!tabs.length` branch renders `RequirementsListPage` instead —
what TA calls an opportunity is really its requirement. That is why closing a deal and hiding its
candidate profiles never removed it from their view; the fix had to move the REQUIREMENT. Worth
knowing before touching either file. `Requirements.tsx`: `TA_FILTER_STATUSES` gains **Closed** and
**Cancelled**, so a TA can answer "where did it go?" — the server keeps them out of the default list
(`TA_LIVE_STATUSES`) and admits them only when the filter names one, so `taMode`'s "All statuses"
still means "everything I work on", not every requirement ever raised. The `taMode` empty state now
says closed deals drop out and how to see them.

**22 Sep 2026 (later) — TA gets the Sales stage tabs + one status everywhere:**
`Requirements.tsx` `TA_STAGE_TABS` mirrors the Opportunities strip (Active · Customer Hold · Sales
Hold · Closed · Rejected · Archived · All) and sends `?opportunity_stage=` (CSV — the "Closed" tab is
three stages in ONE request, unlike `status` which is single and forces the `Promise.all` fan-out).
⚠️ `taMode` is no longer `tabs.length === 0` — a pure TA now HAS tabs, so it is identified by
`tabs === TA_STAGE_TABS`. The status column badges `display_status` (server-derived, B-V2
`CLAUDE.md`): a settled or parked DEAL shows the Sales wording so "Close Lost" never reads as
"Cancelled" one screen over, while a live deal keeps its sourcing status. The status dropdown is now
"All sourcing statuses" — it narrows WITHIN a tab; the tab is the scope, and it is visible.

**22 Sep 2026 — Employees: synced HR fields, a sort control, richer Project History**
(server half + migration 0105 in B-V2 `CLAUDE.md`): `Employees.tsx` list gains a sort `<select>`
(Newest joiner first — the server default, sent as `undefined` so the default lives in ONE place —
Recently updated · Name A–Z). ⚠️ It uses `!w-44`: the `!` is load-bearing because `inputCls` ends in
`w-full` and a plain `w-44` appended after it never wins. The **Project History** tab was a project
name and two dates; it now shows Project + customer, the Opportunity (linked to `opportunities/:id`),
**Position held** (the designation captured AT assignment, not the employee's current one), Headcount
the deal was sourcing for, billing Rate + unit, and an "Ongoing" badge when `end_date` is null. All of
it is server-derived in three batched queries — do not add a per-row fetch here. A local `money()`
helper formats rupees; this file has no `inr` import and `hubMoney` lives in `Customers.tsx`.

**22 Sep 2026 — AI interview: the premature close, session recording, mandatory camera**
(server half + the full root-cause write-up in B-V2 `CLAUDE.md`): `index.html` `app.js?v=29`.
⚠️ **`interview_security.js` was terminating interviews the SERVER would have allowed.**
`TERMINATE_AT` was 3 while the server terminates past `MAX_WARNINGS` (the 4th strike), so the
candidate got "Warning 2 of 3" and then a red "Interview Ended" — no third warning ever existed. With
the 15 Sep strike widening (`window_blur` · `visibility_hidden` · `fullscreen_exit` all strikes) three
ordinary focus events ended an interview a minute in. Now `MAX_WARNINGS + 1`, and it is only the
OFFLINE fallback: `reportViolation` already honours the server's `auto_terminated`, which is the
authority. `showWarning` renders a real third ("Final warning — 3 of 3").
⚠️ **`candidate.js:1353`'s premature-completion retry was dead code** — `idx < total` can never be
true because the server's completed payload sets `index === total`. It now branches on
`completion_reason === "questions_exhausted"` and retries ONCE (`_premCompletionRetried` latch —
without it a pool that genuinely cannot grow would loop). A time/question-limit completion still
submits at once.
⚠️ **`core.js::handleJson` throws on any `{"error"}` body even at HTTP 200**, which is how a
recoverable server message ("No active session", "Interview already completed", the device-binding
403) becomes a dead `Error: …` screen. Known and unchanged here — the server-side statuses are the
fix; do not add a retry that swallows a real 403.
**New `js/session_recorder.js`** — `startSessionRecording(existingStream?)` /
`stopSessionRecording({finalize})` / `isSessionRecording()`. Opens its OWN low-resolution stream
(320x240 @ 6 fps, VP8 52 kbps + mono Opus 12 kbps ≈ 22 MB for 45 min; settings come from
`GET /interview/recording-config` so they tune without a build), emits a chunk every 15 s via
`MediaRecorder`'s `timeslice` and POSTs each one. ⚠️ **Uploads are serialised through one promise
chain that never rejects** — a lost slice is a gap, but rejecting would skip every later chunk. Every
failure inside is swallowed and logged: recording is evidence, the interview is the product.
⚠️ **`stopSessionRecording()` is called from inside `candidate.js::submitInterview`, NOT from the
`window.submitInterview` wrapper in `app.js`** — timer expiry, premature completion and proctor
termination all call the module function directly and skip that wrapper (§10 fix #3), and those are
exactly the interviews whose recording matters. Started at STEP-8 in `app.js` beside
`setRecordingBadge(true)`, fire-and-forget.
`face_detection.js` evidence snapshots: **320px/q0.6 → 240px/q0.5** (~10 KB, a third of the storage)
— the image answers "how many people are in frame", not "what do they look like", and the session
recording is the higher-fidelity record now.
⚠️ **`device_test.js`: the camera is now MANDATORY** — one switch, `CAMERA_REQUIRED = true`.
`WEBCAM_PASS_STATES` is `{"ok"}`, `_markWebcamSkipped` → `_markWebcamUnavailable` (blocking error +
retry instead of a silent pass), the "Skip — no camera" button is hidden from JS (not removed from
`index.html`, so the markup stays valid if the switch is turned off) and `_skipWebcam` refuses with a
reason. Mic script, chime, network check and the `_verifiedMicStream` handoff are untouched.
**`pages/IntegrityLogs.tsx`**: new `RecordingPanel` above the Timeline plus a "recording" chip on the
list row (`has_recording` comes off the schedule row — the list must never touch object storage).
⚠️ **Two fetch paths on purpose**: an S3 `url` is PRESIGNED and must go straight into `<video src>`
(adding our bearer breaks the signature), while the local driver's `/interview/media/…` sits behind
dashboard auth that `<video>` cannot send, so it is fetched to a blob first — `recording.backend`
decides. `available: false` always renders the REASON rather than an empty player.

**23 Sep 2026 — black Candidate Feed once recording started (`app.js?v=30`):** reported from an ASUS
Vivobook — the feed went black the moment the REC badge lit. Cause: `startSessionRecording()` opened the webcam a
SECOND time (320x240 @ 6 fps) while the feed held it at 1280x720; many Windows camera drivers reconfigure the device
for the newest caller and the first consumer freezes or goes black. ⚠️ **The recorder now CLONES the feed's tracks**
(`track.clone()` + `applyConstraints` to downscale the clone) and never calls `getUserMedia` while
`candidate.getProctorStream()` is live; it polls for that stream up to 30 s because `initProctoring` is
fire-and-forget and the feed is usually still opening. Audio is cloned from `device_test.getVerifiedMicStream()`.
Stopping a clone never touches the original. Own `getUserMedia` remains only for the no-camera case.

**23 Sep 2026 — watch an interview LIVE + camera snapshots removed (`app.js?v=32`; server half in B-V2
`CLAUDE.md`):** `pages/IntegrityLogs.tsx` `LiveRecordingPlayer` replaces the "not finalized" message while the
session runs (`recording.live` from the detail endpoint). It polls `GET /interview/recording/{token}/live?after=N`
every `chunk_seconds/2`, fetches each new `…/part/{seq}` through `authFetch` and appends it to a MediaSource
buffer (`video/webm; codecs="vp8,opus"`) — the first slice carries the WebM header, so sequential append is the
stream and the reviewer runs ~one slice (15 s) behind. ⚠️ Parts come through the APP, never presigned: a
cross-origin `fetch()` from S3 would need bucket CORS. Fallback when MSE is missing or rejects a slice: rebuild
ONE Blob from every slice so far and restore the playhead on `loadedmetadata` (never yank the reviewer to the
live edge on a refresh — only on first load). "Jump to live" appears when > 20 s behind. When the manifest says
the session ended (`session_status` not live, or `finalized`), the player waits 3 s for the server to join the
parts and calls `onEnded` → `RowDetail` re-fetches and the ordinary `RecordingPanel` takes over. Row chip
"Watch live" = `recording_status === "recording"` AND a live `session_status` (`LIVE_SESSION_STATUSES`, a mirror
of the server set); the list auto-refreshes every 30 s ONLY while some session is live. Removed: the evidence
lightbox + `EvidenceImage`, `has_evidence` / `evidence_url`, `face_detection.captureEvidence` and the `evidence`
FormData field in `interview_security.reportViolation` — the recording shows what the camera saw at the event's
timestamp.

**23 Sep 2026 — 60-second clock on the warm-up question (`app.js?v=31`):** new `js/warmup_timer.js`
(`startWarmupCountdown(sec, onExpire)` / `stopWarmupCountdown()`), a `#candidateWarmupTimer` badge inserted after the
warm-up note ("Time for this question: 0:58", red under 10 s). The limit is the SERVER's `warmup_time_limit_sec` on the
warm-up payload (`state.warmupTimeLimitSec`, set in `interview_engine.applyRuntimePayload`) — never a client constant.
⚠️ The clock starts in `rec.onstart` (mic open), NOT at question render, so TTS time is never charged to the candidate.
At zero `submitCandidateAnswer(true, …, {trigger: "warmup_time_limit"})` — a SKIP on purpose: `_finalizeSkipTranscriptCapture`
flushes whatever was said and the server converts a skip-with-speech into the stored answer, so the introduction is kept
whenever one was given. Stopped in `_transitionToNextQuestion`, on every press (`_pressInFlight` entry) and in
`submitInterview`. Scored questions are untouched.

**23 Sep 2026 — AI verdict inline on the profile's Interviews tab (server half in B-V2 `CLAUDE.md`):**
`crm/components/AiInterviewOverview.tsx` — score ring (`ScoreIndicator` lg), verdict (`effective_result` wins over the
AI's `result`; HR-decision / Not attempted / Terminated chips), recommendation · fitment, answered/skipped/asked, four
dimension tiles, summary, Strengths / Areas to probe, per-skill bars. Fetches `…/ai-interviews/{id}/summary` on mount,
renders the reason on failure. Mounted inside the AI card of `Profiles.tsx`'s Interviews tab (the AI Interview tab is
unchanged). ⚠️ The "Full report" link only works for roles holding `iv:candidates` (TA/HR/RMG/Admin) — `App.isViewAllowed`
bounces everyone else to the landing page with no message — so the card shows it only to those roles
(`REPORT_PAGE_ROLES`, mirror of `lib/rbac.ts`) and a muted "ask RMG or TA" to the rest.

**23 Sep 2026 — Access Control ▸ Roles + Reset Password (server half in B-V2 `CLAUDE.md`):** `UsersAdmin.tsx`
hub gains a third tab, **Roles** → `crm/pages/RolesAdmin.tsx` (`RolesPanel`): one table of built-in + custom roles from
`GET /api/roles`, `RoleEditorModal` (name · description · active · `TabPermissionMatrix`; Create disabled until ≥1 tab
is granted), `RoleMembersModal` (members with Remove + **Reset password**, an add-a-user search over
`fetchAllMaster("/api/users")`), delete via `ConfirmModal` (409 copy when members remain). `crm/components/
TabPermissionMatrix.tsx` is the extracted View/Edit/Create picker (`TAB_MODULES`/`MODULE_ORDER` moved here;
`AccessTemplates.tsx` still carries its own copy with field overrides — merge when that page is next touched).
`crm/components/ResetPasswordModal.tsx`: Generate (temporary password shown ONCE with Copy) or Set; mounted on role
members and on every Users row (disabled for `me.id`). `RoleChips` renders `custom_roles` as green chips. ⚠️ Nothing in
`lib/rbac.ts` knows about custom roles on purpose — a GM has `roles: ["GM"]`, which passes `hasCrmAccess` (any role),
and every tab/page decision goes through `me.access.visible_tabs` exactly like a templated user.
**Later the same day:** the Users-tab **Access** column is one `<select>` with `<optgroup>`s "Custom roles" /
"Access templates" (`role:ID` / `template:ID` → `POST /api/users/{id}/access-source`), and the **Edit Roles** dialog
now lists custom roles too — `RoleSelector` gained `customRoles / selectedCustom / onCustomChange` (a green "Custom
roles" group after the built-in ones; inactive roles only when already held), and `EditRolesModal` fetches
`/api/roles` once, maps the row's `custom_roles` NAMES to ids, and posts `{roles, custom_roles}` in ONE save.
⚠️ `custom_roles` is sent only when that fetch succeeded — a failed fetch must not strip roles the user already
holds. Create User / Invite still use built-in roles only (`RoleCheckboxes` passes nothing custom).

**23 Sep 2026 — Proforma → Tax invoice flow (server half in B-V2 `CLAUDE.md`):** `crm/components/invoice/
ProformaActions.tsx` holds the whole lifecycle UI — `InvoiceFormatPicker` (the three optional columns, used by BOTH
the GM's raise dialog and Finance's editor and the customer form), `ProformaBanner`, `ConvertProformaModal`
(number prefilled from `/api/invoices/next-number`, date), `ReturnProformaModal` (reason ≥10), `ProformaEditModal`
(direct `PUT` — a Proforma is not issued, so no change request), `PROFORMA_COLOR` (#c2410c, same hex as the
server). `InvoiceTable.tsx` was rewritten around ONE column spec (`serviceColumns`, mirroring B-V2
`tax_invoice.service_columns`): `billing.invoice_format` drops `sac` / `leave` / `per_day`, `desc` absorbs the width.
`InvoiceHeader` prints PROFORMA INVOICE in orange (`styles.headingProforma`); downloads are `ProformaInvoice_…`.
`Finance.tsx`: invoices list gains a **Proforma** tab (`kind=Proforma`; the payment tabs send `kind=Tax`),
`ProformaKindBadge` in both invoice lists, and the detail page shows the banner + Finance's three actions
(Generate original invoice · Return to GM · Correct) while hiding payments / TDS / change requests for a Proforma.
`Timesheets.tsx`: approver gates are `useHasRole("GM")` (Sales, who fills the sheet, gets "Open" never "Review");
the raise dialog's first card is the **invoice format** (pre-filled from `po-options.invoice_format`; the invoice
number field is gone — the server assigns `PI-…` and Finance types the tax number at conversion), it posts
`{po_id, invoice_format, …overrides}` and reads "Reissue Proforma" when `returned_proforma` is set; the row /
detail buttons say Raise Proforma… and a RETURNED Proforma no longer counts as "has invoice" (`InvoiceRef.kind` +
`returned_at`). `TimesheetApprovals.test.tsx` re-pinned (GM approves; HR / Sales / RMG only Open; the POST carries
`invoice_format`, and an unticked column stays off). **Import / Upload**: the timesheet import modal accepts any
allowed file; a non-`.xlsx` shows a month picker and is ATTACHED (`bulk-import?year=&month=`) rather than parsed.
`CustomerFormModal`: "Invoice format (columns printed)" section under the bank picker.

**23 Sep 2026 — Hiring control tower on the Dashboard (server half in B-V2 `CLAUDE.md`):**
`crm/pages/dashboard/HiringControlTower.tsx` renders `GET /api/dashboard/hiring?month=&period=` — the Sales → TA
page the business ran by hand: an 8-tile KPI strip (pipeline positions · opportunities · onboardings · positions
closed with the customer-closed count BESIDE it, never added · active · workable · active customers · days left),
two **pace gauges** (`PaceGauge`, pure SVG half-dial: needle = current pace/week, the tick on the arc = required
pace, sweep coloured by the server's `state`), the positions-vs-onboardings trend (recharts `ComposedChart`, zoom-
aware: 12 months / 8 quarters / 5 FYs), a step-bar funnel (`Funnel`), the active-customers donut + list
(`CustomerDonut`, concentration chip ≥ 50 %) and `StageDelays` (amber/red rails). `PeriodSwitcher` + `DateStepper`
are the Revenue page's controls, default zoom **quarter** (targets are quarterly); `TargetsModal` writes ONE
`PUT /api/dashboard/hiring/targets` (values set, blanks go in `clear`) and is shown to `useHasRole("Sales_Head")`
(Sales Head / Admin / CEO). Mounted in `CrmDashboard.tsx` right after `StartHereCard`, gated by
`useShowsHiringTower()` — every login except a PURE HR / Finance one, so custom roles (GM, Sales Manager) see it
exactly like a templated user; the server gate is the mandatory `dashboard` tab. Reuses `useDeskData` from
`DeskWidgets.tsx`. ⚠️ Controls use the local `CONTROL` class, not `inputCls` (which ends in `w-full`). Every tile is a
`CrmLink` to the list that produced it. Verified: `tsc --noEmit` green, eslint clean, `vite build` green, rendered
in light + dark with mock data (no console errors).

**24 Sep 2026 — Revenue page in the control-tower style + shared atoms (F-V2 only, payload unchanged):**
`crm/components/controlTower.tsx` is the ONE home for the visual vocabulary both towers share — `PERIODS` /
`periodMeta` / `thisMonthKey` / `shiftMonthKey`, `PeriodSwitcher`, `DateStepper`, `Panel` (header strip + `action`
slot), `Tile` (gradient accent bar; a `CrmLink` when `to` is given, a plain card otherwise — a derived figure such as a
margin % has no list to open), `MiniStat`, `ArcGauge` (pure-SVG half dial: sweep = `value`/`max`, `marker` tick,
optional `needle`, `format` for the big figure), `StepBars`, `StateTone` + `STATE_TEXT` / `STATE_CHIP`, `CONTROL` /
`ICON_BTN`, `tooltipStyle`. `HiringControlTower.tsx` now imports all of them (`PaceGauge` is a thin `ArcGauge`
wrapper, `Funnel` renders through `StepBars`); it re-exports `PeriodKind` so nothing else moved. `RevenueReport.tsx`
v4: an **8-tile KPI strip** (billed · collected · outstanding · overdue · gross margin · target attainment · DSO ·
deployed heads — the last four are new tiles over figures the payload already carried), **three dials** replacing the
two Target panels — `PeriodTargetCard` (sweep billed, tick target, run-rate + gap as `MiniStat`s), `FyTargetCard`
(sweep billed-to-date, tick FY target, state follows the PROJECTION), `CollectionsCard` (sweep DSO days, tick at
`DSO_BAD_DAYS`=60, ok ≤ `DSO_WARN_DAYS`=45) — a customer-share `CustomerDonut` (top `DONUT_SLICES`=6 + Others) beside
the customer table, `StepBars` for ageing buckets / forecast months / the three billing dimensions (`DimBars`),
`Warn` for in-panel caveats, and state chips in every panel header (`STATE_CHIP`). Every section, filter, deep link,
the Targets modal and the Excel pack are unchanged. ⚠️ The three dial cards stack their gauge ABOVE the stat grid on
purpose: side-by-side, three cards at laptop width left ~230 px for two `MiniStat` columns and `₹8,00,000` clipped.
⚠️ The cash-flow table sits inside a two-column grid, so it uses a bordered `overflow-x-auto` box, NOT
`tableWrapMid` — the `-mx-5` bleed would push it under the inflows column. `Attainment` bars now use `bg-surface-1`
as the track because they render on a `MiniStat` (`bg-surface-2`). Verified: `tsc --noEmit` green, eslint clean on
the three files, `vite build` green, both pages rendered light + dark with mock data (no console errors).

**25 Sep 2026 — billing unit has no default and can be corrected (server half in B-V2 `CLAUDE.md`):** an hourly
₹1,414.77 saved with the untouched "Monthly" default billed a 168-hour month as ₹1,414.77. `crm/lib/billingUnits.ts`
(`BILLING_UNITS`, `BILLING_UNIT_REQUIRED`, `unitWord`) replaces the three copied unit lists; Map Employee
(`ProjectEmployees.tsx`), the New Project wizard's Map Employees step (`EditProjectWizard.tsx`) and Assign Employee
(`Projects.tsx`) now start EMPTY and require "Rate is priced per". Correcting a saved unit: PE detail ▸ Commercial
Details ▸ Edit rates has a "Rates are priced per" select (PUTs `/api/projects/employees/{pe}/billing-unit` before the
rate rows), and the Raise Proforma dialog's Edit/Add Rate form has "Priced per". `Timesheets.tsx` `RateUnitWarning`
renders the server's `line.rate_unit_warning` (with a link to the PE page) in the breakdown modal, under the Invoice
Details table and in the Raise Proforma rate panel; the breakdown no longer says "from project rate" (it is the
employee's Commercial Details) and the table's rate column is titled by unit ("Rate Per Month" etc.), not "Per Hour / Day".
Also fixed in passing: `deriveRateSchedule` / `RateHistory` built dates with `toISOString()` (UTC), so in IST every
derived rate expiry showed ONE DAY EARLY and 3 `ProjectEmployees.test.tsx` cases failed on an IST box; both now use
`lib/calendarDates.toDateKey` (local). Tests green under `TZ=Asia/Kolkata` and `TZ=UTC`.
**Same day — Import timesheet reads PDFs:** the import modal (`Timesheets.tsx`) treats `.xlsx` AND `.pdf` as
readable ("Upload & import"); a PDF still shows the month picker — it completes bare day numbers and is the fallback
month when nothing can be read (a scan is then attached, server half in B-V2 `CLAUDE.md`). The month default now uses
`toDateKey` (local), not `toISOString()`.
**Later — "Fill from file (Excel / PDF)" on the timesheet page:** beside "Fix week-offs / holidays" on an editable
sheet (`TimesheetDetailPage`), a hidden `accept=".xlsx,.pdf"` input posts to the SAME `bulk-import` endpoint with this
sheet's `project_id / employee_id / year / month`, confirms first when the grid has unsaved edits, toasts the server's
summary plus the first failed rows, and reloads the sheet. Server side unchanged (B-V2 `services/timesheet_import.py`).
**Later — holiday hours:** the timesheet grid's Hours input is now editable on Holiday rows too (`hoursEditable`
includes `isCalendarHoliday` / `day_type === "Holiday"`), and the soft hour-cap applies to every day type. The row stays
a Holiday; `computeBillables` already mirrors the server (billed with Comp Off Billable, else comp-off credit).

**25 Sep 2026 — Screening Desk + internal fast-track + ATS column (server half + migration 0111 in B-V2 `CLAUDE.md`):**
new route `screening-desk` → `crm/pages/ScreeningDesk.tsx`, sidebar entry "Screening Desk" whose visibility is
`canApprove(me, "profile.rmg_screening")` in `CrmApp` (NOT the nav role list — a GM custom role has no built-in role);
the page itself refuses without the approval. Header card (Pending / Shortlisted / Rejected / All pill tabs with server
counts, search debounced 350 ms, customer → opportunity (scoped; a foreign opportunity is dropped), TA, ATS band,
internal/external, applied window, sort), then a two-column body: positions (`PositionGroup`, collapsible, pending chip,
link to `requirements/:id?tab=resumes`) with compact rows (`QueueRow`: internal chip, exp — amber when outside the
band — notice, CTC in lakhs, TA · waiting, ATS ring), and a sticky `DetailPane` (facts grid, Shortlist / Reject via the
existing `rmg-screening` endpoint in `DecisionModal`, fast-track, ATS panel with matched / missing skills + AI summary,
inline `FilePreviewPane` resume). ⚠️ **Auto-ATS:** rows without a score and with a CV are posted to
`/api/screening-desk/score` in `max_score_batch` chunks, ONCE per page load (`attempted` ref) — a failure shows the
server's reason, never a retry loop; scores are patched into the rows in place so the list does not jump. After a
decision the next row is selected and the list reloads. ↑/↓ move through the queue (ignored while typing or a dialog
is open). Controls use `CONTROL` (`inputCls` ends in `w-full`). **`crm/components/FastTrackToSales.tsx`**:
`InternalEmployee`, `InternalChip`, `FastTrackButton` (reason ≥ 10, disabled with the server's `fast_track_block` as
the tooltip) and `FastTrackBanner`, mounted on the profile page under the screening banners; gate
`useCanApprove("profile.fast_track_internal")` (added to `ApprovalAction`). **Candidate Profiles:** new sortable
`ats_score` column (ScoreIndicator sm, "Not scored" for Pending_Scan) in the default layout, header min/max filter
(`ats_min`/`ats_max`, sent by the list and the export). Users with a saved layout get it too — the server "announces"
it. Verified: `tsc --noEmit` green, eslint clean on the new files, `vite build` green, desk rendered light + dark with
mock data (no console errors).

**25 Sep 2026 — ONE candidate status on every screen (server half in B-V2 `CLAUDE.md`):**
`crm/components/CandidateStatusBadge.tsx` — `CandidateStatusBadge({status, stage, withdrawnFrom})` renders the SERVER's
`candidate_status` / `profile_status` (label · tone · hint; `CANDIDATE_STATUS_TONE` is the only place a candidate status
picks colour) and falls back to `StatusBadge(stage)` for an older payload; `useCandidateStatusCatalogue()` fetches
`/api/candidate-profiles/status-options` once per page load (shared promise, retried after a failure) and
`candidateStatusOptions(catalogue, bucket)` gives grouped options for the In pipeline / Closed views. Mounted in the
Candidate Profiles list (Status column + card grid), profile header, Opportunity ▸ Applicants, Requirement ▸ Applicants +
Applied Candidates (replaces the hand-built "L2 Scheduled / L2: Hire" pills), Screening Desk, candidate page, Reports ▸
Candidate Profiles. Candidate Profiles: the toolbar + header Status filter send **`status_key`** (list AND export); the URL
param moved to **`f_state`** so an old `f_status=<stage>` bookmark is ignored, not a 400; the **Stage column is gone**;
`ProfilesListPage` no longer takes a `statuses` prop and the dead `DEFAULT_PROFILE_COLUMNS` / `ACTIVE_STATUSES` copies in
`Profiles.tsx` were removed. `MultiSelectFilter` options take an optional `group` (heading rendered when it changes; wider
panel). `crm/lib/candidateStageBuckets.ts` is the ONE stage-chip set (Opportunity Applicants + Applied Candidates — they
were two diverging copies): All · Sourcing · Internal Rounds (L1 / L2) · With Sales · Submitted to Customer · Customer
Interviews · Candidate Selected · HR & Onboarding. `ui.tsx` stage labels: Shortlisted "Candidate Selected", HR_Screening
"HR Discussion", HR_Interviewing "HR Round", Preboarding "Pre-Onboarding" (the ATS "Shortlisted" badge passes its own
"ATS Shortlisted" label). Requirement page: **"RMG Approve" / "RMG Reject"** (were Engineering …), stepper "RMG Review",
"RMG Review Queue", dashboard "Pending RMG Reviews". Tests: `CandidateStatusBadge.test.tsx` (5); `tsc` green, `vite build`
green.

**26 Sep 2026 — the application is "Karnex Orbit" (`lib/brand.test.ts`, 3; server half in B-V2 `CLAUDE.md`):**
`src/lib/brand.ts` — `APP_NAME` · `APP_NAME_UPPER` — is the ONE product name the dashboard prints (no tagline: the user
asked for the bare name everywhere, so the "Staffing CRM + AI Hiring" line was removed the same day): the tab `<title>`
(`admin-dashboard/index.html`), `KarnexBranding` (logo alt + the "KARNEX ORBIT" line), the CRM header + mobile drawer + spinner + error box in `CrmApp.tsx`, the Ask AI intro
and the support bot's tagline (`BOT_NAME` stays "Karnex Support Agent" — it names the assistant, not the app). The
candidate runtime has no build step, so `frontend/index.html` (tab title, login "Karnex Orbit" sub-brand, landing hero
"Karnex Orbit" alone, the invite-welcome tag, the device-check tag, the interview sidebar brand
block), `thank-you.html`, `interview-terminated.html` and `js/results.js` (Q&A export titles) carry the literal text;
`app.js?v=34`. ⚠️ The logo SVGs still read "KARNEX" (the company) — the product name is text beside them; swap the
files when a Karnex Orbit mark exists. `brand.test.ts` reads every `src/**` source + the four runtime pages through
`import.meta.glob(…, { query: "?raw" })` (no Node typings in tsconfig) and fails on any old product name in visible
text. Verified: `tsc --noEmit` green, `vite build` green.

**26 Sep 2026 — Screening Desk: choose the interview route after a shortlist (server half in B-V2 `CLAUDE.md`):**
`crm/components/InterviewRouteChoice.tsx` is the ONE component for "AI L1 or manual L1?": `InterviewRouteChoice`
renders two buttons — **Schedule AI L1** → the existing `ScheduleAiInterviewModal`, **Go manual — skip AI L1** → the new
shared `GoManualModal` (the note dialog + `POST …/skip-ai-l1 {request_manual_l1: true}`) — and renders NOTHING unless the
server's `interview_route.open` says the choice is still RMG's. ⚠️ `GoManualModal` now backs the profile page's
`SkipAiL1Banner` (`Profiles.tsx`) and the Applied Candidates "Go manual" button (`Requirements.tsx`) as well — three
copies of the same dialog became one; change the wording there only. `ScreeningDesk.tsx`: `DeskRow.interview_route`;
`DetailPane` shows an "Interview route" fact (Not chosen · AI L1 scheduled / — result · Manual L1 requested / scheduled /
— result) and the route card when open. ⚠️ **A Shortlist no longer jumps to the next row**: the row would leave the
Pending tab before the question was asked, so `DetailPane` keeps `shortlistedMsg` and shows the route card (with a
"Decide the route later" escape) until a route is taken; only then does `onDecided` → `afterDecision` reload and
advance. Rejections still advance at once. The desk's Shortlisted tab shows the same card for rows whose route is still
open. `DecisionModal` shortlist copy now says the route is chosen next. Also removed 13 dead imports + `numOrNull` from
`Profiles.tsx`. Verified: `tsc --noEmit` green, eslint no new warnings, `vite build` green.

**26 Sep 2026 — Opportunities workspace follows the GRANTS for a custom role (GM) (`OpportunitiesWorkspace.test.tsx`
now 12; server half in B-V2 `CLAUDE.md`):** reported — the GM's Opportunities tab read "You do not have access to
Opportunities." Every gate in `OpportunitiesWorkspace.tsx` was a built-in role list (`PIPELINE_TAB_ROLES` …), and a GM has
`roles: ["GM"]`, so all three said no. Now `canPipeline = useCanAct("opportunities","view", useHasRole(…PIPELINE_TAB_ROLES))`,
`canRequirements = useCanAct("requirements","view", …)`, `canApplicants = useCanAct("profiles","view", …)` — for a
templated / custom-role user the tab grants decide (the same rule as the sidebar and the server gate); an untemplated
Sales / RMG / TA behaves exactly as before. New `useIsTemplated()` in `useAccess.ts`. ⚠️ The **Requirements** tab
BUTTON (removed 14 Aug 2026 for the role-based strip) comes back ONLY for a grant-driven user who holds both Pipeline
and Requirements — they have no role fall-through to the full-page list, so without it the sourcing list would be
unreachable; Sales / Admin still never see it (pinned). `RequirementsListPage` gives a GM the TA stage strip
(`TA_STAGE_TABS` — no built-in role means no Sales / RMG tabs) and the server now returns every requirement to a
grant-admitted user. `visibleOpportunitySubTabs(roles)` stays the pure ROLE helper. Verified: `tsc --noEmit` green,
eslint clean, vitest 12/12, `vite build` green.

**28 Sep 2026 — search listing: favicon, site name, sitemap (static files; one line in B-V2 `main.py`):** Google still
showed "KARNEX AI HR", a blank globe icon and "karnexgroup.com" as the site name. The `<title>` was already Karnex
Orbit (26 Sep); what was missing: **icons** — `frontend/favicon.ico` (16/32/48, at the root because Google and old
browsers ask for it there), `favicon.svg`, `assets/brand/{favicon-48x48,favicon-96x96,apple-touch-icon,icon-192,
icon-512}.png`, all built by `scripts/make_brand_icons.py` from the master logo `assets/brand/karnex-orbit-logo.png` (the
Karnex Orbit "K + orbit" mark, transparent PNG — replaced the interim "K" monogram the same day): tab favicons are
the logo cropped tight on transparency, home-screen icons (apple-touch / 192 / 512) put it on a navy `#0b1026` rounded
tile because iOS/Android fill transparency; to change the logo, overwrite the master PNG and re-run the script, then
bump the `?v=N` on the icon links (four HTML heads + `site.webmanifest`) — browsers cache favicons for weeks; **`site.webmanifest`** (B-V2 `main.py` registers
`application/manifest+json` for `.webmanifest`); **`robots.txt`** (only `/` is public — `/admin`, the API prefixes,
`/apply`, `/book`, `?invite=` links and the two end-of-interview pages are disallowed) + **`sitemap.xml`** (the home
page only; add a `<url>` when a public page ships). `index.html` head gains description, canonical, icons, manifest,
theme-color, Open Graph and a JSON-LD `WebSite` (`name` "Karnex Orbit" — this is what Google prints as the SITE NAME)
+ `Organization` block; `thank-you.html`, `interview-terminated.html` and `admin-dashboard/index.html` get the icons and
`noindex, nofollow`. Icon links are ROOT-absolute on purpose: both hosts serve `frontend/` at `/` (Vercel
`outputDirectory`, backend StaticFiles mount). The domain `https://karnexgroup.com/` is written into the sitemap,
robots, canonical, OG and JSON-LD — change all five if it moves. Verified: every file served 200 with the right
content type through a StaticFiles mount, JSON-LD / manifest / sitemap parse, `vite build` green.

**28 Sep 2026 — AI Logs ▸ Interview Costs (Admin/CEO; `pages/InterviewCosts.test.tsx` 2; server half in B-V2
`CLAUDE.md`):** `pages/InterviewCosts.tsx` (`InterviewCostsTab`) renders ONE call, `GET /api/ai-costs/interviews`
(`api/aiCosts.ts` — `getInterviewCosts`, `downloadInterviewCostsCsv` via `authFetch` blob): header card with date
presets (Today · 7 days · 30 days · This month · This quarter · This FY · Last 12 months · Last 3 years — each picks a
sensible zoom), custom From/To, a Daily · Weekly · Monthly · Quarterly · Yearly (FY) zoom strip, debounced search,
customer / TA / template / status filters and Export CSV; an 8-tile KPI strip (interview spend ₹ + $ · avg per
interview · interviews · avg duration · AI calls · tokens + audio minutes · **Other AI spend** (ATS, parsing, Ask AI —
shown beside, never inside) · Total AI spend @ the printed ₹/$ rate); a recharts `ComposedChart` trend (stacked chat /
TTS / STT bars in USD + an interviews line); three breakdown panels (`StepBars` by kind with the "not an interview"
list, by customer, by template + TA); and the paged, sortable interview table (candidate → profile AI tab deep link ·
customer / opportunity · template / TA · when + scheduled · status chip · duration + questions · calls + failures ·
tokens · audio · chat/TTS/STT split · cost ₹ + $). Reuses the control-tower atoms (`Tile`, `Panel`, `StepBars`,
`CONTROL`, `ICON_BTN`, `tooltipStyle`) from `crm/components/controlTower.tsx` — a platform page importing CRM atoms is
fine, only `Tile`'s `to` needs the CRM router and it is not used here. `PromptLogsPage` takes `roles` from `App.tsx`
and offers the tab only to `isSuperAdmin(roles)`; the server gate (`role_required()`) is the boundary. Candidate
runtime: `speech_transcribe.transcribeAudioBlob(blob, name, { durationMs })` sends `duration_ms` — `candidate.js`
stamps `_recordingStartedAt` in `rec.onstart`, `interview_whisper_segments.js` derives it from the sample count — so
transcription is costed per real minute; `index.html` `app.js?v=35`. Test note: recharts' `ResponsiveContainer` needs a
`ResizeObserver` stub under jsdom. Verified: `tsc --noEmit` green, eslint no new warnings, vitest 2/2, `vite build` green.

**28 Sep 2026 (later) — the nav tab is "AI Costs"; Logs / Analytics removed (server half in B-V2 `CLAUDE.md`):**
`pages/PromptLogs.tsx` and `api/promptLogs.ts` are DELETED (their `/api/prompt-logs/*` API is gone too), and the two
`prompt-logs` cache regexes left `api/client.ts`. `pages/InterviewCosts.tsx` now exports **`AiCostsPage({roles})`** —
the platform view (heading "AI Costs", `isSuperAdmin` gate rendering `ErrorBox` for anyone else; the server's
`role_required()` is the boundary) wrapping the unchanged `InterviewCostsTab`. ⚠️ The View key stays **`promptLogs`**
(`App.tsx` `NAV_ITEMS`, `lib/rbac.ts` `INTERVIEW_VIEW_ROLES` / `MANAGEABLE_TABS` `iv:promptLogs`) so saved tab grants
and `?view=promptLogs` bookmarks keep resolving — only the LABEL changed to "AI Costs". Footnote now states the three
pricing bases (reported tokens · measured TTS length · reported audio tokens). Settings ▸ Operations gains the
"AI call log retention" switch (`scheduler.prompt_log_retention`). `InterviewCosts.test.tsx` re-pinned (renders the
report; RMG sees the refusal, CEO the page).

**28 Sep 2026 — CEO dashboard tabs + coloured speedometers + "Start here" redesign (`CeoDashboard.test.tsx` 3;
server half in B-V2 `CLAUDE.md`):** `crm/pages/dashboard/CeoDashboard.tsx` — a header card (title · FY label ·
`PeriodSwitcher` defaulting to **Financial year** · `DateStepper` (month = anchor) · refresh) with a four-button tab
strip (Finance · Customer · Sales · People, gradient icon tiles, `role="tab"`), ONE fetch per tab
(`/api/dashboard/ceo?tab=&month=&period=` via `useDeskData`), the chosen tab remembered in
`localStorage["crm.ceo.tab"]`. Per tab: an 8-tile KPI strip (`Tile`, each a `CrmLink` where a list exists), three
dials, charts, one table. **Finance**: FY-target / collection-rate / gross-margin speedometers (at the FY zoom the
target is `targets.fy_target`, else `month_target` — the report's naming), "How the year unfolded" (billed bars ·
collected · people-cost lines, month by month), customer donut, cash-flow next 3 months, ageing `StepBars`, billing by
type, the report's alerts as chips. **Customer**: donut + "billing vs previous" horizontal bars + the drill-down
table (customer row → `ProjectRows` → `EmployeeRows`, `Set<string>` of open keys, Expand all / Collapse, search;
`KindChip` Internal / External / Unknown with the server's reason as the tooltip). **Sales**: the hiring tower's
`PaceCard` ×2 (now EXPORTED from `HiringControlTower.tsx`, with `Funnel`, `StageDelays`, `TrendChart`,
`CustomerDonut`, `PaceGauge`, types `Pace` / `CustomerRow`), an internal-share dial, onboardings stacked by month, the
positions table (fill bar, open, internal / external counts, joined candidates as coloured chips linking to the
profile, age in red past 30 days, Live / All scope), stage delays, by Sales owner. **People**: utilisation and
attrition (`invert`) dials, deployed-vs-bench donut, headcount-by-month (`stackOffset="sign"`, exits negative), the
90-day roll-off list, bench / on-notice / joined / left lists. ⚠️ `period.comparison_label` already reads "vs last FY" —
never prefix it with "vs" again. **`controlTower.tsx`** gains **`Speedometer`** (the CEO asked for colourful pace
dials): 36 arc bands coloured red → amber → green (`gradientAt` over the semantic hex stops, `invert` for a
number that should be LOW), bands past the value dimmed, tick ring, drop-shadowed needle with hub, a `marker` flag with
`markerLabel`, `state` colouring the big figure; `HiringControlTower.PaceGauge` uses it too. Also moved there, one copy
for every tower: `inr`, `inrCompact` (now with the ₹ sign), `pct`, `num`, `Delta` (`invert` prop) — `RevenueReport.tsx`
and the hiring tower import them (their local copies are gone). **`CrmDashboard.tsx`**: Admin / CEO get
`<CeoDashboard />` where the hiring tower was (the Sales tab IS the tower; everyone else keeps the tower); the greeting
is "Good Morning / Afternoon / Evening" (capitalised) and the role chip prefers **CEO** over Admin; **`StartHereCard`**
(now exported) is a journey — a gradient sparkle header, the Ctrl+K / Ctrl+/ hint as kbd chips, an × to dismiss, and
the role's steps as numbered icon cards joined by arrows (`STEP_ICON` by destination, CTC Slab keyed by label;
`STEP_ACCENT` gradients) — same `START_HERE` data, same one-time dismiss. Verified: `tsc --noEmit` green, eslint
clean, vitest 3/3 (+ rbac 38), `vite build` green, all four tabs rendered from REAL service output (a seeded SQLite
book run through `executive_dashboard`) in headless Chromium with no console errors.

**28 Sep 2026 (later) — CEO dashboard v2: bar charts with tick filters, tiles deep-link, desk widgets gone
(`CeoDashboard.test.tsx` 3, re-pinned):** three asks. (1) **Every chart is a bar chart with filters** —
`controlTower.tsx` gains **`FilteredBars`** (`data` + `series[{key,label,color,stackId,defaultOff}]`; a checkbox chip
per series, and with `rowFilter` a checkbox list of every row with All / None; `layout="vertical"` for long names;
`stacked`; nothing computed — untick and the chart redraws with what is ticked). It replaced the composed bar+line
charts AND the donuts: Finance "How the year unfolded" (billed · collected · people cost · margin, month rows) and
"Who we bill" (customer rows); Customer — ONE "Customer billing" panel (billed · previous · collected · outstanding ·
cost · margin, customer rows) replaces the donut + the vs-previous chart; Sales — **"Onboarded — internal vs
external"** with a Monthly · Quarterly · Yearly toggle (`onboarding_trend[zoom]`, default Monthly; stacked internal /
external / unknown + a Total series off by default) and "Positions brought in by month"; People — headcount by month
(joiners · exits · headcount) and Deployed vs bench as `StepBars`. `Donut` and the recharts imports left
`CeoDashboard.tsx`. (2) **Tiles open the page that explains them, at the same period**: `revenueLink(period)` =
`reports?tab=revenue&month=<anchor>&period=<kind>` for every money tile (billed · collected · outstanding · overdue ·
margin · target · DSO, and the alert chips) — the Revenue report reads `?month=&period=` on load; PO cover → `pos`;
Deployed / Bench → `employees?deployment=deployed|bench` (`Employees.tsx` now reads `?deployment=` on mount); Onboarded →
`profiles?f_state=joined` (the derived-status KEY, lowercase). (3) **`CrmDashboard.tsx`**: Admin / CEO see the greeting,
`<CeoDashboard />` (Finance first = revenue on top) and the Start-here card — no other section; the **desk widgets
(Today strip · My work · Coming up · Quick actions · Team) were removed from EVERY role's dashboard** at the user's
request — `MyWorkPanel` deleted, `DeskWidgets.tsx` is now `useDeskData` alone (the `/api/dashboard/today|upcoming|
team|my-work` endpoints still exist for the bell links). Other roles: Start here → hiring tower → their role sections.
Verified: tsc green, eslint clean, vitest 3/3 (+ OpportunitiesWorkspace 12), `vite build` green, all four tabs
re-rendered from real service output in headless Chromium, no console errors.

**28 Sep 2026 (night) — Finance tab reading order (CEO ask):** tiles → **"How the year unfolded"** (the first chart)
→ the three dials (FY target · Collection rate · Gross margin) → the four money panels as `FilteredBars` in a 2-column
grid: **Who we bill** (customer rows; Billed + Share %), **Cash flow — next 3 months** (month rows; Expected in at our
pace · On agreed terms · People cost · Net, with the four `MiniStat`s under it), **Receivables ageing** (bucket rows;
Outstanding + Invoices), **Billing by engagement type** (type rows; Billed · Share % · Invoices). `StepBars` no longer
appear on the Finance tab. Pinned by the heading-order assertion in `CeoDashboard.test.tsx`. Server note: the FY
target's "elapsed months" now stop at TODAY's month (`revenue_report._targets`), so at the FY zoom `fy_months_remaining`
/ `fy_required_monthly` / `fy_projection` are real numbers instead of 0 / — / billed-to-date.

**28 Sep 2026 (late) — Customer · Sales · People tabs rebuilt in the Finance reading order (`CeoDashboard.test.tsx` 4;
server half in B-V2 `CLAUDE.md`):** every tab is now alerts chips → 8 tiles → **"How the year unfolded"** (the first chart)
→ three speedometers → four `FilteredBars` panels in a 2-column grid → the table / the names. "Who we bill" and "Billing by
engagement type" are column bars now (no `layout="vertical"` left on the page). **Customer**: unfolded = billed by month
STACKED by customer (`monthly_series` → one series per top customer, `stackId: "billed"`); dials Concentration (`invert`,
risk flag at 50 %) · Collection rate · Blended margin; panels Customer billing · Receivables by customer (not-yet-due /
overdue stacked) · PO runway by customer (PO balance · monthly burn · months of cover) · People by customer (deployed ·
internal · external · open positions); the drill-down table prints "N mo cover" beside the PO balance (amber under 2).
**Sales**: unfolded = positions brought in beside onboarded internal / external / unknown (stacked), with the Monthly ·
Quarterly · Yearly toggle (`onboarding_trend[zoom]`, `positions_in` now in every bucket); dials Sales pace · Fulfilment
pace · Internal share; panels Positions by customer · Where every position stands (the funnel as bars) · By Sales owner ·
Hiring-stage delays (waiting · over warn · over bad · avg days) — `Funnel` / `StageDelays` / `StepBars` are no longer
imported here. **People**: unfolded = deployed · bench (headcount · joiners · exits off by default); dials Utilisation ·
Attrition · **Bench cost** (share of people cost, `invert`); panels People cost by month (deployed vs bench stacked) ·
Deployed vs bench by designation · Tenure mix · Rolling off in the next 90 days (heads + rate at risk by month, first five
names under it); the four name lists stay. Shared on the page: `StateChip` (the header chip — ⚠️ a regex that rewrote every
`<span …STATE_CHIP…>` into `<StateChip>` also rewrote StateChip's OWN body into a self-call, an infinite render that OOM'd
vitest with "tests 0ms"; bisected by swapping the old `FinanceTab` in), `Segmented` (the one zoom / scope control),
`ZOOM_OPTIONS` / `ZOOM_ROWS`, `Alerts({alerts, to, where})` for every tab. Vitest tip: the mounted checkout crawls and
OOMs — copy `src` + `vitest.config.ts` + `tsconfig*.json` + `package.json` to `/tmp/ft`, symlink `node_modules`, run there
(~70 s a file). Verified: tsc green, eslint clean, vitest 4/4, `vite build` green, backend 1,584 pass, all four tabs
rendered from real service output in headless Chromium with no console errors.

**28 Sep 2026 (later still) — "Deployed on customer sites" (`CeoDashboard.test.tsx` 4, re-pinned; server half in B-V2
`CLAUDE.md`):** second panel on the Customer tab, right under the customer-wise unfolded chart: stacked `FilteredBars` of
heads deployed at the end of each bucket, with TWO `Segmented` controls — **By customer / By location** (`groupBy` picks
`deployed_trend[zoom][i].customers` or `.locations`; the series list comes from `deployed_series[groupBy]`) and
**Monthly / Quarterly / Yearly** (`ZOOM_OPTIONS` — the same toggle as the Sales tab). `key={zoom-groupBy}` remounts the
chart so the series ticks reset when the series set changes; a "Total deployed" series is off by default on its own
stack. Verified: tsc green, eslint clean, vitest 4/4, `vite build` green, rendered from real service output.

**28 Sep 2026 (night) — Revenue page in the Dashboard design, Targets on the Dashboard, FY picker
(`CeoDashboard.test.tsx` 4; server half in B-V2 `CLAUDE.md`):** (1) **`controlTower.tsx`** gains the FY helpers —
`FY_START_MONTH`, `fyOfMonth(key)`, `fyLabel(startYear)`, `fyAnchorMonth(startYear)` (today's month while that FY runs,
else its March) and **`FySelect`** (current FY + `FY_PICKER_YEARS`=6 back, "(current)" suffix). `DateStepper` renders it
INSTEAD of the month input at the FY zoom, so both the CEO dashboard and the Revenue page pick "FY 2025-26" by name;
‹ › still step 12 months. (2) **`crm/components/RevenueTargetsModal.tsx`** replaces the Revenue page's local
`TargetsModal`: four rungs — Monthly (the anchor month's override) · Quarterly (the anchor's FY quarter, spread by the
server) · Yearly (the anchor's FY, per-FY key; a note says when the default is in force) · Default monthly. ⚠️ Only rungs
that CHANGED are written, and the quarter goes first — a blank month field must never erase the share a quarter target
just spread onto that month. `monthLabelOf` moved here. The CEO dashboard header gains a **Targets** button (reads the
Finance tab's `targets`, else fetches `/api/reports/revenue` for the anchor) and `retry()`s after a save. (3)
**`RevenueReport.tsx`** now reads exactly like the Dashboard: alerts → 8 tiles (compact rupees) → **the trend as
`FilteredBars`** (billed · collected · invoices) → the three dials as `Speedometer`s (DSO `invert`) → a 2×2 grid of
`FilteredBars` — Revenue by customer (billed · vs previous · collected), Cash flow next 3 months (bars + the four
`MiniStat`s + the two lever chips; the month table is gone), Receivables ageing, Billing by dimension (ONE panel with an
Engagement type · Customer branch · Sales owner segmented control, `key={dim}` remounts the ticks) → Gross margin by
customer (bars) beside Forecast (bars; the month table folded into a one-line summary) → Placements → **Revenue by
project** and **Revenue by employee**, each a bar chart (`topRows`: the top `MAX_BAR_ROWS`=12 by billed, the rest as
"Others (N)") ABOVE the unchanged full table → Coming up · Efficiency · Leakage. `TrendChart`, `CustomerDonut`, `DimBars`
and the recharts / `ArcGauge` / `StepBars` imports left the file. Harness: `/tmp/fbh` now also mocks
`/api/reports/revenue` + `/placements` from the seeded book (`seed_mock.py` dumps both) and renders the Revenue page at
`?page=revenue`. Verified: tsc green, eslint clean, vitest CeoDashboard 4/4, `vite build` green, backend 82 report tests
pass, both pages rendered from real service output with no console errors.

**28 Sep 2026 (late night) — every role's dashboard in the CEO design (`CrmDashboard.tsx`, `HiringControlTower.tsx`;
server half in B-V2 `CLAUDE.md`):** "I just saw all dashboards except CEO/Admin — make every role as attractive, bar graphs
with a proper view." **Hiring control tower**: the trend is a `FilteredBars` (positions in · onboardings · opportunities ·
fulfilled · closed by customer, row ticks per period), "Where the positions stand" (`funnelRows`), "Active customers"
(`customerRows`, + "Others (N)") and "Hiring stage delays" (`stageRows`: waiting · over warn · over bad · avg days) are
all bars; `TrendChart`, `CustomerDonut`, `Funnel`, `StageDelays` and the recharts imports are gone. **Role sections**
(`CrmDashboard.tsx`) now use the tower atoms — `Tile` (linked, toned) instead of `KpiCard`, `Panel` instead of `Card`,
`FilteredBars` instead of `FunnelBarChart` / `FunnelList` / most tables, and one `Speedometer` per desk: Sales Head —
Quarter by quarter (revenue · joined) + the two funnels; Sales / RMG — **Fill rate** dial + the requirement funnel;
RMG — Sourcing pipeline by position (positions · resumes · in pipeline) + the screening queue + the pipeline table
(`tableWrap`); TA — Recruiter productivity bars + the AI-interview queue, and the scorecard's **Applied → joined** dial
+ per-recruiter funnel bars (`rowFilter` off for `mine`); Finance — **PO utilisation** dial (`invert`, renew at 90 %) +
PO consumption as consumed / balance stacked bars; **HR** (had NO section — the page said "nothing to show") —
`HrPeopleSection`, the CEO `PeopleTab` (now exported with `CeoPeriod` / `CeoPayload`) under its own
`PeriodSwitcher` + `DateStepper`, from `GET /api/dashboard/people`. `funnelData()` is the one funnel → rows helper.
**`FilteredBars`**: a category label longer than `LONG_LABEL`=11 characters angles the x-axis ticks (−25°, 64 px axis,
+40 px chart) so "Pending Engineering Review" no longer collides with its neighbours. Harness: `?role=Sales_Head|RMG|
TA|Finance|HR` renders `CrmDashboardPage` with that single role (`executive` / `ta` are hand-mocked — their SQL is
Postgres-only; the rest come from the seeded book via `seed_mock.py`). Verified: tsc green, eslint clean, vitest
16/16 (CeoDashboard + OpportunitiesWorkspace), `vite build` green, backend 23 pass, five role dashboards rendered
with no console errors.

**16 Sep 2026 — Karnex Support Agent bot:** `components/support/KarnexBot.tsx` + `karnex-bot.css` (classes `kx-bot-*`) replace the pill trigger in `SupportWidget.tsx`: original inline-SVG robot avatar, float/halo/blink animations (reduced-motion aware), hover greeting bubble on the free side ("Hi! I'm your Karnex Support Agent"; `BOT_NAME`/`BOT_TAGLINE` are the one place to rename), pointer-drag anywhere with snap to the nearest edge (`DRAG_THRESHOLD_PX` 6 separates click from drag), dock persisted in `localStorage["support.bot.dock"]` (`{side, bottom}`), and the chat panel opens on the docked side (`panelStyle`). `triggerRef` still points at the bot button so Esc/focus-return is unchanged.

**28 Sep 2026 — landing page: speech bubble + three feature tags around the robot (no build step;
`frontend/index.html` only, `app.js?v=` unchanged):** the robot itself is UNCHANGED — the single
`assets/3d_robot_avatar_cut.png` with its `lpBob` float. A movable head (split PNG layers + pointer tracking) was
built the same day and REVERTED at the user's request; the layer files and `split_robot.py` sit in
`_to_delete/robot-layers/` in case it is ever wanted again. What stayed: `.lp-robot` (`position: relative`, wraps the
img only to anchor the extras), `#lpSay` speech bubble (top-right; five lines in the `LINES` array of the second
landing script — the wording to edit — cycled every 4.6 s from 1.4 s after load, stopped when the section loses
`.active` or the tab hides; reduced-motion shows the first line and stops) and three `.lp-callout` tags
(AI interviews · Proctored · ATS in seconds; staggered fade-in + float; `display: none` under 900 px).
⚠️ `.lp-hero-float` gained `width: min(100%, 520px)` (340 px under 900 px) — harmless with the intrinsic-width
img, load-bearing for any future layered robot (a flex item with only absolutely positioned children collapses to 0).
Verified with Playwright at 1440×900 and 420×860.

**28 Sep 2026 — Screening Desk = the whole RMG / GM day (server half in B-V2 `CLAUDE.md`):** `crm/pages/ScreeningDesk.tsx`
gains the **In review** tab (stage RMG_Review), a one-line **next step** under every queue row (server `next_step`; amber =
your move, muted = with TA / the candidate, red = AI L1 not cleared) and, in the detail pane: a `NextStepBanner`, **Submit to
Sales / Reject** (`VerdictModal` → `status-transition`, comment ≥ 5, "ask TA for the notice period" ticked when it is
missing; disabled with the server's `decision.blocked` reason), the **interview ladder** (`crm/components/InterviewLadder.tsx`:
AI L1 rung — schedule / reschedule / cancel via `ScheduleAiInterviewModal`, copy the candidate link, `AiInterviewOverview`
inline; manual L1 and L2 rungs — **Book** (`BookRoundModal` → `l2-face-to-face`, datetime-local sent as the IST wall clock,
interviewer from an Employees `<datalist>`), **Ask TA to book** (`l2-request`), **Record feedback** (`FeedbackModal` →
`PUT interview-rounds/{id}` with result chips on the server's `round_results` scale + feedback ≥ 5), Edit / reschedule,
optional L3 / L4 (`EditRoundModal` → `POST interview-rounds`); the row's batched `rounds` stand in as a stub until the full
list loads, so a button never waits for a second request), the **skill evaluation grid**
(`crm/components/SkillEvalGrid.tsx` — same `POST skill-evaluation` upsert as the profile tab; "Add the position's N skills"
seeds rows from the requirement's skills with their required levels; auto-open in review), the candidate **History**
(`activity-log`, collapsed), and the resume. Position headers: **"Add JD & skills"** amber chip when `jd_missing`
(`JdSkillsModal`, extracted to `crm/components/JdSkillsModal.tsx`, shared with `Requirements.tsx`) / a pencil otherwise, and
an "N in review" chip. **`RmgApprovalsStrip`** (`crm/components/RmgApprovalsStrip.tsx`) sits under the header when
`meta.approvals.can_approve`: each position waiting for RMG approval with JD / skills chips, **Review & approve**
(`JdSkillsModal mode="approve"` → `engineering-approve` with the JD text, skills and a note; refuses without a JD or a skill)
and **Reject** (reason ≥ 10 → `engineering-reject`). `Profiles.tsx`: `isRmg`, the round-feedback owner and
`canWriteTechnical` now come from `useCanApprove("profile.rmg_screening")` (GM has no built-in role — mirrors the server's
`screens_as_rmg`). Verified: `tsc --noEmit` green, eslint no new errors, `vite build` green, pending / shortlisted / review
tabs + feedback and approve dialogs rendered light + dark with mock data (no console errors).

**28 Sep 2026 — Suggested Candidates: the basis, good-fit / lacks, full history (server half in B-V2 `CLAUDE.md`):**
`crm/pages/Opportunities.tsx` `SuggestedCandidatesTab` reads `meta.basis` from the same endpoint and renders
`BasisCard` first — "Scored against REQ-x · title · RMG JD · N key terms · Band a–b yrs", the mandatory (`*`) and
optional skill chips, the JD terms — and an amber card when the position has NO RMG JD yet ("skills, band and history
only. Ask RMG to add the JD & skills"). Each row: skill chips (`bg-brand-50` — the old `bg-brand-600/10` was a dead
alpha class), green `JD: term` chips for the JD terms found on file, a "scored from ATS" chip when `skills_from_ats`,
then **`FitColumns`** — two boxes, Good fit (`strengths`) and Lacks (`gaps`), one line per area, the recent-rejection
gap in red — and **`HistoryList`**, a collapsed "Previous applications (N)" table (opportunity → `profiles/:id`,
customer with a "this customer" chip, stage reached, outcome badge `HISTORY_TONE`, AI L1 result · score, ATS, applied
date) with a red "N rejected by this customer" count on the toggle. The old `last_application` line remains only as
the fallback for a payload without `history`. The row's content column is `min-w-0 flex-1` so the Apply / Email
column stays on the right now that the body is wider. Search also matches JD terms. Verified: `tsc --noEmit` green,
eslint no new warnings, vitest OpportunitiesWorkspace 12/12, `vite build` green, rendered light + dark + no-JD with
mock data (no console errors).

**28 Sep 2026 (night) — Sourcing → Technical Screening → Technical Interview chips (server half in B-V2 `CLAUDE.md`):**
the three phases share the Sourcing stage, so a stage-only chip could not tell them apart. `crm/lib/candidateStageBuckets.ts`:
`StageBucket.group?` + `bucketQuery(key)` → `{stages, status_group}` — the ONE place a chip becomes query params. Chips now:
All · Sourcing · **Technical Screening** · **Technical Interview (L1 / L2)** (was "Internal Rounds (L1 / L2)") · With Sales ·
Submitted to Customer · Customer Interviews · Candidate Selected · HR & Onboarding. Opportunity ▸ Applicants sends
`pipeline_status` + `status_group`; Requirement ▸ Applied Candidates sends `stage` + `status_group` and keys its pills by
bucket KEY (the old label-keyed `STAGE_PILLS` is gone). The Candidate Profiles Status filter picks up the new statuses from
the catalogue with no code change (grouped under "Technical screening" / "Technical interview & internal rounds").

**28 Sep 2026 (night) — TA's Opportunities page restored (`OpportunitiesWorkspace.test.tsx` now 13):** reported with
screenshots — a TA (Gargee) got the Sales pipeline and landed on the OPPORTUNITY page (Close Won / Close Lost, Applicants)
instead of the REQUIREMENT page she sources from (Applied Candidates, Upload Resume, Scan all pending). Cause: the 26 Sep
GM fix made every gate in `OpportunitiesWorkspace` follow the tab GRANTS for ANY templated user, and her TA template grants
`opportunities`. ⚠️ Rule now: `grantDriven = useIsTemplated() && !useHasRole(...OPPORTUNITIES_NAV_ROLES)` — the role
layout is THE layout for anyone holding a built-in workflow role (Admin · Sales · Sales_Head · RMG · TA); grants decide only
for a user with none (GM). Pinned by "keeps the TA layout for a templated TA whose template grants Opportunities".

**28 Sep 2026 (night) — customer NAMES everywhere, never "Customer #id" (server half in B-V2 `CLAUDE.md`):** three
screens looked a customer's name up through a Customers-tab-gated endpoint and fell back to the id for everyone
without that tab: the requirement detail header (`Requirements.tsx` — now `req.customer_name`, else
`/api/customers/names`), the PO detail page (`Finance.tsx` — payload `customer_name`, else the existing `/names` map;
the Renew dialog gets the same name) and Holidays (`Holidays.tsx` — a `customerNames` map from `/api/customers/names`
under the Active-only picker list, so inactive accounts and HR logins get names too). ⚠️ Rule: resolve a NAME from the
payload or `/api/customers/names` (open to every CRM role) — never `/api/customers` or `/api/customers/{id}`. The
remaining `Customer #${id}` strings in the code are last-resort fallbacks behind a payload name.

**28 Sep 2026 (night, later) — TA's Applied Candidates: Stage + Status, one tab, budget decision (server half in
B-V2 `CLAUDE.md`; `CandidateStatusBadge.test.tsx` now 8):** (1) `RequirementDetailPage` hides the **Applicants** tab
for a TA-only login (`hasTaRole && !hasOtherWorkRole` — RMG / Sales / Sales Head / Admin keep it); every applicant now
lists in Applied Candidates (server change). Upload copy says "Applied Candidates". (2) `ResumesTab`: a TA-only login
(`taView`) drops **Source · RMG Screening · Received** (`TA_HIDDEN_RESUME_COLUMNS` — filtered out of the columns, the
layout AND the column chooser's labels). (3) New **Stage** column (`profile_stage`, in `RESUME_COLUMN_LABELS` + the
server registry) → `CandidateStageBadge`, plus `OverBudgetChip` when `over_budget`; **Status** → `CandidateRoundStatus`
(round name · state chip · date from the row via `ROUND_WHEN_FIELDS`: ai_l1 → `ai_interview_scheduled_at`, manual_l1 →
`l1_manual_when`, manual_l2 → `l2_when`, customer_l1/2 → `cust_l1/2_when`, hr → `hr_when`). Both components live in
`crm/components/CandidateStatusBadge.tsx`; `CandidateStatus` gained `stage?` / `round?`. (4) Stage chips
(`crm/lib/candidateStageBuckets.ts`) are now the server's `STAGES` keys sent as `?phase=` (`bucketPhase(key)`; `All`
sends nothing): All · Sourcing · Technical Screening · Technical Interview · Sales Screening · Customer Screening ·
Customer Interviewing · Candidate Selected · HR Screening · Onboarding · Closed — on Requirement ▸ Applied Candidates
and Opportunity ▸ Applicants alike. (5) `crm/components/TaBudgetDecision.tsx` — `OverBudgetChip`,
`TaBudgetDecisionModal` (Hold / Release · Reject · Not Fit, reason ≥ 5 for the closes, `POST …/ta-decision`),
`TA_HOLD`. The row's **Budget decision** / **On hold — decide** button shows for a TA while the candidate is at
Sourcing / Technical_Screening and is over budget or held. ⚠️ Hooks: never write `useHasRole(a) && !useHasRole(b)` — the
second call is skipped when the first is false (conditional hook); call both, then combine. Verified: tsc green, eslint
no new errors, vitest 21/21, harness render of the Stage / Status cells + the dialog with real server output, no console
errors.

**28 Sep 2026 (late night) — TA / RMG / GM row buttons in one palette, feedback-due panel (`TaDecision.test.ts` 6;
server half in B-V2 `CLAUDE.md`):** ⚠️ an upload now WAITS at Sourcing until TA presses **Technical Screening**
(reverses tonight's "automatic" decision). **`crm/components/flowButtons.ts`** is the ONE colour vocabulary for row
buttons — `FLOW_BTN.primary` (sky, move forward) · `success` (emerald, Shortlist / Release) · `warn` (amber, Hold /
feedback due) · `danger` (rose, Reject) · `ai` / `aiOutline` (violet, the AI L1) · `manual` / `manualOutline` (indigo,
human rounds) · `neutral`; `FLOW_DONE_CHIP`; `roundHasStarted(when)` (unknown time = started). `Requirements.tsx`'s
`smallBtn` / `smallPrimary` / `smallSuccess` / `smallDanger` are now aliases of it (`smallAi`, `autoChip`, `autoIds`, the
TA ATS `shortlist` handler and five dead imports were removed). **`crm/components/TaDecision.tsx`** replaces
`TaBudgetDecision.tsx`: `taDecisionsFor(row)` (PURE — Technical Screening only when never sent and not held; Hold ⇄
Release; Reject; Self Withdraw, which alone survives past the TA stages), `TaFlowButtons`, `TaDecisionModal` (one
dialog per decision, reason required for Reject / Self Withdraw), `OverBudgetChip`, `TA_HOLD`, `TA_STAGES`.
**Applied Candidates ▸ Actions:** TA gets those buttons first on every row with a profile (the old ATS "Shortlist"
and resume "Reject" are gone; "Reject resume" stays only for a row with no candidacy); RMG / GM (`isRmg` now includes
`useCanApprove("profile.rmg_screening")`, so a GM sees the RMG buttons) Shortlist / Reject a Pending row, then choose
**AI L1** (`ChooseAiL1Modal` → `request-ai-l1`) or **Manual L1** (`GoManualModal`); TA's **Schedule AI L1** and **Slot
invite** appear only after `ai_l1_requested` (one button for resume and profile-only rows); `FeedbackButton` (L1 / L2)
is locked until the interview time, then amber "feedback due"; **Request L2** is disabled until the L1 has a verdict
(manual result or AI score). The ZIP results dialog has **Send all for Technical Screening**
(`POST /api/candidate-profiles/send-for-screening`). **ATS Status column removed** (the score ring stays).
`InterviewRouteChoice` (Screening Desk) now CHOOSES — AI L1 → `ChooseAiL1Modal`, no longer `ScheduleAiInterviewModal`;
`InterviewLadder` shows "Chosen — TA is scheduling it", gates its L2 on a finished AI L1 or a recorded manual L1
(`aiDone`), and its feedback button follows the same clock. **`crm/pages/dashboard/FeedbackDuePanel.tsx`** — "Interviews
over — feedback due" under the greeting on EVERY dashboard (`GET /api/dashboard/feedback-due`, the server picks the
login's rounds; renders nothing when none). Settings ▸ Operations gains "Interview feedback reminders". Verified: tsc
green, eslint no new warnings, vitest 14/14 (TaDecision + CandidateStatusBadge), `vite build` green.

**28 Sep 2026 (latest) — Applied Candidates for TA: buttons by stage, every button coloured, rounds pop-up,
chips = Stage column (`TaDecision.test.ts` now 6; server half in B-V2 `CLAUDE.md`):** (1) `taDecisionsFor(row)` reads
the SERVER's derived stage (`profile_status.stage.key`, fallback the stored stage): Technical Screening · Hold / Release ·
Reject only at **Sourcing**, otherwise Self Withdraw alone. (2) Per-row **Run ATS Scan removed** (ATS runs on every add);
the header button is "Score N pending" and shows only when unscored rows exist; `scan` / `scanProfile` / `smallScanning`
/ `AiThinking` import deleted. (3) **`flowButtons.ts` — no white button**: soft tinted fills for `warn` / `danger` /
`aiOutline` / `manualOutline` and the new `view` (sky — View profile, View resume), `edit` (teal), `withdraw` (fuchsia —
Self Withdraw), `neutral` (slate), solid `delete` (rose — Delete). (4) **Status cell** prints the round's time, a
free-text time as typed (`fmtDateTime12(when, when)`), or an amber "Time not set" for a Scheduled round with none.
(5) **Rounds column** = "N of M rounds done" + per-round verdict chips (AI L1 included; colours from
`roundResultTone`), the whole cell a button → **`crm/components/InterviewRoundsModal.tsx`**: every AI L1 link (expands
into `AiInterviewOverview`) and every human round (time, interviewer, verdict chip, feedback text; amber "no feedback"
once the time has passed), oldest first — no trip to the profile. `ROUND_KIND_LABEL` + `roundResultTone` live there.
The **Interview** column (was "AI Interview") shows AI details only on the AI route; the manual route shows a "Manual
route" chip + **Interviews (N)** button into the same pop-up; no route yet → "—"; AI chosen but unbooked → "AI L1 — to
schedule". (6) **Stage chips**: "Candidate Selected" → **"Customer Shortlisted"** (chips, `ui.tsx` Shortlisted label,
Offer gate copy); `candidateStageBuckets.STAGE_TONE` gives each stage ONE colour, used by BOTH the Stage column badge
(`CandidateStageBadge`) and its chip, and every chip carries its count from `meta.phase_counts`. Verified: tsc green,
eslint no new warnings, vitest 14/14 (TaDecision + CandidateStatusBadge), `vite build` green (the new tinted classes
are in the built CSS).

**28 Sep 2026 (last) — "My work today" desk on every dashboard + small interviews pop-up + modal clicks never
navigate (`pages/dashboard/WorkDesk.test.tsx` 2, `components/DataTable.portal.test.tsx` 1; server half in B-V2
`CLAUDE.md`):** (1) **`crm/pages/dashboard/WorkDesk.tsx`** replaces `FeedbackDuePanel.tsx` (deleted) under the greeting
on EVERY dashboard: a header ("N tasks waiting on you" · as of · refresh) + a CEO-style tab strip (gradient icon tile per
tab from `TAB_LOOK`, count chip amber / "All clear" green) over `GET /api/dashboard/desk` — the SERVER picks the tabs
(Feedback due · To schedule · Awaiting your call · To screen · Choose route · Upcoming · My queues). The remembered tab
(`localStorage["crm.desk.tab"]`, try/catch) wins if it still exists, else the first tab with work. A **feedback** item's
button opens `InterviewRoundsModal` IN PLACE (record the verdict without leaving the Dashboard; `onChanged` refetches the
desk); every other item is a `CrmLink` to `item.path`. (2) **`InterviewRoundsModal` is a `medium` pop-up now** — it used
`wide`, which in `Modal` means a FULL-PAGE takeover (that was the "opens a big screen"). Header "N of M done"; each
human round has **Add feedback** (amber, once the interview time has come) / **Edit** (teal) when the kind is in the
server's `interview-rounds/options.writable_rounds` — it opens the SAME `FeedbackModal` the Screening Desk uses (now
EXPORTED from `InterviewLadder.tsx`, label from `ROUND_KIND_LABEL`, `user_role` from `roundUserRole(kind)` — HR round →
HR, customer rounds → Customer, else RMG; HR rounds use `hr_results`), stacked on top; saving reloads the list and calls
`onChanged` so the Applied Candidates row refreshes. New **`crm/lib/interviewRounds.ts`** holds `ROUND_KIND_LABEL`,
`roundUserRole`, `roundResultTone` (moved out of the modal; `Requirements.tsx` imports from there). (3) ⚠️ **"Closing the
pop-up took me outside the page" — the real bug, on every tab with clickable rows**: `Modal` is portalled to `<body>`, but
React bubbles a portal's events through the COMPONENT tree, so any click inside a dialog opened from a table cell (its
Close X, the backdrop, a button) reached the row's `onClick` and navigated to the profile. New `ui.isOwnDomClick(e)`
(`currentTarget.contains(target)`) — `DataTable` rows and `CustomerGroupedList` rows only act on clicks inside their own
DOM; pinned by `DataTable.portal.test.tsx`. **Any new clickable container that can host a dialog must check it too.**
Also: `InvoicesPage` reads `?tab=` (the desk's Proforma queue lands on it); an unused `LayoutList` import left
`CustomerGroupedList`. Verified: tsc green, eslint clean on the touched files (Finance.tsx's `autoFocus` errors are
pre-existing), vitest 3/3 new, `vite build` green.

**28 Sep 2026 (final) — RMG / GM task board on the Screening Desk + Dashboard, "results to review", tab cleanup
(`crm/components/RmgTaskBoard.test.tsx` 2; server half in B-V2 `CLAUDE.md`):** (1) **`crm/components/RmgTaskBoard.tsx`**
renders `GET /api/screening-desk/tasks` as tiles (icon gradient from `TASK_ACCENT`, count, label; `TASK_ICON` maps the
server's icon names). Desk categories (`DESK_TASKS` in `ScreeningDesk.tsx`: feedback · results · screening · route ·
booking · decide · ai_failed) FILTER the queue (`?task=` to the server, which answers with the category's own rows);
page categories (approvals · jd · headcount · templates) open their list under the board, each row a `CrmLink`.
(2) **`ScreeningDesk.tsx` redesigned**: gradient hero ("N pending" + refresh), the task board, then either the active
task chip + "Show every candidate" or the screening tabs, with the filters behind a **Filters** toggle (open when any
filter is set). Deep links `screening-desk?task=<cat>&focus=<profile id>` (`readDeskLink`, re-read on `popstate`)
select and scroll to `#desk-row-<id>`; `reloadAll` refreshes queue + board after every action; `?task=approvals`
scrolls to `#rmg-approvals`. Rows with `new_results` get a green **New result** chip; the detail pane's
**`ResultsReviewBanner`** lists each finished interview (AI L1 / round · verdict · score · when · by · "Open report")
and **Mark reviewed** (`POST /api/screening-desk/results-reviewed`). (3) **`WorkDesk.tsx`**: RMG / GM tabs ARE the
board's categories (server), `lookOf()` dresses unknown keys from `TASK_ICON`/`TASK_ACCENT`, an **Open Screening Desk**
button appears when a screener tab exists, tiles use an auto-fill grid with wrapping labels, a feedback row has
Record feedback (pop-up) AND Open (desk / profile). (4) `router.tsx` `CRM_FILTER_KEYS` += `task`, `focus` (cleared on
every navigation); `CrmApp.openNotification` forwards validated `task` (`[a-z_]{1,32}`) and `focus` (digits) from bell
links. (5) **Requirement page**: the Draft → Sales Head → RMG Review → Sourcing **stepper is removed** (with
`STEPS`/`stepState`); a screener-only login (`useCanApprove("profile.rmg_screening")` and not TA / Sales / Sales Head;
Admin keeps everything) does not get **Applicants** or **Suggested Candidates** and always gets Applied Candidates +
Interview History. Same on the **opportunity page** (`screenerOnly`, both hooks always called). Verified: tsc green,
eslint no new errors, vitest RmgTaskBoard 2 + WorkDesk + OpportunitiesWorkspace + CeoDashboard + DataTable.portal
green, `vite build` green, desk + dashboard rendered light / dark / 400 px with mock data, no console errors.

**28 Sep 2026 (last) — Screening Desk search + every filter on screen (server half in B-V2 `CLAUDE.md`):** the search
box and the main filters are ALWAYS visible under the tabs (no longer hidden behind a toggle): search (name · email ·
phone · position · REQ / OPP number · customer · city) · Customer · **Position** (`options.positions`, scoped to the
chosen customer / opportunity; a foreign one is dropped) · Sort (+ Lowest ATS, Most experienced) · **More filters (n)**
panel: Opportunity · Applied by (TA) · **Whose move** (`next_owner`) · **Interview route** · **Experience vs position**
(`exp_fit`) · ATS score · Candidate type · **Location** (debounced like search) · Applied from / to · **Only candidates
with a new interview result**. Active filters show as removable chips with "Clear all" and the match count
(`FILTER_WORDS` / `FILTER_NAMES` / `filterWord`). The search input is `type="text"` on purpose — `type="search"` draws
a second native ×.

**28 Sep 2026 (night, last) — Dashboard = tiles, My Tasks page, profile page redesign + Next-step buttons, round-time
fix (`WorkDesk.test.tsx` 3, `StageActions.test.ts` 3, `lib/datetime.test.ts` 3; server half in B-V2 `CLAUDE.md`):**
(1) **`WorkDesk.tsx` now exports two views of `/api/dashboard/desk`**: `WorkDesk` (the Dashboard) renders the tabs as
TILES ONLY — each a `CrmLink` to the server's `tab.link` (RMG / GM categories → the Screening Desk on that task, the rest →
`my-tasks?tab=`), header button "Open Screening Desk" / "Open My Tasks"; no item list on the Dashboard any more. New route
**`my-tasks` → `MyTasksPage`** (gradient header, the tiles as a tab strip, `?tab=` read on mount + popstate, items with their
actions; a feedback item still records in the `InterviewRoundsModal` pop-up). `RmgTaskBoard` opens a PAGE category's list
from a deep link (`?task=jd`) — `activeTask` is now the raw task; `picked === undefined` means "follow the link".
(2) **Applied Candidates**: a TA-only login opens with **Applied by = themselves** (`myName` = `me.full_name || username`,
matched to `ta_owner_name`, "(me)" in the list) — not when `?q=` came from a notification (the candidate may be a
colleague's). (3) ⚠️ **Round times**: `lib/datetime.isoToIstInput(v)` is THE way to put a stored interview time into a
`datetime-local` field (aware → Asia/Kolkata wall clock; naive kept). `slice(0,16)` of the UTC instant moved the round 5h30
earlier on every edit — fixed in `InterviewLadder.EditRoundModal` and the profile's `InterviewRoundModal` (which now posts
the typed wall clock, not `toISOString()`). `ScheduleAiInterviewModal.toInputValue` is module-private now (legacy naive
stamps only). `InterviewRoundsModal`: "N of M done" leaves not-held rounds out (same tally as the row), "Feedback due" is
amber. (4) **`crm/components/handoverNote.ts` → `useHandoverNote(profileId, enabled)`** pre-fills the Submit-to-Sales
comment on the Screening Desk (`VerdictModal`), the profile's RMG banner and Applied Candidates (only an EMPTY field is
filled; "Written from the recorded interviews…" hint). (5) **`crm/components/StageActions.tsx`** — `stageActions(current,
allowed, exclude)` (PURE: forward / win / back / reject / withdraw, ordered; the generic "Rejected" dropped when a stage-specific
rejection exists; `BACKWARD_MOVES`, `CLOSING_STATUSES`) + `StageActionBar`. The profile header's **Next step** bar renders
`allowed_next_statuses` as coloured buttons (Sales at Sales Screening: Customer Screening · Sales Rejected · Self Withdraw);
a click opens `TransitionModal` with `initialStatus` (no dropdown). ⚠️ **The "Change Status" button and the separate
"Submit to Customer" button are GONE** (Customer Screening stamps the same date on the server). `panelMoves` keeps moves a
guarded panel already offers off the bar (RMG_Review → Sales / RMG Rejected for screeners; Shortlisted → Customer Approval
for Sales). (6) **Profile header redesigned**: gradient identity band (initials avatar, name, AI chip, contact + white
"View CV" pill, opportunity), `StageJourney` stepper over `CANDIDATE_STAGE_BUCKETS` (closed = the stage it closed in, red),
`RoundProgress`, five accent-barred `HeaderStat` tiles, the Next-step bar. Verified: tsc green, eslint no new warnings,
vitest 16 across the touched files, `vite build` green.

**29 Sep 2026 — hand-overs on the desk, Applied Candidates on the opportunity page for RMG / GM, customer slots
(server half in B-V2 `CLAUDE.md`):** (1) **`crm/components/HandedOverPanel.tsx`** — "Submitted to Sales — last 30 days"
(`GET /api/screening-desk/handed-over`: candidate · status chip · when · by · the recommendation on demand · Open
profile), rendered on the Screening Desk while `?task=decide` is active, reloaded with the task board. (2) `Requirements.tsx`
**exports `ResumesTab`**; `Opportunities.tsx` lazy-loads it (`RequirementResumesTab` — a static import would tie the two
route chunks, since Requirements imports `SuggestedCandidatesTab` from here) inside `ScreenerAppliedTab`, a new
**Applied Candidates** tab for a screener-only login (`screenerOnly && opp.requirement_id`; it fetches
`/api/requirements/{id}`). (3) `TransitionModal` slot copy: "TA is sent these slots … nothing is booked yet"; the label
reads Customer L1 only at Customer Interviewing. (4) Employees sort: "" = **Latest first** (the server default is now
recently updated), "Newest joiner first" = `date_of_joining`. Removed an unused `ArrowRightLeft` import.

**29 Sep 2026 (later) — customer slots in TA's Schedule form, Sales' feedback button (`crm/lib/interviewRounds.test.ts`
3; server half in B-V2 `CLAUDE.md`):** `crm/lib/interviewRounds.ts` gains `CUSTOMER_ROUND_KINDS` / `isCustomerRoundKind`,
`CUSTOMER_ROUND_ROLES` (Sales · Sales_Head · Sales Manager — mirror of the server), `isRoundNotHeld` (now also used by
`InterviewRoundsModal`), `isFeedbackDue` (the server's rule: start + duration, default 60 min, no verdict, held) and the
`CustomerSlotOffer` type + `offeredSlotsSummary`. `Profiles.tsx` `InterviewRoundModal`: in Schedule mode for a customer
round, `CustomerSlotPicker` lists the offer from `options.customer_slots` (only when its kind is this round) — one click
fills date (the IST wall clock, ready for datetime-local), meeting link, panel and a listed duration; a single slot is
picked automatically. Saving already emails the candidate the link + calendar invite. `isSalesUser` / `canWriteCustomer`
now include Sales Manager. The profile page shows a **"Customer feedback due"** banner to Sales / Sales Head / Sales
Manager with one "Add Customer L1/L2 Interview feedback" button per overdue customer round (opens the form in Feedback
mode). Applied Candidates: a sky "Customer offered: <slot> (+N more)" chip beside Schedule Customer L1 / L2
(`slotHint`, `ResumeRow.customer_slots`). Removed an unused `Fragment` import from `Requirements.tsx`.

**29 Sep 2026 — tabs, Back / Forward and scroll survive navigation (`crm/lib/pageState.test.tsx` 5;
`OpportunitiesWorkspace.test.tsx` resets the address + session per test):** reported — open an opportunity, go to another
page, come back: it opened on the first tab; Back / Forward did not step properly. **`crm/lib/pageState.ts`** —
`usePageTab(param, fallback, allowed?)`: the tab lives in the ADDRESS, every click PUSHES a history entry, popstate
re-reads it, and when the address names none the tab last used on that exact CRM path this session is restored
(sessionStorage `crm.tab:<path>#<param>`) and written back with replaceState. ⚠️ The default tab is ALWAYS written too —
an entry without it would fall back to the session memory (the LAST tab, not that entry's). Snap-to-first-visible
effects call `setTab(x, { replace: true })` so they add no history entry. `useSessionState(name, initial)` keeps a
list's page / search per path (`crm.state:`); `useChangeEffect` is the "filter changed → page 1" effect that skips its
mount run (a plain `useEffect` would wipe the restored page). Param names (all in `router.CRM_FILTER_KEYS`, cleared on
navigation): `tab` (main sections), `status` (list status chips), `hub` (Projects hub — its embedded Timesheets /
Invoices own `tab`), `opp_tab` (Opportunities workspace; an explicit `preferTab` still wins at mount), `rtab`
(requirement list inside the workspace), `phase` (Applied Candidates stage chips), `sub` (spare). Never `view`, `p`,
`cid`, `iid`, `ret`. Converted: Opportunity list + detail, workspace, Requirement list + detail + stage chips, Profile
(the old replaceState `selectTab` is gone — tab clicks now PUSH), Customers, Projects (hub + list + detail), Employees
(list + detail), Finance (POs · Invoices · TDS), Timesheets, Leave Applications, Template Requests, Candidates, Branch
Policy, PE detail, CRM Settings, Reports, Finance Reports, Users admin, Screening Desk; page + search on Opportunities,
Requirements, Employees, Customers, Projects, Invoices, Template Requests, Candidates. **Shell (`CrmApp.tsx`)**:
`HistoryButtons` (Back / Forward beside the menu toggle; disabled at the ends where the Navigation API says so) and
scroll memory — offsets remembered per address via a CAPTURE-phase document scroll listener (element scrolls do not
bubble and `<main>` does not exist while the login loads); `router.isPushNavigation()` tells crmNavigate's synthetic
popstate (new page → top) from the browser's Back / Forward (restore, retried every 80 ms for 2.5 s while data loads,
cancelled by the reader's wheel / touch); the scroller is `<main>` when its CSS overflow is auto (desktop), else the
window. `ui.Tabs` now has `role="tablist"` / `role="tab"` + `aria-selected` + `type="button"`. Verified in Chromium:
Settings tab → Reports → Back (tab restored) → Back → Forward; Opportunities "Closed" → an opportunity → Back ("Closed",
Pipeline T&M); Customers scrolled 900 px → Settings (top) → Back (900 px). tsc green, `vite build` green, vitest 180 pass
(the two failures are `brand.test` needing the runtime pages and `opportunitySchema` expecting "Remote" in
`WORK_LOCATION_OPTIONS` — neither touched here).

**29 Sep 2026 (evening) — Sales slots pop-up, three scheduling tabs on My Tasks, Sales' details prefilled
(`WorkDesk.test.tsx` 4; server half + migration 0112 in B-V2 `CLAUDE.md`):** (1) **`crm/components/CustomerSlots.tsx`**
is the ONE home of the customer's slot offer: `offerFor(offer, kind)`, **`SalesSlotsButton`** ("Sales slots (N)" → a
small pop-up: every slot, its link or "No link yet", panel, length, Sales' note, sent-by; optional Schedule button) and
`CustomerSlotPicker` (moved out of `Profiles.tsx`). Applied Candidates shows the button beside Schedule Customer L1 /
L2 (`slotHint`); the "Customer offered" chip and `offeredSlotsSummary` are gone. (2) **`InterviewRoundModal`**: a NEW
customer round takes the first slot, its link, the panel and the length automatically (TA clicks another slot if the
candidate prefers); the **meeting link is required** to schedule a customer round (the server refuses it too).
(3) **My Tasks**: tabs `schedule_customer` (Customer interviews) · `schedule_internal` (L1 / L2 interviews) ·
`schedule_hr` (HR interviews) replace "To schedule" (`TAB_LOOK`). Each item books IN PLACE through
**`crm/components/ScheduleRoundLauncher.tsx`** — customer / HR rounds → `Profiles.InterviewRoundModal` (lazy, Profiles is
a big chunk), `AI_L1` → `ScheduleAiInterviewModal`, `L1_Interview` / `L2_F2F` → the Screening Desk's `BookRoundModal`
(now EXPORTED from `InterviewLadder.tsx`, with its `Options` type; interviewer suggestions fetched from
`interview-rounds/options`) — plus the Sales slots button and Open. (4) The Sales Manager's `/api/me.roles` now carry
Sales + Sales_Head, so every role-based screen treats them as the Sales Head.

**29 Sep 2026 — Upload Resume form redesigned; Education / skills out, Current location + Note in (server half in
B-V2 `CLAUDE.md`):** the TA's "Upload resume" dialog on Requirement ▸ Applied Candidates now lives in
**`crm/components/UploadResumeModal.tsx`** (it was ~250 lines inside `Requirements.tsx`; `SOURCE_PORTALS` moved there too
and `EditResumeModal` imports it). The layout is a drag-and-drop resume zone first (file card with Replace / remove once
picked, "Filled N fields from the resume" chip). Then four section cards with gradient icon tiles and a ✓ when complete:
Who (name · email · phone · source as one-tap chips) · Experience & availability (yrs suffix, in/out-of-band hint
against `experience_min/max`, notice chips) · Compensation (LPA suffix, live "+N% hike asked", red chip when expected >
`budget_ctc_max` — it never blocks) · Location & note (Current location, Preferred location with "Same as current" /
"Job location" chips, Note ≤ 1000 with a counter). A sticky side panel holds the profile-strength ring + checklist, the
position (band · budget · location · must-have skills) and a "what happens next" tip. The footer holds the strength bar,
Cancel and **Upload & apply**, which fills with the XHR upload progress; **Ctrl/⌘+Enter** uploads. A field the parser
filled carries a violet **"from CV"** tag until TA edits it, and parsed values only ever fill EMPTY fields.
⚠️ **Highest education, Technical domain and Key skills are no longer fields** (user ask), but whatever `/api/resumes/parse`
read for them is still sent (`parsedExtras` → `education` / `technical_domain` / `skills`), so ATS, Suggested
Candidates and the candidate record lose nothing. The parser's `location` now pre-fills **Current location**, not
Preferred. New form fields `current_location` and `note`. The Applied Candidates row prints "Lives in …" and an amber
"TA note: …" line (`ResumeRow.application_details.current_location / note`). `dirty` guards Esc / X. Harness:
`src/__story/upl.tsx` + `upl.html` (parse mocked via Playwright route). Verified: tsc green, eslint clean on the new
file, `vite build` green, rendered light / dark / 400 px with no console errors.

**29 Sep 2026 — Finance's billing chain on the Dashboard + the PO renewal panel (server half in B-V2 `CLAUDE.md`):**
(1) `WorkDesk.tsx`: Finance's tiles, first: **Approved timesheets** (COMING UP) → **Proformas to convert** (YOUR MOVE)
→ **Tax invoices issued** (DONE), each linking to My Tasks on that tab. `DeskTab` gains `stage` (the small caption
above the label) and `info`: an info tab never counts in "N tasks waiting on you", and its count chip is brand-blue,
not amber (it reads "None" at zero, not "All clear"). `TAB_LOOK` adds `fin_timesheets` / `fin_proformas` /
`fin_invoices`. (2) **`crm/pages/dashboard/PoExpiryPanel.tsx`** replaces `CrmDashboard`'s `PoExpiryWarnings` one-line
strip. That strip was built on the dead alpha classes `border-warning/40` and `bg-warning-soft/60`, so it rendered
grey. Same endpoint (`/api/purchase-orders/reports/expiry?days=45`). The panel has a header with "All purchase
orders" and a collapse chevron (remembered in `localStorage["crm.dash.poExpiry.open"]`, wrapped in try/catch).
Below that, three `StatTile`s: Ending in 45 days (count + balance still to bill), Already expired (count + balance
left unused), and Next to lapse. The first two switch the list. The list is a searchable table (PO link · customer ·
end date · days chip, red within 7 days or expired · used % bar · balance) showing 6 rows with "Show all N".
Expiring POs sort soonest first; expired POs sort most recently lapsed first. A 403 renders nothing (Sales also
mounts it). Harness: `src/__story/fin.tsx` + `fin.html` (desk + expiry mocked via Playwright routes). Verified: tsc
green, eslint clean, `vite build` green, rendered light / dark / 400 px with no console errors.

**29 Sep 2026 (night) — schedule form redesign, the Customer L2 hand-off, friendly "not found" (`CustomerSlots.test.ts` 3;
server half + migration 0113 in B-V2 `CLAUDE.md`):** (1) **`Profiles.InterviewRoundModal` Schedule mode is rebuilt**: a
round header (name from `ROUND_KIND_LABEL`, locked when opened for a round, "Customer's / Karnex / HR panel" chip), then
three numbered `ScheduleStep`s whose number turns into a tick when complete — **When** (the customer's slots as cards +
"Or another time (IST)" + a Length segmented control), **Meeting link** (icon input, https check, required for customer
rounds), **Panel** (customer name, or employee search + external name) — a note, "More options" (category · user role)
and a summary strip that says exactly what the candidate is emailed, or what is still missing (`scheduleMissing`, the same
rules `submit` enforces). Feedback mode is unchanged. The Schedule / Feedback switch shows only to someone who can do both
(TA gets no one-button bar). Picking a slot takes ITS link and clears a link carried over from another slot. `SCHED_CONTROL`
is the form's own control class (`inputCls` ends in `w-full`). The dead `bg-surface-2/40` on the switch is fixed.
(2) **`CustomerSlots.CustomerSlotPicker`** is now a radio grid of slot cards (calendar tile with weekday + day, time large,
"Customer link included" / "No link — add it below", tick ring); `slotParts(value)` (PURE, exported) splits the stored IST
wall clock without any zone conversion. (3) **`TransitionModal`**: moving to "Customer L1 / L2 Interview" no longer asks
for Feedback — the field becomes "Note for TA (optional)" (it goes to TA with the request); a note is required only for
rejections, backward moves and the closing verdict. (4) **Applied Candidates** offers Schedule Customer L2 at L1_Feedback
OR L2_Feedback. (5) **`ui.ErrorBox`**: a `"<Thing> not found"` message renders as "It may have been removed, or it is not
shared with your role" with ← Go back (every screen at once); "cannot view" joins the role-message patterns. The
requirement page sends a `tab=resumes` deep link to **Applicants** for a role without Applied Candidates (plain Sales) and
`RequirementApplicantsTab` pre-fills its search from `?q=`. Verified: tsc green, eslint 0 errors, vitest (CustomerSlots 3,
WorkDesk 4, interviewRounds 2), `vite build` green, the schedule form rendered at 1280 / 400 px with no console errors.

**29 Sep 2026 (late) — Sales works from My Tasks; the Submit-for-approval pop-up redesigned (`WorkDesk.test.tsx` 5;
server half in B-V2 `CLAUDE.md`):** (1) **`crm/components/SalesDeskActions.tsx`** — `SalesItemActions` renders one Sales
item's buttons: for `sales_submit` / `sales_response` / `sales_decide` the server's `allowed` through `stageActions`
(backward moves and Self Withdraw left to the profile, `deskMoves`); "Submit terms" / "Resubmit terms" (`sales_terms`);
Approve · Send back · Reject (`sales_approval`); "Reply to HR" (`sales_budget`); read-only for `sales_waiting`.
`SalesActionLauncher` opens the matching dialog — `Profiles.TransitionModal` (now EXPORTED, lazy-loaded like
`ScheduleRoundLauncher`), `SubmitForApprovalModal`, `SalesHeadDecisionModal`, `BudgetReplyModal`. `TermsLine` prints the
submitted rate + onboarding under approval / waiting items. `WorkDesk.tsx`: `TAB_LOOK` for the seven `sales_*` tabs,
`DeskItem` layers the Sales fields, My Tasks routes any `sales_*` tab through `SalesItemActions` and refetches after a
move. (2) **`OfferApprovalGate.SubmitForApprovalModal` redesigned** (`medium`, `dirty`): a gradient hero (initials,
name, "Customer shortlisted", opportunity) with the journey Customer shortlisted → **Sales Head approval** → HR
Discussion; a "sent back" banner (`sentBack`); the **rate** with a Hourly · Monthly · Yearly segmented control, a big ₹
input with its unit suffix, chips (≈ ₹ a year · Within budget / Over budget by … · ±% vs expected) and one-click "Use
expected" / "Use budget", plus a **budget check** — bars on one scale for Current CTC · Expected · Budget (band) · this
rate; the **onboarding date** with Next Monday · In 2 weeks · 1st of next month picks and "Monday, 5 Oct 2026 · in 6
days" (amber when in the past); the note with a counter; and a "Sales Head receives" summary. New optional props
`currentCtc`, `approvedBudgetLac` (LAC), `budgetBand`, `opportunityLabel`, `sentBack` — the profile page and My Tasks
pass them; Applied Candidates passes `sentBack`. Same endpoint and payload. Copy fixed everywhere to **HR Discussion**
(was "Pre Onboarding") — the profile banner, `SalesHeadApprovalBanner`; the profile banner reads "Sales Head sent the
terms back — revise and resubmit" / "Resubmit the terms" on `terms_sent_back`. Dead alpha classes `bg-surface-2/50` and
`border-danger/40` in the budget dialogs fixed; `autoFocus` removed from the decision note (a11y lint). Verified: tsc
green, eslint 0 errors, vitest WorkDesk 5/5, `vite build` green, the pop-up rendered at 1280 / 400 px and My Tasks' Sales
tabs with no console errors.

**29 Sep 2026 (night) — Sales Head decision pop-up, schedule form v2, HR desk + HR dashboard (`WorkDesk.test.tsx` now 6;
server half in B-V2 `CLAUDE.md`):** (1) **`OfferApprovalGate.tsx`** now has ONE set of shared pieces both dialogs use —
`CandidateHero` (gradient identity + the "where this sends them" steps), `SectionTitle`, `RateInput` (unit segmented
control + the big rupee input), `convertRate`, `BudgetCheck` (current · expected · budget · rate bars), `OnboardingPicker`
(date + Next Monday / In 2 weeks / 1st of next month + "in N days"). **`SalesHeadDecisionModal` redesigned** (`medium`,
`dirty`): a decision switch (Approve · Send back · Reject, `DECISION_LOOK` — hero colour, steps, button gradient, wording)
so a change of mind needs no second dialog; on Approve the rate in the unit Sales quoted with "Sales quoted …", a "You
changed the rate · Undo" chip, budget chips + bars, the onboarding picker with "Undo — Sales said …"; otherwise the terms as
two read-only cards; note starters per decision (`NOTE_PICKS`, they append); a "what happens next" line. New optional props
`expectedCtc`, `currentCtc`, `approvedBudgetLac`, `budgetBand`, `opportunityLabel` (My Tasks passes them; the banner and
Applied Candidates still work without). Same endpoint + body. (2) **`Profiles.InterviewRoundModal` schedule v2**: no duplicate
banner (`WizFormShell bare`; the Modal title names the round — "Schedule HR Round"); the panel step shows a chosen employee
as a card with **Change**, the search lists "+ Someone not on the list (external)" LAST, and the name box appears only for
an external panellist or a customer round (`panelExternal`); lengths read "30 min · 1 h · 1 h 30" (`durationLabel`).
(3) **My Tasks for HR** (`WorkDesk.tsx`): HR discussion ("Request HR round" posts `l2-request {round:"HR"}` in place) ·
HR interviews (Join link, https only, + "Panel:") · Pre-onboarding · Joining soon · Joined · Leaving (`TAB_LOOK`).
(4) **HR dashboard** (`CeoDashboard.PeopleTab`, shared with the CEO's People tab): `PlacementsPanels` after "How the year
unfolded" — internal vs external stacked bars per bucket, a mix dial + counts (rules as hints), and by customer (no money);
the four name-list panels are replaced by **`PeopleDirectory`** — one panel, tabs On notice · Joined · Placed · On the
bench · Left with counts, a search box, people as avatar cards (name → employee, code · role, a chip: last day in N d /
joined / left / cost per month / Internal–External), 12 at a time with Show more. `PeopleList` removed.
Verified: tsc green, eslint 0 errors on the touched files, vitest WorkDesk + CeoDashboard + CustomerSlots, `vite build` green.

**29 Sep 2026 (night) — interviews pop-up, profile Overview, Submit-to-Sales checklist, right-click "open in new tab"
(server half in B-V2 `CLAUDE.md`):** (1) **`InterviewRoundsModal` redesigned**: summary band (N of M done, progress bar,
Done · Upcoming · Feedback due · Not held chips) + a timeline — one card per interview, icon tile by who runs it
(`FAMILY`: AI violet · Karnex technical indigo · customer sky · HR emerald), verdict chip, meta (time · length ·
interviewer · mode · join link while upcoming), feedback as a quote, "Record / Edit feedback". ⚠️ **Saving feedback
closes the pop-up** (every role): `onChanged(msg)` now carries the server message and the caller toasts it
(WorkDesk, Requirements). (2) **Profile Overview redesigned** into sections (`OverviewSection`): Commercials (big ₹ … L
inputs + hike chip) · Hand-offs (stamped dates as steps) · Locations (customer vs candidate vs preferred, with a
"lives in / willing / relocation likely" chip; **owners — TA / Sales / RMG — can now fill the two candidate locations**,
not only HR) · Onboarding & employee record · Documents & notes · a sticky save bar. An amber "Location details
missing" banner tops the tab. `OverviewTab` is exported (story harness). Dead `bg-surface-2/60` classes fixed there.
(3) **`crm/components/SalesReadinessPanel.tsx`** — "What Sales needs" checklist inside all three Submit-to-Sales
dialogs (Screening Desk `VerdictModal`, profile RMG banner, Applied Candidates); missing items get inline inputs →
`PATCH …/sales-details`; `useHandoverNote` now also returns `checks` / `setChecks` (`SalesCheck` type). Dialogs are
`medium` for the sales verdict. (4) **`crm/components/RowLinkMenu.tsx`** — right-click a list row → Open · Open in new
tab · Open in new window · Copy link (Shift+right-click = the browser's menu); Ctrl/⌘+click and middle-click → new tab.
`DataTable` and `CustomerGroupedList` take **`rowHref(row) → CRM path`** (without `onRowClick` a click navigates there);
every `onRowClick={(r) => crmNavigate(\`x\`)}` list got the matching `rowHref`, `CustomerScopedTable` takes `href`, the
profile card grid has it built in. **New clickable lists: pass `rowHref`.** Verified: tsc green, eslint clean on new files,
vitest DataTable.portal + WorkDesk + OpportunitiesWorkspace 19/19, `vite build` green, pop-up / Overview / checklist /
menu rendered light + dark + 400 px with no console errors.

**29 Sep 2026 (latest) — role chips name what you hold; Sales billing tabs; sectioned My Tasks
(`pages/dashboard/groupBySection.test.ts` 3; server half in B-V2 `CLAUDE.md`):** `CrmApp.displayRoles(me)` /
`roleTitle(me)` read the server's `display_roles` (roles HELD, no implied ones) ranked CEO · Admin · Sales Head ·
custom roles · the rest — the header chips and the greeting chip use them, so a Sales Manager reads "Sales Manager"
(`me.roles` still carries "Sales" for role checks). `Me` gains `display_roles` / `sees_team`. `WorkDesk.groupBySection`
renders any tab whose items carry `section` as grouped lists with a count per group (customers on the Sales billing
tabs; Sent back · Ready to submit · With Sales Head on **"Submit to Sales Head"**, whose waiting rows print
`TermsLine` and no button). `TAB_LOOK` adds `sales_timesheets` / `sales_invoices_pending` / `sales_invoices` /
`sales_collections`; `SalesDeskActions.SALES_BILLING_TABS` keeps them out of `isSalesTab` (plain links).

**29 Sep 2026 (late) — AI report links, AI Costs, HR desk v2, Candidate Profiles directory redesign
(`crm/pages/profiles/profileColumns.test.tsx` 3; server half in B-V2 `CLAUDE.md`):** (1) ⚠️ **`AiInterviewOverview` called
`/candidate-profiles/…/summary` WITHOUT `/api`** — every AI verdict card said "Not Found". Fixed; a cross-check of every
`crm*()` call against the backend's routes found no other. `AiInterviewOverview` now exports **`useCanOpenAiReport()`** and
**`AiReportLink`** (the one "Full AI report" button, or "ask RMG or TA"); `InterviewRoundsModal` shows it on every AI card
and opens the latest finished AI verdict by default; Applied Candidates' "View report" is for every role that can open the
report (was TA only) and opens in a new tab. (2) **Profile header**: the AI L1 chip in `RoundProgress` is a link to the
full AI report (`aiReportLink`), and **"View feedback" opens `InterviewRoundsModal`** (every round, AI verdict open) instead
of switching tabs. (3) **AI Costs**: `summary.estimated_usd` / row `estimated_usd` (types in `api/aiCosts.ts`) — the Interview
spend tile says "incl. ₹x estimated", an "estimated" chip on rows whose audio was estimated, and the footnote explains the
pre-28-Sep estimate; `inr()` prints paise under ₹100 (a ₹0.40 interview read ₹0). (4) **My Tasks for HR**: `TAB_LOOK` for
`hr_leave` · `hr_records` · `hr_bench` · `hr_celebrations`; an HR-only login gets no Upcoming / My queues tiles (server).
(5) **Candidate Profiles directory redesign** (`profiles/ProfilesListPage.tsx`): a gradient header card with the **stage
strip** — `CANDIDATE_STAGE_BUCKETS` chips in `STAGE_TONE` colours with the server's exact counts (`with_phase_counts`,
`meta.phase_counts`; first chip "In pipeline" = all − closed; "Closed" sets `bucket=rejected`), the chosen stage in the URL
as `f_stage` (`useProfileFilters.phase`, sent as `phase`, also on the export). The "In pipeline / Closed" segmented control
left `ProfileToolbar` (the strip replaces it) and `ProfileSummaryStrip.tsx` (page-only counts) is DELETED. New columns
(`profileColumns.tsx`): **Stage** (`phase`, `CandidateStageBadge`), **Next interview** (round · 12-hour date & time · "in 5 h",
amber within 24 h, "no link" when the meeting link is missing), and one **`RoundCell`** column per round (`ROUND_COLUMNS`:
Technical L1 · L2 · L3/L4 · Customer L1 · L2 · HR — verdict chip in `roundResultTone`, date & time, panel, two-line feedback
with the full text on hover; "Upcoming" / "Awaiting feedback" when no verdict). Default layout: candidate · opportunity ·
stage · status · next interview · AI · ATS · the five round columns · exp · opp exp · notice · applied · TA; saved layouts get
them through the server's `announce`. Harness `src/__story/prof.tsx` (+ `prof.html`, mocked fetch). Verified: tsc green,
eslint 0 errors on the touched files, vitest profileColumns 3 + InterviewCosts 2, `vite build` green, directory rendered
light + dark with no console errors.

**29 Sep 2026 (last) — every page on one header, TA's Opportunities, candidate page, calendar, emails, employees,
reports (server half + migration 0114 in B-V2 `CLAUDE.md`; UI only unless noted):** new **`crm/components/PageHeader.tsx`**
— `PageHeader({icon, title, subtitle, eyebrow, accent, stats, actions, children})`, `HERO_ACCENTS` (brand · ocean · teal ·
violet · amber · slate · rose), `HERO_BTN` (glass) and `HERO_BTN_SOLID` (literal `#fff` / `#1d4ed8` — the dark theme remaps
`bg-white` / `brand-*`). It now tops Candidates, Opportunities (TA list), Calendar, Emails, Employees, Reports, Customers,
Projects, Project Employees, Timesheets, POs, Invoices, TDS, Holidays, Leave Applications, My Leave, Payroll, Template
Requests, Access Control, Settings, Support Tickets and Financial Reports. ⚠️ `ProjectEmployeesPage`,
`TimesheetsListPage`, `PurchaseOrdersPage` and `InvoicesPage` gained an optional `embedded` prop (default off): inside the
Projects hub they render a compact row, never a second header. Detail pages got gradient identity bands in the profile
style: candidate (`CrmCandidates.tsx` — summary chips, documents strip, icon tabs, timeline Education / Experience, skill
cloud, Linked Opportunities cards), requirement / "inside an opportunity" (`RequirementDetailPage` — six fact tiles,
`req.customer_name`, never "Customer #N"), employee, customer, project, PO and invoice (a Proforma band is amber).
**TA's Opportunities** (`RequirementsListPage`): the "Requirements" title is gone (the workspace no longer prints its own
title either), stage tabs are a pill strip in the header, rows show id chip · priority · experience · customer +
location · positions · budget · status · target date with an overdue chip. ⚠️ Functional: the **Active** tab now asks for
`SOURCING_STATUSES` (Open · Posted · In progress) on New / Active deals, sent as ONE CSV `status` (the multi-status
`Promise.all` fan-out is gone), and **`crm/lib/useRefetchOnFocus.ts`** re-reads the requirement list / detail and the
opportunity list / detail when the window regains focus (≥ 15 s apart; the detail pages re-read quietly, no spinner) so a
deal Sales closed or held shows in every open login. **Apply to Opportunity** (`ApplyToOpportunityModal`) redesigned —
hero, radio cards with "N of M open" · stage · location, match rings for candidates — and ⚠️ a recruiter-only TA
(`useHasRole("TA") && !useHasRole("Sales","Sales_Head","RMG")`, hooks unconditional) sends `sourcing=true` and sees
"Only opportunities open for sourcing are listed." **Calendar**: toolbar as a joined Prev / Today / Next, colour by who
runs the round (AI purple · technical indigo · customer sky · HR emerald — ⚠️ Tailwind `violet` is remapped to navy here,
use `purple`), a legend with counts, an Agenda panel for the picked day (clicking a day header picks it). **Emails**:
status as a segmented strip, types as one pill strip, inbox rows with avatar / relative time / status chip, card-style
reading pane with the failure reason as a red notice. **Employees**: Email folded under the name and Department under the
designation (the separate columns are gone), deployed / bench chips say "on this page". **Reports**: the tabs are a card
picker (keys, `?tab=`, Revenue gating unchanged). Harnesses: `cand`, `reqs`, `cal`, `emp`, `hub` (`src/__story/*.tsx` +
`*.html` + `*-shot.mjs` in the working copy). Verified: tsc green, eslint no new errors (four pre-existing `autoFocus`),
vitest 51 across the touched pages' tests, `vite build` green, every page rendered light / dark / 400 px without errors.

**29 Sep 2026 (night, last) — filters on every My Tasks tab (`WorkDesk.test.tsx` now 7; server half in B-V2
`CLAUDE.md`):** new `crm/pages/dashboard/taskFilters.tsx` — PURE `facetOptions(items, customer)`, `filterItems(items, f)`,
`statusOf(chip)` ("To submit · month ended 29 d ago" → "To submit", "12 days overdue" → "Overdue"), `monthLabel("2026-09")`
→ "Sep 2026", and `TaskFilterBar`: search (title · subtitle · chip · section · customer · project · month) + Customer ·
Project (scoped to the chosen customer; a foreign project is dropped) · Month (newest first) · Status · Priority (Urgent /
Needs attention / On track, from the item's tone) + "N of M" + Clear. ⚠️ A control renders only when it can narrow the
list (≥ 2 values; statuses only while ≤ 12 distinct), so every role's tab gets exactly the filters its items support —
Sales / Finance billing tabs get customer · project · month · status, candidate tabs customer · month · status, HR
tabs search · month · priority. `MyTasksPage` fetches `/api/dashboard/desk?full=true` (the Dashboard keeps the plain
call), keeps ONE filter per tab (switching back keeps it), filters BEFORE `groupBySection` (the customer headers count
what is shown), and says "Nothing matches these filters · Clear filters" instead of "All clear". `DeskItem` gains
`customer` / `month` / `project`. Controls use `CONTROL` (never `inputCls`). Harness `src/__story/tasks.tsx` (+
`tasks.html`). Verified: tsc green, eslint clean, vitest WorkDesk 7/7, `vite build` green, rendered 1400 px light /
dark and 400 px with no console errors.

**29 Sep 2026 (night, after filters) — Employee Profile tab: one page, core details first
(`crm/lib/employeeFields.test.ts` 4; server half — the hand-off date and half-day Present Days — in B-V2 `CLAUDE.md`):**
user ask with screenshots — "only the required details on the Employee page; make adding details easy, not like this" (a
7-step wizard of read-only boxes, most "—"). `EmployeeProfileWizard`, `EmployeeReviewStep`, `EmployeeDetailsSection`,
`OfficeDetailsSection` and `AttendanceRuleSection` are GONE (and the unused wizard imports / TITLES · GENDERS · BLOOD_GROUPS ·
EMPLOYMENT_TYPES copies). **`crm/lib/employeeFields.ts`** (PURE) is the ONE field list: `EMPLOYEE_CARDS` job · personal ·
attendance, each field `core` (always shown, a blank one is flagged and counted) or optional (shown once filled, else behind
"Add more details"), `mandatory` = the two the server needs (first name, official email); `visibleFields` / `hiddenFields` /
`missingCore` / `coreCount` / `seedValue` / `toApi` / `changedPayload` (a save sends ONLY the fields that changed) /
`displayValue` / `validationError`. `Employees.tsx` Profile tab = `EmployeeProfile`: `ProfileCompleteness` (ring "15 of 16
key details recorded" + one "+ <field>" chip per gap that opens the owning card on that field) → `DetailsCard` Job details |
Personal details (+ CV upload) side by side (xl) → Projects → Addresses ("Add address" when empty) → Leave Balances (leave
types with nothing accrued / taken / left are hidden behind "Show all N leave types"; the carry-forward / LOP tiles only when
non-zero) → **More details** (`MoreSection`, collapsed, mounts on open): Education · Experience (compact empty lines) ·
Attendance rule ("Follows the branch / project policy" when unset) · Separation ("Record resignation"; a RESIGNED person's
separation card moves to the top instead). `DetailsCard` reads as a two-column list with an amber "+ Add" on a blank core
field; edit = the core + filled fields as a form, optional blanks under a dashed "Add more details (N)" box; pickers come from
`useEmployeeMasters` (departments · designations · active people via `fetchAllMaster`). CTC follows the field grant (hidden
without view, disabled without edit). `SectionCard` gained `subtitle` + `editLabel`; `fmtDate` prints "7 Sept 2026". Harness
`src/__story/empd.tsx` (+ `empd.html`, `CrmRouter` on `employees/:id`, mocked fetch). Verified: tsc green, eslint clean,
vitest employeeFields 4/4, `vite build` green, rendered light / dark / 400 px (read, edit, More open) with no console errors.

**29 Sep 2026 (night) — Candidate Profiles: latest change first (server half in B-V2 `CLAUDE.md`):**
`profiles/ProfilesListPage.tsx` `DEFAULT_SORT` is now `last_activity:desc` (was AI score); the "Sorted by" line reads
"Latest change, newest first", and whenever another sort is active (a header click, or a sort saved in the user's layout)
a **Latest first** chip beside it switches back (saved to the layout like any header sort).

**29 Sep 2026 (night, GM desk) — GM billing tiles, off-desk task items, more Screening Desk filters
(`crm/components/RmgTaskBoard.test.tsx` now 4; server half in B-V2 `CLAUDE.md`):** (1) `RmgTaskBoard` knows the GM's four
billing categories (`TASK_ICON` clock · receipt · hourglass · rupee, `TASK_ACCENT` per key) and `info` categories (count in
brand blue, "None" at zero, not counted in "N pending"); they are page categories, so the list opens under the board with a
link per row (Review & approve · Raise / Reissue Proforma → the timesheet, Open Proforma / invoice → the invoice). The
Dashboard's `WorkDesk` needs no change — the server sends the tiles with `stage` / `info`. (2) **A task tile never opens onto
nothing**: `offDeskItems(category)` = a desk category's items whose candidate is not in `desk_ids` (moved on to Sales / the
customer); while that task is active they are listed in an amber "N of “…” are past the desk" box under the board, each with
its own link, and a result row gets **Mark reviewed** (`POST /api/screening-desk/results-reviewed`, then the board reloads).
The queue's empty state says so ("No one in “…” is on the desk — open them from the list above") and the task chip reads
"· N on the desk". `TaskItemList` takes an optional `extra(item)` button. Tile labels wrap to two lines (no `sm:truncate`).
(3) **`ScreeningDesk.tsx` More filters** gains AI L1 outcome · Manual L1 verdict · Expected CTC vs budget · Notice period ·
Experience min–max · Position priority · Waiting since applying (all in the URL-free `Filters`, the query, the active-filter
chips via `FILTER_WORDS` / `FILTER_NAMES`, and the "More filters (n)" count). Harness `src/__story/desk.tsx` (+ `desk.html`).
Verified: tsc green, eslint clean, vitest RmgTaskBoard 4 + WorkDesk 7, `vite build` green, desk rendered (results past the
desk, GM billing list, More filters open) with no console errors.

**29 Sep 2026 (night, very last) — Sales rung tiles (server half in B-V2 `CLAUDE.md`):** `WorkDesk.tsx` `TAB_LOOK` gains
`renewals` · `joining_soon` · `team_stuck` · `team_timesheets` · `team_collections` · `head_pace` · `head_stuck` ·
`head_lost` · `head_collections` · `head_po_renewals` (existing icons only). They are plain-link tabs (no `sales_` prefix),
so My Tasks lists them with their Open buttons and the customer / salesperson sections.

**30 Sep 2026 — pop-ups and form wizards redesigned (user ask: "Schedule manual L1, Edit applicant, Hold / Reject /
Self Withdraw, the Candidate, Customer and Opportunity forms — best of best, the same for every role";
`dialogKit.test.tsx` 2, `ScheduleManualRoundModal.test.ts` 2; server half in B-V2 `CLAUDE.md`):**
(1) **`crm/components/dialogKit.tsx`** is the ONE vocabulary for small workflow dialogs: `DialogHero` (gradient header —
icon tile · eyebrow · title · the person pill · a "where this sends them" strip), `DialogSection` (numbered step card, the
number turns into a tick), `QuickPicks`, `ReasonBox` (counter + one-tap phrases that append), `WhatHappens`,
`DialogActions` (Cancel + tone-gradient confirm, a left hint line, Ctrl/⌘+Enter), `DialogFailure` and **`DecisionDialog`**
(decide · say why · confirm; `onConfirm(note)` posts and THROWS on refusal — the message shows in the dialog and the button
re-enables, so callers no longer pass `onError`). `DIALOG_TONES` are Tailwind palette gradients (brand · indigo · emerald ·
amber · rose · fuchsia · purple · sky · slate). **`ui.Modal` gained `hero`**: a full-bleed header shown INSTEAD of the title
bar, the close button floating on it (`title` still names the dialog for screen readers). ⚠️ `bg-white` is remapped in dark
mode (`styles.css`) — on a gradient use `bg-[#fff]` / `text-[#1e293b]`. (2) **`ScheduleManualRoundModal`** is the ONE
Technical L1 / L2 booking dialog — it replaced the two copies in `Requirements.tsx` / `Profiles.tsx` and the ladder's
`BookRoundModal` (deleted; `ScheduleRoundLauncher` and `InterviewLadder` use the new one): four numbered steps (who · when with
quick times — PURE `quickTimes(now)` · meeting link with the provider named — PURE `meetingProvider` · note), "Still needed: …",
what the candidate / TA are told. The link is required everywhere now; the interviewer is required for an L1 unless the caller
says otherwise (`interviewerRequired`, the ladder's RMG / GM booking leaves it blank = themselves). (3) **Edit applicant** is
`UploadResumeModal.EditApplicantModal` (the old `EditResumeModal` in `Requirements.tsx` is gone): the Upload form's design —
section cards with ticks, source / notice chips, hike + budget chips, Current location, a "From the resume" card (education ·
skills, resume rows only), and a side panel with the profile strength, **What changed** (old → new per field) and the
position; Save stays disabled until something changed. `ctcToRupees` (exported) replaced the inline copy. `ResumeDropZone`,
`Chips` and `NOTICE_CHIPS` are exported and shared with the New Candidate wizard. (4) **Decisions on `DecisionDialog`**:
`TaDecisionModal` (Technical Screening · Hold · Release · Reject · Self Withdraw — `DIALOG` specs with quick reasons and the
consequences), `GoManualModal` / `ChooseAiL1Modal` (`InterviewRouteChoice.tsx`), and the new **`ScreeningDecisionModal`**
(Shortlist / Reject at RMG screening — replaces the Screening Desk's `DecisionModal` AND the Applied Candidates copy). All take
an optional `context` (the position, printed under the name). `RmgVerdictHero` heads the three Submit-to-Sales / Reject verdict
dialogs (Screening Desk `VerdictModal`, Applied Candidates, the profile's RMG banner), whose buttons moved into `DialogActions`
footers; `FeedbackModal` got a hero too (tone by who runs the round) and a `candidateName` prop. (5) **The wizard chrome is
ONE implementation — `crm/components/wizard/index.tsx`; `WizardChrome.tsx` is DELETED** (its section copy moved in;
`sectionHelper(key, title, "customer")` for the customer wording). `WizardTopBar` is a full-bleed gradient header (icon ·
eyebrow · "Step N of M · <step>" · title · subtitle · Save draft / Reset / autosave on glass · a completion ring · a segmented
strip, one segment per step coloured by status) — pass it as `Modal hero=` or `WizardShell topBar=`. **`WizardFrame`** is the
body both hosts share: the rail (`RailSummary` "N of M done" + bar, `WizardStepper` icon tiles — `STEP_ICONS` by step key,
`stepIcon()`; states current · done · needs attention · in progress · not started · locked, a locked step always reads
neutral) beside the scrolling content column; `WizardShell` (candidate, branch, project, PO) and the Modal-hosted Customer /
Opportunity forms all use it. `SectionHeaderBanner` takes `stepKey` (icon) and `step` ("STEP 2 OF 5"); `WizardStepCard` takes
`width` narrow · normal · wide · full; `WizardFooter` takes `nextTitle` / `prevTitle` ("Next: Professional"); new
**`WizardGroup`** (icon tile · title · hint · tick · grid of 1–4 cols) splits a long step into blocks. ⚠️ `.crm-wizard
button.min-w-0` is styled as an INPUT — never put `min-w-0` on a chrome button. `WizardField` / `FormRenderer` icons now sit
at `top-[21px]` (the 42px control), not the middle of control + helper text (they drifted under helper chips); the
Opportunity form's "fill this next" cue is an outline clear of the label, not a ring hugging it. (6) **New / Edit Candidate**:
the resume step is the shared `ResumeDropZone`; Personal = Name (4 across) · Contact · About (gender as chips) · Address
("Permanent = current"); Professional = Experience (yrs suffix, notice chips) · Where & who; Compensation = Pay (Lac suffix,
hike chip) · Resignation (a switch). Same fields, payload and rules; `CandidateFormModal` is exported (story harness).
Removed unused `fmtMoney` (CrmCandidates) and `OPPORTUNITY_TYPES` import (NewOpportunityForm) and the `autoFocus` on the email.
Harness `src/__story/forms.tsx` (+ `forms.html`, `?w=candidate|candidateEdit|customer|opp|schedule|edit|hold|reject|withdraw|
screen`). Verified: tsc green, eslint no errors on the touched files, vitest dialogKit 2 + ScheduleManualRoundModal 2 +
TaDecision 6 + OpportunitiesWorkspace 13, `vite build` green, every view rendered light / dark / 400 px with no console errors.

**30 Sep 2026 — Admin / CEO "My work today" = their own decisions only (server half in B-V2 `CLAUDE.md`):** the
server now sends Admin / CEO just `opp_approvals` + `sales_approval`; `WorkDesk.tsx` `TAB_LOOK` gains `opp_approvals`
(Handshake, blue → indigo). Its items are plain links to the opportunity (no `sales_` prefix, so `isSalesTab` leaves them
alone); the terms tab keeps its in-place Approve / Send back / Reject. No other UI change.

**30 Sep 2026 — "Direct to Sales" button on the Screening Desk (server half in B-V2 `CLAUDE.md`):**
`FastTrackToSales.DirectToSalesButton({profileId, candidateName, context, block, onDone})` — gate
`useCanApprove("profile.rmg_screening")`, a `DecisionDialog` (emerald, Rocket; reason ≥ 10 with one-tap picks; what
happens next) posting `/api/candidate-profiles/{id}/direct-to-sales`; disabled with the server's `direct_to_sales_block`
as the tooltip. Mounted in `ScreeningDesk.DetailPane` beside the existing buttons for every EXTERNAL row not in review
(an internal row keeps the fast-track button; an in-review row has its Submit to Sales verdict). `DeskRow` gains
`direct_to_sales_block`. Harness `forms.html?w=direct`.

**30 Sep 2026 — "Record feedback" on the Screening Desk records in place (UI only):** the Feedback-due list under
the task board linked to the profile. `RmgTaskBoard`: `TaskItemList` gains `primary?(it)` (replaces the row's link
when it returns a node); the `feedback` category's rows — past-the-desk AND the opened list — get an amber **Record
feedback** button that opens `InterviewRoundsModal` with the new **`feedbackFirst`** prop: once the rounds load, the
first writable round waiting for a verdict (`phaseOf === "due"`) opens straight into `FeedbackModal`, the timeline
staying behind for context; saving closes everything and reloads the board. **`InterviewLadder.FeedbackModal`**
redesigned on the dialog kit: facts strip (when · interviewer · length — `round` may now carry
`scheduled_at / raw_when / interviewer / duration_minutes`), larger result chips, `ReasonBox` with `FEEDBACK_PICKS`
one-tap phrases, `WhatHappens`, a footer hint naming what is still missing, "Update feedback" when editing. Same
endpoint. Harness `forms.html?w=feedback`. Verified: tsc green, eslint clean, vitest RmgTaskBoard 4 + WorkDesk 7,
`vite build` green, rendered 1440 / 400 px with no console errors.

**30 Sep 2026 — HR-only "Offered CTC" on the profile (`crm/lib/hrOffer.test.ts` 1; server half + migration 0116
in B-V2 `CLAUDE.md`):** user rule — at Pre-Onboarding HR records the CTC offered after the HR round, and nobody else
sees the field. Built first as its own tab (`HrOfferTab.tsx`), then **replaced the same day at the user's request by ONE
card in Overview ▸ Commercials**, right after Expected CTC (Current · Expected · **Offered CTC** · CTC Approval; the tab,
the header tile and `HrOfferTab.tsx` + its test are deleted). **`crm/lib/hrOffer.ts`**: the `HrOffer` type and
`hrOfferVisible(detail)` (PURE) = `detail.hr_offer` present — the server sends it to HR / Admin / CEO only, so every
other login never has the key and the card cannot render — AND `HR_OFFER_STAGES` (HR Discussion · HR Round ·
Pre-Onboarding · Joined). The emerald card is editable in the server's window (`editable`; `edit_block` is the hint
otherwise) and the ordinary **Save changes** button writes it through `PUT …/hr-offer` only when the figure changed
(a blank never erases it). `ReasonBox` gained `disabled` (hides its picks) in passing.

**30 Sep 2026 — Applied Candidates: the "RMG Screening" and "Source" columns are gone for every role (user
request):** the Stage + Status columns say the first; the second (`source_portal`, the portal the CV came from) is
still captured on the Upload / Edit applicant forms, just not listed. Removed from `Requirements.tsx` `ResumesTab`
(the columns, `RESUME_COLUMN_LABELS`, `TA_HIDDEN_RESUME_COLUMNS` — now only `received_date`) and from the server's
`TABLE_REGISTRY["requirement_resumes"]` (saved layouts drop them via `_clean`; `profile_stage` is announced after
`applied_by`). The `RmgScreeningBadge` stays on the requirement's Applicants tab and the row buttons still read
`rmg_screening_status`.

**30 Sep 2026 — Applied Candidates: status chips, Archive tab, waiting chip, "with <panel>" opens the interviews
pop-up (`CandidateStatusBadge.test.tsx` now 11; server half in B-V2 `CLAUDE.md`):** `ResumesTab` (`Requirements.tsx`)
— (1) the chip strip is **status-based**: All + one chip per derived status the current list holds, in the catalogue's
order (`useCandidateStatusCatalogue`), coloured by `CANDIDATE_STATUS_TONE`, each with its count from
`meta.status_counts[bucket]`; sent as `?status_key=`, URL param `status` (`usePageTab`). `CANDIDATE_STAGE_BUCKETS` /
`bucketPhase` left this file. (2) **The Stage column is gone** (`RESUME_COLUMN_LABELS`, the column, the server
registry); its `OverBudgetChip` moved into the Status cell. (3) **Applied Candidates | Archive** segmented switch above
the chips (`AppliedBucket`, URL param `sub`, `?bucket=archive` to the server): a rejected / withdrawn candidacy leaves
the live list — `pickBucket` drops a status chip the other list may not hold. (4) **`CandidateRoundStatus`** gains
`onOpen` (the round's name becomes a dotted link → `InterviewRoundsModal`, the existing timeline pop-up),
`waitingDays` / `waitingSince` (the **`WaitingChip`** — "Waiting N d" / "Today", `waitingTone`: amber ≥
`WAITING_WARN_DAYS`=3, red ≥ `WAITING_BAD_DAYS`=7; suppressed in Archive — nobody waits on a closed candidacy) and
"with <panel>" from **`ROUND_WHO_FIELDS`** (`l1_manual_interviewer` …; the AI L1 reads "with AI interviewer").
Harness `src/__story/applied.tsx` (+ `applied.html`, `catalogue.json` dumped from the server's `catalogue()`) renders the
tab with mocked rows at `?sub=archive` / `?status=<key>`. Verified: tsc green, eslint 0 errors, vitest 11 + TaDecision 6,
`vite build` green, live / archive / chip / dark / 400 px + the pop-up rendered with no console errors.

**30 Sep 2026 (later) — every status chip + Stage back, the PO picker, Sales' invoice tabs by customer / employee, the JD
as a file (`PoPicker.test.ts` 3, `groupBySection.test.ts` now 5; server half in B-V2 `CLAUDE.md`):** (1) **Applied
Candidates** (`Requirements.tsx`): the chip strip lists EVERY status of the bucket from the catalogue (`s.active` on the
live list, `s.closed` on Archive), zero counts included, and the **Stage column is back** beside Status (`profile_stage`,
`CandidateStageBadge`) — user decision reversing the morning's hide. (2) **`crm/components/PoPicker.tsx`** replaces the
`<select>` in `Timesheets.PoSelectModal`: scope pills **<Employee>'s POs** (tagged to them or billed for them before —
server `employee_match` / `tagged_to_employee` / `billed_before`) · Funding this project · All customer POs, opening on the
first non-empty (`poScopes`); search, Live / Expired / Live + expired (default all — an expired PO of the employee must
stay visible), sort (Best match = suggested → tagged → billed before → live → newest; Newest; Largest balance; Ending
soonest — `filterPos`, PURE); radio cards with the balance bar (red ≥ 90 % used), dates, Suggested / Raised for / Billed N
times / Funds this project / Expired chips; a cancelled PO is disabled; an amber notice + link to the PO page when nobody
raised one for the employee. (3) **My Tasks** (`taskFilters.tsx` / `WorkDesk.tsx`): items carry `employee`; the filter bar
gains an **Employee** select and a **By customer / By employee** switch (`TaskFilter.groupBy`, `groupKeyOf`;
`groupBySection(items, groupBy)` — an invoice with no timesheet groups under "No employee named"); `TAB_LOOK` +
`SALES_BILLING_TABS` gain `sales_proformas` (Receipt). (4) **`JdSkillsModal`**: a "JD file (PDF / Word)" drop zone beside
the JD text (`crmUpload …/attachments {kind: rmg_jd}`, ≤ 15 MB, .pdf/.doc/.docx/.txt) with the files on record (open ·
remove); the server's `extracted_text` fills an EMPTY JD box (a written one is kept), `onSaved(null)` refreshes the page;
approve mode counts an uploaded file as the JD (`jdFileOnRecord`). Harness `src/__story/po.tsx` (+ `po.html`, `?w=jd`).
Verified: tsc green, eslint 0 errors, vitest 8/8 new, `vite build` green, picker / JD dialog / Applied Candidates rendered
light + dark with no console errors; backend 176 pass on the touched suites.

**30 Sep 2026 (last) — ATS after a JD is added + manual Archive (server half in B-V2 `CLAUDE.md`):**
`ScreeningDesk.tsx`: a row with a CV and no score whose position has no JD / skills (or whose scan failed) shows an amber
strip in the detail pane's ATS section with **Add JD (Word / PDF) & skills** — the same `JdSkillsModal` as the position
header (`jdReqOf(position)` is the one mapping). `afterJdSaved` clears `attempted` + `scoreErrors`, reloads at once and again
after 6 s (the server re-scores in the background). Applied Candidates (`Requirements.tsx` `ResumesTab`): a closed row
offers RMG / GM (`isRmg`) an **Archive** button (`archivable`) and, on the Archive tab, **Restore** (`archived`) →
`POST /api/candidate-profiles/{id}/archive`; nothing is archived on its own, so the live chip strip lists EVERY status
(rejected ones included) and a closed row shows no waiting chip. `tsc --noEmit` green.

**30 Sep 2026 (latest) — Raise Proforma + Edit JD & skills redesigned on the dialog kit; the stale JD dialog copy is
gone (`TimesheetApprovals.test.tsx` re-pinned, 18; server half in B-V2 `CLAUDE.md`):** screenshot reports — the
requirement page's "Edit JD & skills" had NO file drop zone for a TA. ⚠️ Cause: `Requirements.tsx` still carried a
private `JdSkillsModal` from before the 28 Sep extraction — the shared `crm/components/JdSkillsModal.tsx` (with the
drop zone) was only reached from the Screening Desk. The copy is deleted; the page imports the shared one, and
`canEditJdSkills` admits `isTA` (the server's `JD_EDIT_ROLES` now includes TA, so the upload no longer 403s).
**`JdSkillsModal` v2** (`xl`, indigo; emerald in approve mode): `DialogHero` (position pill · status chip · the
"JD & skills → ATS scores resumes → AI L1 asks on them → TA sources" strip) → step 1 **The job description** — the
drop zone FIRST (full-width, the file's text is read into the box), the files on record as chips, then the JD text with
a character count and a "read from <file>" tag (`readFrom`, cleared on edit) and a "very short JD" warning under
`JD_THIN_CHARS`=120 → step 2 **Skills TA sources against** — one card per skill with a Mandatory ⇄ Optional toggle
chip (star), a named level select (`LEVELS` 1 Aware … 5 Expert) and remove; an empty dashed "add the first one" card →
step 3 Requirement description (optional) → step 4 Note for TA (approve only); a sticky aside — **What the ATS will
have** (JD text · JD file · skills, from PURE `jdReadiness()`) + `WhatHappens`; `DialogActions` footer whose hint names
what is still missing ("Still needed: the JD · at least one skill" blocks Approve; Save only needs a change), Ctrl/⌘+Enter.
**`PoSelectModal` v2** (`Timesheets.tsx`, now EXPORTED; `xl`, amber): `DialogHero` (employee pill with project ·
customer from the new `po-options.project_name / customer_name`, month chip, "Timesheet approved → Proforma raised →
Finance checks → Tax invoice") → the returned-by-Finance banner → step 1 **Invoice format for this customer** → step 2
**Rate this month bills at — <month>** (big figure, "In force since" chip, Edit / Add rate in the header, the inline rate
form on an amber card) → step 3 **Purchase order it draws from** (`PoPicker`, the suggested / mismatch notices, the
picked PO as a `PoStat` grid: value · used · balance · period · raised for · this project) → a sticky aside **This
invoice will be raised as** (Qty / Rate inputs, LOP + no-billing chips, the sub-total large, **PO balance now → after
this invoice** — red when it goes negative, the edited / frozen / drifted notes) + `WhatHappens`; `DialogActions` footer
(the 400-style refusal above it, hint "Pick the purchase order…" / "This PO cannot cover the invoice — ₹x short" /
"Qty / rate edited"), Ctrl/⌘+Enter (off while the rate form is open). Same endpoints and payload; the tests now pick
POs through the picker's radio cards (`pickPo`). Harness `po.html?w=raise` (+ `&ret=1`) / `?w=jd` (+ `&approve=1`).
Verified: tsc green, eslint 0 errors, vitest TimesheetApprovals 18 + dialogKit 2, `vite build` green, both dialogs
rendered light / dark / 400 px with no console errors.

**30 Sep 2026 (evening) — Feedback due by position / day, TA's Pending activities, the JD off Applied Candidates,
Shortlist-with-route buttons (`FeedbackDuePanel.test.ts` 2, `groupBySection.test.ts` now 6; server half in B-V2
`CLAUDE.md`):** four screenshot asks. (1) **`crm/components/FeedbackDuePanel.tsx`** — the Screening Desk's Feedback-due
tile no longer prints "37 of Feedback due are past the desk": `RmgTaskBoard` renders this panel for the `feedback`
category over EVERY item (on the desk or with Sales) — **By position / By day** toggle (PURE `groupFeedback`: by position
= largest group first, oldest inside; by day = newest day first), search + Round + Position selects (PURE
`filterFeedback`), a per-group "N due · oldest <when>" chip and **Record feedback** in place (`InterviewRoundsModal`
`feedbackFirst`). `ScreeningDesk.tsx`: `feedbackView = task === "feedback"` hides the desk's own search / filters and the
queue + detail grid (they return when a candidate is focused from a deep link); the task chip reads "Feedback due · N".
`TaskItem` gained the optional `section / round_kind / interviewer / overdue_hours`. (2) **TA's My Tasks**: the server's
new `ta_pending` tab ("Pending activities", `TAB_LOOK` ListTodo violet) lists every interview to schedule + every
candidate awaiting the TA's call, grouped by POSITION (`section`); `taskFilters` gains **Activity** (`activity`) and
**Round** (`round_kind`, labelled via `ROUND_KIND_LABEL`) facets on every tab that carries them; the items keep their
in-place Schedule / Technical Screening actions (`round_kind` decides). (3) **Applied Candidates**: the "JD used for
scoring" block (JD text + file) is GONE for every login — the Details tab is where the JD lives (`rmgJdPreview` /
`rmgJdFiles` removed from `ResumesTab`). (4) **Screening Desk detail pane**: "Shortlist for next round" is replaced by
**Shortlist for AI round** (`FLOW_BTN.ai`) · **Shortlist for manual L1 round** (`FLOW_BTN.manual`) · **Direct to Sales**
(`FLOW_BTN.success`) · **Reject** (`FLOW_BTN.danger`), in that order. `ScreeningDecisionModal` takes `route?: "ai" |
"manual"` (`ShortlistRoute`): the same `rmg-screening` POST, then `request-ai-l1` / `skip-ai-l1 {request_manual_l1}` on the
same click, with route-specific wording, flow strip and consequences; the desk's `decision` state is `{kind, route}` and a
routed shortlist advances the row at once (the route card / "Decide the route later" still backs a bare shortlist from
Applied Candidates). Harness `desk.html?task=feedback` / `?row=1`, `tasks.html?ta=1`. Verified: tsc green, eslint 0
errors, vitest 6 + 2 + RmgTaskBoard 4 + WorkDesk 7, `vite build` green, both desks rendered light / dark with no console
errors; backend 72 pass on the touched suites.

**1 Oct 2026 — Applied Candidates chips are STAGES; RMG / GM / Admin get the Opportunities pipeline strip
(`OpportunitiesWorkspace.test.tsx` now 14; server half in B-V2 `CLAUDE.md`):** two screenshot asks. (1) **Applied
Candidates** (`Requirements.tsx` `ResumesTab`): the 33-status chip strip is gone — the chips are `CANDIDATE_STAGE_BUCKETS`
again (All · Sourcing … Onboarding · Closed, `STAGE_TONE` = the Stage column's colours), URL param **`phase`** (was
`status`), sent as `?phase=` via `bucketPhase`, counts from the server's `status_counts.phases[bucket]`; the Archive list
offers All · Closed only. `useCandidateStatusCatalogue` / `CANDIDATE_STATUS_TONE` left the file. (2)
**`OpportunitiesWorkspace`**: `PIPELINE_TAB_ROLES` and `APPLICANTS_TAB_ROLES` gain **RMG**, so an RMG login gets Pipeline T&M
· Pipeline SOW · Applicants with the stage tabs (Active · Pending Approval · Customer Hold · Sales Hold · Closed · Rejected ·
Archived · Project · Project Employee) like Sales / Admin; the **Requirements** button now shows for anyone holding both
Pipeline and Requirements who is not Sales / Sales Head / Admin (`NO_REQUIREMENTS_TAB_ROLES`) — RMG by role, a GM by grant —
because the sourcing list (RMG Review Queue, pending position changes) lives only there. TA keeps the full-page sourcing
list. `OpportunitiesListPage` hides the Project / Project Employee tabs for a login without that sidebar entry
(`navRoles()` from `CRM_NAV` + `useCanAct`), so RMG gets no dead tab. Harness `applied.html?phase=<stage>`. Verified: tsc
green, eslint 0 errors, vitest 14/14, `vite build` green, the chips rendered with no console errors; backend 62 pass.

**1 Oct 2026 — "Re-apply" on a withdrawn Applied Candidates row (`TaDecision.test.ts` now 7; server half in B-V2
`CLAUDE.md`):** `TaDecision.tsx` gains the `reapply` decision (emerald `RotateCcw` button, `DecisionDialog` "Apply to this
opportunity again", flow Self Withdrawn → Sourcing → Technical Screening, note optional, one-tap picks); `taDecisionsFor`
returns `["reapply"]` for `profile_pipeline_status === "Self_Withdrawn"` (a rejected row still gets nothing new). The closed-row
branch of `ResumesTab` (`Requirements.tsx`) mounts `TaFlowButtons` for a TA on a withdrawn row only, and the done-chip tooltip
says Re-apply reopens it. Harness `applied.html?ta=1&sub=archive`. Verified: tsc green, eslint 0 errors, vitest 7/7,
`vite build` green, the row + dialog rendered with no console errors; backend 33 pass.

**1 Oct 2026 — HR Interviewing + Joined chips, priority & sourcing team on the opportunity page, availability and the
closing note on Applied Candidates, re-apply after a rejection, employee emails off (`TaDecision.test.ts` re-pinned;
server half + migration 0117 in B-V2 `CLAUDE.md`):** (1) `crm/lib/candidateStageBuckets.ts` gains **HR Interviewing**
(fuchsia) and **Joined** (lime) chips / `STAGE_TONE`s — the server's new phases. (2) **`crm/components/PositionTeamPanel.tsx`**
— `PositionTeamPanel` (Priority select or `PriorityPill` + the sourcing team as `TaChip`s + Assign / Change TAs →
`AssignTasModal`, a `DecisionDialog` with a checkbox grid of active TA logins, search past 6, optional note with picks; PUT
`/api/requirements/{id}/ta-assignments`) mounted on the OPPORTUNITY page under `PositionsPanel` (RMG / GM work there) and
on the requirement page (`showPriority={false}` — its band already has the control). The server's `meta.can_assign` decides
who may edit; everyone sees the team. `PriorityPill` moved here from `Requirements.tsx`. `Opportunity.requirement_priority`.
TA's Opportunities list: rows print the assigned TAs under the title and an **Assigned to me** checkbox (`assigned_to_me=true`,
remembered per session) sits with the filters — never the default. (3) **Applied Candidates**: new **Availability** column
(`AvailabilityCell`: "Notice 30 days" + "LWD 13 Oct 2026 · in 12 d" — amber within 30 days, green once passed, "Resigned ·
LWD not set"), and on a closed row the Status cell prints **`ClosedNoteBox`** (`TaDecision.tsx`: "Rejected — Laddagiri · 25
Sept 2026" + the reason, rose; a withdrawal grey) from the row's `closed_note`. (4) **Re-apply on every closed row**:
`isClosedCandidacy` / `CLOSED_CANDIDACY_STATUSES` (the server's bucket) replace the Self_Withdrawn-only check in
`taDecisionsFor` and the closed-row branch; `TaDecisionModal` takes `closedNote` (shown as the notice) and `rejected` (the
reason becomes required, flow "Rejected → Sourcing → Technical Screening"). (5) Settings ▸ Operations gains "Email employees
on the HR master" (`notify.employee_emails`, off by default — the timesheet-due mail a deployed employee received). Harness
`src/__story/team.tsx` (+ `team.html`, `?empty=1`, `?ro=1`); `applied.tsx` rows carry `closed_note` + availability. Verified:
tsc green, eslint 0 errors, vitest TaDecision 7 + OpportunitiesWorkspace 14, `vite build` green, Applied Candidates (live /
archive / re-apply dialog) and the team panel + dialog rendered with no console errors; backend 212 pass on the touched suites.

**1 Oct 2026 (later) — tick-and-send for Technical Screening, priority inline on the list, the ATS breakdown as a
pop-up (UI only; no server change):** three screenshot asks. (1) **Applied Candidates** (`Requirements.tsx` `ResumesTab`):
a TA on the live list gets row checkboxes (`DataTable selectable`) and a `BulkActionBar` — **"Send N for Technical
Screening"** (`POST /api/candidate-profiles/send-for-screening` with the ticked profile ids) beside the unchanged per-row
button; only rows `taDecisionsFor` offers "screen" to count (a ticked row past Sourcing reads "N not at Sourcing —
skipped"). (2) **TA's Opportunities list** (`RequirementsListPage`): the priority pill is an inline `<select>` —
`PositionTeamPanel.InlinePriority` (PATCH `/priority`, the row updates in place) — for RMG / Sales Head by role or a
screener by approval (`useCanApprove("profile.rmg_screening")` — both hooks always called); everyone else keeps
`PriorityPill`. (3) **`crm/components/AtsBreakdownModal.tsx`** replaces the full-page `BreakdownModal` (+ `BreakdownStat` /
`BreakdownBar`, deleted from `Requirements.tsx`): an `xl` dialog on the dialog kit — purple `DialogHero` with the
`ScoreIndicator lg` ring and chips (keyword · AI fit · experience · blend), four stat tiles, Coverage bars, the AI reviewer
card (summary · strengths · gaps), matched / missing skills, JD terms found / not found, Other checks + the JD preview in a
`<details>`, and a footer with Open resume · Open profile · Close; the partial-score warning stays; a position with nothing
to score against says so instead of "0 of 0". Harness `applied.html?ta=1` (row 1 carries a full breakdown, row 5 is a
sendable Sourcing row). Verified: tsc green, eslint 0 errors, `vite build` green, both rendered with no console errors.

**1 Oct 2026 (evening) — ONE row design on every role's Opportunities list (server half in B-V2 `CLAUDE.md`):** user ask
with a screenshot of TA's list — "this same UI for all roles for Opportunities, functionality as per role". `OpportunitiesListPage`
(`Opportunities.tsx`, the Sales / RMG / GM / Admin pipeline strip) now prints the position row: Opportunity ID chip · Title +
priority (`InlinePriority` for RMG / Sales Head / a screener by approval — change it without opening the deal; `PriorityPill`
for everyone else) + experience band · Customer + work mode · location · Positions pill (`PositionsCell` restyled; the amber
"Change" chip stays) · Budget · Status (`requirement_display_status`; a deal with no requirement yet badges its approval /
stage) · Target date + the due / overdue chip (`dueChip` on the stored requirement status, so a Closed Won deal never reads
overdue) · then Type (SOW / all-types lists only — T&M has one type) · RFI Value · Created, all still sortable / filterable.
Row click, `rowHref`, Apply · Edit · Delete, the stage tabs and column filters are untouched. **`crm/lib/positionRows.ts`**
(PURE) is the shared vocabulary — `fmtRange`, `dueChip`, `REQ_TERMINAL_STATUSES`, `fmtRowDate` — `Requirements.tsx` imports
them (its local copies are gone). Harness `src/__story/opps.tsx` (+ `opps.html`, `?sales=1`). Verified: tsc green, eslint 0
errors, vitest OpportunitiesWorkspace 14, `vite build` green, RMG (priority changed in the row) and Sales renders with no
console errors; backend 68 pass.

**1 Oct 2026 (night) — the sourcing team on EVERY role's Opportunities list (UI only):** checked on the user's ask —
RMG (by role), GM (`screens_as_rmg`), Sales Head and Admin / CEO assign TAs through `PositionTeamPanel` on the opportunity
page (`ASSIGN_WRITE`, `meta.can_assign`); everyone who can read the position sees the team. The gap was the pipeline list:
TA's `RequirementsListPage` already printed the assigned TAs under the title, the Sales / RMG / GM / Admin
`OpportunitiesListPage` did not. Its Title cell now prints the same `TaChip`s from the row's `assigned_tas` (already on
the list payload via `positions_by_opportunity`). `Opportunity.assigned_tas` typed. tsc green, eslint 0 errors.

**1 Oct 2026 (night) — "Customer Hold" / "Sales Hold" candidate statuses (server-only; B-V2 `CLAUDE.md`):** a
candidate on a HELD deal now badges the hold (amber, group "Opportunity on hold") on every screen that prints
`candidate_status` / `profile_status`; `CandidateStatusBadge`, the Status filter and the chips picked it up from the
catalogue with no code change.

**1 Oct 2026 (night, last) — assign TAs at approval and from the list (server half in B-V2 `CLAUDE.md`):**
`PositionTeamPanel.tsx` exports **`TaPicker`** (the checkbox grid, extracted from `AssignTasModal`),
**`fetchTaAssignments(id)`** (the ONE read of `…/ta-assignments` → assignments · options · `canAssign`) and
**`AssignTasButton`** ("Assign TAs" / "Change TAs"): it fetches the team only when clicked, refuses with a toast when the
server's `meta.can_assign` says no, opens `AssignTasModal` and hands the saved rows back through `onChanged`. Mounted
under the TA chips on BOTH lists — `OpportunitiesListPage` (Sales / RMG / GM / Admin strip, `canSetPriority` rows with a
requirement) and `RequirementsListPage` (TA / RMG strip, `canSetPriority`) — so RMG / GM / Sales Head assign without
opening the deal; the row's chips update in place. **`JdSkillsModal` approve mode** gains step 4 **"Who sources it"**
(`TaPicker` over the team endpoint's options, pre-ticked with the current team) before the note; the approval POST
carries `ta_user_ids` (only when options loaded, so an older server is unaffected) and the "When you approve" line names
the count. Verified: tsc green, eslint 0 errors, `vite build` green; backend 80 pass on the touched suites.

**1 Oct 2026 (night) — JD & skills: ONE card, any role on the position fixes a missing JD (UI only; the server's
`JD_EDIT_ROLES` is unchanged):** screenshot ask — "when an opportunity is missing the JD, TA or any role can upload the JD &
skills; show it like this, make it the best". **`crm/components/JdSkillsCard.tsx`** replaces the amber banner + the Skills
card + the Job Description card on the position page's Details tab (`Requirements.tsx`; `JdSkillsModal` is mounted by the
card now, `showJdSkills` / `jdSkillsMissing` / the `Star` import are gone): a header with a **readiness ring** over the three
things the ATS needs (PURE `jdSkillsState`: JD text · JD file · skills → done / total, `ready`, `missing`), the **Edit JD &
skills** (ready) / **Add JD & skills** (amber, missing) button, and for a reader without the grant "Ask RMG, Sales or TA";
while something is missing a **setup panel** — three checklist tiles (done / to do), "why it matters" (ATS · AI L1 · TA
sourcing) and one "Upload JD & add skills" call to action (the dialog's drop zone takes the file; the text is read out of it);
then Skills (mandatory first, solid + star; optional after; required level in the tooltip; "N mandatory drive the ATS score")
and the RMG JD (collapsed past `JD_PREVIEW_LINES`=14 with "Show the full JD", files as violet chips) beside the customer's
reference JD. ⚠️ `canEditJdSkills` is now `!terminal && (isAdmin || useCanAct("requirements","edit", useHasRole(RMG · Sales ·
Sales_Head · TA)))` — the one client mirror of `JD_EDIT_ROLES`, so a GM / custom role with the requirements Edit grant gets the
button (the role-only check hid it). **`JdSkillsCardForRequirement({requirementId, toast})`** is the self-fetching twin
(`GET /api/requirements/{id}`, renders nothing it cannot load) mounted on the **opportunity page** under `PositionTeamPanel`
(`Opportunities.tsx`) — Sales has no route to the position page and RMG / GM work from there; it opens EXPANDED only while
something is missing. Verified: tsc green, eslint 0 errors, `vite build` green.

**1 Oct 2026 (night) — the list-row "Assign TAs" is a chip (UI only):** `PositionTeamPanel.ASSIGN_CHIP` — a dashed
pill the size of the `TaChip`s beside it ("Assign TAs", "Change" once a team exists) — is `AssignTasButton`'s default
look on both lists for every role; the opportunity-page panel keeps its full button (`className`).

**1 Oct 2026 (night, later) — Opportunities · Customers · Candidates lists in ONE design, an Actions column
(UI only; no server change):** screenshot asks — hide RFI Value, move Assign TAs to the end under a column named
Actions, redesign the three lists for every role without touching functionality. (1) **`DataTable` gains
`rowActionsLabel`** (blank by default — every existing table renders as before; with a label the actions column is
headed and sized to its content). (2) **`PageHeader.tsx` now exports `StagePills` + `STAGE_PILL_DOT`** (moved out of
`Requirements.tsx`; keys for both the TA strip and the pipeline strip + Customer statuses). (3) **Opportunities list**
(`OpportunitiesListPage`): the plain h1 + `Tabs` became the `PageHeader` (ocean, eyebrow "Pipeline · T&M / SOW", stats:
total in the tab · positions open · high priority · past target date — from the page in hand) with the stage tabs as
`StagePills`; the **RFI Value column and its filter are gone** (`rfi_min/max` no longer sent); the **Assign TAs chip
moved from under the title into the last column, now headed "Actions"** (Assign / Apply / Edit / Delete, each by right —
`rowActions` renders when `canWrite || canApply || canSetPriority`); the TA chips stay under the title. The same move on
TA's `RequirementsListPage` (Assign TAs → Actions, before Apply). (4) **Customers list**: an identity tile (initials,
stable gradient per name) + name + legal entity ("No legal entity yet" in amber), Location (city · state · country),
Type (NN / EN / EE with its words), Billing ("PO on file" / "No PO yet" from `has_po`), Status, Since; the status
`<select>` became `StagePills` (All · Active · Inactive) in the header; `Customer` type gains `city / state / country /
has_po` (the server already sent them). (5) **Candidates list**: 11 columns → 6 — Candidate (avatar · name · email ·
phone), Location, Experience (+ domain under), CTC (current → expected, Lac), CV (On file / No CV chips), Added (date +
"by <TA>"); filters, search, bulk ZIP, Apply / Edit / Delete unchanged. Verified: tsc green, eslint 0 errors on the
touched files, vitest OpportunitiesWorkspace 14, `vite build` green.

**1 Oct 2026 (night) — "Template requested" instead of a second request (server half in B-V2 `CLAUDE.md`):**
`RequirementDetailPage` (`Requirements.tsx`) reads the opportunity's template requests (`?opportunity_id=`, the server's
one-per-opportunity rule) into `openTemplateRequest` (latest not Cancelled). While one exists TA's **Request template**
button becomes an emerald **"Template requested · TR-…"** chip that opens Template Requests, and the amber "No AI L1
template yet" card says which request RMG is building; once a template is linked the button is gone. Raising one no longer
navigates away (the page refreshes in place), and a 409 refreshes the state so the chip appears. The Preferred location fix
is server-side only (the profile reads the candidate record, which the upload now fills).

**1 Oct 2026 (night) — the bulk upload's opening email + TA records the reply (`TaDecision.test.ts` now 9; server half
in B-V2 `CLAUDE.md`):** user ask — every bulk-uploaded candidate gets a professional "we have an opening, are you
interested?" mail, replies to the TA, and TA confirms the details and moves them to Technical Screening. (1) **Applied
Candidates ▸ Bulk upload (ZIP)**: a checkbox beside the button, **"Email each candidate about the opening"** (on by
default, remembered in `localStorage["crm.zip.openingMail"]`, try/catch), sent as the `send_opening_email` form field;
the progress toast and the results dialog count the mails ("N emailed about the opening (M had no usable email)") and
each applied line says "emailed <address>" or "no email in the CV". (2) **`TaDecision.tsx`**: decisions `interested`
(emerald ThumbsUp → `DecisionDialog` with **`ConfirmDetails`** — Email · Phone · Experience · Current / Expected CTC ·
Notice · Current / Preferred location from the row, a blank reads "Not captured" in amber, **Edit details** closes the
dialog and opens `EditApplicantModal` on that row; confirm = "Confirm & send for screening") and `not_interested`
(fuchsia → Self Withdrawn, note optional). `taDecisionsFor` gives a Sourcing row whose `opening_mail.state === "sent"`
**Interested · Not interested · Hold · Reject** (the answer replaces Technical Screening / Self Withdraw); held / no-mail
rows are unchanged. `OpeningMailChip` (sky "Opening email sent · 2 d ago — awaiting reply" / emerald "Replied:
interested" / rose "Replied: not interested") sits in the Status cell; **`SendOpeningMailButton`** ("Opening email", or
"Resend email" while awaiting) shows for TA on a Sourcing row with a real address (`POST …/opening-email`). Bulk row
selection counts awaiting-reply rows as sendable. `confirmDetailsFor(row)` + `ZIP_OPENING_MAIL_KEY` live at the top of
`Requirements.tsx`. (3) `crm/lib/candidateEmail.isPlaceholderEmail` now also catches the resume path's
`resume-<id>@noemail.karnex.local` (`NO_EMAIL_MARKER`), so it is never shown or mailed. Verified: tsc green, eslint 0
errors, vitest TaDecision 9/9, `vite build` green.

**2 Oct 2026 — the JD & skills card moved INTO the Opportunity Details tab (UI only):** screenshot ask — "remove this
JD & Skills section from here, show it when I open the Opportunity Details tab; keep the page simple". On the
opportunity page (`Opportunities.tsx`) `JdSkillsCardForRequirement` no longer sits above the tab strip (under
`PositionTeamPanel`); it renders inside `tab === "details"`, right after the "Opportunity Details" card. The header
area now holds only the positions + priority / sourcing-team panels. Behaviour of the card is unchanged; the position
page already had it inside its Details tab. tsc green.

**2 Oct 2026 (later) — RMG / GM fill each missing part of the JD & skills card in place (server half in B-V2
`CLAUDE.md`):** screenshot — a GM saw "Ask RMG, Sales or TA to add it" with Skills / RMG JD / Customer JD all empty.
(1) `canEdit` on BOTH mounts (`JdSkillsCardForRequirement`, `Requirements.tsx` `canEditJdSkills`) now also admits
`useCanApprove("profile.rmg_screening")` — whoever screens as RMG (GM custom role), mirroring the server's
`JD_EDIT_GATE`. (2) `JdSkillsCard.tsx`: a missing section shows a dashed **`AddTile`** to an editor — **Add skills** and
**Add the RMG JD** open `JdSkillsModal`, **Upload the customer's JD** opens a file picker (`.pdf/.doc/.docx/.txt`,
≤ 15 MB) and posts `crmUpload /api/requirements/{id}/attachments {kind: customer_jd}` then `onSaved(null)` (re-read);
filled sections get a small `SectionAction` (Edit skills · Edit JD · + Add another customer JD). A reader without the
right still sees the plain "No … yet" text; the hint reads "Ask RMG / GM, Sales or TA". tsc green, eslint 0, `vite build` green.

**6 Oct 2026 — Pending Approval tab includes positions awaiting RMG (server half in B-V2 `CLAUDE.md`):**
`OpportunitiesListPage` (`Opportunities.tsx`) now sends `awaiting_approval=true` on **Pending Approval** (instead of
`approval_status=Pending_Sales_Head_Approval`, which could never match a deal whose POSITION waits for RMG) and
`awaiting_approval=false` on **Active**, so a deal waiting for the Sales Head or RMG lives in Pending Approval only. The
unused `PENDING_APPROVAL_STATUS` constant was removed. tsc green.

**6 Oct 2026 (night) — profile: "CTC Approval" removed, onboarding record for HR / Admin / CEO at Pre-Onboarding
(server half in B-V2 `CLAUDE.md`):** `Profiles.tsx` — the header's **CTC Approval (Lac)** tile (grid now 4) and the
Commercials "CTC Approval" input are gone, with their `approvalAmount` state, draft key and `ctc_approval_amount` in the
save body (Commercials is 2 boxes, 3 with HR's Offered CTC). `OverviewTab`: `showOnboardingRecord` = workflow view grant
AND (HR or Admin / CEO) AND stage Preboarding / Joined; `canEditOnboarding` (= `canEditOffers`) only at Preboarding. The
"Onboarding & employee record" section renders only then. tsc green.

**6 Oct 2026 (night, later) — the two missing screens of the 5 Oct server work (no server change):** (1) **Candidate
Profiles ▸ Archive chip** (`profiles/ProfilesListPage.tsx`, right end of the stage strip, slate, `Archive` icon, count
from `meta.phase_counts.archive`): sets `bucket=archive` (`useProfileFilters` bucket now `active | rejected | archive`, URL
`f_bucket=archive`); lists candidates parked because their deal is on Customer / Sales hold or archived by hand (server
`archive_clause`). The stage chips already exclude them, so a held deal's candidates leave every stage chip and come back
by themselves on Reactivate. Status filter offers every status in Archive. (2) **Customer ▸ Branches ▸ branch wizard ▸
Billing step: "Invoice Due (days)"** (`BranchWizardModal.tsx`, beside Billing Cycle End Day; `pol.invoice_due_days`,
read from `GET …/branches/{id}/policy`, sent on the `PUT`, 0–365 validated, blank = PO terms). tsc green.

**6 Oct 2026 (night, last) — Round Off in the UI (server half 0120 in B-V2 `CLAUDE.md`; no server change):**
`invoice/ProformaActions.RoundOffToggle` (checkbox + example) is the ONE control, used in three places: the GM's **Raise
Proforma** dialog (`Timesheets.PoSelectModal`, under the invoice format; posts `round_off`), Finance's **Correct proforma**
(`ProformaEditModal`, `PUT {round_off}`, pre-ticked from `inv.round_off != null`) and **Generate original invoice**
(`ConvertProformaModal` takes `roundOff`, posts `round_off` — the last chance; a Tax invoice cannot change it). The
"Round Off" row prints before GRAND TOTAL on the invoice page (`GSTSummary.TotalsPanel`) and Finance's GST card
(`InvoiceGstSection`) whenever `gst.round_off` is not null (`GSTBreakup.round_off`). tsc green.

**6 Oct 2026 — customer approval + e-invoice IRN screens (server half + migration 0121 in B-V2 `CLAUDE.md`, 5 Oct;
no server change):** new **`crm/components/invoice/CustomerApprovalCard.tsx`**, mounted on the TAX invoice page
(`Finance.tsx` invoice detail, above the change requests): two steps — "Customer approved" (who · when · note) and, ONLY
when the payload carries `einvoice` (Finance / Admin / CEO), "E-invoice IRN" (IRN · Ack No. · Ack date · recorded by).
Buttons follow the server's flags, never roles: **Customer approved — no changes** (`can_confirm` → `DecisionDialog`,
note optional, `POST …/customer-approval`), **Withdraw approval** (`can_withdraw`, `DELETE`), **Add IRN & Ack No.** /
**Correct IRN** (`einvoice.can_edit` → `IrnModal`, `PUT …/einvoice`; PURE `irnProblem` / `cleanIrn` / `cleanAck` mirror
the server's checks — 64 hex chars, 10–20 digits, ack date not in the future — with a live "N / 64" counter). The Invoices
list gains **Awaiting customer** / **Customer approved** tabs (`invoiceTabParams` → `kind=Tax&customer_approved=false|true`)
and a **Customer / IRN** column (`ApprovalChip`: Awaiting customer · Approved · IRN pending · Approved · IRN added; the IRN
part only for roles the server sends `irn_recorded` to). `WorkDesk.TAB_LOOK` adds `fin_customer_approved` (Finance) and
`inv_confirm` (Sales Manager / Sales Head) — plain link tabs to the invoice. tsc green.

**7 Oct 2026 — `dist/` untracked + the bell polls only what is new (server half + migration 0122 in B-V2 `CLAUDE.md`):**
(1) ⚠️ `frontend/admin-dashboard/dist/index.html` and the two `dist/assets/karnex-logo*.svg` were still tracked although
`dist/` is gitignored (§9-21) — a pull could restore an OLD `index.html` naming bundles that no longer exist (blank
dashboard). `git rm --cached` on all three: the build is the only source of `dist/` now (the logos come from
`public/assets/`). On a server, the pull that carries this commit deletes `dist/index.html`; the backend rebuilds at start
(npm on PATH) or run `npm ci && npm run build` in `frontend/admin-dashboard`. The backend also refuses a stale index now.
(2) **`CrmApp.NotificationsBell`**: the 30 s poll and the window-focus poll call `load(false)` →
`/api/notifications?limit=15&since_id=<newest id shown>` and prepend what is new (`BELL_LIMIT`); a full re-read happens on
first load, on opening the panel (new effect on `open`) and after mark read / read all. `newestIdRef` replaces the
ever-growing `seenRef` Set (§9-8 closed): "fresh" = id above the newest shown. tsc green.

**7 Oct 2026 (later) — RMG approval from the Opportunities list + page, Applied Candidates = Screening Desk, desk filters
(server half in B-V2 `CLAUDE.md`):** (1) `RmgApprovalsStrip.RmgApproveRowButtons` (RMG approve → `JdSkillsModal
mode="approve"` after reading the position; Reject → reason ≥ 10) on every Opportunities-list row whose
`requirement_status === "Pending_Engineering_Review"` (gate `useCanApprove("requirement.engineering_approve")`, Actions
column) AND as an amber banner on the opportunity page above the team panel. Unapproved deals no longer reach RMG / GM
(server). (2) **Applied Candidates** (`Requirements.tsx` `ResumesTab`), for `canScreen`: "Shortlist" became **Shortlist for
AI round** / **Shortlist for manual L1** (`ScreeningDecisionModal route`), plus **Direct to Sales** (external, not in
review) or **Send to Sales (skip L1 & L2)** for an internal employee (`FastTrackToSales`), and a compact **New result ·
Mark reviewed** chip. `crm/components/ResultsReviewBanner.tsx` (+ `NewResult`) is now the ONE banner — the desk's private
copy is gone. (3) **Screening Desk**: Opportunity moved into the main filter row; Customer / Opportunity / Position / TA
selects use `DeskOptions` — `<optgroup>`s "With candidates on the desk (N)" / "No candidates on the desk yet" over the
server's full `on_desk` lists, so every deal TA works on is selectable. tsc green.

**7 Oct 2026 (night) — Access Control redesign + forced password screen + the skills editor (server half + migration
0123 in B-V2 `CLAUDE.md`; `SkillListEditor.test.ts` 3):** (1) **Users tab** (`UsersAdmin.tsx`): the seven-button row is
gone — columns User (initials avatar · name · email · "You") · Roles · **Tabs from** (the same one-source select; Admin/CEO
read "Full access") · Status (+ amber "Password reset pending") · **Last sign-in** · Notifications · Actions (Edit roles
icon + **Manage**). A row click opens Manage too. Filters in the table bar: status `StagePills` with the server's
`meta.counts` (All · Active · Deactivated, plus No role / Password pending when non-zero) and a role select (built-in +
custom). Hero stats from the same counts. Hub tabs gain **Audit log** (`HubTab`, `HUB_TABS`). (2) New
`crm/components/access/`: **`UserManageModal`** (Overview — Who · Access · Security & notifications · Account (danger)
cards; History — the audit log for that person), **`UserLifecycle`** (`DeactivateUserModal`: open work to hand over +
required reason ≥ 5 with picks; `DeleteUserModal`: an account with history is refused with what it did and "Deactivate
instead", a clean one needs the username typed), **`AccessAuditLog`** (day-grouped timeline, group chips, search, Load
more; `refreshKey` reloads after any action). Every action on the page calls `changed()` → list + audit reload.
(3) **`components/ForcePasswordChange.tsx`** — `App.tsx` renders ONLY this when `/api/me.must_change_password` (temporary
password · new · confirm, live checks — `passwordChecks`, `PASSWORD_MIN_LENGTH`=8 mirrors the server — sign out instead);
`crm/api.ts` reloads the page on a 403 `PASSWORD_CHANGE_REQUIRED` so a reset mid-session lands on the screen.
(4) **Skills in "Approve position / Edit JD & skills"** — reported: "RTOS (Embedded)" twice and the save refused. Every row
was its own picker offering every skill. **`crm/components/SkillListEditor.tsx`** replaces the rows: ONE search box (added
skills drop out of the list; Enter adds / creates once; pasting "C++, RTOS, CAPL" adds all — `splitSkillNames`),
**Found in the JD** chips (`skillsInJd`, whole-word match, Add all), rows with a stable `key` (removing one never shifts
another), star = mandatory, level select, All mandatory / All optional. `mergeSkillRows` merges a stored duplicate on
open and on save (same rule as the server). Harness `src/__story/access.tsx` (`?w=users|manage|deactivate|delete|deleteok|
audit|force|skills`). Verified: tsc green, eslint 0 errors, vitest 19, `vite build` green, all views rendered light / dark.

**7 Oct 2026 (late) — coloured "Assign TAs", "Open report" opens the AI report, project sweep (`sanitizeHtml.test.ts`
5; server half in B-V2 `CLAUDE.md`):** (1) `PositionTeamPanel.AssignTasButton`: no team yet = a purple → indigo
gradient chip (`ASSIGN_CHIP`, white text), a team exists = a teal → sky gradient "Change" chip (`CHANGE_CHIP`;
was a soft indigo tint until the user asked for it to be colourful too, 7 Oct 2026). (2)
`ResultsReviewBanner`: an AI result with the server's `report_link` opens THAT interview's report page in a new tab
(Reports ▸ candidate report, `iid` = this interview); a round result reads "Open feedback" → profile ▸ Interviews.
`App.tsx` `isScreener(/api/me)` (holds `profile.rmg_screening`) admits a GM to `candidateReport` /
`candidateInterviews`; `AiInterviewOverview.useCanOpenAiReport` includes screeners. (3) Sweep: **fixed** F8
(`crmUpload` reads `getAuthToken()` and signs out on 401 like `authFetch`), F9 (`apiPut` / `apiPatch` clear the same
caches as `apiDelete` — `invalidateAfterMutation`), F10 (`cid` / `iid` / `ret` in `CRM_FILTER_KEYS`), F11
(`sanitizeHtml` now tested), F16 (the two `${inputCls} w-N` → `!w-N`), the stale `ctcSlab` cap comment. **Still open,
for the AI-interview phase:** F1 (`showScreenRef("result")` maps nothing), F3 (direct `submitInterview` calls skip
face-monitor / security teardown), F5 (two device-id keys pre-login; unguarded `randomUUID` in `invite_device.js`), F6
(`core.js::handleJson` parses before `res.ok`), F7 (unescaped `job_title` in `app.js` innerHTML). **Still open, need
a decision:** F12 (old `crm/taxInvoice/` generator, hard-coded 18 % GST, still routed at `invoices/tax-generator`), F17
(~146 alpha modifiers on `var()` tokens in 54 files that compile to nothing — mechanical but visual). tsc green, eslint 0
errors, vitest (sanitizeHtml · RmgTaskBoard · OpportunitiesWorkspace · rbac) green, `vite build` green.

**6 Oct 2026 — "Re-score" on the candidate report (server half in B-V2 `CLAUDE.md`):** `pages/CandidateReportPage.tsx`
gains a Re-score button beside PDF / JSON (`api/index.rescoreInterview` — POST, then GET every 4 s up to 6 min, then
`refreshInterviewData`) and a "Re-scored · was N%" chip from `report.rescored_at` / `previous_score`. tsc green.

**6 Oct 2026 — "AI interview template not ready" pop-up (server half in B-V2 `CLAUDE.md`):**
`crm/components/AiTemplateGate.tsx` — `fetchAiTemplateStatus({profileId|requirementId})`, `isTemplateNotReadyError`,
`TemplateNotReadyModal` (amber dialog-kit pop-up: flow Template requested → RMG links the template → Schedule AI L1;
`missing` + TA (`useCanAct("template-requests","create", TA)`) → **Request template from RMG** in place (a 409 just shows the
existing request); `requested` → the TR number, status and date; RMG → Open Template Requests; otherwise Check again) and
`useAiTemplateGate()` (`gate(target, proceed, name)` · `showFromError(msg, reqId, name)` · `modal`). Mounted in
`ScheduleAiInterviewModal` (create mode checks on open and shows the pop-up INSTEAD of the form; a refusal on submit
switches to it) — so profile, Calendar, interview ladder and My Tasks are covered — and in Requirements `ResumesTab` for the
resume-row Schedule AI L1 and the Slot invite (checked before opening, and their send errors open the pop-up). A failed
status read never blocks; the server refuses with the same reason. tsc green, eslint clean.

**6 Oct 2026 — Archive / Restore for TA on closed rows (server half in B-V2 `CLAUDE.md`):** `ResumesTab`'s
Archive button shows for RMG / GM as before and for a TA when `isClosedCandidacy(row)` (rejected at any stage or
self-withdrawn); Restore on the Archive tab follows the same rule. Later: `isRejectedRow` also counts `rmg_screening_status === "Rejected"` — those rows stay in the LIVE branch of the Actions cell (stage Technical Screening), so the live branch now renders Archive / Restore for TA and RMG / GM too.

**6 Oct 2026 — one resume link per Applied Candidates row (UI only):** the Actions column's "View resume" button (shown to RMG / GM on a Pending-screening row) is removed; the "Resume" link under the candidate name is the one way to open the CV.

**7 Oct 2026 (night) — the template editor grants Interview Platform tabs and every button (server half + migration
0124 in B-V2 `CLAUDE.md`):** `TabPermissionMatrix.tsx` reads the registry's new `group` / `default_roles` — an
**INTERVIEW PLATFORM** module (`IV_MODULE`, first in `MODULE_ORDER`, `moduleOf(tab)`) lists Dashboard · Templates ·
Reports · ATS Scoring · Integrity with `IV_MODULE_HINT` ("once one is ticked the template decides the whole platform;
none ticked = the role defaults"); the CRM modules are unchanged. `ApprovalGrants.tsx` is now **"Approvals & buttons"**:
`ApprovalDef` carries `kind` / `tab`, manage buttons render as their own BUTTONS group, `impliedButtons(tabAccess, defs)`.
`AccessTemplates.tsx`: a NEW template's Role tag seeds the iv tabs from `default_roles` (`defaultIvTabsFor`) and the
action list from the role's approvals + the buttons its Edit grants imply (`seedActions`); an existing template with a
NULL list is shown the same seed. `RolesAdmin.tsx` shares both components, so custom roles (GM, Sales Manager) get the
same matrix. ⚠️ Manage buttons on the pages still follow `useCanAct(tab,"edit")` — unticking a button while keeping the
tab's Edit shows it and the server refuses the click. Verified: tsc green, eslint 0 errors, vitest rbac 38 + RmgTaskBoard 4,
`vite build` green, editor rendered with mock registry (no console errors).

**7 Oct 2026 — RMG / GM buttons on a row whose AI L1 is scheduled, failed or on hold (server half in B-V2
`CLAUDE.md`):** screenshot report — three Technical Interview rows (AI L1 Scheduled · Failed · On Hold) offered RMG / GM
only "View profile". `Requirements.tsx` `ResumesTab`, live branch, for `isRmg && preReview && !aiL1Open && !manualRoute`:
AI still running → chip "AI L1 <time>" + **Manual L1 instead** (`GoManualModal`) + **Reject**; finished without a pass →
**Proceed to review** (emerald) · **Manual L1 instead** · **Put on hold** (amber) · **Reject**; On Hold → **Proceed to
review** · **Release hold** · **Manual L1 instead** · **Reject**. `InterviewRouteChoice.AiL1DecisionModal({decision:
proceed|hold|release, aiResult})` → `POST …/ai-l1-decision` (a failed AI needs a reason to be overruled; the dialog says
the AI score stays on record). Direct to Sales shows when `direct_to_sales_block == null` (undefined too — the server
refuses with its reason if it must). A passed AI is auto-forwarded to RMG Review by the server, so it never reaches this
block. tsc green, eslint 0 errors.

**7 Oct 2026 (late night) — the recording is camera | screen, with ±15 / ±30 s, on the report page and live
(`app.js?v=37`; server half in B-V2 `CLAUDE.md`):** three screenshot asks. (1) **Candidate runtime** — new
`js/screen_share.js` (`isScreenShareSupported`, `requestScreenShare` — `getDisplayMedia` with `preferCurrentTab`, MUST
run in a click, never rejects, `{ok, reason, surface}` — `getScreenStream`, `onScreenShareEnded`, `releaseScreenShare`).
`device_test.js` gains a fifth tile, **Screen share** (`index.html` `data-test="screen"`, button `screen-share`):
`SCREEN_REQUIRED = true` — mandatory wherever the browser can share, "not available" (and passing) where it cannot (every
phone); `_syncScreenTile` re-reads the share module so the browser's own "Stop sharing" during the check drops the tile
back to Required; Back / `clearPersistedDeviceTestState` release the share; the persisted state carries `screen` /
`screen_supported`. `session_recorder.js` runs a SECOND MediaRecorder on a CLONE of the shared track (video-only
`vp8` type, `screen_width/height/fps/bps` from `/interview/recording-config`), posts its chunks with `stream=screen` on its
own upload chain, stops it beside the camera and `releaseScreenShare()`s after the interview; a share stopped mid-interview
flushes, keeps the camera going and logs `screen_share_stopped` (new informational type in `interview_security.js`).
Verified in headless Chromium: both streams upload (`stream=cam` / `stream=screen`), no page errors. (2) **One viewer** —
`components/interview-recording/RecordingViewer.tsx` replaces the `RecordingPanel` / `LiveRecordingPlayer` that lived in
`IntegrityLogs.tsx` (it now imports `RecordingPanel`, `LIVE_SESSION_STATUSES`, `Recording` from there): `Stage` (camera
left · screen right, the screen half only when the payload has one), `Transport` (our controls, no native ones — play /
pause · **−30 −15 +15 +30 s** · scrub bar · speed · fullscreen of the PAIR; `controlsList="nodownload"`, no context menu,
**no download link**), `useFollow` (the screen element follows the camera element on play / pause / seek / rate and is
pulled back past `SYNC_DRIFT_S`=0.35 s), ⚠️ `fixDuration` — MediaRecorder WebM has no duration, so `video.duration` is
Infinity and the scrub bar would be dead; seeking to `1e101` once makes the browser report the real length, then we seek
back to 0 (verified: 20.0 s read, +15 s moved both halves). `LiveDualPlayer` + `StreamFeed` (the old MSE / Blob-rebuild
logic, one feed per stream; the screen element mounts when the manifest first carries screen parts) polls
`…/live?after=&screen_after=` and fetches `…/part/{seq}?stream=`. `RecordingViewer({token})` is the self-fetching wrapper —
**mounted on `CandidateReportPage.tsx`** as an "Interview recording" section between the charts and the timeline (keyed
by `record.invite_token`, now typed on `InterviewRecord`), so a reviewer never has to open the Integrity tab for it.
(3) `lib/rbac.ts`: `INTERVIEW_VIEW_ROLES.integrityLogs` + `MANAGEABLE_TABS iv:integrityLogs` gain **RMG** (`rbac.test.ts`
re-pinned). Harness `src/__story/rec.tsx` (+ `rec.html`, `?mode=replay|camonly|live|none`, two `ffmpeg -live 1` WebMs)
rendered with no console errors. Verified: tsc green, eslint 0 errors, vitest rbac 38 + RmgTaskBoard 4, `vite build` green.

**7 Oct 2026 (later still) — the recording takes the radar's place, with Download (server half in B-V2
`CLAUDE.md`):** screenshot ask — "I don't need the Performance Radar; put the recording there; fullscreen and
download". `CandidateReportPage.tsx`: the **Performance radar card is gone** (its five numbers are the score cards
right above it) and the `RecordingViewer` card now sits in its slot — the right column of the charts grid beside
Skill scores — instead of a full-width section of its own; a record with no invite token prints "nothing was
recorded" there. `PerformanceRadar` (+ its recharts radar imports) is DELETED from `ReportCharts.tsx` — nothing
else used it. **`RecordingViewer.tsx`**: the transport gains **Download** links on a finished recording —
`DownloadButtons` (Camera, and Screen when there is one) through `Transport`'s `extra` slot; `RecordingPanel`
builds the `DownloadLink`s: the local driver's file is already a blob here, so the link IS the blob with a
`download=` name (`interview-<token12>.webm` / `-screen.webm`), while S3 uses the payload's `download_url`
(presigned with `Content-Disposition: attachment` — the `download` attribute is ignored cross-origin, the header
does the saving). The live player has no download (no file yet). The "No download" rule from the morning is
REVERSED by the user. Also fixed: `useFollow.align` copied a non-finite master time onto the screen element
during `fixDuration`'s past-the-end seek (a console error on every load) — it now skips a non-finite time.
Harness `rec.tsx` reused: Camera download verified to save `interview-tok-harness.webm` in headless Chromium, no
console errors. Verified: tsc green, eslint 0 errors, `vite build` green; backend `test_session_recording` 27 pass.

**7 Oct 2026 (night) — the question voice is in the recording; why a recording has no screen half is on record
(`app.js?v=38`; server half in B-V2 `CLAUDE.md`):** a reviewer heard only the candidate — the recorder's audio was
the microphone clone alone, while `question_voice.js` played the AI's question through the speakers. New
**`js/recording_mix.js`**: ONE `AudioContext` + `MediaStreamAudioDestinationNode` (the bus). `mixedRecorderTrack(micClone)`
feeds the mic clone into the bus and hands the bus track to the recorder (`session_recorder._recordingAudio`; falls back
to the bare clone — logged `audio_mix_unavailable` — when the bus cannot run); `mirrorClipToRecording(blobPromise,
elapsed)` decodes the SAME TTS bytes a second time and plays them into the bus only, started at the element's
`currentTime` once it is actually playing; `ensureMixRunning()` is called at recorder start, inside the fullscreen-gate
gesture. ⚠️ **The candidate's playback path is untouched on purpose** — no `createMediaElementSource`: that re-routes
the element for good, and an AudioContext the browser suspends later would mute the question mid-interview. A dead bus
costs the recording its voice, never the candidate their question. `question_voice._playElement(audio, onStart,
clipBytes)` starts the mirror on the first `playing` and stops it with the element (cancel / error / end); the streaming
path clones the response twice (element · mirror · blob fallback). The browser `speechSynthesis` fallback is not
capturable. Live viewers get it too — the chunks ARE the live stream. Verified in headless Chromium: a recorded file
carries both the fake mic tone and the mirrored 1 kHz clip. **Screen:** `session_recorder.DEFAULTS.screen_enabled` is
now **false** and the screen recorder starts only when the SERVER's config says `true` — an older backend ignores the
chunk route's `stream` field and would store screen chunks OVER the camera's parts (same sequence numbers). Every
reason a recording ends up camera-only is now an informational integrity event **`screen_share_missing`** (`_screenMissing`:
server off / predates it · browser cannot share · not being shared when the interview started — sharing stopped after
the Device Check, or the page reloaded · track ended), so the Integrity timeline answers "why no laptop screen?".

**7 Oct 2026 (later) — the bell polls a summary, from a visible tab only (server half in B-V2 `CLAUDE.md`):**
part of the "cut app ↔ database traffic" brief (production pulled ~8.7 GB/day from RDS). `CrmApp.NotificationsBell`:
the 30 s list poll from EVERY tab (hidden ones included, plus every window focus) is now `poll()` → ONE
`GET /api/notifications/summary` (`{unread_count, latest_id}`, two index lookups, no row bodies) every
`BELL_POLL_MS`=60 s **only while `document.visibilityState === "visible"`**, once on `visibilitychange` → visible and on
`focus`, both throttled to `BELL_FOCUS_GAP_MS`=15 s after the last poll (the `useRefetchOnFocus` rule). The 15-row list
(`load(false)`, `since_id`) is fetched only when `latest_id` moved past the newest row already shown; a badge change on
its own (read in another tab) just updates the count; opening the panel still re-reads the list. Pop-up / chime
behaviour is untouched — it lives in `load()`: one summary card on first load, each new id announced once, at most 3
cards. `newestIdRef` (7 Oct, morning) already replaced the unbounded `seenRef` Set (§9-8 closed). `NotificationsBell` is
exported for `crm/NotificationsBell.test.tsx` (3: summary once a minute · list only when `latest_id` moved · nothing from a
hidden tab, one throttled poll when shown). tsc green, eslint 0 errors, vitest green on the touched files.

**7 Oct 2026 (night, later) — Interview Integrity redesigned; "Open candidate report" on every finished row
(server half in B-V2 `CLAUDE.md`):** screenshot ask — the open row showed the recording very big, and there was no
way to the report page. `pages/IntegrityLogs.tsx`: the page header is the shared `PageHeader` (violet, Refresh +
Export CSV as `HERO_BTN`); each row gets a gradient **Report** button beside the chevron (a sibling of the toggle
button, never nested) when the server sends `report_link` — `/admin/?view=candidateReport&cid=…&iid=…`, the page with
the questions, answers, scores AND the recording; the open row is two columns on xl
(`grid-cols-[minmax(0,1fr)_minmax(0,32rem)]`): left = Session fact tiles · Event breakdown · Timeline (strike numbers
in red, `max-h-80`), right = **Open candidate report** + **Candidate profile · AI Interview tab** buttons over the
recording in a bounded card ("Live interview" while live). The old "Open candidate profile" link above the detail is
gone. `IntegrityRow` gains `report_link` / `interview_record_id`. Harness `src/__story/integ.tsx` (+ `integ.html` in
the build copy, `/tmp/fb/vite.story.config.ts`). Verified: tsc green, eslint 0 errors, `vite build` green, rendered
1440 light / dark and 400 px with no console errors; backend `test_interview_integrity` + `test_session_recording` 35 pass.

**7 Oct 2026 (night) — Reports ▸ Recruiter Productivity rebuilt (server half in B-V2 `CLAUDE.md`):** screenshot
ask — the figures must stand up in a meeting with a TA. New **`crm/pages/reports/RecruiterProductivity.tsx`**, hosted
by `CrmReports.tsx` (`productivity` joined `HOSTED_TABS`; the old `ProductivityRow` / `PRODUCTIVITY_COLUMNS` /
`prodFrom` / `prodTo` are gone): a window card — presets **This month** (default) · Last month · This quarter (Indian FY)
· Last 90 days · All time (PURE `presetRange(key, today)`), From / To (`CONTROL`, editing one clears the preset), a
"TA team only" checkbox (hides `is_ta: false` rows — an admin's import, say) and Export CSV (the same URL + `format=csv`,
named by the window); the server's window line ("1 Oct – 7 Oct 2026 · 5 working days", "· from the first recorded
activity" when no From); six `Tile` totals over the SHOWN rows; a grouped-header table — Recruiter (sticky; name ·
username · "not in the TA role" chip) | **Sourcing** Added · Applied · Emails · Screening | **Pipeline** Shortlisted ·
Interviews · To Sales · To customer | **Outcome** Selected · Joined · Closed | **Pace** Active days · Per day — columns
and their tooltips come from `meta.columns` (zeros muted, a Total row, Active days never summed); and a collapsed
"How each column is counted" definitions panel from the same hints, so the meeting argues about work, not maths.
**Candidate Profiles report** gains Customer · TA · Applied columns. Harness `src/__story/prod.tsx` (+ `prod.html` in
the build copy). Verified: tsc green, eslint 0 errors, `vite build` green, rendered 1440 light / dark with no console
errors; backend 61 pass on the touched suites.

**7 Oct 2026 (night) — "Not attempted" on the row + Reschedule AI L1 (server half + migration 0126 in B-V2
`CLAUDE.md`):** user flow — a candidate who could not attempt the first AI L1 read "Failed" and TA had no button; once
the candidate confirms they are ready, TA sends another link. `Requirements.tsx` `ResumesTab`: `ResumeRow.
ai_not_attempted`; the Interview column prints an amber **Not attempted** chip INSTEAD of the Failed badge + score
(nothing was scored), the Rounds chip reads "AI L1: Not attempted" (`roundResultTone` → warning), and the Status cell
shows the server's "AI L1 – Not Attempted". **Reschedule AI L1** (`FLOW_BTN.aiOutline`, RotateCcw) for **TA only**
(user decision — RMG / GM keep their decide buttons; TA owns the scheduling) on a pre-review row whose latest AI L1
FINISHED without a pass — PURE `reschedulableAi(row)` (never while it is still to
run, never over Passed / Selected) + `rescheduleSeed(row)` ("Not attempted" · "Failed (42%)" · "On Hold (…)") — opens
`ScheduleAiInterviewModal` with the new **`reschedule`** prop (`RescheduleSeed`): title "Reschedule AI L1", an amber
notice with the previous outcome, a REQUIRED "Why a fresh link — the candidate's confirmation" box (≥
`MIN_RESCHEDULE_NOTE`=5, sent as `reschedule_note`; the server refuses without it), button "Send new link". The POST is
the usual `…/ai-interviews` — a NEW link, the old one kept. Harness `applied.html?ta=1` (row "Rahul Verma"; `?ta=1`
now renders a TA login). Verified: tsc green, eslint 0 errors, `vite build` green, row + dialog + validation rendered
with no console errors; backend 273 pass on the touched suites.

**7 Oct 2026 (night, access) — My Interviews for the panel logins; Roles / Access Templates department-wise; Action
permissions + Email flows redesigned; Settings navigator; Reports tiles (server half + migrations 0128 / 0129 in B-V2
`CLAUDE.md`):** (1) **`crm/pages/MyInterviews.tsx`** (route `my-interviews`, nav "My Interviews" roles Admin · RMG, tab key
`crm:my-interviews`, `TAB_MODULES` Recruitment): `PageHeader` with the three counts, `StagePills` Feedback due · Upcoming ·
Done · All (URL `scope`, in `CRM_FILTER_KEYS`), a card list on the left and a detail pane — identity band + nine fact
tiles, the position's skills (★ mandatory · level), the AI verdict card (`AiInterviewOverview` with the new **`summaryUrl`**
prop → `/api/my-interviews/{id}/ai-summary`), the CV inline (`FilePreviewPane`) or in a new tab, the panel member's other
rounds; **Record / Edit feedback** opens the SAME `FeedbackModal` (new **`submit`** prop — posts `PUT /api/my-interviews/{id}/
feedback`). `?focus=<round id>` (the bell link) selects that round, switching to All when it sits in another scope; an
unlinked login (`meta.linked === false`) gets an amber "ask HR / Admin to add you to Employees with this login's email"
notice. **`CrmApp.PanelLanding`**: a login with NO built-in role whose only non-Dashboard tab is My Interviews is sent
there with `replaceState` (Back never returns to a Dashboard that only sends them back). `WorkDesk.TAB_LOOK` adds
`panel_feedback` / `panel_upcoming`. (2) **The round forms send the employee**: `InterviewerSelect` gains `onPick(option)`;
`ScheduleManualRoundModal` posts `employee_id` beside the name; `InterviewLadder.EditRoundModal` matches the datalist
name to `options.employees` and posts `employee_id` — the round then reaches that person's My Interviews page.
(3) **`RolesAdmin.tsx`** redesigned: one section per department (`registry.departments`, `DEPARTMENT_LOOK` icon + gradient
+ blurb, exported; PURE `groupRolesByDepartment`), role CARDS (custom: people · tabs · buttons counts, tab summary,
Members · Edit · Delete; built-in: people + "Assigned from Users ▸ Edit roles"), "Role here" per department, a search box;
`RoleEditorModal` on the dialog kit (hero, three `DialogSection`s: Name & department (select) · Tabs · Buttons & approvals,
`dirty`). (4) **`AccessTemplates.tsx`**: the list is department sections of template cards (users · tabs · buttons,
Edit / Assign; `role_department` + `assigned_count` from the server; it reuses `groupRolesByDepartment`), the editor keeps
every handler but reads as three numbered sections with the compact department-grouped list beside it; "Department"
became "HR department (optional)" (it is the HR master, not the access department). (5) **`crm/components/access/
PermissionsPanels.tsx`** replaces the two panels inside `UsersAdmin.tsx` (~290 lines removed): `ActionPermissionsPanel` —
collapsible shell, search, "Customised only", rows grouped by the server's `group`, a `RoleChip` per role (the default
carries a dot; Approval / Button tag), amber while unsaved, Save per row or "Save N changes", Reset; `EmailFlowsPanel` —
closed by default, All · Customised · Switched off, flows grouped by subject (PURE `groupFlows`: candidate mails · custom
drafts · deals · candidates & interviews · billing · people · system), one line per flow (switch · name · badges · role
chips · "+N mailboxes" · Save / Reset) that opens to subject · body · extra addresses beside "What goes out today" and the
last mail sent. (6) **`CrmSettings.tsx`**: `SETTINGS_GROUPS` (Masters · Company · Operations · Communication · Audit &
support, icon + blurb per page; keys unchanged so `settings?tab=` links keep working) rendered as a left rail with a
search box (`SettingsNav`) and a section header over the content; a `<select>` on phones. (7) **`CrmReports.tsx`**:
Opportunities / Candidate Profiles get a summary tile strip from `meta.summary` (deals · RFI value · positions open · by
type; candidacies · in pipeline · joined · avg hike), Customer + From / To filters (sent to the server and the CSV), the
Opportunities columns Deal stage (+ approval badge) · Position · Open / total · Raised by (NAME), the Profiles columns a
Stage badge + email + `opp_id`; dates print en-IN (`fmtDateShort`). Harness `src/__story/panel.tsx` (+ `panel.html`,
`?w=mi|roles|templates|perms|settings|reports`, `&focus=501`). Verified: tsc green, eslint 0 errors on the touched files,
vitest rbac 38 + OpportunitiesWorkspace + WorkDesk 21, `vite build` green, every view rendered with no console errors.

**8 Oct 2026 — the recording viewer says why it cannot play (server half in B-V2 `CLAUDE.md`):** a finished
recording showed a black frame at 0:00 on the report page. `components/interview-recording/RecordingViewer.tsx`
`DualPlayer`: an `error` listener on the camera element prints `describeMediaError(code, message)` (PURE — "the file is
damaged — the browser could not decode it" for code 3, …), a `METADATA_TIMEOUT_MS`=12 s watchdog prints "has not loaded"
when `readyState` never reaches metadata, and both offer **Try the browser player** (`nativeFallback`: a plain `<video
controls>` on the same blob / URL, with the Download links) — the browser's own demuxer seeks some files our transport's
`fixDuration` hack cannot. `Recording.valid` (server, 8 Oct) renders a red "no WebM header — the first slice was lost"
notice above the player. Same component on the Integrity tab and the candidate report. tsc green, eslint 0 errors.

**8 Oct 2026 (later) — recordings play in the page + one file; Redo AI L1; Change template; e-invoice journey; PO and
received-amount dialogs; My Tasks ticks; Applicants board (server half + migrations 0130 / 0131 in B-V2 `CLAUDE.md`):**
(1) **`RecordingViewer.tsx`**: `Recording.streamed` / `combined` — every `url` is a signed same-origin streaming URL, so
the player sets it straight into `<video src>` (the local-driver blob fetch only for an older server). When `combined`
exists it plays and downloads as ONE file ("Recording"; `Stage combinedView` 28:9 pane labelled Candidate · Screen) with a
"Separate camera / screen files" switch; while it builds, a "check again" link (not polled — a re-read re-signs the URLs and
would restart a playing video). Same on the report page and the Integrity tab. (2) **`TemplateRequests.tsx`**: RMG gets
**Change template** on a Template_Ready / Prepared request (`FulfillModal change` → `relink`, reason ≥ 10); both modes warn
when the picked template belongs to another opportunity (it is copied for this deal). **Redo AI L1** on Applied
Candidates (`redoableAi` PURE: a finished PASS, stage Sourcing / Technical_Screening / RMG_Review; TA or RMG / GM) →
`ScheduleAiInterviewModal` with `reschedule.passed` → `void_previous` forced, reason ≥ `MIN_VOID_NOTE` 10; an ordinary
reschedule offers the "does not count — wrong template" checkbox. `InterviewRoundsModal` strikes through a voided AI verdict
("Voided — does not count" + the reason). (3) **`crm/components/invoice/InvoiceJourney.tsx`** replaces
`CustomerApprovalCard.tsx` (deleted): 4 step cards — Invoice issued → Customer approved (Sales Manager / Head confirm /
withdraw) → e-Invoice IRN (Finance: Add / Correct IRN, **Open e-invoice**) → Payment (paid bar, **Record payment / Record
TDS** — locked with the server's `payment_block` until the IRN exists); `journeyStates` PURE. Invoice detail
(`Finance.tsx`): header **E-invoice** button (authFetch → `/einvoice.pdf` in a new tab), the journey, then a details card
beside a gradient **Amounts** card (grand total · GST · paid · balance + % received · Generate PDF). (4) **PO form**
(`POFormModal`): every step is `WizardGroup` blocks with a live strip (customer · PO no · value · period), period picks (3 /
6 months, 1 year), "Same as billing" delivery, PO type / GST slab / supply as chips, a GST breakdown card with the total,
payment-term picks, and a PO-card Review. **Add received amount** (`CustomerReceipts.tsx`) on the dialog kit: the money
(amount big, Today / Yesterday, mode chips, "use the ticked balance"), invoice cards with a LOCK + reason for an invoice
still waiting for approval / IRN, notes, and a "where the money goes" side panel. (5) **My Tasks** (`WorkDesk.tsx`,
`taskFilters.tsx`): customer / employee group headers FOLD on click and show count + ₹ total; **Done — tick all N** per
group and a tick box per item (`POST /api/dashboard/desk/marks`, optimistic); ticked items hide by default ("Show ticked
(N)", `TaskFilter.done`); the item TITLE is a link (invoice number opens the invoice). (6) **`crm/components/
ApplicantsBoard.tsx`** replaces the opportunity's Applicants table: gradient header, stage chips in `STAGE_TONE` with
counts (`with_phase_counts`), avatar rows with exp / CTC→expected / notice chips, status + next interview + AI L1, and the
row's moves from `with_actions` through the SAME `SalesItemActions` / `SalesActionLauncher` as My Tasks (`applicantAsItem`,
`applicantActionTab` PURE) + **Interviews** (record the customer's feedback in place). Harness `src/__story/oct8.tsx`
(`?w=journey|applicants|tasks`). Verified: tsc green, eslint 0 errors, vitest groupBySection 6 + WorkDesk 7, `vite build`
green, the three views rendered with no console errors.

**9 Oct 2026 — two-way AI interview (opt-in per template) + candidate resume library (`app.js?v=39`; server half +
migration 0132 in B-V2 `CLAUDE.md`):** ⚠️ nothing changes for a template that does not turn Conversation on — every client
switch reads the server's `conversation` block, which is absent then. **Template form**
(`components/interview-template/ConversationSettings.tsx`, mounted in `pages/TemplateForm.tsx`, saved as
`weights.conversation`): Follow-up questions (+ max per interview 0–5) · Probe very short answers · Natural lead-ins ·
Repeat / explain on request · Candidate questions at the end · Voice: Standard / Live (with its cost note). **Candidate
runtime**: new `js/conversation.js` — `applyConversationPayload` (state.conversation), `showLeadIn` (the spoken bridge shown
above the question; `candidate.js` speaks it before the question), `showFollowupChip`, `setClarifyTools` (Repeat · Explain
buttons under the question) + voice intent (`detectTurnIntent`: a short "can you repeat" / "what do you mean" answer is NOT
submitted — it calls `/candidate/conversation/clarify` and listening resumes), `runClosingQa` (after the last answer: "do
you have any questions about the role?", up to 3, each answered aloud from `/candidate/conversation/closing`, then the
goodbye; "No questions — finish interview" ends it at any point). New `js/live_voice.js` — the live mode: `/candidate/realtime/session` mints a client
secret, WebRTC to OpenAI, the model's tools are relayed to the ORDINARY `/next` + `/answer` (the realtime transcript is the
answer, `auto_advance_meta.trigger = "live_voice"`), so the server keeps the questions, scoring, clock and integrity; the
model's voice is mirrored into the recording (`recording_mix.mirrorStreamToRecording`); usage is posted to
`/candidate/realtime/usage` every 20 s and at the end; up to 2 reconnects, then the page falls back to the standard voice for
the rest of the interview (`hooks.fallback`) — nothing throws into the candidate page. **Report page**:
`components/candidate-report/ConversationSummary.tsx` (follow-ups · repeats · explanations · the candidate's questions and
the answers given · Live voice chip — "not scored") and a **Follow-up** chip on those questions in the transcript
(`followupQuestionSet`). **Resume library** (`crm/components/ResumeLibrary.tsx`): the candidate page gains two tabs —
**Resumes** (`ResumeLibraryTab`: every version with Main star, source, size, uploader; Add a resume with a name + "make it the
main resume", Rename, Make main, Remove (never the main one); writers = TA · RMG · Sales · Sales Head · HR, the server's
gate) and **Matching positions** (`MatchingPositionsTab`: every open position scored against every version — score ring,
"Good fit" at ≥ 60 %, matched / missing skills, each version's score, experience-band and budget flags, an "Applied · status
· by" badge linking the profile; filters Good fits only · Hide applied · search). **TA only**: tick positions, pick the
version per position, **AI review** on click (stored — shows as "AI 70%" next time) and the sticky **Apply to N positions**
bar → `MultiApplyDialog` (dialog kit; per-position result with a profile link; a position already applied is skipped).
Applied Candidates rows (`Requirements.tsx`) show "Also in N other positions" → `candidates/{id}?tab=matching` and "N
resumes" → `?tab=resumes`. Verified: tsc green, eslint 0 errors on the new files, `vite build` green, `node --check` on the
runtime modules; the sandbox browser could not start (missing system libraries), so no harness render this round.

**9 Oct 2026 (later) — the AI model is named on every screen; Settings ▸ AI engine (`lib/aiEngine.test.tsx` 7;
`app.js?v=40`; server half in B-V2 `CLAUDE.md`):** ⚠️ **the client keeps NO table of model names** — every label comes from
`GET /interview/ai-engine` (staff only). **`src/lib/aiEngine.ts`**: types `AiModel` / `AiEngine`, `fetchAiEngine()` (one
fetch per page load, retried after a failure), `useAiEngine()` (null while loading / on error — every caller falls back),
`modelLabel(id, label)` / `prettifyModelId` (only for an id that arrived without a label), `resetAiEngineCache`.
**`src/components/AiModelChip.tsx`**: `AiModelChip` (purple pill, tooltip "OpenAI GPT-6 Astra · reasoning model") and
`InterviewModelChips` (one chip, or "Questions: … · Scoring: …" when an older interview was re-scored on another model).
Mounted on: the candidate report header (`CandidateReportPage`, from the record's `model` / `evaluation_model`;
`InterviewRecord` + `CandidateInterviewSummary` types gained the four model fields), the profile's AI verdict card
(`AiInterviewOverview`, from the summary), AI Costs (a **By model** panel from `by_model` beside "Where the money goes" —
the grid is now `lg:grid-cols-2 xl:grid-cols-4` — model chips on every interview row, and a footnote about the one-off
Astra re-price), Settings ▸ AI engine. **Schedule AI L1** (`ScheduleAiInterviewModal`) subtitle adds "Runs on GPT-6 Astra ·
questions and scoring"; **TemplateForm** shows "Generating with GPT-6 Astra — this can take up to a minute" while any
preview / prompt generation runs. **`crm/pages/settings/AiEngineTab.tsx`** (Settings ▸ Operations ▸ AI engine, `?tab=
ai-engine`): the models in use by role (interview · fast replies · live voice · transcription · spoken questions · Ask AI ·
reading images) with a "reasoning" tag; Admin / CEO get two selects over the server's `supported` list
(`ai.interview_model`, `ai.interview_fast_model`, blank = server default / automatic) and the "Show the AI model to
candidates" switch, saved through `PUT /api/org-settings` (only changed keys). Access Control ▸ Audit log gains an "AI
engine" group chip (`settings`, Cpu icon) — ⚠️ `GROUP_LOOK` is keyed by the server's groups; a group missing there used
to fall back to `other`. **Candidate runtime**: new `js/ai_engine.js` (`loadAiEngine` · `interviewModelLabel` ·
`applyAiEngineLabels`) — called from `revealAppAfterAuth` for staff: `#kxAiProviderLabel` reads "AI interviewer: OpenAI
GPT-6 Astra" (fallback "AI interviewer: OpenAI"; the hard-coded "GPT-4o optimized" is gone) and `.kx-brand-powered`
"Powered by OpenAI GPT-6 Astra". `hr.js`: the hidden `#model` select is filled from `/models` (label, no hard-coded
option in `index.html`), the status line names the label, schedules post `model: ""` (the server decides);
`hrSetupUi.js` no longer syncs the label from the select. The candidate chip is `#candidateAiChip` — "AI Interviewer ·
GPT-6 Astra" from the login's `ai_model` (absent while the admin hides it) — plus `#candidateVoiceChip` "Live voice · GPT
Realtime mini" for a live-voice template (`_applyCandidateModelChips` in `app.js`). Verified: tsc green, eslint 0 errors,
vitest aiEngine 7 + InterviewCosts 2, `vite build` green, `node --check` on the runtime modules.

**10 Oct 2026 — skill-wise question bank: template editor, skill picker, practice question, code / pseudo-code
panel, evidence on the report (`app.js?v=41`; `SkillBankEditor.test.tsx` 4; server half in B-V2 `CLAUDE.md`):**
(1) **`components/interview-template/SkillBankEditor.tsx`** — mounted in `pages/TemplateForm.tsx` after Question Type,
saved as `weights.skillBank` (`skillBankToWeights` / `skillBankFromWeights` use the server's key names): the mix
(coding / pseudo-code counts, spoken questions per skill, minutes, pick min / max) with a live length estimate
(`estimateMinutes`), one accordion per skill with an "Always asked" / "Candidate's choice" toggle, and Add **Normal** ·
**Pseudo-code (options)** · **Coding** cards (pseudo: code + options + the correct one; coding: language, starter code,
reference answer). `bankProblems` blocks the save on an error (pseudo with no correct option…) and warns on a thin bank;
`validateStep` uses it while the bank is on. **`pages/Templates.tsx`**: Active / Archive tabs with counts — a template
whose opportunity closed is in Archive with the server's `archived_reason` and comes back when the deal reopens; a
"Skill bank · N" chip. `hr.js`, `TemplateRequests.tsx` and `HrSetup.tsx` leave archived templates out of their pickers.
(2) **Candidate runtime — `js/skill_bank.js`**: `showSkillPicker(pick, submit)` (after login, before
`startInterviewTimer`; mandatory skills locked, the rest pick-able within min / max, `POST /candidate/skill-selection`;
`started` / `not_skill_bank` answers are tolerated), `showPracticeScreen(kinds)` (an unscored practice of the panel),
`presentTypedQuestion(data, {onSubmit})` — a split panel: question + code on one side, the options (pseudo) or an editor
(coding) on the other; NO voice, the mic stays off; its own countdown auto-submits; Skip; an untouched starter = skipped;
Tab indents; paste / drop / copy are blocked quietly. ⚠️ The editor carries `data-kx-code-editor`, and
`interview_security.js` lets typing (and Ctrl+Z / Y / A) through inside it while swallowing Ctrl+C / V / X WITHOUT a
violation — keyboard lockdown everywhere else is unchanged. `candidate.js`: a typed payload goes to the panel instead of
TTS + recording, `_submitTypedAnswer` posts `ans` / `action` / `turn` / `choice` (retry on failure, submit on "already
completed"), the boundary auto-save posts the panel's snapshot, `closeTypedQuestion` runs in
`_transitionToNextQuestion`. (3) **Report** — `utils/reportExtract.EnrichedTurn` gains `evidence`, `questionKind`,
`skill`, `code`, `language`, `options`, `correctOption`, `selectedOption`; `components/candidate-report/TypedAnswerView.tsx`
— `QuestionKindChips`, `AnswerBlock` (pseudo: the code + every option with the correct ✓ and the candidate's pick; coding:
the typed code; every answer: an "Evidence for the score" quote), `SkillBankSummary` (skills picked + spoken / pseudo /
coding scores). `CandidateReportPage` uses them and hides the communication dimensions on typed rows. Verified: tsc green,
eslint 0 errors on the new files, vitest 4/4, `vite build` green, `skill_bank.js` exercised in jsdom.

**11 Oct 2026 — skill bank follow-ups (`app.js?v=42`; `SkillBankEditor.test.tsx` now 6; server half in B-V2
`CLAUDE.md`):** (1) **`SkillBankEditor`**: copy says RMG / GM (HR does not author templates); an **"AI tops up a short
skill"** checkbox (`ai_fill`, default on — medium-level spoken questions for a picked skill short of "Normal per skill";
with it off, `bankProblems` warns per short skill); each pseudo-code option other than the correct one has a **Partly**
toggle and, once any is set, "A partly right option earns 25 / 50 / 75 % of the marks" (`partial` / `partial_credit`,
`PARTIAL_CREDIT_DEFAULT`); the coding reference text says the AI judges right / partly right / wrong. (2) **`App.tsx`**:
`templates` / `templateForm` are allowed for a screener (`isScreener` — the GM custom role), mirroring the server's
template author gate. (3) **Candidate runtime** `js/skill_bank.js`: the coding panel's button is **"Run & submit"**
("Running…" while it posts — the AI checks the code, nothing executes it); the picker's button reads "Preparing your
questions…" while the server may be writing top-up questions. (4) **Report** (`utils/reportExtract` + `TypedAnswerView`):
`partialOptions` / `partialCredit` (a chosen partly-right option is amber with "Partly right · N %"), `verdict` →
`VerdictChip` "Code: Correct / Partly correct / Incorrect", `aiWritten` → a purple "AI-written · medium" chip;
`SkillBankSummary` prints "N partly" for pseudo-code and the coding verdict counts. Verified: tsc green, eslint 0 errors,
vitest 6/6, `vite build` green, `node --check` on `skill_bank.js`.

**10 Oct 2026 — the interviewer's screens + every token colour takes an alpha (server half in B-V2 `CLAUDE.md`;
`pages/dashboard/PanelDashboard.test.ts` 3):** (1) ⚠️ **`tailwind.config.cjs` `colors` now go through `mix(v)` =
`color-mix(in srgb, var(v) calc(<alpha-value> * 100%), transparent)`** — so `bg-brand-50/40`, `dark:bg-brand-900/30`,
`bg-surface-2/60` and every other alpha on a token finally compile (F17 closed: ~146 classes were silently dead, which is
how `FilterChips`' dark background, among others, never applied). A plain `bg-brand-50` is unchanged. Light-only
`bg-brand-50` spots got dark variants (My Interviews active card — the screenshot — Access Templates card, profile chip,
support widget, opportunity file button, Backup tab, support thread). (2) **My Interviews**: phase `no_show` ("Didn't
join", danger) counted under Done; CTC / notice and `lakhs()` removed; an upcoming round shows "Feedback opens <time>"
(`feedbackOpensAt`, start + `FEEDBACK_OPENS_AFTER_MIN`=10); **Candidate didn't join** (`NoShowDialog` on
`DecisionDialog`, reason picks from the server, note ≥ 5 → `POST …/no-show`); a no-show row offers "Candidate joined —
record feedback"; **Job description** section (`JdSection`: band, the text collapsed past 700 chars, RMG / customer JD
files); the AI section is **`crm/components/AiEvidenceReport.tsx`** — headline, caveats, *Ask about these*, *Skill by
skill* (from answers vs AI estimate, "overstated" chip), *Question by question* (answer, got right / missed, what a good
answer covers) and the model's own summary last, collapsed, labelled unchecked. (3) **Resume "Open in new tab"** works:
new route **`file-view`** (`pages/FileView.tsx`, `?file=/api/crm-files/…&name=`; `fileViewHref` / `safeFilePath` accept
only same-origin CRM file paths) renders `FilePreviewPane` — a bare `<a target=_blank>` to the file had no bearer and
failed. `file` / `name` joined `CRM_FILTER_KEYS`. (4) **Interviewer Dashboard**: `CrmApp.isPanelOnlyLogin(me)` (no
built-in role, My Interviews the only working tab) → `CrmDashboard` renders **`pages/dashboard/PanelDashboard.tsx`** only
(tiles Today · Feedback due · Upcoming · Decided this month · Didn't join; panels Today with Join links · Feedback you owe
· Next 7 days · Recently decided; every row opens `my-interviews?focus=`) — no work desk, Start-here or hiring tower.
`PanelLanding` (the redirect to My Interviews) is gone. `HiringControlTower.SKIP_ONLY_ROLES` gains "Interviewer".

**11 Oct 2026 (later) — practice editor overflow (`app.js?v=43`):** the practice screen's "Try the editor" box ran out of its tile (`.kxsb-editor` had no `box-sizing` and `height:100%` inside a tile). `.kxsb-editor` is now `box-sizing:border-box`, and inside a practice tile it is 150 px high. Screens rendered from the real `skill_bank.js` (skill picker · practice · pseudo-code · coding) and the template editor / report in a harness.

**12 Oct 2026 — interview workspace redesign + coding in any language + the template's "where questions come from"
(`app.js?v=44`; `SkillBankEditor.test.tsx` now 10; server half in B-V2 `CLAUDE.md`):** user ask — light/dark matching the
dashboard, a strip of every question marked spoken / pseudo-code / coding, line numbers + syntax colours, a small camera
during typed questions, every language an automotive / Android shop hires for, and "where do I add pseudo-code and coding?".
**Candidate runtime:** new `js/code_editor.js` — `LANGUAGES` (same keys as the server), `BOILERPLATE` per language,
`highlight` (keywords / types / strings / numbers / comments / preprocessor, per language), `renderCodeBlock` (read-only
snippet with a line gutter) and `createCodeEditor` (a transparent textarea over the highlighted `<pre>` + gutter, Tab
indent, `data-kx-code-editor` so `interview_security` lets typing through; copy / paste / cut / drop / context menu blocked
quietly); dark colours under `html.kx-dark .kxce`. `js/skill_bank.js` rewritten on `--sb-*` theme variables (`.kxsb-theme`,
dark overrides follow `html.kx-dark` = the dashboard theme toggle): the skill picker, practice screen, and the typed panel
— language picker on a coding question (the server's `languages`; switching keeps typed code, loads the starter / boiler-
plate for an untouched editor), a small **camera window** (`getCameraStream` → the proctoring stream on a
second `<video>`, never a second `getUserMedia`), and `renderStageStrip(data)` → `#kxQuestionStrip` under "Assessment
Query" (one dot per question from the server's `question_map`: spoken · pseudo-code · coding icons, done / current /
upcoming). `_submitTypedAnswer` posts `code_language`. **Template form:** the Question Type `<select>` is replaced by
**`QuestionTypeCards`** (exported from `TemplateForm.tsx`): AI-generated · Manual list · Question Bank · **Skill-wise:
spoken + pseudo-code + coding**, each card listing which of the three kinds it can hold (struck through when not) — the
mode is `skillBank.enabled ? "skill" : questionType`; choosing Skill-wise enables the bank and keeps `questionType`
"dynamic" (the server gives the bank priority), any other card switches it off. In skill mode the editor REPLACES the
JD / manual / bank panels and the AI preview row, and step 3 renders **`SkillBankReview`** (skills, length, coding
languages, the kind counts and the order). **`SkillBankEditor` rebuilt** (renders nothing unless enabled — the switch is
the card): gradient header with the flow (Picks skills → Spoken × N/skill → Pseudo-code × N → Coding × N → AI scores) and
tabs **1 · Skills** (skill cards: Always asked / Candidate's choice, one-click + Spoken / + Pseudo-code / + Coding with
counts, "Add a skill") · **2 · Spoken** (AI top-up switch) · **3 · Pseudo-code** · **4 · Coding** (each with what / how and a
have/need tile from PURE `kindNeed`) · **5 · Mix & timing** (steppers + the order preview from PURE `sampleOrder`, the
client twin of the server's interleave). Question cards carry a skill select; pseudo-code has a snippet colour select
(`SNIPPET_LANGUAGES`); coding has `CodingLanguages` (Any language, presets Embedded · Automotive tools · Android · Backend,
grouped chips Embedded & automotive / Android & mobile / General & web) and `StarterCode` (one tab per offered language)
beside the reference solution. `skillBankToWeights` writes `languages` / non-empty `starters`; the report prints
`languageName()` ("Embedded C", "Kotlin (Android)"). Harness `src/__story/sbank.tsx` (+ `?v=review`). Verified: tsc green,
eslint 0 errors, vitest SkillBankEditor 10/10, `vite build` green, editor + cards rendered light / dark / 400 px with no
console errors.

**12 Oct 2026 (later) — active customers only in the pickers; New Project step 1 redesigned
(`crm/lib/activeCustomers.test.ts` 3; server half in B-V2 `CLAUDE.md`):** **`crm/lib/activeCustomers.ts`** —
`fetchActiveCustomers()` (`/api/customers/names?status=Active`, one request per page load), PURE
`withCurrentCustomer(active, all, currentId)` (an edited record's now-inactive customer is added back as "<name>
(inactive)") and **`useActiveCustomers(currentId?, {includeInactive?})`**. Used by every picker that STARTS a record:
the New Project wizard (`EditProjectWizard` — the `customers` prop is gone, `CreateProjectWizard` takes none), the PO form
(`Finance.tsx` POFormModal — `pickerCustomers`), Add received amount (`CustomerReceipts.tsx`, with an "Include inactive
customers" checkbox for money still owed) and the Opportunity form (`NewOpportunityForm` filters its full rows by
`status === "Active"` + the current one). Holidays already listed Active only. ⚠️ List FILTERS and reports keep
`/api/customers/names` bare — do not narrow them. **New Project ▸ Project Details** is two `WizardGroup`s — *Name the
project* (name + Active / Completed / On Hold status chips) and *Who it is for* (customer as a `SearchableSelect` over the
active list with the count, branches as radio cards — a `SearchableSelect` past 8, an amber note when the customer has
none) — and a "Next steps are pre-filled from <branch>" strip. The customer field passes `filled={false}` because
`SearchableSelect` draws its own "Change" where `WizardField` would put the tick. Harness `src/__story/proj.tsx`.
Verified: tsc green, eslint 0 errors, vitest 3/3, `vite build` green, light / dark / 400 px rendered with no console errors.

**12 Oct 2026 (later) — the spoken (theory) question screen redesigned; 9.5 h days and project leave on the timesheet
(`app.js?v=45`; `TimesheetApprovals.test.tsx` re-pinned for `round_off`; server half in B-V2 `CLAUDE.md`):**
(1) **Candidate runtime** (`index.html` CSS block "Spoken question screen v3", appended last in the `<style>`): the
QUESTION card comes first in the left column (`order:-1`), the AI orb is a band (`scale(.8)`, Fullscreen a small pill in
its corner), a green **"Answer aloud"** hint (`#kxAnswerHint`) sits under the question, `#progressPill` hides when the
question strip shows (`:has`), the strip's count reads "Question 4 of 9 · <skill>" (`skill_bank.buildStrip`), Repeat /
Explain are compact chips (`#screenCandidate .cand-conv-tools .cand-conv-btn` — the global `button` min-height made them
46 px bars), and `conversation.js`'s dark styles also key off `html.kx-dark` (they only knew `html.dark`). ⚠️ **The screen
now follows the theme**: `html:not(.kx-dark) #screenCandidate …` is a light theme (white cards, indigo accents, blue Send),
matching the pseudo-code / coding panels — it was always dark before. Phones (≤ 760 px): one scrolling column, header
wraps, the timer drops below, the orb shrinks — the camera used to cover the question. Screens:
`outputs/theory-screen/` (before / after). (2) **Timesheets.tsx**: new rows / a day switched back to Working / "Fill
worked days with N h" use the server's `default_hours_per_day` (`defaultDayRef`); the cap clamp only applies when the
server sends `max_billable_hours_day` (switch ON). Apply-leave dialog lists EVERY leave type of the assignment (empty ones
disabled, "no balance"), says when none are set up, and offers **Apply the project's leave policies**
(`POST /api/timesheets/{id}/leave/sync`, refreshes leave choices only — unsaved grid edits stay); an amber banner on the
sheet says the same. ⚠️ A sheet on an assignment no longer falls back to the employee's company-wide yearly balances
(`leaveSetupMissing`). (3) **Customers ▸ Default Billing Policy** gains "Working hours per day" (`normal_hours_per_day`).
(4) **EditProjectWizard**: leave policies are created per row, best-effort — one refusal no longer aborts employee mapping
after the project exists (the toast names what was not saved).

**12 Oct 2026 (night) — laptop / PC only; no model name and no Repeat / Explain on the candidate screen
(`app.js?v=46`; server half in B-V2 `CLAUDE.md`):** (1) new **`js/device_class.js`** — `detectHandheld(nav)` (handheld =
`userAgentData.mobile`, a phone / tablet UA, Macintosh UA with multi-touch (iPad desktop mode), or touch with no fine
pointer ("desktop site" on a phone); a touchscreen laptop has a fine pointer and passes) and
`showDesktopRequiredScreen({message})` (full-page notice above every screen, three steps, the link + **Copy interview
link**; cannot be dismissed). `bootstrapInviteFlow` checks it right after STEP-1, before the welcome screen;
`handleVerifySubmit` / `proceedWithInviteLogin` show it on the server's `code: "desktop_required"`. (2) **The model name is
gone from the candidate page** (user decision): `_applyCandidateModelChips` always prints "AI Interviewer" and hides the
voice chip; `ai_engine.applyAiEngineLabels` leaves `#kxAiProviderLabel` as "AI interviewer: OpenAI" and no longer rewrites
`.kx-brand-powered`. The dashboard still shows the model to staff. (3) **Repeat / Explain buttons removed**:
`conversation.SHOW_CLARIFY_BUTTONS = false` keeps `setClarifyTools` from drawing them (set true to restore). Saying "can you
repeat that" still works in a template with Clarify on (`detectTurnIntent`, unchanged).

**11 Oct 2026 — recruiter joins a live interview, friendly errors, "We write the questions", Reports list
(`app.js?v=47`; `OurQuestionsEditor.test.ts` 3, `InterviewReports.test.ts` 5; server half in B-V2 `CLAUDE.md`):**
(1) **Candidate runtime** — new `js/live_join.js`: `startLiveJoinWatch(hooks)` (started at STEP-8 beside the recorder)
polls `GET /candidate/live/state` every `poll_sec` (3 s); paused → `candidate.holdForRecruiter()` (bumps `_questionLoadSeq`,
stops auto-advance / warm-up clock / voice / mic without transcription, closes a typed panel, `state.liveHold`, timer frozen,
`interview_security.setSecurityPaused(true)`) and a full-screen card (note shown); resume →
`releaseRecruiterHold()` shifts `interviewStartTs` by the pause and `loadQuestion()` (the current question again, or the
recruiter's). A `live_paused` body from `/next` / a 409 from `/answer` enters the same hold (`enterPausedFromServer`). Call:
answers the TA's offer with CLONES of the proctor camera + verified mic (never a second getUserMedia), vanilla ICE, posts
`/candidate/live/answer`; the TA's voice plays and is mirrored into the recording (`recording_mix.mirrorStreamToRecording`).
`submitInterview` now stops the live watch, face monitoring and security watchers on EVERY path (F3 closed). (2) **Errors** —
`core.js`: `readJsonSafe`, `friendlyHttpMessage(status)`, `jsonOrError(res)` (verify / login / lookup use it), `handleJson`
never throws a parse error, and `apiFetch` turns a network `TypeError` into a sentence (F6 closed). Also: `screen_share.js`
asks for the **Entire screen** (`displaySurface: "monitor"`, `REQUIRE_ENTIRE_SCREEN`; a tab / window → `not_entire_screen`
with instructions in `device_test.js`); `job_title` escaped (F7); `hr.createShowScreen` maps `result` (F1). (3) **Dashboard** —
`components/interview-live/LiveJoinPanel.tsx` (Modal `xl`: status strip with Pause / Resume, candidate-online dot, real-time
call video + self view, Call / Mute / Camera / End, queue question, note with quick picks, activity log; polls
`GET /interview/live/{token}` every 2 s; starting a call pauses first) opened from Integrity ▸ live row ▸ **Join this
interview** (`IntegrityLogs.RowDetail`, rows in `LIVE_SESSION_STATUSES` except pending). Verified: a headless Chromium
WebRTC handshake through `live_join.js` reaches `connected` with remote media. (4) **Templates** —
`components/interview-template/OurQuestionsEditor.tsx` replaces the tabbed `SkillBankEditor` in `TemplateForm`: numbered
cards (Question · Answer we expect · Type Spoken / Pseudo-code / Coding · optional Skill), Paste many (`Q:` / `A:`), reorder,
duplicate, *More options* (candidate chooses skills, AI top-up, minutes). `simplify` / `finalizeBank` (PURE) derive the
counts so every question is asked; a blank skill is filled with the first required skill (else "General") on save.
`QuestionTypeCards` shows two cards — **We write the questions** / **AI writes the questions**; Fixed list and Question Bank
appear only on a template already using them. `SkillBankEditor.tsx` keeps the shared pieces (`QuestionCard` and `newId` now
exported). (5) **Reports tab** — `pages/InterviewReports.tsx` (`Candidates.tsx` renders it; the old sidebar `Dashboard.tsx` is
no longer routed): `PageHeader` with stats, verdict pills with counts (`verdictOf` PURE: recommendation → Hire / Consider /
Reject, Not attempted, Terminated, Report pending, else score), search, customer → position, date, sort, group by; rows open
the report; delete via `DeleteInterviewRecordModal`.

**16 Oct 2026 (later) — pseudo-code / coding screen redesigned + the follow-up voice starts fast (`app.js?v=50`;
server half in B-V2 `CLAUDE.md`):** screenshot report — the pseudo-code question did not fit on one screen, the options
wrapped into tall bars and no camera showed. ⚠️ **Root cause: `index.html`'s global `button` / `select` / `pre` rules
(full width, 46 px min-height, gradient `::after`, shadows) leak into body-level overlays.** `skill_bank.js` now injects a
`:where(.kxsb-theme)` reset (zero specificity added, so every `.kxsb-*` class still wins) — copy this for any new overlay
outside the screens. Layout: **pseudo-code** = code (left, 7fr) | options (right, 5fr) with the **camera card** under the
options; **coding** = question + camera (left) | editor (right). `cameraCard(getStream)` replaced the floating
`cameraWindow`: a 4:3 tile (clamp 150–220 px) with a REC badge and "You are on camera" text, "Starting your camera…" until
the proctor stream exists (retried every 1 s, timer cleared in `closeTypedQuestion`). Options go 2-across (`.kxsb-opts.two`)
when there are ≥ 4 and all are ≤ 28 chars; a "Selected B" chip in the options header; option rows `min-height:52px`; the
footer note stays one line. No option is focused on open (option A used to look pre-selected) — the panel itself takes
focus, the editor does for coding. `code_editor.js`: `.kxce-hl` resets the global `pre` background / radius / shadow /
max-height (dark mode showed a white code block). Screens rendered at 1366 / 1920 / dark with a fake camera, no console
errors. **Voice:** `candidate.js::_spokenTurnText(data, rendered)` — the lead-in and the question are now ONE
`_speakQuestionAudioOnly` call (the server's `speech_text`, else built the same way) in both transition branches; the
lead-in still SHOWS above the question (`showLeadIn`). `question_voice.js`: the `/candidate/tts` request has
`TTS_REQUEST_TIMEOUT_MS`=15 s (`apiFetch` `timeoutMs` covers only the wait for the first response — a stream already
playing is never cut); past it the browser's own voice reads the question instead of silence.

**16 Oct 2026 (later) — Talent Pool, Phase 1 (`crm/pages/TalentPool.test.ts` 5; server half + migration 0138 in B-V2
`CLAUDE.md`):** new route **`talent-pool`** → `crm/pages/TalentPool.tsx` (`TalentPoolPage`), sidebar "Talent Pool"
(Sparkles; roles Admin · TA · RMG · Sales_Head; `CrmApp` shows it on the `talent-pool` grant OR the screening approval —
a GM, like the Screening Desk), `MANAGEABLE_TABS` `crm:talent-pool`, `TabPermissionMatrix` module Recruitment.
`PageHeader` (teal) with two modes (`usePageTab("tab")`: search · position) and an evidence legend. **Search the pool**:
`SkillBrowser` (master skills by category, record + interview counts, a proven count, click = must-have, hover "+nice"),
`SkillPicker` (must / nice chips with the server's holder counts; free text — Enter = must, Shift+Enter = nice — so a skill
that exists only on CVs is searchable), search box + availability + sort, "More filters" (experience, location, notice,
expected CTC ≤ lakh, no activity for N days, proven-only, include bench employees). Filters + page persist per session
(`useSessionState` `talent.filters` / `talent.page`), free text debounced 350 ms. **`PoolCard`**: availability chip,
employee code, score ring (only when skills are selected), exp · city → preferred · notice · CTC current → expected, the
asked skills as chips coloured by EVIDENCE (`EVIDENCE_LOOK`: interview solid emerald with the rating · ATS sky · CV
indigo · record grey · employee teal · tested-low amber; a missing nice-to-have struck through), the other skills (click
one = add as nice-to-have), applications with outcome-coloured stage, latest call note, Open candidate / employee · CV
(`fileViewHref`) · **Apply to positions** (TA → `candidates/{id}?tab=matching`). **Match a position**: live positions
grouped by customer → the server's suggestions with strengths / gaps, "Only people available now", TA ticks people and
**Apply N to this position** (`ApplyToPositionDialog`, dialog kit, one `multi-apply` per person, per-person results). PURE
helpers exported for the test: `addSkill` (a skill is must XOR nice), `poolQuery`, `activeFilterCount`, `groupCatalogue`,
`lakh`. Harness `/tmp/fs` (`src/__story/pool.tsx` with payloads produced by the real service over the seeded test book,
`?skills=1`, `?mode=position`). Verified: tsc green, eslint clean, vitest 43 (TalentPool + rbac), `vite build` green,
rendered light / dark / 400 px with no console errors.

**16 Oct 2026 (night) — one transcription per recording (`app.js?v=51`; server safety net in B-V2 `CLAUDE.md`):**
screenshot report — the warm-up answer was stored twice. ⚠️ Cause (`candidate.js`): on the warm-up's 60 s clock (a skip
turned into an answer) `_finalizeSkipTranscriptCapture` transcribed the recording while it was still running, then the Send
path's `waitForMicTranscriptionIdleWithTimeout(SUBMIT_TAIL_GRACE_MS=2500)` stopped the recorder — `onstop` transcribed the
WHOLE recording again, and when the 2.5 s grace ran out first, the wait started a THIRD call on the same chunks. Each STT run
words the audio a little differently, so `_mergeVoiceTranscript`'s exact-overlap check appended them. Now: `_recorderSession`
(bumped per MediaRecorder), `_transcribeRecordingOnce()` — a call for the same recorder covering at least these chunks is
AWAITED instead of repeated, nothing is sent when no new chunk arrived — and `_applyRecordingTranscript(job, text)`: a
whole-recording transcript REPLACES the previous one of the same recorder (it covers the audio from its start), a result
covering fewer chunks is dropped, and one that finishes after the turn moved on (`job.turnSeq !== _questionLoadSeq`) is
ignored. `onstop`'s non-VAD branch uses the same path. Safety net: exported PURE `isSameSpeechTranscript(a, b)` (≥ 8 words
each, length within 1.6×, ≥ 75 % of the shorter one's words in the longer) makes `_mergeVoiceTranscript` keep the longer copy.

**16 Oct 2026 (night, later) — the warm-up's 60 s ends → question 1 at once (`app.js?v=52`; server half in B-V2
`CLAUDE.md`):** reported — at 0:00 the introduction sat for several seconds before question 1. ⚠️ The countdown called
`submitCandidateAnswer(true…)`, whose Skip pre-work (`_finalizeSkipTranscriptCapture`) and Send tail-grace waited for the
WHOLE 60-second recording to be transcribed (plus a 2.5 s grace and an unbounded wait on the in-flight job) before /answer
was even posted. Now `candidate.js::_expireWarmupTurn(turn, limit)`: takes the press locks, reads what the page already
heard (`_collectPendingAnswerText` + the capture snapshot), snapshots `recordedChunks`, stops the mic WITHOUT transcription,
posts /answer at once (send with the text, else skip with the limit as the reason, `trigger: warmup_time_limit`), and moves
to question 1 through `_transitionToNextQuestion`. In parallel `_upgradeWarmupAnswer` transcribes the snapshot (≥
`RECORDED_AUDIO_MIN_BYTES`) and posts it to `/candidate/warmup-answer`, which replaces the stored introduction — nothing on
screen waits for it; a failure only keeps the first text. A save error falls back to `loadQuestion` (the server says which
question is current). Manual Send / Skip on the warm-up are unchanged.

**17 Oct 2026 — Talent Pool Phases 2 + 3 + retention / opt-out (`pages/talentPool/TalentPoolExtras.test.ts` 3; server
half + migration 0139 in B-V2 `CLAUDE.md`):** new **`crm/pages/talentPool/TalentPoolExtras.tsx`** — PURE
`paramsToFilters` / `filtersToParams` / `sameSearch` / `hasCriteria` (a saved search's stored parameters ⇄ the page's
filters; a sort alone is not a search); **`SavedSearchesBar`** (above the skill picker: the login's saved searches as chips
with a bell / bell-off icon and an amber "N new" count; clicking one LOADS its filters; the active one shows its summary,
last check, and Mark N seen · Update to these filters (only when the screen differs) · Daily alert on/off · Delete; **Save
this search** → `SaveSearchDialog` (name prefilled from the skills, daily alert ticked); `?saved=<id>` — the bell link —
loads that search on arrival); **`SkillNamesModal`** (header button "Skill names": the built-in synonym groups, the team's
pairs with remove, "Add a pair" for RMG / GM / Sales Head (`useHasRole("RMG","Sales_Head")`; a GM passes on the server's
screener gate), and the skill index status with Admin / CEO "Rebuild now"); **`RetentionMode`** (third mode tab
"Retention", label carries "· N leaving"): Leaving soon · Left the pool · Opted out (counts in the pill labels), search,
rows with last activity / leaving date / who opted them out, **Keep** (`DecisionDialog`, optional note) and **Back in the
pool** (reason ≥ 10 — only when the candidate asked), Admin / CEO set the retention period (6–120 months);
**`PoolOptOutButton`** ("Remove from pool", `DecisionDialog`, reason ≥ 5 with picks) — compact on every candidate card of
the pool; **`TalentPoolStatusChip`** on the candidate page under the hero (In the pool · Leaves the pool <date> · Left ·
Opted out, with Keep / Remove from pool; renders nothing for a login without the Talent Pool — the status route 403s).
`TalentPool.tsx`: saved search state (`pickSaved`), cards matching the active search's `new_keys` carry an amber **New**
badge and the result line "N new since you last looked"; skill chips in the picker show a shuffle icon + "Also finds: …"
from the search reply's `synonyms`; the skill browser keys CV-only skills (`id: null`, category "Found on CVs") by name.
`router.CRM_FILTER_KEYS` += `saved`; `CrmApp.openNotification` forwards a validated `saved` id. Verified: tsc green, eslint
0 errors on the touched files, vitest TalentPool 5 + TalentPoolExtras 3, `vite build` green.

**19 Oct 2026 — the "Received Amount" sidebar entry is Finance only (UI only):** user rule. `nav.ts` roles `["Finance"]` and `CrmApp` shows it only when `me.roles` includes Finance (Admin / CEO no longer see it either). The `received-amounts` route and the branch page's Received Amount tab are unchanged.

**19 Oct 2026 — Candidate application link on the opportunity's Details tab:** `crm/components/ApplyLinkCard.tsx`
(rendered in `Opportunities.tsx` Details tab right after `JdSkillsCardForRequirement`, when `opp.requirement_id`). Reads
`GET /api/requirements/{id}/apply-link`; a 403 hides the card. `applyLinkState(status, is_open)` (pure, tested): before RMG
approval → "Opens after RMG approval", no link; open → link + Copy link · Open form · Copy job post (`post_text`) · Share on
LinkedIn · WhatsApp + "N applied"; on hold / fulfilled / closed → link shown, form closed. Applications land at Sourcing in
the Applicants tab; TA moves them to Technical Screening as usual. The Requirements page Job Postings modal is unchanged.

**19 Oct 2026 — "Total Present Days" explained on the timesheet (UI only):** a 41-day sheet with 12 week-offs + 1 holiday
read Present 28 beside Billable 41 and looked wrong. 28 is right (attended days; the paid week-offs / holiday are billed, not
attended). The tile now carries a hint: "of N working days · X more billed (paid week-off / holiday)".

**20 Oct 2026 — payment breakdown redesigned, billing tracker on the Dashboard, the work month on every timesheet / invoice
(`crm/components/WorkMonth.test.ts` 5; server half in B-V2 `CLAUDE.md`):** (1) **`crm/components/PaymentBreakdownModal.tsx`**
replaces the plain "Payment breakdown" modal in `Timesheets.tsx` (`InvoiceDetailsSection` now takes `sheet` — employee · month ·
cross-month period · customer · project): indigo `DialogHero` with month / period / customer chips and "Frozen at approval";
left — **1 What the timesheet says** (worked / billable days & hours, paid leave, LOP in red, comp-off, worked-vs-billed bar) and
**2 The rate it bills at** (rate basis large, days billed in period, one day / one hour cost); right, sticky — **How the amount
is built** (Quantity with `qtyMeaning`, × Rate, LOP − / comp-off +, Sub-total, CGST / SGST or IGST with %, Total GST, gradient
Grand total). PURE `rupee` (paise only when present — the old pop-up printed "₹49,201.2"). The same kit now dresses the
timesheet **Reject** dialog (rose hero, flow, `ReasonBox` with picks, what happens), Finance's **Reject this change request**
(`DecisionDialog`) and the PE **previous-year carry forward** (emerald hero). (2) **`crm/pages/dashboard/BillingTracker.tsx`**
on the Dashboard for Finance / Admin / CEO (`useHasRole("Finance")`, right under the work desk): gradient header (overdue chip,
refresh), stage chips with server counts (Needs action · All · each stage, `STAGE_LOOK` colours), search (debounced), Customer and
Work-month selects (every option, from the server), a table — Work month (+ period) · Customer · project · Employee · Document
(invoice / PI link + "Timesheet · approved") · Amount · Where it stands (+ Overdue, Finance's return reason) · Open — paged 15 at
a time; filters remembered per session (`useSessionState("dash.billing")`). (3) **`crm/components/WorkMonth.tsx`** —
`WorkMonth` chip, PURE `monthName` / `periodText`; used for the "For month" / "Month" columns on Invoices, the customer and
branch invoice tabs, the project invoices table, the timesheet lists (Timesheets, Projects hub, branch tab); the invoice page
header gets a "work month" stat and Work month · Employee (→ timesheet) · Branch in its details card. Verified: tsc green, eslint
0 errors, vitest WorkMonth 5 + TimesheetApprovals 18 + WorkDesk 7, `vite build` green, breakdown + tracker rendered light /
dark / 420 px with no console errors.

**20 Oct 2026 (later) — the Billing Tracker is a Dashboard TAB after People (UI only):** user ask. `CeoDashboard`'s
`CeoTab` gains `"billing"` ("Billing Tracker", ReceiptText, rose) — it renders `<BillingTracker />` (its own endpoint,
`/api/dashboard/billing`), hides the period switcher / date stepper / Targets / Refresh, and the `/ceo` fetch stays on the
last company tab (`dataTab`). Admin / CEO see all five tabs; Finance gets `tabs={["finance","billing"]}` (so the tab strip
shows); the Sales family keeps Finance alone. The standalone mount under the work desk in `CrmDashboard.tsx` is gone.
tsc green, vitest CeoDashboard 4/4.

**20 Oct 2026 (later) — split a timesheet across POs; the Timesheets list and sheet redesigned; apply-link warning
(`crm/components/invoice/SplitAcrossPos.test.ts` 3, `TimesheetApprovals.test.tsx` re-pinned — the hub tabs are
`role="tab"` now; server half + migration 0141 in B-V2 `CLAUDE.md`):** (1) **`crm/components/invoice/SplitAcrossPos.tsx`**
— PURE `splitByQty` (hours / days only on Hourly / Daily without a mid-month rate change), `rowAmount`, `fillToBalances`
(each PO filled to what it can carry, whole hours / ½ days, the rest on the next), `splitProblems` (the GM's words), and
`SplitAcrossPos` (numbered lines: PO select with balance · expired · "this employee", hours or amount, amount, "PO after"
red when negative; "Fill each PO to its balance", "Add another PO", "₹x stays to bill later"). `Timesheets.PoSelectModal`:
a **One PO / Split across POs** switch in step 3 (forced once a part exists — "Raise the rest…"), an amber "this PO covers
only ₹x — Split across POs" banner when the picked PO is short, the aside lists the whole sheet · earlier parts · this raise
· left for later; split mode posts `{splits, invoice_format, round_off}` and hides the Qty / Rate overrides. Invoice Details
on the sheet prints `SplitPartsList` (part · document · PO · hours · amount · status, progress bar, "₹x still to bill").
(2) **`crm/pages/timesheets/TimesheetChrome.tsx`** — the sheet's road Fill → Submitted → Approved → Proforma → Tax invoice
(`tsStepIndex`, `tsNextStep` PURE), `TsMiniRail` (five dots per list row), `TsInvoiceCell` (document or parts + what is
left; its link stops the row click), `TsIdentityCell` (avatar · employee · project · customer), `TsTabStrip` (hub tabs with
icons), `TsStatusPills` (status with counts — the status `<select>` on All Timesheets is gone; counts from
`meta.status_counts`, or the fetched rows in the customer view), `TimesheetHero` (identity band: employee, Emp ID, project
link · customer · branch · type, month + period + Change period, the road with a "what happens next" line, six facts:
present · hours · leave · LOP · billable days · hours), `TsSectionHead`, `TS_TOOL_BTN`. The sheet: hero → "Fill the month"
tools card (only while editable / leave missing / awaiting your decision) → rejection banner → "Day by day" grid →
Save & submit / Your decision / Approved → Invoice Details → "The month in numbers" → history; every handler unchanged.
Lists: All Timesheets columns Employee · project / Month / Where it stands / Invoice / Submitted · approved; Due report
grouped per project with an "N due" chip and the Add / Open button last; Submit for Approval and Approvals tables are
Employee · Month · Status (+ rejection reason) · Hours & billing (`HoursCell`) · Invoice · Attachments · Actions (sticky
right column on Approvals). (3) `ApplyLinkCard` warns when the link uses an office-network address (server `base_reach`)
and links Admin / CEO to Settings ▸ Organisation. Harness `/tmp/fs/src/__story/ts.tsx` (`?w=list&tab=…|detail&status=…
&split=1|split&split=1`). Verified: tsc green, eslint 0 errors, vitest 30 on the touched files, rendered light / dark / 420 px.

**20 Oct 2026 (later still) — Settings ▸ Organisation ▸ Billing (server half in B-V2 `CLAUDE.md`):** `CrmSettings.tsx`
`ORG_GROUPS` gains **Billing** — "Allow splitting a timesheet across POs" · "Most parts per timesheet" (2–10) · "Allow
billing an expired PO that still has balance". `PoSelectModal` reads `po-options.split_rules` (absent = today's rules):
the One PO / Split toggle and the "covers only ₹x" banner hide when the split is off or the cap is reached, a sheet that
already has parts shows an amber notice naming why no more can be raised, and `SplitAcrossPos` takes `maxRows` (parts
left) — "Fill each PO" and "Add another PO" stop at it. An expired PO the server marks `selectable: false` is greyed out
by the existing picker. tsc green, eslint 0 errors, vitest TimesheetApprovals 18 + SplitAcrossPos 3.

**19 Oct 2026 — "Exit date" button on the employee header (UI only; server rule from 16 Oct unchanged):** user ask —
HR adds the exit date and the rest happens by itself. `Employees.tsx` `EmployeeDetailPage`: a white **Exit date** /
**Change exit date** button in the identity band (HR / the employees Edit grant; shown while Active or when an exit date
exists) and a "Leaving / Left <date>" pill. **`ExitDateModal`** (dialog kit, rose): resignation date (optional, default
today) · last working day (required; picks Today · End of this month · 30 / 60 / 90 days notice) · notice days worked out ·
what happens (past date → Inactive on save; future → Active on notice, Inactive the day after) · "Remove the exit date"
while still Active. One `PUT /api/employees/{id}` `{is_resigned, date_of_resignation, last_working_day,
notice_period_days}` → `services/employee_separation.apply_separation` + the daily `employee_separations` job; the toast is
the server's message. tsc green, eslint clean.

**22 Oct 2026 — Received Amount: open a receipt, map it to invoices later, edit, unmap (`crm/pages/receipts/
ReceiptWorkbench.test.ts` 3; server half in B-V2 `CLAUDE.md`):** reported with a screenshot — Finance records every credit
first ("— (on account)") and could not map invoices afterwards; clicking a row "did nothing" (it toggled a panel rendered
BELOW the whole grouped list). Shared types / helpers moved to **`crm/pages/receipts/receiptShared.tsx`** (`Receipt`,
`InvoiceOption`, `BranchOption`, `BranchScope`, `PAYMENT_MODES`, `inr`, `fmtDate`, `daysLate`, `isoDay`, `pillCls`,
`ProofChip`, `ReceiptProofRow`; `CustomerReceipts.tsx` re-exports `daysLate` / `BranchScope`). New
**`crm/pages/receipts/ReceiptWorkbench.tsx`**: `ReceiptDetailModal` (xl, opens on row click — hero with amount, date,
mode · reference, proof + "on account / fully mapped" chips; four stat tiles Received · Applied · TDS · On account and a
split bar; an amber "₹x is not on any invoice yet — Map invoices" callout; the invoices table with **Unmap** per row
(ConfirmModal → `DELETE …/allocations/{invoice}`); notes; proof row; footer Delete receipt · Close · Edit details · Map
invoices), `MapInvoicesModal` (xl, emerald: branch picker when the receipt has none, the customer's open invoices with
search + month, tick → TDS asked (`TdsDeductionModal`), an editable amount per invoice pre-filled oldest-first by PURE
`mapPlan(available, ids, due, typed)` (twin of the server's `plan_mapping`), "Fill oldest first", locked invoices with
their `payment_block`, "still due after this" per row, an aside On account → goes on N invoices · TDS · left on account;
`POST …/allocate`), `EditReceiptModal` (medium, sky: amount with "₹x on invoices · ₹y on account after saving" and a block
under the applied amount, date, mode pills, reference, branch select, notes; only changed → Save; `PUT …/{id}`). The list:
row click opens the workbench (`openReceipt`), row actions are Map (when on account) · Edit · Delete
(`rowButtons`, both views), and the amber "Unallocated" chip is a **Map ₹x** button for Finance. The updated receipt from
each call replaces the open one; a list reload keeps it in step. Verified: tsc green, eslint 0 errors, vitest 3/3, harness
renders (`/tmp/fs/src/__story/rcpt.tsx`, `?w=detail|mapped|map|edit&dark=1`) with no console errors.

**22 Oct 2026 (later) — active customers in every picker, ledger links, sub-tab ticks in Access Control
(`crm/components/SubTabPicker.test.ts` 2; server half in B-V2 `CLAUDE.md`):** (1) Customer FILTER dropdowns now ask
`/api/customers/names?status=Active` too — Customer ledger, Received Amount list, E-invoices, Reports, Opportunities,
Project Employees, Projects, Invoices list (`useActiveCustomers(customerFilter)` keeps a chosen inactive one). Name
maps (`useNameMap`, `useCustomerNames`, Projects' `customerName`) keep the bare call. (2) **Customer ledger**
(`FinanceReports.tsx`): type chips, the reference of an Invoice line is a link, other lines name their invoice as a
link, and an **Open invoice** button on every line (`CrmLink` — Ctrl+click opens a new tab). (3) **Sub-tabs**:
`useAccess` — `subTabChoice(access, roles, tab, sub)` ("show" · "hide" · "default", the server's rule),
`subTabVisible(…, roleDefault)` and **`useSubTabs(tab)` → `{choice, allowed(key, roleDefault?)}`**. Pages filter their
tabs and fall back to the first visible one: Reports (each report; Revenue / Financial take the role rule as default,
a tick widens; "No report is switched on" when none), Financial Reports, Customer detail, Branch page, Opportunity
detail (each tab its own key now — applied · suggested · projects · pes — a template that hid the shared legacy key
still hides them), Candidate detail, Project detail, PE detail, Employee detail, Timesheets (due · submission ·
approvals · all), Invoices list, Talent Pool modes; Requirements / Profiles already used `subTabVisible`.
**`TabPermissionMatrix.tsx`** exports `SubTabPicker` + PURE `subTabState` / `toggleSubTab` / `resetSubTabs`: under every
GRANTED tab with sub-tabs, a tick list ("following the role" until one is unticked, then "only the N ticked"; "Back to
role defaults" drops the entries). Access Templates show it in each tab row; Access Control ▸ Roles pass
`fieldValue` / `onFieldChange` so a custom role (GM, Sales Manager …) gets the same ticks, saved in its `field_access`.

**22 Oct 2026 (night) — the Hiring Manager screens (`crm/components/HiringManagerPanels.test.ts` 1; server half +
migration 0145 in B-V2 `CLAUDE.md`):** **`crm/components/HiringManagerPanels.tsx`** — `HmJdReviewBanner` (a position at
`Pending_HM_Review`: Confirm JD → `hm-approve`, Request changes → `hm-request-changes`, both `DecisionDialog`s; others
read "Waiting for <names>"), `HmJdReviewBannerFor({requirementId})` (self-fetching, opportunity page), `HmCandidateGate`
(profile page card: Review before the customer · Sign-off before the Sales Head, status / who / when / note, buttons when
due), `HmDecisionButton` (Approve / Reject, posts `hm-review` / `hm-signoff`), PURE `isHmOf(me, hms)`. Who may press =
`useCanApprove("requirement.hm_approve" | "profile.hm_review" | "profile.hm_signoff")` AND `isHmOf` — the server checks
both. **`PositionTeamPanel.tsx`** generalised: `TeamKind = "ta" | "hm"`, `fetchTeam(id, kind)` (`fetchTaAssignments`
kept), `TaPicker kind`, `AssignTasButton kind="hm"` ("Assign HM" chip), `HmLine` ("HM: names" under a list row's title);
the panel adds a Hiring Manager row (chips, "You", Assign / Change Hiring Manager) and lets the position's HM set the
priority (`meta.is_mine`). Mounted: opportunity page (banner above the team panel), requirement page (banner; HM sets
priority / hold — `isHmHere`; an HM-scoped login gets no Applied Candidates / Interview History / Suggested tabs),
both list pages (HM chip in Actions, `HmLine`), `JdSkillsModal` approve mode step 5 "Hiring Manager" (`hm_user_ids`; the
"When you approve" line says it waits for the HM), profile page (`HmCandidateGate`), `ApplicantsBoard` rows (status
`hm_review` / `hm_signoff`), My Tasks (`hm_jd` · `hm_review` · `hm_signoff` · `hm_positions` in `TAB_LOOK`, in-place
decisions). `Me.hiring_manager_scoped` → `CrmDashboard` shows the work desk alone; `SKIP_ONLY_ROLES` += "Hiring Manager".
`Pending_HM_Review`: YELLOW + "Awaiting Hiring Manager" (`ui.tsx`), `statusHelp`, Sales' Pending Approval tab,
`ApplyLinkCard` PRE_APPROVAL, the All-status filter. `ApprovalAction` gains the three HM actions.

**26 Oct 2026 — Invoices: a Status filter on every tab + More filters (server half in B-V2 `CLAUDE.md`):**
`crm/components/invoice/InvoiceListFilters.tsx` — `StatusFilterPills` (All + the statuses the open tab can hold, counts
from `meta.status_counts`, single choice, reset on tab change), `InvoiceStatusChip` (the Status cell now prints the
server's `status_key` / `status_label`: With Finance · Returned to GM · Overdue "· N d late" · Due in 7 days · Not yet
due · Paid · TDS pending · Paid · settled; the old badges are the fallback), `MoreFiltersToggle` / `MoreFiltersPanel`
(Employee · Purchase order — choices from `meta.filter_options` of the open tab — invoice date from/to, due date
from/to, grand total min/max; PURE `moreFilterQuery`, `moreFilterCount`, `rangeProblem` — a backwards range is shown,
never sent). `Finance.InvoicesPage`: the counts request now also sends the tab's `stage` + `with_status_counts`; the
More filters live in `useSessionState("inv.more")` and narrow the list AND the tab counts. tsc green, eslint 0 errors.

**27 Oct 2026 — dashboard filter audit (`crm/pages/dashboard/taskFilters.test.ts` 4; server half in B-V2
`CLAUDE.md`):** My Tasks' Status filter reads the server's `status` first (`itemStatus`), and `statusOf(chip)` folds
every number into its word ("Waiting 4 days" → Waiting, "Issued 3 d ago" → Issued, "Ends in 12 d" → Ending soon,
a bare count → nothing) — the filter used to offer one option per number, or fold different stages into "Unpaid".
`facetOptions(items, customer, showDone)` ignores hidden ticked items; picking a customer drops a project / employee /
branch of another customer; the section grouping is named for what it is (`sectionGroupLabel(tabKey)`: By
salesperson · By step · By type · By position · By area · By customer). Screening Desk: notice chips say the band
("Notice 16–30 days"), new options Serving notice / LWD given, AI L1 on hold, AI L1 not attempted. CEO Finance tab:
with a customer / project scope the target tile reads "company-wide — clear the customer filter" (`Targets.scoped`).

**26 Oct 2026 (later) — Returned Proformas is a tile, not a Dashboard panel (server half in B-V2 `CLAUDE.md`):**
user ask with a screenshot — remove the big rose panel under "My work today" and show it like the tiles above.
`CrmDashboard.tsx` no longer mounts `ReturnedProformasPanel`. The server sends a `returned_pi` desk tab ("Returned
Proformas", stage caption "Finance sent back", `TAB_LOOK` FileWarning rose → orange; always shown to those who may see it — "None" / "All clear" at zero) →
the tile opens `my-tasks?tab=returned_pi`, where `MyTasksPage` renders `ReturnedProformasPanel embedded` (no gradient
header; whose-move chips, customer / month / search, Reopen to correct) instead of the generic item list.

**26 Oct 2026 (night) — Access Templates errors are visible; "Tabs from" prefers the template (server half in B-V2
`CLAUDE.md`):** `AccessTemplates.tsx` put every Save / Delete / Assign refusal in the ErrorBox at the TOP of the page
while those buttons sit at the bottom of a long editor — the Assign click looked dead (the 400 for Raju). Each now also
toasts the server's message (`notify(msg, "err")`) and the ErrorBox repeats under the action bar; a successful assign
reloads the template cards (user counts). `UsersAdmin.tsx` "Tabs from" select and `accessLabelFor` show the TEMPLATE
when one is assigned (it can now sit beside the custom role it is tagged with), else the custom role. tsc green.

**27 Oct 2026 — no "My work today" for Admin / CEO; a page behind every CEO tile; Billing Tracker tiles + charts
(`crm/pages/dashboard/CeoInsightPage.test.ts` 4; server half in B-V2 `CLAUDE.md`):** (1) `CrmDashboard.tsx`: Admin / CEO
no longer get the `WorkDesk` tiles (user ask) — `<CeoDashboard />` + Start here only. (2) **`crm/pages/dashboard/
CeoInsightPage.tsx`** (route **`insights/:metric`**, `lazyRetry`) renders `GET /api/dashboard/ceo/drill/{metric}` for every
metric with ONE layout: `PageHeader` (tab colour + icon, the question, Dashboard / Refresh, `PeriodSwitcher` +
`DateStepper` on the same anchor contract, a "One customer only · clear" chip, "Next:" related pages) → KPI `Tile`s →
the first chart full width, the rest 2-up (`FilteredBars`; series colour from the server's tone via `toneHex`) → each
table in a `Panel` with status chips (counts + ₹, from `segments`; `default_segment(s)` pre-selected), search, sortable
headers, sticky header, totals row for money columns, Show more (50 at a time), CSV of what is shown (`toCsv`,
formula-neutralised), every cell with a `link` a `CrmLink` → notes "How these numbers are worked out". Re-reads every
2 min while visible. URL state via `replaceState(window.history.state, …)`. PURE exports `insightLink`, `formatValue`,
`filterRows`, `sortRows`, `toCsv`, `toneHex`, `CHIP_TONE`. `router.CRM_FILTER_KEYS` += `month`, `period`, `customer_id`
(always set by the link that needs them). (3) **`CeoDashboard.tsx` tiles now open those pages** (`insightLink(metric,
period, {scope, customer_id, project_id})`): Finance — Billed · Collected · Outstanding · Overdue · Gross margin · Target ·
DSO · PO cover (with the tab's customer / project scope); Customer — Customers billing · Billed · Collected · Outstanding ·
Overdue · Heads in period (deployed) · Growing / shrinking · Top customer; Sales — Positions brought in · Onboarded · Open
now · Fill rate · Fulfilled · Active customers · Stale · Waiting in stages; People — Headcount · Deployed · Bench ·
Joined · Left · Attrition · Revenue per head · Roll-offs. `PeopleTab` takes `drill` (only the CEO dashboard passes it —
HR's desk keeps its plain Employees links; the drill route is Admin / CEO for People). The Revenue report links remain
only for the alert chips. (4) **`BillingTracker.tsx`**: `TrackerSummary` between the header and the filters, from
`meta.summary` — six clickable cards (Proforma to raise → stage awaiting_proforma · With the customer → awaiting_customer ·
Payment due → unpaid · Overdue → the overdue switch · Paid → paid · TDS from clients → the TDS switch) and three bar
charts (work by month stacked by stage group — counts, since a sheet not yet invoiced has no amount; how late the open
money is; customers due / with them / paid).

**2 Nov 2026 (later) — branch-wise Customer ledger, Who owes us, Revenue / Profit / CEO Finance tab
(`crm/components/ScopeFilterBar.test.ts` 2; server half in B-V2 `CLAUDE.md`):** Finance ask with a screenshot of
VISTEON's ledger. (1) **Customer ledger** (`FinanceReports.tsx`): a **Branch** select next to Customer (All branches +
each branch with its balance; reset when the customer changes), and above the table **"Balance by branch"** cards
(`BranchCard`: All branches + one per branch, billed / received / balance; a click opens that branch's own ledger, a second
click goes back). The table gains a **Branch** column (hidden while one branch is open), the new **On account** line type
(teal) with **Map it** → `received-amounts?receipt=N`, and the opening / closing rows name the branch; the CSV has a Branch
column and the file name carries the branch. PURE `branchTotals` (exported). The cards come from the server's `branches`,
computed over every branch, so they never shrink while one is open. (2) **Who owes us**: Customer + Branch selects (branch
list cached from the customer's unfiltered row), the customer row says "N branches", and the expanded row starts with one
chip per branch (amount + "late" amount) that narrows the table to it. (3) **`ScopeFilterBar`** gains an optional Branch
picker (`branchId` / `onBranch`; options `branches` from the server, scoped to the customer, "Customer · Branch" when no
customer is chosen, "No branch on record" = `NO_BRANCH` 0) and PURE `scopedProjects` (projects follow customer + branch).
Used by the **Revenue report** (`?branch_id=` read on load, sent with the report AND the Excel pack; picking a customer drops
a foreign branch, picking a branch drops a project of another branch), the **Profit** tab of Financial Reports (new scope
row under the period) and the CEO **Finance tab**. (4) Drill pages (`CeoInsightPage`): `InsightExtra.branch_id`,
`insightLink` / `readParams` / the address / the request carry it, the clear chip reads "One branch only"; every Finance-tab
tile and bar passes the tab's branch on. `router.CRM_FILTER_KEYS` += `branch_id`.

**2 Nov 2026 (latest) — Record Payment redesigned; Map invoices straight from it (`crm/components/invoice/
RecordPaymentDialog.test.ts` 2; no server change):** screenshot report — the "Received Amount" choice cards overlapped
their own text. **`crm/components/invoice/RecordPaymentDialog.tsx`** replaces the body of `Finance.RecordPaymentModal`
(which now just renders it): `Modal xl` + emerald `DialogHero` (invoice number, "₹x still to collect", customer · branch,
chips invoice total · received so far · "N credits on account") → **1 Where is this money?** (three `SourceCard`s in a
3-column grid — Don't link · From a received amount (count badge) · Add to Received Amount; picking "From" pre-selects the
credit that equals the balance, or the only one) with the credits as `ReceiptCard`s (radio, date · amount · mode ·
reference · branch, on-account amount, a green **Likely match** chip, a line saying whether it covers the invoice, and
**Map to several invoices** → reads `GET /api/customer-receipts/{id}` and opens the receipt workbench's
`MapInvoicesModal` ON TOP, lazy-loaded via `lazyRetry`; saving it closes both and reloads the invoice) + "Open Received
Amount" → **2 The payment** (big ₹ amount with Full balance / All on account / Half picks, date with Today / Yesterday,
reference, mode chips; date / mode / reference locked when the money comes from a credit) → **3 Notes**; a sticky aside:
progress bar and invoice total · received so far · this payment · balance after ("The invoice will read Paid"), the
credit's on account now / left after with **Map the rest to other invoices**, and What happens next. Footer
`DialogActions` "Record ₹x", the hint names what is missing, Ctrl+Enter records. PURE `receiptFit(balance, onAccount)`
(match within ₹1 · covers · part) and `paymentEffect(grand, balance, amount)`. Same POST and payload as before
(`linkPayload`, `paymentCap` from `PaymentLink.tsx`; `ReceivedAmountChoice` there is no longer used by Finance).
Rendered at 1400 / 420 px with no console errors.

**2 Nov 2026 (latest, later) — an invoice number is found everywhere (`crm/pages/receipts/InvoiceSearchHits.test.ts` 2;
server half in B-V2 `CLAUDE.md`):** screenshots — KRNX26-27-01-CT existed, but Invoices (open on Proforma) and Received
Amount both read empty. (1) **Invoices** (`Finance.InvoicesPage`): PURE `invoiceStages.tabsWithMatches(counts, current,
allowed)`; the tab counts now remember which search they belong to (`countsSearch`). When the open tab holds nothing for
the search and another tab does, the page **moves to that tab** once per term (replace, so Back is not filled), a sky strip
"“term” is also in: Unpaid · 1" offers every other tab with a match, and the empty state never says "No invoices yet"
during a search (`searchEmpty`: "it is under Unpaid" with a link, or "no invoice matches on any tab" + a hint when another
filter is on). A new search resets to page 1. Placeholder: "invoice / PI / PO number, customer, employee". (2) **Received
Amount** (`CustomerReceipts.tsx`): a small extra read for the server's `meta.invoice_hits` (works in the customer-wise view
too) → **`crm/pages/receipts/InvoiceSearchHits.tsx`** above the list: each invoice with its stage chip, customer, total ·
received · due, PURE `hitMessage` ("Nothing received against this invoice yet", the payment block, "Fully settled",
"Still a Proforma"), a button per receipt that paid it (opens the workbench) and **Open invoice · Record payment**. The
empty text names what the search reads. (3) My Tasks search (`taskFilters.filterItems`) drops the same wrapping
punctuation word by word.

**5 Nov 2026 (night) — careers post follows the switches; HM candidate card off; move a receipt's branch (server half
in B-V2 `CLAUDE.md`; tests run later that night):** `crm/lib/careersLink.buildPost(listed, url)` — the Careers link's ready-to-paste post
names EVERY position switched on (no "…and N more"). `HiringManagerPanels.HM_CANDIDATE_GATES_OFF = true` hides
`HmCandidateGate` (the review / sign-off approvals were removed). Received Amount rows with a branch get an amber
"Move to another branch" icon → `AssignBranchModal` in move mode (current branch left out of the choices).

**5 Nov 2026 (latest) — unmapped money on the Finance tab + "Counted by" switch (`crm/pages/dashboard/
mappingNotes.test.ts` 2, `WorkMonth.test.ts` re-pinned for `partially_paid`; server half in B-V2 `CLAUDE.md`):**
`CeoDashboard.tsx` Finance tab: (1) **`OnAccountPanel`** right under the tiles, from the server's `on_account` — amber
"In Received Amount, not mapped yet ₹x · N received amounts · oldest from <date> (N days, red past 30) · not counted as
Collected until Finance maps it", **See the list** (drill page Collected, whose on-account table lists them) and **Map in
Received Amount** (`received-amounts`), plus a chip per top customer → `customers/{id}?tab=receipts`; a green "nothing
waiting" line when empty; hidden for a single-project scope. (2) **"How the year unfolded"** gets a `Segmented`
**Counted by: Work month / Cash received month** (`COUNTED_BY_OPTIONS`, shown when rows carry `cash_in`): cash view =
Cash received · Mapped to invoices · Still on account (Billed off by default), each bar opening the Collected / Billed drill
page for that month. (3) In the work-month view a sky note "Collected changed after the month closed: Sep 26 — ₹x mapped
on 30 Oct …" from PURE exported `mappingNotes(rows)` (newest first, max 4 + "+N more").

**5 Nov 2026 (last) — the unmapped-money panel is Finance's only; "How the year unfolded" trimmed (UI only):** user rule
— (1) `CeoDashboard` gains `showOnAccount` (default false) → `FinanceTab` renders `OnAccountPanel` only then;
`CrmDashboard` passes `showOnAccount={me.roles.includes("Finance")}` on the Finance / Sales mount, the Admin / CEO mount
passes nothing. ⚠️ Use `me.roles`, not `useHasRole("Finance")` — `useHasRole` is true for Admin / CEO. (2) The work-month
"How the year unfolded" chart drops **Margin, Expenses and Net revenue** (they stay in the Gross margin dial and the Net
revenue panel); series now Billed · Received (excl. GST) · Collected with GST (off) · People cost · Predicted. Customer,
Sales, People and Billing Tracker have no role-only panel — unchanged. Verified: tsc green, vitest CeoDashboard 4 +
mappingNotes 2.

## 2. Orientation map (admin-dashboard/src)

```
App.tsx              the shell: View union, nav, RBAC gating, query-param navigation (454 L)
main.tsx             StrictMode + ThemeProvider; cross-tab logout; version-based cache bust
api/
  client.ts          ★ authFetch + apiGet with an in-memory GET cache & inflight dedupe
  index.ts           HR/interview domain calls · promptLogs.ts · questionBank.ts
lib/
  rbac.ts            ★ single source of truth for roles, views, tab keys, field access (275 L)
  authSession.ts, adminLogout.ts, motionPresets.ts
components/
  SessionKeeper.tsx  session keep-alive; committed as of f807e80 (was untracked — clones now compile)
  platform-nav/      PlatformTopBar (⌘K palette, ⌘/ Ask AI), AccountMenu, CommandPalette, fuzzyMatch
  ask-ai/            AskAiPanel (805 L) + askAiStore + askAiApi + markdownLite
  candidate-report/, interview-status/, pdf/
pages/               13 non-CRM HR pages (dashboard, templates, ATS, prompt logs, question bank…)
crm/                 ★ the CRM app — 39 routes, 30 pages, 34 components (see §5)
design-system/tokens/  primitives (tokens.css v4 + typed tokens.ts mirror)
styles/tokens.css    the alias/recipe layer + 33 named utility classes (961 L)
theme/               ThemeProvider, accents.css (8 accents), ThemePicker
```

---

## 3. Navigation — there is no React Router

**Platform level** (`App.tsx`): query string only. `?view=&cid=&iid=&ret=`, driven by `pushNav()`
(`:84-110`) + a `popstate` listener (`:310`). 13 views (`lib/rbac.ts:26-39`):
`dashboard | templates | questionBank | candidates | ats | promptLogs | integrityLogs | templateForm |
candidateInterviews | candidateReport | upcomingInterviews | hrSetup | crm`.
`templateForm` is deliberately **not** URL-addressable (`:100-104` deletes `view` for it).
Bootstrap fetches `GET /auth/me` (for `is_super_admin`) and `GET /api/me` (roles, `tab_access`,
`field_access`, `access`) in parallel and **blocks render on `rolesLoaded`** to avoid a nav flash,
then silently re-fetches `/api/me` every 5 min and on focus (throttled 30 s, JSON-compared, never logs out).

**CRM level** (`crm/router.tsx`): a second query-param router under `?p=`.

- `readCrmPath()` reads `?p`, trims slashes, strips anything after `?`.
- `crmUrl()` **deletes every key in `CRM_FILTER_KEYS = ["project_id","employee_id"]` on every
  navigation** so stale list filters can't leak across pages. A `?k=v` suffix on a path becomes a
  *sibling* param, never part of `p`.
- `crmNavigate(path)` does `pushState` **plus a manually dispatched `PopStateEvent`** — that synthetic
  popstate is the entire notification mechanism; two listeners consume it (`CrmRouter:84`, `CrmApp:580`).
- `CrmLink` renders a real `<a href>` and bails out of `preventDefault` for ctrl/meta/shift/non-left
  clicks, so middle-click and ctrl-click open real tabs.
- `matchRoute` is **exact-segment-count**, so only same-depth siblings can collide.

### CRM route table — `crm/routes.ts:53-93`, 39 routes in declaration order

| Path | Component | Path | Component |
| --- | --- | --- | --- |
| `` | CrmDashboardPage | `timesheets` / `timesheets/:id` | Timesheets.tsx |
| `customers` / `customers/:id` | Customers.tsx | `pos` / `pos/:id` | Finance.tsx |
| `opportunities` | **OpportunitiesWorkspace** | `invoices` | Finance.tsx |
| `opportunities/:id` | Opportunities.tsx | **`invoices/tax-generator`** | TaxInvoiceGenerator |
| `requirements` | RequirementsListRedirect | `invoices/:id/tax-invoice` | invoice/InvoicePage |
| `requirements/:id` | Requirements.tsx | **`invoices/:id`** | Finance.tsx |
| `candidates` / `candidates/:id` | CrmCandidates.tsx | `tds` | Finance.tsx |
| `profiles` / `profiles/:id` | Profiles.tsx | `finance-reports` | FinanceReports |
| `calendar` | Calendar.tsx | `payroll` | Payroll |
| `projects` / `projects/:id` | Projects.tsx | `employees` / `employees/:id` | Employees.tsx |
| `project-employees` / `:id` | ProjectEmployees(.Detail) | `users` | UsersAdmin |
| `my-leave` | MyLeave | `access-templates` | AccessTemplates |
| `branch-policy/:id` | BranchPolicy | `settings` | CrmSettings |
| `leave-applications` | LeaveApplications | `reports` | CrmReports |
| `holidays` | Holidays | `template-requests` / `profile` | TemplateRequests / Profile |

**Ordering audit: CLEAN.** The only literal/parametric pair at equal depth is `invoices/tax-generator`
before `invoices/:id` — correct. **No test enforces this**; adding e.g. `pos/reports` after `pos/:id`
would silently 404.

Note `requirements` (list) redirects into the merged Opportunities workspace, but `requirements/:id`
still renders the full `RequirementDetailPage`.

### Sidebar — `crm/nav.ts`, 17 entries

| path | roles | path | roles |
| --- | --- | --- | --- |
| `` Dashboard | all 7 | `project-employees` | Admin, Sales, Sales_Head, HR, Finance |
| `customers` | Admin, Sales, Sales_Head, TA | `holidays` | Admin, HR |
| `opportunities` | Admin, Sales, Sales_Head, RMG, TA | `pos` / `invoices` | Admin, Finance |
| `candidates` | Admin, TA, Sales, Sales_Head | `employees` | Admin, HR |
| `template-requests` | Admin, TA, RMG | `reports` | all 7 |
| `profiles` | Admin, Sales, Sales_Head, RMG, TA | `users` | Admin, CEO |
| `calendar` | Admin, **CEO**, TA, RMG | `access-templates` | Admin, CEO |
| `projects` | Admin, Sales, Sales_Head, HR, Finance, RMG, TA | `settings` | Admin, CEO |

**`HUB_COVERED` (`CrmApp.tsx:684`) = `{project-employees, holidays, pos, invoices}` — 4 entries.**
Users with Customers access lose those sidebar entries (customer-first is their road); users without it
keep them (the sidebar is their only road). Three deliberate exclusions, documented at `:678-683`:
`opportunities` (also the Requirements workspace), `timesheets` (its own attendance hub),
`projects` (became the project hub).
`opportunities` shows if **either** the `opportunities` or `requirements` tab is allowed (`:697`), and
`crmNavItemActive` highlights it for requirement deep links.

**22 routes have no sidebar entry** — mostly deliberate hub tabs. The outlier is **`tds`**: it is in
`MANAGEABLE_TABS` but reachable only from a StartHere link (`CrmDashboard.tsx:803`), and ⌘K indexes
`CRM_NAV` only (`PlatformTopBar.tsx:144`), so ⌘K does **not** find it. TDS is deep-link-only.

---

## 4. RBAC — `src/lib/rbac.ts` is the contract

Roles (`:23`): `Admin, Sales, Sales_Head, RMG, TA, HR, Finance`. **`CEO` is not in the `CrmRole` union**
but is handled at runtime: `isAdmin(roles) = includes("Admin") || includes("CEO")` (`:73`);
`isSuperAdmin` is an alias (`:78`).

Tab keys are namespaced: `crmTabKey(path)` → `crm:<path>` (empty path → `crm:dashboard`),
`ivTabKey(view)` → `iv:<view>`.

**`MANAGEABLE_TABS` (`:108-146`) = 28 entries** — 6 Interview Platform + 22 CRM.
`iv:` — dashboard, templates, candidates ("Reports"), ats, promptLogs ("AI Logs", `[]`), integrityLogs.
`crm:` — dashboard (**mandatory**), customers, rate-cards, opportunities, candidates,
template-requests, profiles, calendar, projects, project-employees, timesheets, my-leave,
leave-applications, holidays, branch-policy, pos, invoices, tds, employees, reports, users (`[]`),
settings (`[]`).

⚠️ **Five routed tabs are *not* in `MANAGEABLE_TABS`** — `finance-reports`, `payroll`,
`access-templates`, `profile`, `requirements` — yet `CrmReports.tsx:118`, `Timesheets.tsx:499` and
`CrmApp.tsx:700` all call `crmTabVisibleFromMe` for three of them. Those keys can only ever arrive from
a server template, never from the Users-admin modal.

🟠 **And the reverse, found 20 Aug 2026: `crm:calendar` is offered here but does not exist on the
server.** `services/access_registry.TABS` has 21 keys and `calendar` is not one of them. Since
`access_templates._strip_removed_keys` deliberately drops registry-unknown keys so old templates stay
saveable, granting Calendar in the Users-admin modal returns **success and saves nothing** — no 400,
no warning, no log line. The 22 CRM keys here vs 21 there is the whole discrepancy. See B-V2 §10 · P6.

**`TAB_FIELDS` (`:175-204`) — 3 tabs only**: `crm:opportunities` (9 fields), `crm:customers` (6),
`crm:candidates` (7). `fieldAllowed` returns **true for any tab absent from the map**.

`defaultLanding(_roles)` (`:268`) **returns `"crm"` unconditionally** — the argument is ignored.

### `crm/useAccess.ts` — the client mirror of `crm_deps._gate`

`modeSatisfies` with `MODE_RANK = {view:1, edit:2, create:3}`; precedence (`:85-88`) is
superadmin / `access.full` → true; **templated → the template alone decides, roles ignored**;
otherwise `rolePermitted`. Both bare and `crm:`-prefixed keys are accepted.
Public surface: `crmTabVisibleFromMe`, `canAct`, `canEditTab`, `canViewField`, `canEditField`,
and the hooks `useCrmAccess(tab)`, `useCanEditTab(tab)`, `useCanAct(tab, mode, rolePermitted)`.
**Pages pass `useHasRole(...)` as the untemplated fallback.** That is the correct idiom — copy it.

### Every place RBAC fails open (8)

1. **`App.tsx:251` — `rbacActive = roles.length > 0`.** A failed, 403'd or absent `/api/me` leaves
   `roles = []`, so every view is allowed and `canCrm` is hard-coded true. Deliberate (legacy HR users),
   and it mirrors the backend's `enforce_roles()`.
2. **`App.tsx:267` — `questionBank` gates on `/auth/me`'s `is_super_admin`, not `rbac.isSuperAdmin(roles)`.**
   Two definitions of super-admin in one shell.
3. `useAccess.ts` — `visible_tabs == null` short-circuits to full access ("no template = unrestricted").
4. `rbac.ts:211` — `fieldAllowed` returns true when the tab is absent from `field_access`.
5. `rbac.ts:232` — `tabVisible` returns `rolePermitted` when `tabAccess == null`.
6. `CrmApp.tsx:220` — the notifications poll swallows every error.
7. `App.tsx:237` / `CrmApp.tsx:634` — the live access refresh ignores failures; access can only widen,
   never narrow.
8. **`AccessTemplates.tsx`, `TaxInvoiceGenerator.tsx`, `MyLeave.tsx`, `FinanceReports.tsx`,
   `EmployeeHistory.tsx` have no in-page gate at all.**

⚠️ **There is no route-level authorization.** `CrmRouter` (`router.tsx:89-99`) renders any matched
pattern; nav filtering is cosmetic. Typing `?view=crm&p=users` renders `UsersAdminPage`; only its own
`useHasRole()` at `:1123` and the server's 403s stop anything. **Any new privileged screen must assume
it will be reached and rely on the server.**

---

## 5. The CRM app (`src/crm/`)

`CrmApp.tsx` (887 L) is the shell: animated sidebar ↔ 60 px rail (persisted in
`localStorage["crm.sidebar.collapsed"]`), mobile drawer, `NotificationsBell`, a `Suspense`-wrapped
`CrmRouter`, and `GET /api/ui-text` hydration into `statusHelp` (`:589`).
`openNotification` (`:295-311`) validates deep links before navigating (same-origin CRM `p=` params only;
rejects absolute and protocol-relative URLs) — **preserve this verbatim.**

**API layer — `crm/api.ts` (160 L).** `crmGet/crmPost/crmPut/crmPatch/crmDelete` + `qs` + `crmUpload`.
`request()` (`:75-92`): parse the body (falling back to raw text), **throw when `!res.ok` OR when the
body has `success === false` — even on a 200** (`:84`), unwrap `{data, meta, message}` when a `data` key
exists, otherwise return the raw body as `data`. `CrmApiError {status, errors}`.
`formatApiError` (`:52`, module-private) humanizes pydantic 422s: `loc` drops `"body"`, `"details"` and
pure-numeric segments, leaf is Title-Cased, message matched against 12 regex→phrase pairs with `$1`
back-references; **unknown messages pass through untouched**.

**Page inventory** (30 pages in `crm/pages/`, plus `opportunity/` ×5 and `profiles/` ×6).
The heavy ones and what they own:

| File | Ln | Owns | Gating |
| --- | --- | --- | --- |
| `Timesheets.tsx` | 3,854 | Attendance hub. Report tabs (Due · Submit for Approval · Approvals · All) + hub tabs (Payroll · My Leave · Leave Applications, rendered as `embedded` children). Entry grid, `computeBillables` client mirror, paid-vs-LOP split, four report panels, invoice preview, rate editor. | `useHasRole` only |
| `Requirements.tsx` | 3,513 | Requirement workflow + resume/ATS pipeline; `StatusStepper`; role-dependent tabs incl. Sales_Head Approval Queue and RMG Engineering Review Queue; slots/bookings; Applicants + Suggested Candidates. Fans out `Promise.all` over statuses because the API takes one `status`. | `useHasRole` only — **no `useCanAct` anywhere** |
| `Profiles.tsx` | 2,768 | Candidate × opportunity pipeline. Detail tabs: Overview · Interviews · Skill Evaluation · Offers · Activity Log · AI Interview. Renders **only** `detail.allowed_next_statuses`; every transition needs a ≥5-char comment. | mixed — `useCanAct("profiles","edit")` + per-field `fld()` + `useHasRole` |
| `Finance.tsx` | 2,524 | **Five routed components in one file**: POs (`:332`), PO detail (`:1183`), Invoices (`:1651`), Invoice detail (`:1981`), TDS (`:2458`). PO wizard, renewal, GST slabs, payments. | `useCanAct("pos"\|"invoices","edit", useHasRole("Finance"))` |
| `Employees.tsx` | 2,412 | HR directory, per-section edit/save with dirty tracking, education/experience subforms, leave matrix. | `useCanAct("employees")` + **field-level** `canEditField("current_ctc")` |
| `opportunity/NewOpportunityForm.tsx` | 2,359 | Schema-driven wizard. Merged "Commercials & CTC Slab" step, rate-card prefill, branch-policy prefill, attachments. **10 suppressed `exhaustive-deps`.** | `useHasRole` only |
| `Customers.tsx` | 1,966 | The customer hub. Detail tabs: Opportunities · Projects · Project Employees · POs · Invoices · Holidays · Branches · Contacts · Documents · Billing Policy — each `useCanAct(...,"view",…)`-gated, each linking into the *same* detail pages. Exports `CustomerScopedTable`, `hubMoney`. | `useCanAct("customers")` + `isReadOnly` |
| `CrmCandidates.tsx` | 1,705 | Candidate master + outreach + education/experience/skills. Strips locked fields from the payload before save (`:532`). | `useHasRole` + `useCrmAccess("candidates").locked()` |
| `Opportunities.tsx` | 1,800 | Opportunity detail (tabbed: Details from `OPPORTUNITY_SCHEMA` · Applicants · Skill Evaluation · Activity Log). Exports **`SuggestedCandidatesTab`** — also imported by Requirements, so TA and Sales share one matcher. | `useCanAct("opportunities")` + Sales_Head checks |
| `UsersAdmin.tsx` | 1,445 | Users, roles, tab access, access-template assign, email flows, action permissions, portal login control. | `useHasRole()` (admin-only) |
| `CrmSettings.tsx` | 1,345 | Masters · Organisation · Operations (scheduler/backup status) · Settings KV · **Customer Policies matrix**. | `useHasRole()` |
| `Projects.tsx` | 1,300 | The project hub: Projects · Project Employees · Timesheets · POs · Invoices. Detail: Overview · Team · Timesheet · PO & Invoices · Communication Matrix. | 8 × `useCanAct` |
| `ProjectEmployeeDetail.tsx` | 1,211 | PE tabs: General · Leave · Holidays · Timesheet · Invoice; rate history. | `useHasRole` only |
| `CrmDashboard.tsx` | 909 | Role-conditioned widgets + `/api/dashboard/my-work` + `StartHereCard`. | role-conditioned |
| `Holidays.tsx` 923 · `Calendar.tsx` 932 · `ProjectEmployees.tsx` 797 · `RateCards.tsx` 709 · `BranchPolicy.tsx` 683 · `LeaveApplications.tsx` 605 · `EmployeeHistory.tsx` 580 · `Profile.tsx` 464 · `TemplateRequests.tsx` 445 · `AccessTemplates.tsx` 349 · `FinanceReports.tsx` 339 · `Payroll.tsx` 277 · `CrmReports.tsx` 275 · `OpportunitiesWorkspace.tsx` 145 · `MyLeave.tsx` 130 · `TaxInvoiceGenerator.tsx` 95 | | | |

`BranchPolicy.tsx` is the **most thoroughly templated page** — 8 `useCanAct` calls covering its 8 tabs
(Policy & Billing · Opportunities · Projects · Timesheets · Invoices · POs · Employees Working · CTC Slab).
`TemplateRequests.tsx:290` is the only CRM page that calls the **legacy interview API** (`/job/configs`).

**The Opportunity form is declarative.** `opportunity/opportunitySchema.ts` (471 L) holds one
`OPPORTUNITY_SCHEMA: SectionDef[]`; `FormRenderer.tsx` (457 L) is the only renderer;
`opportunityFormState.ts` (319 L) keeps a per-type `detailsByType` bucket so switching type and back
restores values; `ctcSlab.ts` (250 L) is the pure maths.
**`services/opportunity_form_schema.py` and `services/opportunity_ctc.py` are the backend parity twins.**

**Component library — `crm/components/ui.tsx` (593 L)**: `statusColor`/`statusLabel`/`StatusBadge`
(with `STATUS_LABEL_OVERRIDES` renaming display-only, e.g. `L1_Feedback` → "Customer L1 Interview"),
`Modal` (portal, scroll lock, focus trap, **`dirty` prop** — Esc/backdrop/X confirm before discard),
`ConfirmModal` (with the 409 "delete blocked → deactivate instead" secondary action), `Tabs`, `KpiCard`,
`Field`, `inputCls`, `TeachingEmpty`'s siblings. ⚠️ **`ui.tsx` has zero test coverage.**

Other pieces worth knowing before reinventing them: `DataTable.tsx` (22 consumers) ·
`TableCustomizer.tsx` (per-**user** column layout stored server-side at `/api/me/table-preferences/{key}`;
only Profiles uses it) · `RowActions.tsx` + `afterListDelete` (12 pages) · `AiInterviewCell.tsx`
(**the single source of truth for AI L1 outcome** — a recruiter's decision outranks the AI verdict but
the verdict stays visible) · `ScheduleAiInterviewModal.tsx` (extracted from Profiles so Calendar could
use it without pulling a 3,000-line bundle) · `SearchableSelect` (9 consumers) · `FileUpload` (8) ·
`BranchHubTabs.tsx` (the branch hub's 6 tabs) · `TeachingEmpty` (11 pages) · `ScoreIndicator`
(`SCORE_THRESHOLDS = {strong:85, good:70, moderate:55}`).

**`crm/lib/` — small modules with real reasons:**

- `calendarDates.ts` (222) — all date maths in **local wall time**; the backend returns naive local ISO
  and converting to UTC would shift every interview.
- `candidateEmail.ts` — importers synthesise `<name>.<hash>@import.karnex.in` because `candidates.email`
  is UNIQUE NOT NULL. Use `displayEmail`/`realEmail` so placeholders are never shown or mailed.
- `fetchAllMaster.ts` — pages at 100/request because the backend clamps `limit` to 100 and `?limit=200`
  silently truncated the skills dropdown.
- `sanitizeHtml.ts` (111) — allow-list sanitiser for `mammoth` .docx preview. CVs arrive via the
  **public** apply form and the auth token lives in `localStorage` on this origin. ⚠️ Security-critical
  and **untested**.
- `phone.ts` — the only module allowed to import `libphonenumber-js`.
- `timesheetAttendance.ts` — ⚠️ hardcodes `hours ≥ 8 → Present, ≥ 4 → Half_Day`; the backend uses policy
  thresholds. See §8.
- `statusHelp.ts` — `STATUS_HELP` + `setUiTextOverrides`, hydrated from `GET /api/ui-text`.

---

## 6. Design system

Load order is canonical: `main.tsx` → `styles.css` → `styles/tokens.css` → `design-system/tokens/tokens.css`.

**`design-system/tokens/tokens.css` (292 L) — primitives, currently v4 "JobDiva enterprise":**

- **Brand is ROYAL BLUE, not indigo**: `--brand-500 #3b82f6`, **`--brand-600 #2563eb` = primary action**,
  700 `#1d4ed8`, 800 `#1e40af`, 900 `#1e3a8a`, 50 `#eff6ff`.
- **`--violet-*` is now DEEP NAVY** (500 `#1d4ed8` … 800 `#172b66`) — the name is kept for compatibility;
  it is a gradient far-stop only.
- `--accent-*` cyan, used sparingly. Semantics: success `#047857`, warning `#b45309`, danger `#c81e2c`,
  info `#075985` (+ `-soft`), with `.dark` overrides. `*-500` anchors are decorative, **not text-grade**.
- Type: Inter / Space Grotesk / mono; scale **12/14/16/20/24/32**; `--leading-body 1.5`.
- Spacing: strict 4 px grid.
- **Elevation: exactly four** — `flat / raised / overlay / modal` (+ `--backdrop`).
- **Radii: exactly three + pill** — `--radius-input 6`, `--radius-card 10`, `--radius-modal 16`, pill.
- **Motion: exactly two durations + one curve** — `--motion-micro 150ms`, `--motion-panel 250ms`,
  `--ease-out cubic-bezier(0.2, 0, 0, 1)`.

`design-system/tokens/tokens.ts` (153 L) is the typed static hex mirror for recharts (which resolves
colours once) plus a `cssVar()` escape hatch.

**`styles/tokens.css` (961 L)** is the alias/recipe layer and **all 33 named utility classes**:
`.glass` · `.elev-1/2/3` · `.btn-depth` (+ `.btn-gradient`) · `.input-recessed` (+ `.input-error`) ·
`.shimmer` · `.row-hover` · `.nav-pill-gradient` · `.sheen` · `.ai-surface` · `.ai-generating` ·
`.ai-thinking` · `.fx-aurora` (+ `.fx-aurora-hero`, `.moonlight` alias) · `.fx-spotlight` · `.fx-noise` ·
`.fx-grid` · `.fx-gradient-border` (+ `-animated`) · `.fx-glow` (+ `-hover`) · `.fx-lift` ·
`.fx-hairline-b` · `.text-display` · `.kx-chrome-navy` · `.tnum`.
Aliases: `--dur-fast/base → micro`, `--dur-slow/page → panel`, `--ease-spring-ish → --ease-out`
(spring is **retired**), `--r-xl` deprecated → modal 16.
Plus the SCORE SCALE (`--score-strong/good/moderate/weak`, teal/indigo/amber/rose — deliberately **not**
a traffic light; colour is a redundant channel behind arc length + numeral + word).
Five `prefers-reduced-motion` guards. **Keep every animated effect inside one.**

`tailwind.config.cjs` (159 L) maps utilities to those vars. **`rounded-panel` is 10 px, not 16** —
deliberate ("panels are cards"). `ease-spring` is a retired alias.

Theme: `theme/ThemeProvider.tsx`, keys `karnexTheme` / `karnexUiDark` / `karnexAccent`; toggles both
`.dark` and `.kx-dark` on `<html>` and sets `data-accent`. **8 accents** (indigo, blue, teal, emerald,
amber, rose, fuchsia, multi); indigo is the default and sets no attribute. A pre-hydration script in
`index.html` mirrors this to avoid a flash.

⚠️ **Documentation staleness — do not trust `DEPTH_SYSTEM.md`.** It claims radii 8/12/16/24 (actual
6/10/10/16), four durations 100/150/250/400 (actual two: 150/250), `--ease-out cubic-bezier(0.16,1,0.3,1)`
and a live spring curve (both wrong), and `--brand-500 #0d8ecd` blending toward indigo (actual `#3b82f6`
royal blue). `DESIGN-DECISIONS.md` is one major version behind on colour (§2 and §14 document the v3
indigo ramp) but **§5 elevations, §6 radii and §7 durations are accurate**. Read it for the *reasoning*,
check `tokens.css` for the *values*.

`scripts/check-contrast.mjs` exists and exits 1 on WCAG failure. **It is not wired into CI — there is no
`.github/workflows/` directory at all.** Lint, typecheck, contrast and vitest are all manual.

---

## 7. Building, testing, deploying

```bash
cd frontend/admin-dashboard
npm ci
npm run dev            # :5173/admin/, proxies 24 prefixes to VITE_BACKEND_URL || 127.0.0.1:2020
npm run build          # vite build → dist/
npm run typecheck      # tsc --noEmit   ← currently GREEN, zero errors
npm run lint
npm run test:run       # vitest — 10 files, 87 it() blocks
node scripts/check-contrast.mjs   # WCAG gate; exits 1 on failure. Not in CI.

cd ..\..                # repo root
npm run build          # the full Vercel-equivalent build
```

**Vercel**: `scripts/vercel-build.mjs` copies `dist/` → `frontend/admin/` and then **rewrites
`vercel.json` in place** from its own `apiPrefixes` array (2 rewrites per prefix + 2 SPA rewrites = 50).
`vercel.json` is generated output, not source of truth. Default backend
`https://ai-interview-backend-u6y0.onrender.com`.

Build config: `base: "/admin/"`, `esbuild.drop = ["console","debugger"]` in prod, manual chunks
`vendor-react | vendor-icons | vendor-motion | vendor-charts | vendor-pdf`, `vendor-pdf` excluded from
modulepreload, `chunkSizeWarningLimit: 400`.

### API prefixes — verified three-way

`vite.config.ts::API_PROXY_PREFIXES` (24) and `scripts/vercel-build.mjs::apiPrefixes` (24) are the
**same set** — the vercel entries carry no leading slash (`"api"` vs `"/api"`) and the order differs,
but after normalising they are equal. Every URL the app actually fetches falls under
`/api`, `/job`, `/hr`, `/interview`, `/ats`, `/auth` or `/version`.

🔴 **But two backend prefixes are missing from BOTH lists: `/apply` and `/book`.**
`Requirements.tsx:2848` builds the recruiter-visible booking link as
`` `${window.location.origin}/book/${b.token}` ``; on the Vercel origin there is no rewrite, so the
candidate gets the SPA shell or a 404. The TA apply link (`GET /api/requirements/{id}/apply-link`) is
safe only because the backend generates it from its own `request.base_url`.
**Adding an API prefix means editing three files**: `vite.config.ts::API_PROXY_PREFIXES`,
`scripts/vercel-build.mjs::apiPrefixes`, and the backend router registration.

### Tests — 10 files, 87 `it()` blocks (more at runtime; several use `it.each`)

| File | Pins |
| --- | --- |
| `lib/rbac.test.ts` | `defaultLanding` = "crm" for all roles; per-role interview nav; Integrity excludes RMG; AI Logs admin-only |
| `crm/pages/opportunity/ctcSlab.test.ts` | 12 blocks / **19 at runtime** — billing bases, `max_billable_hours_month` replacing the calendar derivation, Per-Month not prorated, blank ≠ NaN, Exp Max midpoint, RFI formula, Fixed_Price period |
| `crm/pages/TimesheetApprovals.test.tsx` | **13 cases** — no row-level approve, "Review" vs "Open" labels, HR sees no decision buttons, Admin/CEO via `isSuperAdmin`, PO gate before Generate Invoice, rate editing |
| `crm/pages/opportunity/opportunityFormState.test.ts` | shared-key mirroring, `applyBranchContactDetails`, payload coercion |
| `crm/pages/opportunity/opportunitySchema.test.ts` | option lists, section order, CTC Slab present per type, conditional fields |
| `crm/pages/OpportunitiesWorkspace.test.tsx` | one sidebar entry, requirement deep links highlight it, per-role sub-tabs, RMG sees none |
| `crm/pages/ProjectEmployees.test.tsx` | 7 cases on `deriveRateSchedule` (expiry, boundaries, current vs future) |
| `crm/lib/timesheetAttendance.test.ts` | inclusive thresholds, applies only to working non-leave rows |
| `crm/lib/phone.test.ts` | India parsing, display→E.164 on save, contact autofill |
| `crm/pages/pipelineStageLabels.test.ts` | 4 literals. ⚠️ its second test is **tautological** (iterates the same map it asserts against) |

⚠️ **`vitest` does not run out of the box against a Linux mount of a Windows checkout** —
`node_modules` was installed on Windows, so the two native binaries Vite needs are the wrong platform.
It fails first on `@rollup/rollup-linux-x64-gnu`, then on `@esbuild/linux-x64`. Both can be supplied
without touching the checkout (verified 20 Aug 2026):

```bash
mkdir -p /tmp/rl && cd /tmp/rl
npm i @rollup/rollup-linux-x64-gnu @esbuild/linux-x64@0.21.5   # match esbuild's version exactly
cd <repo>/frontend/admin-dashboard
NODE_PATH=/tmp/rl/node_modules \
ESBUILD_BINARY_PATH=/tmp/rl/node_modules/@esbuild/linux-x64/bin/esbuild \
  node node_modules/vitest/vitest.mjs run --pool=forks
```

That gets the suite running — `TimesheetApprovals` (13) and `ctcSlab` (19) both pass — but the
remaining files crawl, because every module resolution is a round trip over the mounted Windows
filesystem. **For a real run, do `npm ci` on the target platform.** `tsc --noEmit` runs fine either
way over the mount and is **currently green (verified 20 Aug 2026)**.

---

## 8. Parity twins — the client engines that mirror the server

**Nothing in either repo cross-checks a client engine against its server counterpart.** Both sides have
tests that pass against their own assumptions. Measured divergences as of 18 Aug 2026 — **the two
engine-level ones (the hours cap and the appraisal-cycle rounding) were re-confirmed unfixed on
20 Aug 2026; the arithmetic scenarios were not re-run**:

| Twin | State |
| --- | --- |
| `ctcSlab.ts::calculateBillingBases` ↔ `services/opportunity_ctc.py` | ✅ **agree exactly** on all four user-confirmed scenarios: nothing billable 227 (+12 paid = 239); holidays+weekoff billable with 24 leave and 12 paid = 353; everything billable = 365. Same `min(paid_leaves, leave_deducted)` cap. |
| `ctcSlab.ts` appraisal-cycles power rule | ✅ agree on the pinned figures (5→7 = 130009.09, 6→7 = 143010, 7→10 = 118190.08). ⚠️ **Diverge on fractional bands**: backend `int(target − exp_min) − 1`, frontend `Math.round(...) − 1`. exp_min 5 → target 7.5 gives 1 cycle server-side, 2 client-side (₹90,909 vs ₹82,645). Legacy non-digit `appraisal_cycle` strings ("2.6") also diverge. |
| **`ctcSlab.ts:85-91` branch hours cap** | 🔴 **Client-only.** `max_billable_hours_month × 12` exists in `ctcSlab.ts` and has **no server equivalent**; the server overwrites the slab on both create and update. With cap 180 the form shows 2,160 h / ₹2.16 M and the DB stores 1,816 h / ₹1.816 M — the stored value is **≈16 % below what the user was shown** (equivalently, the form is 19 % above the DB). The field is not even in the schema, so it is stripped from the payload. Pinned client-side by `ctcSlab.test.ts:33-60`; the backend suite never mentions it. |
| `Timesheets.tsx::computeBillables` ↔ `services/timesheets.py` | ✅ precedence ladder, comp-off gating and `day_type` authority all match. ⚠️ **Day figure differs**: server returns `ONE` for an unworked billable week-off/holiday; client uses `hours / 8` (1.13 at `min_hours_full_day = 9`). ⚠️ **Attendance derivation differs**: `crm/lib/timesheetAttendance.ts:10-14` hardcodes 8/4-hour thresholds; the server uses policy values. ⚠️ Hour-cap ordering differs (server caps hours but derives the day fraction from uncapped hours). The client also does **not** implement the Harman "weekend work covers LOP" rule or comp-off-adds-to-Monthly — those are invoice-preview-only. |
| `opportunitySchema.ts` ↔ `services/opportunity_form_schema.py` | ⚠️ **Four drifts.** `project_scope` is server-allowed for Work_Package / Fixed_Price / Retainer but **has no UI field** — those types submit no type-specific data. `project_duration_months` has no field, so Fixed_Price annualisation never gets a duration. `sales_stage` is computed by the form but has no schema field, so `stripHiddenFields` drops it and **it is never persisted** (it lives only in the localStorage draft). `max_billable_hours_month` is prefilled and used in the maths but stripped before submit. `test_opportunity_form_schema.py` only introspects the server's own key sets and cannot catch any of this. |
| GST — **three implementations** | 🔴 `crm/taxInvoice/math.ts:100 computeTotals` **hardcodes 18 %** and ignores the customer's GST slab entirely (and `types.ts:67` hardcodes `DEFAULT_INVOICE_NO = "KRSW26-27-65-VS"`). `crm/components/invoice/utils.ts:99 gstSplit` splits a **server-supplied** `taxAmount` and short-circuits to `opts.stored`. The backend `karnex_gst_tax_and_grand` is the third. Two of the three can disagree with the invoice that was actually generated. |
| Status labels | ✅ no dead labels — all 60 colour entries, 11 `STATUS_LABEL_OVERRIDES`, 46 `STATUS_HELP` keys and 8 `PIPELINE_STAGE_LABELS` map to values the backend still emits. ⚠️ The fallback (`ui.tsx:32`) is visually identical to the deliberate GREY branch, so an unmapped status looks intentional. ⚠️ `Shortlisted → "Customer Shortlisted"` also catches `AtsStatus.SHORTLISTED` — an internally-shortlisted resume is mislabelled. Uncoloured backend values worth adding: `EmailStatus.SKIPPED/SENT`, `AttendanceStatus.WEEK_OFF`, `DayType.WORKING/WEEK_OFF`, `TemplateRequestStatus.*`, the live `POType` values, `Priority.HIGH`, all four `OppType`. |

---

## 9. Bugs, gaps and hygiene

> **Re-verified 20 Aug 2026.** Everything below is still live except **#20 (SessionKeeper) and #22
> (`frontend/admin/`), both now closed**. Spot-checked and confirmed unchanged at their stated file:line: the 8 fail-open RBAC
> paths in §4, `defaultLanding` still ignoring its argument, `HUB_COVERED` still 4 entries,
> `rbacActive = roles.length > 0`, and the 3 still-tracked `dist/` files. `/apply` and `/book` are
> **still missing from both prefix lists** (§7 · P0) — the highest-severity item on this side.

### Access / correctness

1. **13 CRM pages have no Access-Template awareness** — they gate on `useHasRole` alone:
   `Calendar`, `CrmDashboard`, `CrmSettings`, `Holidays:78`, `LeaveApplications:90`,
   `OpportunitiesWorkspace`, `Payroll:82`, `ProjectEmployeeDetail:499/675`, `Requirements` (all 11 gates),
   `TemplateRequests:87`, `UsersAdmin:1123`, `NewOpportunityForm:187`, `profiles/ProfilesListPage:69`.
   Per `useAccess.ts`'s own documented precedence, a templated user's grants are simply **ignored** on
   these pages — in both directions. This list is the backlog.
2. **`AccessTemplates.tsx` — the page that edits access — has no gate call of its own.**
3. **`App.tsx:191-200` never reads `field_access` or `access`** — only `roles` and `tab_access`.
   So Access Templates cannot restrict the Interview Platform at all. `CrmApp.tsx:606` reads the full `Me`.
4. **`crm/api.ts:137` — `crmUpload` reads `localStorage.authToken` directly and never routes through
   `authFetch`.** A 401 mid-upload is reported as a generic upload failure; the session is not cleared
   and the reload never fires, so the user keeps clicking a dead button.
5. **`api/client.ts:135/:156` — `apiPut`/`apiPatch` invalidate only `/hr/dashboard`**, while `apiDelete`
   invalidates four prefixes. Editing a template leaves the 45 s `/job/configs` cache stale.
6. **`api/client.ts:43-47` — `authFetch` reloads the whole page on any 401.** `SessionKeeper` mitigates
   *expiry*, but a 401 from a revoked role discards every unsaved form.
7. **86 fully-swallowed catch blocks** (`catch {}`, `.catch(() => {})`). Many silently blank a dropdown
   the user then can't fill — `Employees.tsx:378-380` (departments / designations / managers), `:1839`,
   `:2112`; `Customers.tsx:1759`; `CrmCandidates.tsx:197`; `BranchHubTabs.tsx:132`;
   `CustomerFormModal.tsx:324/327/330/418`; `BranchWizardModal.tsx:594/619/694`;
   `EditProjectWizard.tsx:356/371`. The form then submits with a missing FK and the user sees a 422 for
   a field they were never offered.
8. ✅ **CLOSED 7 Oct 2026.** *Was:* `seenRef` was an unbounded `Set<number>` grown by every polled
   notification id; it is now a single `newestIdRef`, and the poll reads `/api/notifications/summary`.
9. **`router.tsx:34-48` — `crmUrl` only deletes `project_id`/`employee_id`.** Platform params
   (`cid`, `iid`, `ret`) survive every CRM navigation, so a copied URL can carry a stale candidate id
   back into `readInitialView` on reload.
10. **`Requirements.tsx:960` fans out `Promise.all` over statuses** — an N-request list load whose
    partial failure mode is a rejected `Promise.all` (one 500 fails the whole tab).
11. **36 `eslint-disable react-hooks/exhaustive-deps`**, 10 in `NewOpportunityForm.tsx` alone. That
    2,359-line form with an 8-effect prefill chain is where stale-closure bugs will surface first.

### Half-finished refactors — finish or delete before building on them

12. **Two wizard chromes.** `crm/components/wizard/index.tsx` (760 L, 10 consumers) and
    `crm/components/WizardChrome.tsx` (493 L, 2 consumers: CustomerFormModal, NewOpportunityForm) export
    the same eight symbol names. A fix to one will not reach the other.
13. **Two `ProfilesListPage`s.** `crm/pages/Profiles.tsx:321` (inside the 2,768-line monolith) is the one
    wired into `routes.ts`; `crm/pages/profiles/ProfilesListPage.tsx:62` (373 L, with the extracted
    `ProfileToolbar` / `ProfileCardGrid` / `ProfileSummaryStrip` / `useProfileFilters` / `profileColumns`)
    is **unrouted**.
14. **Two tax-invoice generators.** `crm/components/invoice/` (server-driven, the live one) and
    `crm/taxInvoice/` (older manual generator with the hardcoded 18 % GST and seller block).

### Accessibility

15. **Six `jsx-a11y` rules downgraded from error to warn** (`.eslintrc.cjs:27-33`) with a note to flip
    them back page by page; nothing tracks progress.
16. **15 `onClick` on non-interactive elements.** Four are keyboard-inaccessible modal backdrops
    (`DeleteInterviewRecordModal:31`, `CandidateInterviews:165`, `HrDashboard:253`, `UpcomingInterviews:120`);
    the rest are `stopPropagation` shields inside clickable rows, which make the *row* keyboard-hostile.
17. Four `<img>` without `alt` (`KarnexBranding:40/48`, `Avatar:62`, `invoice/Declaration:20`).
    `HrDashboard:253` uses a raw `bg-neutral-900/60` backdrop instead of the `bg-backdrop` token.

### Security

18. **`FileUpload.tsx:317` is the only `dangerouslySetInnerHTML` in the codebase**, fed by
    `mammoth.convertToHtml` and passed through `crm/lib/sanitizeHtml.ts`. The arrangement is correct —
    but that makes a **111-line allow-list with zero tests** security-critical.
19. `CrmApp.tsx:295-311 openNotification` validates deep links correctly. Preserve it.

### Repo hygiene

20. ✅ **CLOSED (commit `f807e80`).** `src/components/SessionKeeper.tsx` was untracked while imported and
    mounted by `App.tsx`, so a fresh clone would not compile. It is now committed and `tsc --noEmit`
    is green from the committed tree.
21. `frontend/admin-dashboard/dist/` is gitignored but **3 files are still tracked**
    (`dist/index.html` — currently modified — plus two logo SVGs). `dist/index.html` is regenerated by
    every build, so it will keep producing spurious diffs.
22. `frontend/admin/` is now gitignored with **0 tracked files** — the previously-documented committed
    production build has been cleaned up. ✅
23. `_to_delete/` and `docs/chat-backups/` are untracked directories in the tree.
24. **One `TODO` in the whole codebase** (`BranchWizardModal.tsx:82`). Two `@deprecated`
    (`rbac.ts:236`, `Timesheets.tsx:724`).
25. **No CI.** No `.github/workflows/`.
26. Two token systems still coexist (v3/v4 `--brand/--surface/--text` and the legacy `--kx-*`), propped
    up by `html.dark .bg-slate-*` `!important` shims in `styles.css` supporting ~2,100 raw `slate-*`
    classes. Documented as debt in DESIGN-DECISIONS §13 along with ~243 arbitrary `[Npx]` values and
    ~154 hardcoded hex in the PDF/chart files.
27. Bundle weight: `vendor-pdf` ~583 KB, `vendor-charts` ~399 KB; 82 backdrop-blur layers await
    migration to `.glass`.

---

## 10. The legacy interview runtime (`frontend/js/`)

27 files / 10,200 lines. Orchestrator is `app.js` (1,146 L), which publishes **34 functions onto
`window`** (`:997-1034`) because `index.html` uses inline `onclick`. **Only 17 of the 34 are actually
referenced by markup.** `state.js` (47 L) is the single shared mutable object, imported by 8 modules
with no ownership rules.

`index.html` is **7,875 lines / 297 KB** — of which the inline `<style>` block is ~6,600 lines (84 %).
Ten screens, **22 inline `on*` handlers**, an importmap pinning `three@0.160.0`,
`@ricky0123/vad-web@0.0.22` and `onnxruntime-web@1.14.0` to jsDelivr, a pre-hydration dark-mode script,
and a `data-invite-bootstrap="1"` attribute set before parsing to prevent a startup-hero flash.
Cache-busting is manual (`?v=20`) — no build step touches this file.

### Candidate flow, in order

boot → `/version` cache-bust (⚠️ **wipes all localStorage and reloads on change**) → welcome card
(never auto-skipped) → **rules gate before any permission prompt** → device test (mic 3.4 s level sample,
speaker 660 Hz tone, webcam optional, network via `/healthz`) → a defence-in-depth re-check of the
persisted state → invite lookup → optional email + access-key verify (`x-device-id` sent explicitly) →
`POST /candidate/invite/{token}/login` (handles `scheduled_wait` with an `HH:MM:SS` countdown) →
`startInterviewTimer()` → **fullscreen gate** → `GET /next` → `initProctoring` →
`activateInterviewSecurity` + face monitoring → turn loop → `submitInterview()` which awaits
`POST /submit` (3 attempts × 12 s, plus a `keepalive` unload backup) before redirecting to
`/thank-you.html` or `/interview-terminated.html`.

**Turn loop**: render → `POST /candidate/tts` (MediaSource streaming, resolves on `ended` not `play()`,
blob fallback, 6 s watchdog) → open mic (`MediaRecorder`, `audio/webm`, 250 ms chunks) → VAD segments →
`POST /candidate/transcribe` → silence ≥ threshold → `POST /candidate/analyze-answer-completion` →
`POST /answer` (form-encoded: `ans`, `action`, `skip_reason`, `auto_advance_meta`).
**409 `speech_blocked`** resumes listening instead of advancing.

### Speech stack — three cooperating layers

1. **FFT VAD** (`interview_auto_advance.js`, 1,064 L) — 300–3400 Hz band, 1 s calibration taking the
   **75th percentile** of RMS as the noise floor, then `threshold = max(cfg || 0.038, floor × 4.0)`,
   hangover at ×0.65, confirm 300–500 ms, silence clamped 2500–5000 ms. Speech requires
   `rms ≥ threshold && 0.22 ≤ bandRatio ≤ 0.9 && zcr ≤ 0.38`.
   ⚠️ The initial no-response timer only starts **after** calibration, so the effective silent-skip
   deadline is `initial_response_wait_sec + 1 s`.
2. **Silero** (`vad_silero.js`) — `positiveSpeechThreshold 0.8`, negative 0.58, `minSpeechFrames 3`,
   `redemptionFrames 10`. It is the **authority** wherever the two disagree, and a hard veto on auto-skip.
   Init failure degrades silently to FFT-only.
3. **Whisper segments** (`interview_whisper_segments.js`) — only `onSpeechEndAudio` from Silero, only
   above prob 0.75, 16 kHz mono WAV, blobs < 1200 bytes discarded, all calls serialized.

Web Speech (`_startSpeechRecognition`) starts **only when the VAD+Whisper pipeline is off** — effectively
never in the default config.

### Proctoring — two independent strike counters

`interview_security.js` (612 L) owns 11 violation types, `MAX_WARNINGS = 3` / `TERMINATE_AT = 3` on a
**flat total across all types** (per-type counts are tracked but never used for a decision), a global
1500 ms debounce in `reportViolation`, keyboard lockdown (everything swallowed on capture except Tab and
plain typing in an editable target when transcript input is on), and `POST /interview/violation`.
`face_detection.js` scans every 2 s (native `FaceDetector` → MediaPipe fallback), `MIN_FACES = 2`,
debounce 4500 ms — so **two people on camera for ~9 s terminates the interview**.
A *second*, parallel channel goes to `POST /proctor/violation` with collapsed type names, and the server's
`terminated` flag independently triggers submit. **Neither counter knows about the other.**

### Highest-value fixes, in order

Re-verified 20 Aug 2026: **#1, #3, #4 and #5 are all still open exactly as described. #2 is fixed.**

| # | Fix |
| --- | --- |
| 1 | **`showScreenRef("result")` shows nothing.** `createShowScreen` (`hr.js:576`) maps only `{hr, candidate}`, so `candidate.js:1906` blanks the screen after an HR-run interview and orphans `#screenResult` and its five download buttons. One line: add `result: "screenResult"`. |
| 2 | ✅ **FIXED (uncommitted, 20 Aug 2026).** *Was:* the scheduled-wait retry was dead — `app.js:810` passed `() => { proceedWithInviteLogin(); }` with no `return`, so `await onDone()` resolved immediately and the documented 5-attempt retry was unreachable; a failure at the scheduled moment froze the candidate on "Preparing your interview session…". Now `() => proceedWithInviteLogin()`. Still uncommitted — **do not lose this in a checkout**. |
| 3 | **Internal `submitInterview` calls bypass the teardown wrapper.** Timer expiry (`candidate.js:1988`), premature completion (`:1430`) and proctor termination (`:2074`) call the module function, not `window.submitInterview` — so `stopFaceMonitoring()` and `deactivateInterviewSecurity()` never run, and a fullscreen exit during finalize can re-trigger termination. |
| 4 | **Skip double-submit window.** `candidate.js:1566` checks `_answerSubmitInFlight` but the flag is set at `:1629`, with a ≤4 s `await` in between and the button not disabled. |
| 5 | **Two device-id implementations that disagree pre-login.** `app.js:644-668` keys off the URL token; `invite_device.js` keys off the JWT, which doesn't exist yet, so every pre-login `apiFetch` mints and persists a *different* UUID. Works today only because `/verify` and `/login` pass explicit headers. Also `app.js:665` calls `crypto.randomUUID` unguarded. |

Other live issues: `handleJson` (`core.js:7`) calls `res.json()` before checking `res.ok`, so a proxy's
502 HTML surfaces as `Unexpected token '<'` · a mid-interview 401 reloads the page and drops the
candidate (the backend refuses `/auth/refresh` for invite tokens) · `app.js:932` writes unescaped
`job_title` into `innerHTML` (the only unescaped sink in the candidate path; `results.js` escapes
everywhere) · the `pagehide` guard silently finalizes on mobile app-switch · the sidebar clock
`setInterval` is never cleared · `avatar.js` is 7 lines of no-ops and can be deleted · five
`@deprecated` no-ops in `interview_auto_advance.js` are still wired to `window.cancelAutoAdvance` /
`submitAutoAdvanceNow` · five auto-advance config keys are parsed and never read
(`no_response_extra_wait_sec`, `no_response_countdown_sec`, `max_no_response_warnings`,
`minimum_answer_words`, `minimum_speech_duration_sec`) · the prewarm look-ahead described in the comment
at `candidate.js:185` **does not exist** (`prewarmQuestionAudio` is only called from the `tts_invalidate`
branch) · CDN dependencies have no SRI and no local fallback, so an outage drops Silero VAD to FFT-only
heuristics mid-interview with only a `console.warn`.

⚠️ **Multi-worker**: the client never sends a session identifier — only the bearer. The backend holds
sessions in a process-local dict. With `UVICORN_WORKERS > 1` and no sticky sessions, `/next` and
`/answer` round-robin into workers with no session, and the answer path *swallows* the error.

---

## 11. Readiness for new work

**Safe to extend**

- The route table — a new CRM page is a `routes.ts` entry (respect segment-count ordering), an optional
  `nav.ts` entry, an optional `MANAGEABLE_TABS` key. `matchRoute` is 12 lines.
- The envelope contract — `crm/api.ts` is small, single-purpose and consistently used; any new endpoint
  returning `{success, data, message, errors, meta}` works with zero client changes.
- `useAccess.ts` — adding a gate is one `useCanAct(tab, mode, useHasRole(...))` line, and §9-1 is the backlog.
- Design tokens — four elevations, three radii, two durations, one curve, genuinely enforced in
  `tailwind.config.cjs`. Components that stick to `rounded-control/card/panel/modal`,
  `shadow-raised/overlay/modal`, `duration-micro/panel` and the `text-primary/secondary/muted` triple
  theme correctly in both modes and all 8 accents for free.
- Shared primitives — `DataTable`, `ui.tsx`, `RowActions` + `afterListDelete`, `TeachingEmpty`,
  `SearchableSelect`, `FileUpload` are mature and widely proven. Reach for them first.
- `typecheck` is green — the type layer is a real safety net right now.
- The legacy runtime's decorative and presentational modules: `scene.js`, `brandLogo.js`,
  `interview_time_warnings.js`, `hrAccessDetails.js`, `hrSetupUi.js`, `results.js` rendering,
  and the inline CSS (as long as the JS-toggled class hooks survive: `.active`, `.listening`,
  `.ai-speaking`, `.processing`, `.is-visible`, `.is-active`, `.speaking`, `.warmup`,
  `.countdown-active`, `.hidden`, `.interview-mode`, `.cand-media-gate-dismissed`).

**Fragile — touch with care**

- The four mega-pages (`Timesheets` 3,854 · `Requirements` 3,513 · `Profiles` 2,768 · `Finance` 2,524).
  Each holds 2–5 routed components, its own fetch orchestration, and — for Timesheets — a copy of the
  server's billing maths. Only `TimesheetApprovals.test.tsx` covers any of it.
- `NewOpportunityForm.tsx` — 10 suppressed dependency arrays and a prefill chain reading branch policy,
  rate cards, contacts and org settings.
- The parity twins and the three GST engines (§8).
- The two wizard chromes, the two `ProfilesListPage`s, the two invoice generators (§9-12/13/14).
- RBAC's fail-open surface (§4) — the UI is a convenience layer, **not a boundary**.
- `interview_rules.js` fails **open** when its markup is missing — keep `#screenInterviewRules`,
  `#interviewRulesAck`, `#interviewRulesContinueBtn` or consent silently disappears.
- `device_test.js`'s mic-stream handoff (`_verifiedMicStream`) is what stops a second permission prompt
  mid-interview.
- `core.js::apiFetch` — every call in the runtime goes through it.

**Will break the live interview**

- `candidate.js:1403-1811` (`_transitionToNextQuestion` + `submitCandidateAnswer`) — five overlapping
  guards and three re-entry points.
- `candidate.js:1814-1913` (`submitInterview`) — two role-keyed paths, five callers, the redirect.
- `candidate.js:1168-1310` — the `MediaRecorder` lifecycle; `onstop` is the single funnel and its
  resolver is nulled in six places. A missed resolve eats the answer.
- `interview_auto_advance.js:602-814` — the completion check and `_vadLoop`; the thresholds in §10 are
  mutually calibrated.
- `app.js:761-867` — `proceedWithInviteLogin`; the ordering is load-bearing.
- The `window.*` bridge (`app.js:997-1034`) — deleting a markup-referenced global produces a silent
  `ReferenceError` inside an inline `onclick`. Any rename must edit `index.html` in the same commit.

**12 Oct 2026 (night) — after the first test interview: template question mix, rules page v3, instant join, one limit
(`app.js?v=48`; `OurQuestionsEditor.test.ts` now 4; server half in B-V2 `CLAUDE.md`):** (1) **`OurQuestionsEditor` rebuilt**
— Step 1 "How many questions of each kind": three tiles (Spoken · Pseudo-code · Coding) with an Ask stepper, "N in your list"
and what it means ("each candidate gets a different 5 of your 8", "the AI writes 3 more"), the total + minutes; the "let the
AI write extra spoken questions" switch lets Spoken go above the list. Step 2 spoken questions in BULK — one question per
line (`parseBulkQuestions`: numbering, bullets, "Q:" removed, "A:" lines and repeats dropped, Ctrl+Enter adds) and a
compact numbered list (inline edit, optional skill, reorder, duplicate, remove all). **No "Answer we expect" for spoken
questions** (the AI judges on the topic). Step 3 pseudo-code & coding cards (`QuestionCard` + a type toggle footer).
`SkillBankConfig.spoken_count`; PURE `simplify(c, {prev})` keeps the three counts within the list and lets an "ask all"
number follow the list; `askedByKind` / `bankQuestionTotal`. `TemplateForm`: in count mode the question count IS the mix
(read-only chip), `numQ` saved from it; count mode saves `timeLimitSec` 0. (2) **Rules page v3** (`index.html`
`#screenInterviewRules.rules-v3`, CSS block "Interview rules v3", appended last): "Your interview" summary (Time · Questions
+ spoken / pseudo-code / coding chips · How you answer · skills you choose · How it ends) beside four rule groups (Your setup ·
Stay in the interview · Answering · Good to know — laptop + camera, entire screen recorded, 3 warnings then the next ends,
keyboard only inside the code editor, follow-ups, a recruiter may join, reopen the same link); consent + buttons pinned, only
the rules scroll (desktop). `interview_rules.applyRulesConfig` reads the server's `_interview_format` (`app.js` spreads the
schedule into `_inviteInterviewConfig`); conditional items carry `hidden` (`.rules-v3 [hidden]` forces it). (3) **Instant
join**: `live_join.js` polls first at 600 ms, then the server's `poll_ms` (1 s while a recruiter has the panel open);
`time_up` → `hooks.onTimeUp` → `submitInterview({timeExpired})`; ICE waits ≤ 1.5 s, 250 ms after a reflexive / relay
candidate. `LiveJoinPanel`: POSTs `join` at once (in parallel with the first read), `presence` every 15 s, polls 800 ms while
ringing / after an action, pause + getUserMedia in parallel, same ICE rule, **"Join now · talk to the candidate"** button,
`autoCall` prop; Integrity ▸ live row: **Join this interview now** (pauses and calls in one click) + "Open the controls
without calling". (4) Bank without a picker but with AI top-up: the page posts `skill_autofill.skills` to
`/candidate/skill-selection` before question 1 ("Preparing your questions…").

**12 Oct 2026 (night, last) — gpt-4o-mini retired (server half in B-V2 `CLAUDE.md`):** the dashboard keeps no model
names — Settings ▸ AI engine lists the server's `supported` (now GPT-6 Astra and GPT-5.5 only). `pages/ATS.tsx` no longer
posts `model: "gpt-4o-mini"` on the upload score (the server decides). `lib/aiEngine.test.tsx` mock moved to the current
models. The candidate runtime needed no change (`hr.js` fills its select from `/models`).


**13 Oct 2026 — extra-face detection that works + look-away warnings + time warnings fix (`app.js?v=49`;
`scripts/tests/camera_monitor_logic.test.mjs` 10, run with `node --test scripts/tests/`; server half in B-V2 `CLAUDE.md`):**
(1) **`frontend/vendor/mediapipe/`** (README with versions + SHA-256): `@mediapipe/tasks-vision@0.10.20` `vision_bundle.mjs`,
the SIMD `wasm/vision_wasm_internal.{js,wasm}` and the `face_landmarker.task` model (~13 MB, Apache-2.0). jsDelivr (code,
non-SIMD wasm) and storage.googleapis.com (model) are fallbacks. (2) **`js/face_detection.js` rewritten** — same exports
(`startFaceMonitoring` / `stopFaceMonitoring` / `isFaceMonitoringActive`) plus `preloadFaceMonitor()` (called by
`device_test.js` once the webcam is confirmed, so the 13 MB is fetched during the checks) and `cameraMonitorStatus()` (mode ·
scans · faces · the largest face's yaw / pitch / eye numbers). Face Landmarker (VIDEO, 4 faces, blendshapes; GPU then CPU
delegate) → browser `FaceDetector` (count only) → one informational `camera_monitor_unavailable` event, reported once while
the interview runs. Scans every 400 ms. (3) **`js/camera_monitor_logic.js`** (pure, no imports) — `faceMetrics(landmarks,
blendshapes, w, h)` (face width, head yaw = nose offset ÷ eye distance, pitch = (nose − eyes) ÷ (mouth − eyes), eye side /
down from blendshapes, blink), `awayReason(m, base, cfg, {typed})`, `CameraMonitorLogic.step(now, faces, {paused, typed})`
and `MONITOR_DEFAULTS` (the ONE place to tune): a second face ≥ 7 % of the frame wide for 1.2 s → `multiple_faces` (15 s
cooldown); looking away for 3 s → `gaze_away` (head turned ±0.24, head down +0.16, eyes to the side ±0.42, eyes down +0.42 —
all against the candidate's OWN baseline learnt from 12 scans and adapted slowly while on screen); the face gone 5 s (after a
10 s warm-up grace) also counts; min 10 s between warnings, a long look-away re-warns after 10 s. **Looking up never counts**
(thinking), and **looking down never counts while a pseudo-code / coding panel is open** (`skill_bank.isTypedQuestionOpen()`).
A recruiter pause clears everything. Verified in headless Chromium with fake-camera video files: two faces → one
`multiple_faces`; one face → nothing; no face → one `gaze_away`; the OLD CSP → `camera_monitor_unavailable` (CompileError).
(4) **`js/interview_security.js`**: `reportGazeAway(details)` — a SOFT amber toast (`#gazeWarnToast`, "Look-away warning 3 of
10", red with "N more will end the interview" in the last 3), POSTs `gaze_away`, takes `gaze_count` / `gaze_limit` from the
server, and on `auto_terminated` shows "The interview has ended because you looked away from the screen too many times" and
submits; offline fallback = the local limit. The strike modal now says WHY for `multiple_faces` / clipboard / devtools
(`WARNING_REASON`). (5) **`js/vad_silero.js`**: Silero is OFF unless `window.KARNEX_SILERO_VAD === true` — the old CSP blocked
its WebAssembly, so interviews have always run without it; allowing WebAssembly for the face monitor must not switch the speech
path untested. (6) Rules page: new "Keep your eyes on the screen" rule (`#rulesGazeRule`, limit from the server's
`gaze_limit`); the camera rule says another face is a warning. (7) `interview_time_warnings.js`: a warning at or above the
whole limit is skipped. (8) Dashboard: Integrity tab family chip **Looked away** (`gaze`, Eye icon).

**13 Oct 2026 (later) — the wrong-template warning + refusal (server half in B-V2 `CLAUDE.md`):**
`crm/components/AiInterviewOverview.tsx` exports **`WrongTemplateNotice`** + type `TemplateMismatch` (red alert: "Taken on
the wrong template — “<title>” of <owner>", what to do: RMG Change template, then Redo AI L1). Shown at the top of the AI
card (summary `template_mismatch`), under the profile's **RMG review needed** text and in the AI Interview tab's "Latest
completed AI interview" box (`AiInterviewLink.template_mismatch` from the list endpoint; `voided` typed). `AiTemplateGate`:
`AiTemplateState` gains `archived` / `other_opportunity`; the pop-up's other_opportunity mode (rose hero "This position is
linked to another position's template", the linked template + owner, RMG → Open Template Requests, others → Check again);
`isTemplateNotReadyError` / `statusFromError` recognise the server's "other position's questions" refusal. tsc green,
eslint clean.

**13 Oct 2026 (later) — Joined leaves "In pipeline" (server half in B-V2 `CLAUDE.md`):** Candidate Profiles
(`profiles/ProfilesListPage.tsx`): the Joined chip now sets `bucket=joined` (no phase); "In pipeline" (`bucket=active`)
no longer lists joiners and its count is all − closed − joined. `useProfileFilters` bucket gains `"joined"`; an old
bookmark with `f_stage=joined` is read as the Joined bucket. Empty message + header ("N candidates joined") follow it.

**13 Oct 2026 (later) — role-wise candidate stages, set on Access Control ▸ Roles (`crm/lib/stageAccess.test.ts` 4;
server half + migration 0133 in B-V2 `CLAUDE.md`):** every role card (built-in and custom) on `RolesAdmin.tsx` carries a
"Candidate stages" line (`StageAccessLine`: "Sales Screening → Closed · default", an amber N/12 chip when narrowed, a
**Stages** button; Admin / CEO read "Every stage (always)"). It opens **`crm/components/access/CandidateStagesModal.tsx`**
(dialog kit, indigo): presets from the server (Every stage · From Sales Screening · Up to Technical Interview + Closed ·
From Customer Shortlisted), the twelve stages as numbered toggles in their chip colours, "What this changes" with the
hidden list, "Role default" / "Go back to the role default", Save → `PUT /api/roles/stage-access`. PURE helpers
`stageSummary` / `sameStages`. The chips follow `/api/me.candidate_stages` (`Me.candidate_stages`,
`useAccess.useCandidateStages()` — null for Admin/CEO): `candidateStageBuckets.visibleStageBuckets(allowed)` ("All" + the
role's stages) on Candidate Profiles (`ProfilesListPage` — plus a muted "Your role: Sales Screening → Closed" chip before
Archive), the opportunity's Applicants (`ApplicantsBoard`) and Applied Candidates (`Requirements.tsx` `ResumesTab`,
`usePageTab` allow-list too). The server already leaves those candidates out of rows, counts and exports — the client only
hides chips that could never list anyone. Also fixed: `ApplicantsBoard`'s "All" count summed every key INCLUDING the
server's `all`, so it read double — it now uses `phase_counts.all`.

**14 Oct 2026 — Assign TAs shows a member who is no longer a TA (server half in B-V2 `CLAUDE.md`):**
`PositionTeamPanel.withStaleAssignees(options, team)` (PURE) adds anyone on the team who is not an active TA login to the
picker's choices (`TaOption.stale`), printed with an amber "No longer an active TA — untick to remove". Used by
`AssignTasModal` (now takes the team's `TaAssignment[]`, not ids) and the RMG approval step in `JdSkillsModal`. Before, the
dialog said "2 picked" with one visible tick and the save was refused. tsc green, eslint 0 errors.

**14 Oct 2026 (later) — a deactivated TA leaves every sourcing team (server half + migration 0134 in B-V2 `CLAUDE.md`):**
no new screen. The server now takes a deactivated login off every position's team and never lists one as a member, so the
list-row chips and the Assign TAs dialog follow by themselves. `UserLifecycle.DeactivateUserModal`'s step 1 hint says
sourcing teams are released automatically; the success toast is the server's message ("… and taken off N positions'
sourcing teams").


**16 Oct 2026 — manual opening email, call notes, Hold, calendar contact, branch-wise receipts, invoice month /
branch everywhere, bulk customer approval, separation hint (server half + migration 0135 in B-V2 `CLAUDE.md`):**
(1) **Applied Candidates** (`Requirements.tsx` `ResumesTab`): the bulk-ZIP "Email each candidate about the opening"
checkbox and `ZIP_OPENING_MAIL_KEY` are GONE — no upload sends the mail. TA sends it from the ZIP results dialog
(**Email all about the opening**, `mailZipBatch`) or by ticking Sourcing rows (**Email N about the opening** in the
`BulkActionBar`, only rows at Sourcing with a real address never emailed) → `POST /api/candidate-profiles/opening-email`;
the per-row Opening email button is unchanged. (2) **Call notes** — `crm/components/CallNotes.tsx`: `CallNotesLine`
under the candidate's name ("Notes (3)" chip + the latest note) and `CallNotesModal` (sky dialog: channel + outcome
picks, note with one-tap phrases, Ctrl+Enter, every earlier note newest first) over `/api/candidates/{id}/outreach` — the
same store as the profile's Outreach tab. (3) **Hold** — `crm/components/CandidateHold.tsx`: `CandidateHoldButton`
(amber Hold → `DecisionDialog` with "Whose hold is it?" side picks TA · RMG · Sales · Customer · HR and a required reason;
emerald Release hold when held), `HoldNote` (the amber "On hold · Customer asked — reason" line in the Status cell),
`defaultHoldSide(roles)`. On Applied Candidates for TA / RMG / GM / Sales / HR (TA keeps its own Sourcing Hold —
the general one hides while `taDecisionsFor` offers hold / release) and on the opportunity's Applicants board
(`ApplicantsBoard`, every live row; `CLOSED_STAGES` mirrors the server's settled set). The badge reads the server's
"On Hold – Customer". (4) **Calendar** (`Calendar.tsx`): `ContactCard` at the top of the interview pop-up — phone
(call · WhatsApp via `wa.me` · copy), the real email (mailto · copy; placeholders never shown), city · notice · TA owner;
the CV button opens through `fileViewHref` (a bare `/api/crm-files` link had no bearer). (5) **Customer Received Amount**
(`CustomerReceipts.tsx`): Branch column (+ search by branch); allocation chips and the expanded table show the invoice's
month; the Add dialog gains step 2 **Branch that paid** (radio cards with open count + balance, "No branch on record" when
the server reports one; one branch is picked for you) and only that branch's invoices are listed, with a month chip,
search across invoice / employee / project / month and an "All months" select; posts `branch_id`. (6) **Invoices list**
(`Finance.tsx` `InvoicesPage`): columns For month · Employee · Branch; a Branch select (after a customer is chosen, from
`meta.branches`) and a month picker (`month=YYYY-MM`) in both views; search placeholder says "or employee". **PO list**:
a Period column (`PoPeriod`: start → end + "ends in N d" / "expired" chip within 45 days). (7) **My Tasks**
(`taskFilters.tsx` / `WorkDesk.tsx`): items carry `branch` / `for_month` / `invoice_id`; a **Branch** filter and a
**By branch** grouping; every invoice row shows its billed month and branch as chips. **Confirm with customer**
(`inv_confirm`) rows get a checkbox and a `BulkApprovalBar` (select all shown · N selected · ₹ total · **Customer
approved (N)**) → `DecisionDialog` (`BULK_APPROVAL_SPEC`, optional note) → `POST /api/invoices/customer-approval/bulk`;
skipped invoices are named in the toast. (8) **Employees ▸ Separation Details**: `SeparationStatusHint` says what saving
does (past last working day → Inactive now; future → Active until then), the read view says "On notice — becomes Inactive
automatically the day after …", and the save toast is the server's message (`useEmployeeSave` takes `okMsg = null`).
Settings ▸ Operations gains "Mark employees Inactive after their last working day". Verified: tsc green, eslint 0 new
errors on the touched files, `vite build` green.

**16 Oct 2026 (later) — Received Amount moved off the Projects hub, onto the branch + a Finance menu (UI only; the
server's `branch_id` filter already existed):** user ask "remove it from Projects and map it with the branch". The
Projects hub's "Customer Received Amount" tab is GONE. `CustomerReceipts.CustomerReceiptsPage({scope?, standalone?})`:
(1) **branch page** (`BranchPolicy.tsx`, tab **Received Amount** after Invoices, gate = the Invoices tab grant,
lazy-loaded) passes `scope = {customerId, customerName, branchId, branchName}` — the list sends `customer_id` +
`branch_id`, hides the Customer / Branch columns and the view toggle, and "Add received amount" is locked to that
customer + branch (`AddReceiptModal preset`: no customer select, no "Branch that paid" step, `branch_id` pre-set);
(2) **sidebar "Received Amount"** (`received-amounts` route → `ReceivedAmountsPage` = `standalone`; nav roles Admin ·
Finance, visibility follows the `invoices` grant in `CrmApp`, NOT in `HUB_COVERED`): `PageHeader` (teal) and the grouped
view is **Customer ▸ Branch** (one group per customer + branch, key `customer_id*100000 + branch_id`). Scope / preset are
read as primitive ids in effect deps so a parent re-render never refetches. tsc green, eslint 0 errors, `vite build` green.

**16 Oct 2026 (later) — "Received amount" on every branch card + TDS on received amounts (server half + migration 0136 in
B-V2 `CLAUDE.md`):** (1) **Customers ▸ Branches**: each branch card has an emerald **Received amount** pill (gate = the
Invoices tab, Finance / Sales / Sales Head) → `branch-policy/{id}?tab=receipts`. (2) **`crm/components/invoice/
TdsDeduction.tsx`**: PURE `computeTds(inv, rate, base)` / `netDue(balance, tds)` (mirrors `services/tds.work_out`),
`tdsStatusLabel`, `DEFAULT_SECTIONS`; **`TdsDeductionModal`** (amber dialog kit: "Did <customer> deduct TDS on <invoice>?"
Yes / No cards, 10%·194J / 2%·194J / 2%·194C / 1%·194C picks + rate + section, base Value before GST (usual) / Invoice total,
an aside with value · GST · total · open balance · TDS and **To receive from the customer** + **TDS pending from client**;
`mode="choose"` hands the choice back, `mode="record"` posts `record-tds` itself); **`TdsChip`** ("TDS ₹x · Pending from
client", amber / green, `compact` = "pending" / "received"); **`TdsDetailModal`** (the facts, pending days, history from
`…/tds-payments`, and **Mark received (Form 16A)** — amount · date · certificate no. · note → `…/tds-payment`; gate
`useCanAct("tds","edit", Finance)`). (3) **Add received amount** (`CustomerReceipts.tsx`): ticking an invoice opens the TDS
pop-up first (an invoice with TDS already on record is ticked straight away and shows its chip; closing the pop-up leaves it
unticked); a ticked row shows "TDS 10% · ₹x pending from client · To receive ₹y · Change" or "TDS deducted? Add it" (Select all
open ticks without asking); the allocation preview and **"Use the amount to receive (after TDS)"** use balance − TDS; the aside
adds TDS withheld and To receive; the POST carries `tds`. The list: Amount column "+ TDS ₹x pending", each settled invoice gets a
TDS chip that opens `TdsDetailModal`, the expanded table has a TDS column, the header a **TDS pending from client ₹x** link to
the register. (4) **Invoice page** (`Finance.tsx`): "TDS deducted by the customer" card (rate / base, section, received,
pending, chip); Record TDS = `TdsDeductionModal mode="record"`, the TDS button opens `TdsDetailModal`; the old
`RecordTdsModal` / `TdsPaymentModal` are deleted; the displayed balance subtracts `tds_deducted`. `InvoiceJourney`: the paid
bar counts cash + TDS, "Settled (cash + TDS)", a TDS line, button "Record TDS" / "TDS pending from client" / "TDS received".
(5) **TDS Register** tabs Pending from client · Partly received · Received (Form 16A); columns invoice (+ date) · customer · TDS
(rate · section) · deducted on (+ UTR) · received · pending (+ days, red past 90) · status chip; a row opens the detail pop-up;
header stat "₹x pending from clients". Harness `/tmp/fs` (`src/__story/tds.tsx`, `?w=branch|register`). Verified: tsc green,
eslint 0 errors, `vite build` green, receipt list / TDS pop-up / add dialog / detail / register rendered with no console errors.

**19 Oct 2026 — Received Amount on the customer page with payment proof; Financial Reports = Profit · Who owes us ·
Ledger; finance pages for Finance and Sales (`crm/pages/FinanceReports.test.ts` 3; server half + migration 0140 in B-V2
`CLAUDE.md`):** (1) **Customers ▸ customer page** gains a **Received Amount** tab after Project Employees (Invoices grant):
`CustomerReceiptsPage scope={{customerId, customerName}}` (lazy). `BranchScope` now takes an optional branch — customer
scope shows the Branch column and keeps the "Branch that paid" step; branch scope hides both. (2) **Add received amount**
step 1 is **Proof of payment** (`ProofPicker`: drop / pick / **Ctrl+V a screenshot**, image preview, uploads at once to
`POST /api/customer-receipts/proof`; optional, the aside says whether it is attached); the POST carries `proof_url /
proof_name`. Invoice cards show billed month, employee, branch, invoice total, paid, due date and an "N d late" chip
(`daysLate`, exported). The list's Reference column shows a `ProofChip` (opens through `fileViewHref`) or "No proof";
the expanded receipt has **Attach / Replace / Remove proof** (`PUT …/{id}/proof`). (3) **`FinanceReports.tsx` rewritten**
— tabs (`?ftab=` when embedded in Reports, since Reports owns `?tab=`; `ftab` is in `CRM_FILTER_KEYS`) **Profit** (default)
· **Who owes us** · **Customer ledger**. Profit reads `/api/reports/revenue` (PeriodSwitcher + DateStepper): six tiles
(billed excl. GST · people cost · gross profit · margin · collected · still to collect), a "how profit is worked out" note
(overheads not taken off; missing CTC flagged), one panel By customer / By project / By employee (`FilteredBars` of the top
12 + a sticky-header table with links, `MarginBar`, losing rows red, search, sort incl. "losses first", totals, CSV) — PURE
`profitRows` / `sortProfitRows`. Who owes us: a plain-words note on due dates, six clickable tiles (To collect + the five
`BUCKET_LOOK` buckets, share bars; a tile filters the table), the customer table with the buckets as "N days late" columns
and an expandable list of each customer's unpaid invoices (invoice link · month · employee · branch · dates · status chip),
CSV of every open invoice. (4) **Access**: `CrmDashboard` shows `<CeoDashboard tabs={["finance"]} canSetTargets=…/>` to
Finance / Sales / Sales Head (title "Company finance at a glance", "· view only" without Targets; the tab strip is hidden
when one tab); `CrmReports` shows Revenue + Financial Reports to the same roles, `RevenueReport canSetTargets` = Finance.
Admin / CEO unchanged. Verified: tsc green, eslint 0 errors, vitest FinanceReports 3 + CeoDashboard 4, `vite build` green.

**19 Oct 2026 (later) — Change period dialog; the period may cross months (`crm/components/TimesheetPeriodModal.test.ts`
4; server half in B-V2 `CLAUDE.md`):** the timesheet header's two date inputs (min = 1st of the month, saved on every
change, deleting days instantly) are replaced by the dates as text + a **Change period** chip (Draft / Rejected) →
**`crm/components/TimesheetPeriodModal.tsx`** (dialog kit, sky): quick picks Calendar month · 21st → 20th · 20th → 20th
(PURE `periodPresets`), Start / End inputs reaching two months either way, "N days · crosses a month", **Days added / Days
removed** tiles (PURE `periodChange` — "N of them have hours or leave — those are deleted" in red), Good-to-know notes
(no overlap with the neighbouring sheet · Monthly = one month up to a month, longer adds the extra days · next month's sheet
follows on), Apply disabled while PURE `periodProblem` (the server's rule) objects; a server refusal (e.g. 409 overlap)
shows in the dialog. Also exports `isoDay` (local, never UTC), `daysBetween`, `cycleEnd`, `fmtDay`. `Timesheets.tsx`
`applyPeriod` replaces `changePeriod`. Verified: tsc green, eslint 0 errors, vitest 4 + TimesheetApprovals 18, `vite build`
green.


**20 Oct 2026 — Change period knows the sheets either side; Fill from file fills THIS sheet
(`TimesheetPeriodModal.test.ts` now 9; server half in B-V2 `CLAUDE.md`):** `TimesheetPeriodModal` takes `timesheetId`
and reads `GET /api/timesheets/{id}/period-options` (an older server → the dialog still works). The neighbouring sheets
show as chips (amber when locked). Quick picks are Calendar month · 21st → 20th · **20th → 19th** (was 20th → 20th, which
overlapped itself) with their real dates, clamped to `free_start` / `free_end` (a note says why). PURE `neighbourEffect`
(mirror of the server): before joining / after leaving → blocker with a one-click "Start on …"; a LOCKED neighbour →
blocker + fix; an OPEN neighbour → sky notice "August 2026 (Draft) gives N days — they move here with their hours" and
`adjust_neighbours: true`; removed days next to an open sheet → a ticked "Give the N removed days to October 2026 — it will
run …" (`hand_over_removed`), and the Days removed tile says nothing is deleted. `onApply(start, end, opts)`;
`Timesheets.applyPeriod` posts the flags and toasts the server's message. **Fill from file** sends `timesheet_id: ts.id`, so a
21st–20th sheet's file fills every day of its period.

**21 Oct 2026 — Raise Proforma: split across POs BY DATES, and a choice you cannot miss
(`SplitAcrossPos.test.ts` now 5; server half + migration 0142 in B-V2 `CLAUDE.md`):** reported — "1–29 March on one PO,
30–31 March on another PO, one invoice each — I did not see this after the deploy". `PoSelectModal` step 3 now opens with two
cards, **One invoice on one PO** / **Split across POs** (the small corner toggle is gone). In split mode a **Split by** switch:
**Dates** (default whenever po-options sends `split_days`) or Hours / amount; a sheet already split one way is locked to it.
`SplitAcrossPos` by dates: each line = PO + From / To (`<input type="date">` inside the sheet window), the amount and "N days
· X billable days/hours" live, PO balance after; **Fill dates from each PO's balance** (`fillByDates` PURE: the first PO from
the first free day for as many days as its balance pays, the next from the day after, the last to the end); **Add another
PO** starts the day after the last line; a **day strip** colours every day by the part that bills it (grey = on a part
already raised, faded = nothing billable). PURE mirrors of the server: `dateRangeAmount`, `rangeWeight`, `freeDays`,
`dateProblems`, `partAmount`, `addDays`, `fmtShort`. The POST sends `{po_id, start_date, end_date}` per line. The aside and
the sheet's `SplitPartsList` print each part's dates. Verified: tsc green, vitest SplitAcrossPos 5 + TimesheetApprovals 18,
harness render (fill 1–7 Sep on a nearly-used PO, the rest on the next) with no console errors.

**21 Oct 2026 (later) — "Address on this invoice" card + customer Activity Log tab (server half + migration 0143 in
B-V2 `CLAUDE.md`):** reported: a customer's address changed and every invoice already generated showed the new one.
(1) **`crm/components/invoice/InvoiceAddressCard.tsx`**, mounted on the invoice page (`Finance.tsx` InvoiceDetailPage,
under the journey, Proforma and Tax): the buyer (name · address · GSTIN · PAN) and ship-to the invoice KEEPS, "Kept from
the day it was raised · <time>" (or converted / backfill / corrected), an amber "The customer's address has changed since —
this invoice keeps the address it was issued with" with the new address, and a green "Corrected by … — reason" line.
**Correct address** (Finance / Admin / CEO, `useHasRole("Finance")`) opens a sky dialog-kit pop-up: quick fills "Use the
address on PO …" / "Use the customer's current address", buyer fields, ship-to ("Same as the buyer" switch), a checklist of
the EARLIER invoices printing the same address (tick all / none), reason ≥ 10 with picks, an IRN warning, and "Save on N
invoices" → `PUT /api/invoices/{id}/parties`. PURE `addressLine`, `correctionProblems` (exported). The printed invoice
needs no client change — the server sends the frozen buyer / shipping. (2) **`crm/components/CustomerActivityLog.tsx`**
— customer page tab **Activity Log** (last, every reader; lazy): kind chips with counts (Everything · Account ·
Opportunities · Positions · Candidates · POs · Timesheets · Invoices · Payments, from `meta.kinds` / `counts`), search
(debounced), From / To, a day-grouped timeline (icon per kind, action words, the record as a `CrmLink`, the actor, "Show N
changes" → Field · Was (struck) · Now table; address changes in amber), Load more. PURE `actionWords`, `fieldWords`,
`groupByDay`. Harness `/tmp/fs/src/__story/addr.tsx` (`?w=card|log&dark=1`; screenshots via python playwright with
`LD_LIBRARY_PATH=/tmp/libroot/usr/lib/x86_64-linux-gnu` and files served by `page.route`). tsc green, eslint clean,
`vite build` green, rendered with no console errors.

**21 Oct 2026 (later still) — "Open e-invoice" works, PDF / Word download icons, who did each Finance step (server half +
migration 0144 in B-V2 `CLAUDE.md`):** (1) ⚠️ **Why "Open e-invoice" showed nothing**: `openEInvoice` (`Finance.tsx`) opened a
blank tab and pointed it at a `blob:` URL of the PDF. A blob document inherits the opener's CSP (`default-src 'self'`), so
Chrome's PDF viewer was refused and the tab stayed empty, although the network tab showed a 200. It now opens the invoice's
own signed, inline URL — `inv.share.einvoice_pdf_url` (`/api/public/invoices/{token}/einvoice/pdf`, the page the QR opens) —
with a synchronous `window.open(url, "_blank", "noopener")`, so no popup blocker either. The blob path stays only as the
fallback for a payload without `share`. (2) **`InvoiceJourney.tsx`** step 3 gains small **PDF** / **Word** download buttons
(`FileGlyph` — drawn icons, not brand logos) → `onDownloadEInvoice(kind)` → `downloadFile(/api/invoices/{id}/einvoice.pdf|docx)`.
(3) **Names**: `ActorLine` ("Generated by … · time", "Recorded by …", "Payment recorded by …" / "Last of N payments recorded
by …") on steps 1, 3 and 4 from the server's `issued`, `einvoice.recorded_by_name` and each payment's `recorded_by_name`; the
TDS line says "booked by …"; the payments table gains a **Recorded by** column. PURE `latestPayment` (exported). Tests
`InvoiceJourney.test.ts` (2). tsc green, eslint clean, `vite build` green, the journey rendered with no console errors.

**22 Oct 2026 — the e-invoice is the tax invoice sheet + an e-Invoice band; text no longer drops in html2canvas PDFs
(`crm/components/invoice/EInvoiceBand.test.ts` 2; server half in B-V2 `CLAUDE.md`):** (1) **`EInvoiceBand.tsx`** — light
blue box under the header: "e-Invoice", IRN · Ack No. · Ack Date (PURE `einvoiceDate` → DD/MM/YYYY) and the server's
`share.einvoice_qr_svg`. `TaxInvoiceDocument` takes `einvoice` and draws it when `canShowEInvoice(data)` (Tax + IRN;
`InvoiceData.einvoice` is mapped from the payload, sent to Finance / Admin / CEO only). `InvoicePage` reads `?einvoice=1`
(in `CRM_FILTER_KEYS`): band on, files `EInvoice_…` (`fileStem(data, id, einvoice)`), Word from `/einvoice.docx`.
`Finance.tsx`: **Open e-invoice** opens `invoices/{id}/tax-invoice?einvoice=1` in a new tab (the old public server PDF
had a different layout); the **PDF** icon renders the same sheet OFF SCREEN (`EInvoiceCapture`, modules loaded on demand,
wrapper `data-capture-wrap` that `exportTaxInvoicePdf`'s onclone moves to 0,0) and captures it; Word icon unchanged.
⚠️ The `--inv-*` palette was defined on `.shell` only — a sheet mounted without the page shell rendered with no navy
headers; it is now on `.shell, .page`. `exportTaxInvoicePdf` waits for the sheet's images first. (2) ⚠️ **Why text sat
low in every html2canvas PDF** ("Buyer Details" touching the bottom of its bar): html2canvas 1.4.1 measures font
baselines in the LIVE document with a 1×1 probe `<img>`, and Tailwind preflight makes images `display:block`, so the
probe drops a line and every text line is drawn too low. **`utils/pdf/html2canvasTextFix.ts` →
`withHtml2CanvasTextFix(run)`** adds `body > div > img[width="1"][height="1"]:not([class]) { display: inline !important }`
for the capture only; used by `exportTaxInvoicePdf` and `exportElementToPdf` (every html2canvas export). Verified in
headless Chromium: before = the reported picture, after = centred; off-screen e-invoice PDF = one page with the band.
**Later the same day — ONE QR on the e-invoice:** the Declaration's "Scan to view this invoice" QR is left out while the
e-Invoice band shows (`Declaration hideQr`, set by `TaxInvoiceDocument` from `showBand`) — the same rule the server PDF / Word
already followed. The ordinary tax invoice keeps its QR.

**21 Oct 2026 (night) — after-deploy page failures, E-invoices, AI report v3 + PDF, dashboards (server half in B-V2
`CLAUDE.md`; `EInvoiceRegister.test.ts` 3, `utils/pdf/exportElementToPdf.test.ts` 4):** (1) ⚠️ **Opportunities /
Candidate Profiles failing after a deploy** = a tab opened before it asks for chunk names the new build deleted.
`lib/lazyRetry.ts` — `lazyRetry` (drop-in for `React.lazy`, used by `App.tsx`, `crm/routes.ts` and every lazy import):
retry once, then reload ONCE (sessionStorage `karnex.chunkReloadAt`, 60 s guard); `installPreloadErrorReload()` (main.tsx)
handles `vite:preloadError`. `components/PageErrorBoundary.tsx` wraps the CRM `<main>` (reset by path) and the platform
views (reset by view): a failed page shows "A new version … Reload" or the error text, never a blank shell. **Every new
lazy import must use `lazyRetry`.** (2) **E-invoices** — `crm/components/invoice/EInvoiceRegister.tsx`: Invoices ▸
**E-invoice** tab (Finance · Sales · Sales Head · Admin) and the sidebar page **E-invoices** (route `e-invoices`, nav roles
Admin · Finance · Sales · Sales_Head, shown only with the Invoices grant). Tiles, filters (search · customer → branch ·
work month · employee · payment · IRN date range), table (IRN copy · Ack · recorded by), Open / PDF (opens the sheet with
`?einvoice=1&pdf=1`) / Word, CSV. (3) **Template ▸ Two-way conversation**: follow-ups are a number box 0–20 with quick
picks. (4) **AI report**: `utils/managerDashboardView` — the Strength Summary / Improvement cards are the POSITION's skills
(`analysis.position_skills`); the hard-coded CAN / UDS / Troubleshooting themes and CAN follow-ups are gone (that was the
"wrong skills"). A saved analysis below `SW_POSITION_VERSION` (3) is re-fetched. `components/candidate-report/
L2QuestionsCard.tsx` under Strengths & Weaknesses: **Suggest L2 questions** (10, GPT-5.5, saved), Copy all, Write again.
(5) ⚠️ **Black PDF**: one canvas for the whole report passed the browser's canvas limit and an empty canvas as JPEG is
black. `utils/pdf/exportElementToPdf.ts` now captures each `[data-pdf-block]` separately (`captureScale` ≤ 14 000 px,
`packBlocks` never splits a block that fits), paints every slice white first, and draws header / footer / "Page N of M".
`components/pdf/InterviewPdfTemplate.tsx` redesigned on blocks: cover (score ring, verdict, facts, four scores) · verdict
· Position skill check · Strengths | To probe · AI skill estimates · one block per question · L2 questions (else
guidance) · final recommendation. (6) **Joined chip** now lists joiners of closed deals (server). (7) **HR Dashboard**
(`pages/HrDashboard.tsx`) redesigned: PageHeader, six tiles, 8-week interview bars, pipeline + score distribution,
"Waiting for your decision", upcoming, insights; `Promise.allSettled` — one failing call shows its own error + Retry
(it used to blank the whole page with "Internal server error"). ⚠️ `Panel` is `h-full`: inside a stretched grid column
add `!h-auto`. (8) **Interview Templates** (`pages/Templates.tsx`) redesigned: cards banded by question source (We write /
AI writes / list / bank), experience · length · follow-ups, skills, Edit / HR Setup / Delete (ConfirmModal); search,
customer, source, sort; PURE `questionSource`, `lengthText`, `filterTemplates`.

**23 Oct 2026 — HM dashboard, Sales invoice summary, resume download names + zoom, Admin correction, the AI L1 reject
(`crm/oct23.test.ts` 5; server half in B-V2 `CLAUDE.md`):** (1) **`crm/pages/dashboard/HiringManagerDashboard.tsx`**
(`GET /api/dashboard/hiring-manager`): header + refresh, a "not on any position yet" notice, six `Tile`s, "Waiting for your
decision" (JD · review · sign-off chips, each opening the record), "My interviews" (feedback due + upcoming with Join),
position cards (label, priority, waiting chip, customer · band · mode, `StatusBadge`, filled bar, stage chips in
`STAGE_TONE`, TA team), "Candidates by stage" `FilteredBars`, "Latest moves"; PURE `waitedFor`, `liveStages`.
`CrmDashboard`: `isHm` = `me.is_hiring_manager` (or the role name) → work desk + this dashboard; the other sections are
skipped when the login has nothing else; a panel-only HM no longer gets `PanelDashboard` instead. (2) **Reports ▸ Invoice
Summary** (`crm/pages/reports/InvoiceSummaryReport.tsx`, tab key `invoice_summary`, `HOSTED_TABS`, shown to Finance / Sales /
Sales Head / Sales Manager or a template tick): month picker, Invoice date / Work month toggle, active-customer select
(`useSessionState("reports.invoiceSummary")`), four tiles, one card per customer — the customer's table (Sr · Invoice Number
· Invoice Date · Invoice Amount · Tax Amount · Total Amount · Description) + Total row; **Copy table** puts HTML (inline
borders, Calibri — pastes as a table in Outlook / Gmail) AND tab-separated text on the clipboard (`summaryTableHtml`,
`summaryTsv`, `rupees` "₹ 2,26,400.00", `ddmmyyyy`); CSV export through `authFetch`. (3) **Files**: `FilePreviewPane` /
`FileLink` / `FilePreviewModal` take `downloadName` — PURE `downloadFileName(base, ext)` → "Ravi Kumar.pdf" — passed with the
candidate's name on every resume link (candidate page, profile, profile list, Applied Candidates, Applicants board, ATS
breakdown, Screening Desk, My Interviews, Employees CV, resume library, bulk verify, Suggested Candidates, `file-view`) and
"<name> - Notice period proof" for the resignation certificate. PDFs and images get **zoom − / % / +** (`ZOOM_STEPS`
50–300 %, `nextZoom`; the PDF renders at up to 3× so zoomed text stays sharp; the box scrolls). (4)
**`crm/components/AdminCorrectionModal.tsx`** (Admin / CEO via `useHasRole()`): "Admin correction" bar on the profile header
and a **Correct** button on every Applied Candidates row — stage select with "Undo the last move" and the last moves
(each "Put back at …"), RMG screening (leave / not sent / Pending / Shortlisted / Rejected), clear the AI L1 decision,
restore from Archive, reason ≥ 10 with picks, "This will …" list (PURE `correctionSummary`); a wrong ROUND verdict is fixed
by editing the round (a changed "No Hire" reopens by itself). (5) **AI L1 reject**: `AiL1Decision` gains `reject` (rose
`DecisionDialog`, reason required); on Applied Candidates a FINISHED AI L1's **Reject** now posts it (the candidacy closes →
TA gets Archive / Re-apply); before it finishes the screening Reject stays. A TA row at RMG Review after a Selected / Passed
AI L1 (no L2 asked yet) shows the chip "AI L1 selected — with RMG / GM".

**23 Oct 2026 (later) — report-page decisions work and say what happened, team / positions buttons for RMG / GM only,
active customers in every dropdown (`crm/oct23later.test.ts` 3; server half + migration 0146 in B-V2 `CLAUDE.md`):**
(1) **`CandidateReportPage.persistHrDecision`** posts with the HEALED key (`history.candidate.id`, not the URL's `cid` —
a resume email answered 404 and the buttons looked dead) plus the interview on screen (`setHrCandidateDecision(cid,
decision, interviewId)`), re-reads history with `iid`, and shows **`components/candidate-report/DecisionOutcomeBanner.tsx`**
from the server's `crm` block (title by decision, "before → after" stage chip, "Archive available to TA" when closed, the
server's message + next steps, dismissible). A refusal toast now stays 8 s and says "Could not save the decision: …"; the
three buttons' tooltips say what each does. (2) **`useAccess.ApprovalAction`** += `requirement.positions.request`,
`requirement.team.assign`. The Assign TAs / Assign HM chips on both lists (`Opportunities.tsx`, `Requirements.tsx`) follow
`useCanApprove("requirement.team.assign")` (was the priority right); `PositionTeamPanel` still follows `meta.can_assign`,
and its priority control keeps its own rule (`canAssign || isHm || RMG / Sales Head || screener`). `PositionsPanel`
already follows `meta.can_request`. (3) **Active customers**: `activeCustomers.load` drops any row whose `status` is not
Active from an active list; new PURE **`onlyActiveNames(names, active, selected)`** + **`useActiveCustomerList()`** narrow
the name-built dropdowns of Interview Reports, Integrity Logs and Interview Templates (the chosen value stays; with no
active list — loading / no CRM access — nothing is removed); the TA requirement list's customer filter uses
`useActiveCustomers(customerFilter)` (the full map stays for row names); Holidays reads `fetchActiveCustomers()` instead of
the Customers-tab-gated `/api/customers` (an HR login got an empty picker). Invoice Summary already used
`useActiveCustomers`. Name LOOKUPS (`useNameMap`, `useCustomerNames`, Projects' map) stay on the bare call.

**23 Oct 2026 (finance round) — live desks, app-owned Back / Forward, Finance tiles, receipt branches
(`lib/appHistory.test.ts` 2; server half + migration 0147 in B-V2 `CLAUDE.md`):**
- **Real-time queues.** `crm/api.ts` fires `announceDeskChange()` after every successful non-GET request (except desk
  ticks, table preferences and notifications). It is a window event `DESK_CHANGED_EVENT`, plus a localStorage key for
  other tabs.
  - `useDeskData(url, {live})` re-reads QUIETLY — no spinner; a failed re-read keeps the screen. It runs every `live`
    ms while visible, on focus / visibility (at most every 15 s) and on that event.
  - The work desk and My Tasks use `live: 60_000`; the Billing Tracker polls the same way. A Proforma the GM raises
    reaches Finance's "Proformas to convert" within a minute, at once in the same browser.
  - `announceDeskChange` is exported from `crm/api.ts` (re-exported by `DeskWidgets`, to avoid an import cycle).
- **Back / Forward** (`lib/appHistory.ts`): every in-app push goes through `pushAppHistory(url)`, which stamps
  `history.state.appIdx` and keeps the furthest index in sessionStorage (`app.hist.max`). Pushing the address already
  on screen is a REPLACE, so Back never "does nothing".
  - `initAppHistory()` runs at module load in `App.tsx`.
  - `canGoBack()` = `appIdx > 0`, so Back stops at the page the tab entered the app on. It used to leave for the login
    page / the previous site. `canGoForward()` works in every browser.
  - Wired into `crmNavigate`, `pageState.writeParam` (push), `useProfileFilters`, `App.pushNav`, `TemplateRequests`,
    `AskAiPanel`. `HistoryButtons` re-renders on popstate and on `HISTORY_EVENT` (pushState fires no event). The
    ErrorBox "← Go back" shows only when `canGoBack()`.
  - ⚠️ **Never `replaceState(null|{}, …)`** — it drops `appIdx`, and Back reads as "start of the app". Finance,
    Holidays, Projects and ProjectEmployees were changed to keep `window.history.state`. **Never call
    `history.pushState` directly** — use `pushAppHistory`.
- **Finance desk tiles** (`WorkDesk.TAB_LOOK`): `fin_awaiting_customer`, `fin_payment_pending`, `fin_tds_pending`,
  `fin_receipts`. "Customer approved invoices" now reads **Pending e-invoices** (server label).
- **Received Amount** (`CustomerReceipts.tsx`):
  - The flat list's Branch cell is an amber **Set branch** chip when blank.
  - Grouped view: a "No branch on record" group gets a strip with **Set branch** (`CustomerGroupedList` new prop
    `groupActions(rows)`, rendered under the header, outside the toggle button).
  - Both open `AssignBranchModal`: the branches come from `invoice-options` meta, and it posts
    `POST /api/customer-receipts/assign-branch`.
  - `?receipt=<id>` (the "Receipts to map" desk item; `receipt` is in `CRM_FILTER_KEYS`) opens that receipt in the
    workbench: Map invoices when money is on account, else Edit.
  - The Add dialog already asks for the branch; the server now refuses a missing one when the customer has branches.
- **Settings ▸ Organisation ▸ Billing ▸ "Data starts from (work month)"** (`billing.data_start_month`, YYYY-MM). Lists,
  queues and timesheet creation start there. The Projects ▸ Timesheets coverage no longer shows Due months before it or
  after a project's / person's last working day (server).

**24 Oct 2026 — Opportunities list: Sourcing team column + one Actions cell (UI only, no server change;
`crm/components/OpportunityRowParts.test.tsx` 7):** user ask — redesign the list with "more focus on the Actions
tab"; Assign TA / HM stays RMG / GM only, everyone else just sees the team. **`crm/components/OpportunityRowParts.tsx`**:
- `TeamCell` — the new **Sourcing team** column: TAs and Hiring Managers as avatars (max 3 + "+N"). With
  `canAssign` (= `useCanApprove("requirement.team.assign")`, RMG / GM by default) each role group is a button and an
  empty role is an amber "+" slot; without it the cell is read-only and an empty role prints "—". A deal with no
  position yet reads "After approval".
- `FilledCell` — "2 of 5 filled" + bar + "3 open" (+ the amber "Change" chip while a headcount change waits).
- `OppRowActions` — ONE main button (the compact RMG Approve / Reject pair when the position awaits RMG · **Assign
  TAs** when nobody sources it and you may assign · **Apply**), Edit (`canWrite` + `onEdit`), and **`RowMenu`** (⋯):
  Team (Assign / Change TAs, Assign / Change Hiring Manager — assigners only, hint = who), Position (Apply a
  candidate when it is not the main button, Open in new tab — `openPath`), and Delete at the bottom in red
  (`canWrite`; same `DELETE /api/opportunities/{id}` + `ConfirmModal` as `RowActions`). The menu is portalled with
  fixed coordinates (never clipped by the table), opens upward near the bottom, follows a scroll, closes on Esc /
  outside click / resize, arrow keys move between items.
- `PositionTeamPanel.useAssignTeam({requirementId, label, kind, onChanged, toast})` → `{start, busy, modal}` is now
  the ONE assign flow (`AssignTasButton` uses it too); the server's `meta.can_assign` still decides.
Pages: `Opportunities.tsx` `OpportunitiesListPage` — the TA chips / `HmLine` under the title and the Budget column
are gone (budget sits in the title's meta line), `PositionsCell` → `FilledCell`, Status and Target date merged into
"Status · target", Sourcing team column before Actions, header stats add "need a TA" / "need an HM" (page rows with a
position). `Requirements.tsx` `RequirementsListPage` (TA / RMG list) gets the same `TeamCell` + `OppRowActions`
(`canWrite={false}`, Apply only while the requirement is in sourcing, Open in new tab → `requirements/{id}`).
`RmgApproveRowButtons` compact = h-8, label "Approve". Every right is the flag the list used before.

**24 Oct 2026 — screen share on the Device Check: right instruction, the reason in the tile, reported to the server
(`app.js?v=53`; server half in B-V2 `CLAUDE.md`):** a candidate could not share her screen. ⚠️ `device_test.js
_resetGate` replaced the tile's correct HTML text with the pre-11-Oct wording "choose **this tab**" — but
`screen_share.js` accepts only the ENTIRE screen and hides this tab from Chrome's picker
(`selfBrowserSurface: "exclude"`), so a candidate following the words could not succeed. The reset text now says
"choose “Entire screen” and press Share". Every failure now writes its reason + what to do INSIDE the screen tile
(exported PURE `screenShareFailureHelp(result)`: cancelled / blocked (incl. company policy, Mac Screen Recording
permission), shared a tab or window, NotReadableError, NotFoundError, interrupted, other), in rose with
`white-space: pre-line` (`index.html` rule scoped to `[data-test="screen"][data-status="error"]`); the bottom
status line is unchanged. `_reportScreenShare` POSTs every result (ok or not, with an attempt count) to
`/candidate/invite/{token}/device-check` — fire-and-forget, `keepalive`, never throws — so the Integrity timeline
shows "Screen share failed (device check)" with the reason. The entire-screen rule itself is unchanged.

**24 Oct 2026 — invoice tabs by stage, Partially paid tiles, likely matches, per-day round off
(`crm/lib/invoiceStages.test.ts` 3; server half + migration 0148 in B-V2 `CLAUDE.md`):** screenshot report — an
invoice waiting for the customer's approval also sat under Unpaid. (1) **`crm/lib/invoiceStages.ts`** —
`INVOICE_STAGE_TABS` (Proforma · Awaiting customer · **Pending e-invoice** (key `Customer_Approved`, kept for old
`?tab=` links) · Unpaid · **Partially paid** · Paid · E-invoice register), each with its server `stage` and a one-line
hint; `invoiceTabParams(tab)` → `{stage}`; `stageTabLabel(tab, counts)`. `Finance.tsx` `InvoicesPage` sends `stage=`
(never `payment_status` / `customer_approved` any more), prints each tab's count from a second request
(`with_stage_counts=true&limit=1`, same customer / project / branch / month / search filters) and the hint under the
strip — every invoice is in exactly one tab. (2) My Tasks / Dashboard: `TAB_LOOK` `fin_partially_paid` ("Partially
paid — balance due", WalletCards); "Unpaid — record payment" no longer holds partly paid invoices. Billing Tracker
`STAGE_LOOK` `partially_paid` ("Balance due"). (3) **Receipts**: `ReceiptWorkbench` exports PURE `isPartlyPaid`,
`isLikelyMatch` (balance within ₹1 of the payment), `orderByLikelyMatch`; the Map invoices modal and Add received amount
list the likely match FIRST with a green "Likely match" chip, show "Partly paid · ₹x still due" and include invoices
with "no branch on record" under any branch. The second payment advice with no invoice number: save on account → open
it → Map invoices → the likely one is on top. (4) **`ProformaActions.RoundPerDayToggle`** + PURE `roundPerDay(line)`
(twin of the server's `round_per_day`): in Raise Proforma (`Timesheets.PoSelectModal`, one PO, no Qty / Rate edit) a
checkbox under the sub-total — "Round the per-day amount to the rupee: ₹3,870.97 → ₹3,871 × 18 days = ₹69,678";
shown only for a part month on a Monthly / Yearly rate; the sub-total and PO-after figures follow it; the POST carries
`round_per_day: true`.

**24 Oct 2026 (later) — Finance filters on the Dashboard (`pages/dashboard/billingTrackerFilters.test.ts` 3; server
half in B-V2 `CLAUDE.md`):** (1) **Billing Tracker** (`BillingTracker.tsx`): the main row gains a **days-late** select
(Any days late · Not yet due · 1–30 · 31–60 · 61–90 · 90+) and a **More filters (n)** toggle (opens by itself when a
saved filter is on) → a panel: Branch (incl. "No branch on record (N)") · Project (scoped to the chosen customer;
changing the customer clears branch + project) · Employee · Purchase order (incl. "No PO") · Sales owner · Date range
(Invoiced / Due + From / To) · Amount at least ₹ (debounced) · Waiting at this stage (Any · 3+ · 7+ · 15+ · 30+ days) ·
Quick switches (Overdue only · TDS pending from client · Split across POs · No branch on record). Every filter that is
on shows as a removable chip; the red "N overdue" header pill is now a button (Overdue only) with the overdue amount.
Rows show branch, Sales owner, PO number, the split part / "Rest to bill" amount, "TDS ₹x pending", "N d late" and
"N d at this stage" (amber from 7). **`billingTrackerFilters.ts`** (PURE): `TrackerFilters`, `EMPTY_FILTERS`,
`withDefaults` (a session filter saved before today gets the new keys), `trackerQuery`, `moreFilterCount`,
`activeChips`, `FLAG_LABELS`, `LATE_LABELS`. (2) **Finance tab** (`CeoDashboard.tsx`): a Customer → Project scope row
under the header on the Finance tab (`components/ScopeFilterBar.tsx` — the Revenue report's `FilterBar`, moved so both
pages share it; billed / quiet accounts grouped, inactive labelled); the scope is sent only for the Finance tab and the
last options are kept so the pickers do not blink. Verified: tsc green, eslint 0 errors, vitest billingTrackerFilters 3 +
CeoDashboard 4.

**24 Oct 2026 (night) — Raise Proforma shows the server's amount (server half in B-V2 `CLAUDE.md`):** `Timesheets.tsx`
`PoSelectModal`: `liveAmount` is qty × rate only when the GM EDITED Qty / Rate; untouched it is the line's `amount`. A part
month now bills days × per-day (₹2,51,613.00), which the 4-dp qty × monthly rate (0.9677 × ₹2,60,000 = ₹2,51,602) does not
reproduce. The printed sheet needs no change — its Qty column comes from the server's breakdown (billed days when the Leave
column is hidden). tsc green, vitest TimesheetApprovals 18.

**26 Oct 2026 — Returned Proformas on the Dashboard, reopen to correct, Billing Tracker for the Sales Manager / Head
(`crm/pages/dashboard/ReturnedProformasPanel.test.ts` 2; server half in B-V2 `CLAUDE.md`):** (1)
**`crm/pages/dashboard/ReturnedProformasPanel.tsx`** — `GET /api/dashboard/returned-proformas`, mounted in
`CrmDashboard.tsx` right under the work desk for Finance · Sales family · RMG · `timesheet.approve` /
`timesheet.generate_invoice` / `profile.rmg_screening` approvers (the GM); renders nothing on a 403 and a one-line "nothing
returned" strip when empty. Rose header with the count, whose-move chips (`STEP_LOOK`: Check & correct · Being corrected ·
GM to approve · GM to raise again · No timesheet) with server counts, search + customer + work-month filters
(`useSessionState("dash.returnedPi")`), one row per returned Proforma: work month + period + "returned N days ago"
(`agoText`), employee · customer · project, PI no. + amount + part + PO, Finance's reason as a quote with who / when, and
**Reopen to correct** (`DecisionDialog`, exported `REOPEN_SPEC`, optional note → `POST
/api/timesheets/{id}/reopen-for-correction`) on `to_correct` rows when `meta.can_reopen`, plus Open timesheet / Correct &
submit / Raise Proforma again. Live like the desk (60 s while visible + `DESK_CHANGED_EVENT`). (2) **Timesheet page**
(`Timesheets.tsx`): an Approved sheet whose `invoice` is a returned Proforma shows a rose "Finance returned Proforma …"
banner with the reason and the same **Reopen to correct** dialog (Sales family / RMG / `timesheet.reject` / screener; the
server decides). (3) **Billing Tracker** (`BillingTracker.tsx`): **Invoices issued** chip (`stage=invoiced`, every generated
tax invoice, newest first) after All, and **Download CSV** in the header (`authFetch` blob of the same query +
`format=csv` — every filtered row, not one page). `CrmDashboard.showBilling` = Finance · Sales Head · `me.sees_team` (the
Sales Manager), so their Dashboard gets the Finance + Billing Tracker tabs.

**26 Oct 2026 — Correct address can move the invoice to another branch (server half in B-V2 `CLAUDE.md`):**
`InvoiceAddressCard.tsx` — `PartyForm` gains `branch_id` / `branch_name`, `InvoiceParties` gains `branches` /
`po_billing_branch`; PURE `partyFromBranch(b)`. The Correct address dialog opens with **"Bill this invoice to a branch"**
— one chip per customer branch (primary / "on the PO" marked) that fills the buyer AND ship-to with that branch's name,
branch line, address, GSTIN and PAN; an amber note when the picked branch is not the PO's (new invoices on the PO would
still print the old branch — change the PO too). The form gains a **Branch line** field (printed under the name; blank =
none) and `PartyBlock` shows it. tsc green. **Later:** the amber note became a ticked-by-default checkbox **"Also move PO … to <branch>"** (`move_po_to_branch` in the PUT) — new invoices on that PO then print the branch too.

**27 Oct 2026 (later) — ONE "Roles & permissions" tab: Access Templates merged into Roles (`crm/pages/RolesAdmin.test.ts`
2; server half + migration 0149 in B-V2 `CLAUDE.md`):** user decision. `crm/pages/AccessTemplates.tsx` is DELETED; the
Access Control hub (`UsersAdmin.tsx`) is **Users · Roles & permissions · Audit log** (`HubTab` lost `templates`; an old
`?tab=templates` link — read before `usePageTab` normalises it — lands on Roles), and the `access-templates` route renders
`AccessTemplatesRedirect` (replaceState to `users?tab=roles`). **`RolesAdmin.tsx`**: built-in role cards show their own
permissions (People · Tabs · Buttons, or "Product rules" when not configured, "Everything" for Admin / CEO) with **Members**
(`BuiltinMembersModal`, read-only list + Reset password — membership stays Users ▸ Edit roles) and **Permissions**
(`BuiltinPermissionsModal`: info notice while it follows the product rules, "Start from the suggested permissions" from
`suggested_tab_access`, `TabPermissionMatrix` with sub-tabs, "Follow the product's rules for buttons" switch else
`ApprovalGrants`, "Back to the product rules" → `DELETE …/builtin/{name}/permissions`; save → `PUT`). PURE
`samePermissions` drives `dirty`. Registry read from `/api/roles/registry`. **Users tab**: the "Tabs from" column is
**Permissions from** — "Built-in role(s) (…)" or one custom role (`role:ID`); no templates optgroup; rows carry no
`access_template_id`; the Manage dialog says "Tabs come from the permissions of Sales + GM". Edit Roles copy: a person's
permissions are those of every ticked role, added up. CrmApp's no-role screen no longer mentions templates;
`TabPermissionMatrix` / `ApprovalGrants` copy and comments point at `/api/roles/registry`; Start-here links "Roles &
permissions". tsc green, eslint 0 errors.


**28 Oct 2026 — Employee page: no Current CTC; HR's onboarding details shown; the Joined profile shows its
Department / Designation (`crm/lib/employeeFields.test.ts` now 5; server half + migration 0150 in B-V2 `CLAUDE.md`):**
screenshot report. (1) `employeeFields.ts`: `current_ctc` is removed from the Job details card (user request — the
`canSeeCtc` / `locked` skips in `Employees.tsx` are now no-ops); the card gains OPTIONAL `offer_letter_reference`,
`customer_onboarding_date` and `relocation_applicable` (a Yes / No `select` via `YES_NO`, so an explicit "No" shows —
a toggle would hide it; `displayValue` compares `String(v)`). (2) ⚠️ `Profiles.tsx` `OverviewTab`: the departments /
designations masters loaded only while `canEditOnboarding`, so at Joined the read-only selects printed "Select…" although
HR had picked Engineering / Engineer (the values the Employees record showed). They now load whenever
`showOnboardingRecord`.

**28 Oct 2026 (later) — the Candidate application link on TA's position page (UI only; the server gate already admits
TA):** the card lived only on the OPPORTUNITY page's Details tab, which a TA never opens (their Opportunities menu lands
on the position page). `Requirements.tsx` `RequirementDetailPage` now mounts the same `ApplyLinkCard` on its Details tab
under `JdSkillsCard`; a login the server refuses sees nothing (the card hides on any error). Card copy says
"Applied Candidates" (was "Applicants"). tsc green.

**28 Oct 2026 (later still) — the tiles on a CEO drill page are clickable (`CeoInsightPage.test.ts` now 5; server half in
B-V2 `CLAUDE.md`):** `controlTower.Tile` gains `onClick` / `active` / `title` (a `<button>`, ring when active). On
`CeoInsightPage`, a tile follows the server's `go`: `metric` → a link to that drill page (same period / scope); otherwise
it narrows the first table (chips from `go.segments`, PURE `rowHas` / `filterRows(..., where)` for `go.where`, sorts by
`go.sort` largest first), shows a "Showing the rows behind <tile> · N rows · Show all rows" strip and scrolls the table into
view; a second click, a chip or "All" lets go. A tile without `go` shows the whole table.

**28 Oct 2026 (night) — every CEO tab's charts look like the Finance tab's (UI only, no server change;
`billingTrackerDials.test.ts` 2, `CeoDashboard.test.tsx` re-pinned):** user ask — Customer, Sales, People and Billing
Tracker charts "same as Finance". ⚠️ **Nothing is stacked on any CEO tab any more**: every `FilteredBars` is grouped
columns with series ticks AND row ticks (`rowFilter`), no `stacked`, no `stackId` (a `stackId` alone still stacks —
`FilteredBars` passes it through). `FilteredBars` bars use `maxBarSize` (was a fixed `barSize`), so many grouped series
shrink to fit instead of overlapping; with few series nothing changes. **Customer**: the unfolded chart has a **Totals /
By customer** switch — Totals is Finance's own (billed · collected · people cost · margin = billed − cost, from
`monthly[]`), By customer one column per customer; Deployed on customer sites = Total deployed + the first four
customers / locations ticked; Receivables = Outstanding · Overdue (Not yet due off). **Sales**: positions brought in ·
onboarded · internal · external (unknown off). **People**: People cost = Total · Deployed · Bench; placements charts get row
ticks. **Billing Tracker** (`TrackerSummary`) now reads in the Finance order: six `Tile`s (the same clickable tile, ringed
while its stage / switch is on — `SummaryCard` deleted) → **How the work moved, month by month** (`Panel`, groups + "All
work") → three `Speedometer`s from PURE `trackerDials(tiles)`: **Collected** (paid ÷ paid + due + with the customer, goal 70 %),
**Overdue** (overdue ÷ payment due, `invert`, limit 20 %), **Waiting at a stage** (avg days, `invert`, goal 7) → How late the
open money is · Customers (due / with them / paid side by side), each a `Panel` with a state chip.

**29 Oct 2026 — every dashboard graph opens the data behind it (`crm/pages/dashboard/chartClicks.test.ts` 9; server
half in B-V2 `CLAUDE.md`):** a screenshot report said clicking a chart did nothing. The changes:

- **The chart component.** `controlTower.FilteredBars` takes:
  - `barLink(row, series)`, a CRM path to open;
  - `onBarClick(row, series)`, an action in place, checked first;
  - `clickHint`, the line beside the series ticks.

  Behaviour:
  - A bar's own click names its series. The chart's click, which also catches a click in the empty part of a column,
    opens it once.
  - A click that lands between bars takes the first ticked series that has a value (PURE `seriesAt`).
  - Ctrl / ⌘ / Shift / middle-click opens a new tab (`openBarLink`).
  - The cursor is a pointer only when the chart is clickable.
- **Drill-page helpers** (`CeoInsightPage.tsx`):
  - `bucketPeriod(key)` reads "YYYY-MM", "YYYY-Qn" (Indian FY: Q1 = April, Q4 = January of the next year) and "FYyyyy"
    (via `fyAnchorMonth`).
  - `bucketLink(metric, key, extra)` builds the drill link for a bar's bucket.
  - `insightLink` takes `q`. The drill page reads it and opens with the main table already narrowed to rows naming it
    (a "Showing the rows behind …" strip; "Show all rows" clears it). A change of period drops `q`.
- **Drill-page charts** (PURE `drillBarAction`), tried in this order:
  1. Open the row's link.
  2. Zoom the page to the bar's month / quarter / FY.
  3. Pick the status chip with the same name.
  4. Search the table for the label (never for "Others").
- **CEO tabs** (`CeoDashboard.tsx`; `MONEY_METRIC` / `moneyMetric` map a series to its drill page; `rowCid`):
  - **Finance:**
    - Monthly bars → that month's billed / collected / margin page, keeping the customer / project scope.
    - Who we bill → billed for that customer.
    - Cash flow → outstanding (money) or margin (people cost).
    - Ageing → outstanding / overdue.
    - Engagement type → billed.
  - **Customer:**
    - Unfolded → the month's page; a customer column opens it for that customer (id looked up by name).
    - Deployed → deployed at that bucket (+ customer).
    - Billing / receivables → billed / collected / margin / outstanding / overdue for the customer.
    - PO runway → po.
    - People → deployed, or positions with scope open.
  - **Sales:**
    - Trend → positions brought in, or onboarded, for that bucket.
    - Positions by customer → positions (open / stale / filled) or onboarded.
    - Funnel → positions with the stage's scope.
    - Sales owner → positions `q=<owner>`.
    - Stage delays → stages `q=<stage>`.
  - **People:**
    - Month bars → headcount deployed / bench, joiners or exits at that month.
    - Designation → headcount `q=<role>`.
    - Tenure → headcount.
    - Roll-offs → rolloffs.
    - Placements → deployed.
    - HR's desk, which has no drill pages, gets `employees?deployment=…` / `employees` / `project-employees` instead.
- **Billing Tracker** (PURE `trackerBarPatch`): a bar narrows the tracker's own table and scrolls to it.
  - Month bar → work month + stage group (`to_raise` · `with_customer` · `due` · `paid`; "All work" → all).
  - Lateness bar → that late bucket.
  - Customer bar → that customer + group.

  A chosen group shows as its own chip (`GROUP_CHIP`).
- **Other roles:**
  - Hiring control tower (PURE `hiringBarLink`): opportunities · `profiles?f_stage=joined` · `customers/:id` ·
    profiles.
  - Role sections in `CrmDashboard`:
    - Quarter chart → revenue report / joined.
    - Funnels → opportunities.
    - Sourcing pipeline → `requirements/:id` (`?tab=resumes`).
    - Recruiter productivity → reports.
    - PO consumption → `pos/:id`.
    - TA scorecard → profiles.
  - Hiring Manager stage chart → profiles.
- **Not wired yet:** the Revenue report and Financial Reports charts, and the Interview-platform HR dashboard's weekly
  chart.

**2 Nov 2026 — Record Payment links to Received Amount (optional); Reverse a payment; "collected" in the invoice's
month (`crm/components/invoice/PaymentLink.test.ts` 3; server half in B-V2 `CLAUDE.md`):**
- **`crm/components/invoice/PaymentLink.tsx`:**
  - `usePaymentOptions(invoiceId)` reads `GET /api/invoices/{id}/payment-options`.
  - `ReceivedAmountChoice` is the optional section of the Record Payment dialog. It has three cards: **Don't link**
    (default, as before) · **From a received amount** (radio list of the customer's receipts still on account —
    date, amount, mode / reference / branch, what is on account) · **Add to Received Amount** (also saves it in the
    register, mapped to this invoice).
  - PURE `paymentCap(balance, receipt)` and `linkPayload(kind, receiptId)`.
  - `ReversePaymentDialog` is a rose `DecisionDialog`: reason ≥ 10 with picks; for a receipt-based payment, an
    optional "Also remove received amount #N" box with an Open link. It posts
    `/api/invoices/{id}/payments/{pid}/reverse`.
- **`Finance.tsx`:**
  - `RecordPaymentModal`: picking a receipt fills and locks the date / mode / reference and sets the amount to
    `paymentCap`; the amount may not exceed it. Modes add NEFT · RTGS · IMPS · Wire · Other. The POST merges
    `linkPayload`, and the toast is the server's message.
  - Invoice ▸ Payment History gains **Received amount** (#N → `received-amounts?receipt=N`, else "Not linked") and a
    **Reverse** button for `canWrite` (Finance; Admin / CEO pass).
- The Revenue report's footnote says Collected is counted in the invoice's month (money on account in the month it
  arrived).

**3 Nov 2026 — Karnex Careers: the public page + the CRM careers link (`scripts/tests/careers_logic.test.mjs` 6,
`crm/lib/careersLink.test.ts` 2, `TaDecision.test.ts` +2; server half + migration 0151 in B-V2 `CLAUDE.md`):**
the approved mock-up, built for real. (1) **`frontend/careers.html` + `js/careers.js` + `js/careers_logic.js`** (vanilla,
no build; served at `/careers` by the backend, and by a Vercel rewrite `/careers → /careers.html` in
`scripts/vercel-build.mjs`): white header (K mark · karnex | Careers · "View all openings (N)"), navy hero with the live
"We're hiring · N open positions · M openings" pill, a search card with **Job openings by position** (the positions in the
chosen location, each "city · exp · mode" + openings; picking one opens it) and **Job openings by location** (All + each
city with its count) dropdowns (Esc / outside click close, ↑ ↓ move), a keyword box (title · code · location · skills ·
summary, every word must match) and **Popular** chips (the most-asked skills, must-haves weigh double); filter chips +
Clear all; card grid (code · posted · title · location / exp / mode · summary · 4 skills + "+N more" · openings ·
Details / Apply); "Didn't find your role?" → a general application (Talent Pool). **Position view** (`?job=<id>`): navy
title card, **About the role = the RMG JD** drawn by PURE `jdBlocks` (short lines ending ":" are headings, `- * • 1.`
lines are bullets), Skills we need (★ must-have), share (Copy link · LinkedIn · WhatsApp — the link keeps `?src=`), and
the apply form (name · email · mobile · experience · notice · current location · expected CTC · résumé drop zone ·
consent, required and unticked) checked by PURE `applyProblems` (the server's rules) before the POST; then "Application
received". `?src=linkedin|naukri|whatsapp|indeed` is kept from the posted link and sent with the application; `?loc=` /
`?q=` stay in the address (replaceState); opening a position pushes history, Back returns. A JobPosting JSON-LD is added on
the position view (hiring organisation Karnex). The page re-reads `/api/public/careers` every 5 min while visible and on
return to the tab, so it follows Orbit. ⚠️ Every node is built with `el()` / `textContent` — never put server text in
`innerHTML`; `el()` skips `false` / `""` / `0` children (the `cond && el(...)` idiom). `robots.txt` allows `/careers`,
`/careers.html`, `/js/careers.js`, `/api/public/careers`; `sitemap.xml` lists `/careers`. (2) **CRM**:
`crm/components/CareersLinkModal.tsx` — `CareersLinkButton` (glass "Careers link" in the Opportunities header for
TA / RMG / Sales / Sales Head / a screener, and on TA's position list header) → `CareersLinkModal` (`GET
/api/careers/overview`): channel pills (LinkedIn · Naukri · WhatsApp · Indeed · Anywhere → PURE `lib/careersLink.channelUrl` adds
`?src=`), the link with Copy / Open page, an office-network warning (`base_reach` private), the ready-to-paste post
(`channelPost` swaps in the channel's link) with Copy post, and **On the page now** — every live position with its
applications count and, for RMG / GM / Sales Head (`can_edit`), a switch (`PUT /api/careers/positions/{id}`).
(3) **Applied Candidates**: a self-applied candidate's opening state is `interested` with `via`, so the row offers no
Opening email and no Interested / Not interested — Technical Screening · Hold · Reject · Self Withdraw as usual
(`taDecisionsFor` unchanged); the chip reads **"Applied on the careers page · LinkedIn — interested"** / "Applied via
the application link — interested" (PURE `TaDecision.openingMailText`). Candidate Profiles' Source filter gains
"Careers page". **Later the same day:** "Open page" in `CareersLinkModal` opens `${window.location.origin}/careers` (the
server this dashboard runs on — localhost while testing) instead of the public link, with a note when the copied link's
host differs ("opens only once that site runs this version"); Copy link / Copy post still use the public URL.
Then the copied `http://localhost:2020` link failed (the app serves HTTPS locally); the server now gives the link the
dashboard's own origin while no PUBLIC address is set (B-V2 notes) — no client change.
Then (user ask) the job cards no longer print the JD summary line — title, facts, skills and openings only; the full RMG
JD stays on the position view (`careers.js` `card`; the keyword search still reads the summary).
Then (user ask, screenshots) the apply form: choosing **Serving notice** shows an amber **Last working day** date field
(`#lwdField`, `syncLwd` sets `required` + min / max = today − 30 / + 180 days; PURE `isServingNotice` / `lwdProblem` in
`careers_logic.js`, the server's rule), plus **Preferred location** (both forms) and **Current CTC** beside Expected CTC
(sent as "N LPA"). The header's "K + karnex" mark is replaced by the KARNEX wordmark of `assets/karnex-logo.svg` (inline,
`textLength` pins its width whatever the fallback font; a light copy in the footer). `careers.js?v=2`, and the logic import
carries `?v=2` too. Logic test now 7.

**4 Nov 2026 — nine asks in one round (`crm/nov4.test.ts` 4; careers logic test 8; server half + migration 0152 in B-V2
`CLAUDE.md`):** (1) **Careers locations**: positions carry the server's clean `cities`; `careers_logic.inLocation`
matches any of them case-insensitively; `careers.js?v=3` and the logic import `?v=3`. (3) **Release / extension**:
`crm/components/ReleasePlanPanel.tsx` on the project-employee page above the tabs — planned release date, days-left chip
(sky / amber ≤ 30 / rose ≤ 5), "Extended N×", who recorded it, which reminders are still to go out, the monthly amount
that stops billing; **Release date** (amber) · **Extension** (emerald) · **Remove** for Sales Manager / Sales Head / RMG /
GM (`RELEASE_ROLES`), each a dialog-kit pop-up with quick dates (end of this / next month, 30 / 60 / 90 days; +1 / 3 / 6
months / 1 year for an extension), "when did the customer tell you", note picks and what happens; history list. PURE
`isoPlus`, `monthEnd`, `remindersLeft`, `releaseDateProblem`; `ProjectEmployeeDetail.monthlyRateOf`. (4) **Internal /
External**: Upload Resume form gains "Internal or external?" chips (defaults from the email: karnex.in = internal; sent
as `candidate_type` only when TA chose); Applied Candidates prints a teal **Internal** chip by the name; the profile page
shows `CandidateTypeControl` (type + why, and a select Auto / Internal / External for TA · RMG · Sales · Sales Head · HR
→ `PUT …/candidate-type`). (5–7) **Finance tab** (`pages/dashboard/FinanceForecastPanels.tsx`): `PredictedRevenuePanel`
(Monthly · Quarterly · Yearly; five stats, bars predicted · billed so far · lost to releases · customers · projects, the
bucket table with customers / projects / people / releasing, planned releases list), `NetRevenuePanel` (billed ·
expenses · net revenue · net profit, monthly bars, biggest categories) and `TdsCollectionPanel` (deducted · received ·
pending · oldest, monthly bars → the TDS register), placed after the dials; "How the year unfolded" adds the months to
come with **Predicted**, plus Expenses / Net revenue series (off by default). New page **Expenses** (`crm/pages/Expenses.tsx`,
route `expenses`, sidebar for Finance + Admin / CEO): rose header with FY total / shown / GST / biggest category, category
+ date filters, FY month bars and category bars (a bar filters the list), the table (date · category · for · amount ·
GST · bill · recorded by, edit / delete), and the add / edit dialog (date picks, category with suggestions, amount before
GST + GST, paid via, reference, bill upload ≤ 15 MB). PURE `expenseProblem`. (8) **RMG screening reason**: `ClosedNoteBox`
heads a `RMG_Screening` note "Rejected at Technical Screening". (9) **Reopen & resume**: Opportunities' outcome
button reads "Reopen & resume" on a closed / rejected deal; the close confirmation says how to resume.

**4 Nov 2026 (later) — received beside billed, Predicted every month, bank / TDS + filters on the Billed page, release
date on the Project page and the PE list (`crm/components/ReleasePlanPanel.test.ts` 2; server half in B-V2
`CLAUDE.md`):** (1) **CEO Finance tab** "How the year unfolded": the green bar is **Received (excl. GST)**
(`received_ex`, never above Billed); "Collected with GST" stays as a series, off by default. (2) **Drill pages**
(`CeoInsightPage.tsx`): the server's new tiles / chart / columns render with no code change; a Finance metric shows the
**`ScopeFilterBar`** (customer → branch → project) in the header from `filters.options` (last options kept so the
pickers never blink); the "One customer only · clear" chip shows only when no options came. Predicted bars now show on
past months too (server). (3) **`ReleasePlanPanel.tsx`** exports `ReleaseDialog`, `ReleaseCell` (date + days-left chip;
Release date / Change · Extend · Remove for `RELEASE_ROLES`; clicks never reach the row), `TeamReleaseDialog` (one
date for several people: Release / Extension switch, quick dates, a checklist of the live team — PURE `teamPickBlock`
greys out who the date does not fit — informed-on, note, `POST /api/projects/{id}/release`) and PURE `daysUntil`.
**Project ▸ Team** (`Projects.tsx`): a "Planned release" column and a **Team release date** button beside Assign
employee (with "N of M have a planned release date"); **Project Employees** list: the same column. `TeamMember` /
`PeRow` carry `release_date` (already on the server rows).

**5 Nov 2026 — month bars, release on the band, team workload, careers channels, Karnex JD (server half in B-V2
`CLAUDE.md`; `chartClicks.test.ts` +1 / re-pinned, `ReleasePlanPanel.test.ts` +1, new `PositionTeamWorkload.test.ts` 3,
`TaDecision.test.ts` re-pinned).** ⚠️ Shell was down — tsc / vitest not run for this round.
(1) **Drill pages** (`CeoInsightPage.tsx`): `drillBarAction(row, segments, current, {series, rows})` returns
`{kind: "month", month, where, segment}` for a YYYY-MM bar when the main table's rows carry the server's `month_key`:
the table narrows IN PLACE to that month (and to the bar's series field — e.g. Received → rows with `received_ex` — or its
chip). A month label is never text-searched any more (that was "Sep 26" → "Nothing here"). `TableFocus.month`,
`filterRows(..., month)`; the strip reads "Showing the rows behind Sep 26 · Received". `ChartPanel` passes the series key.
(2) **Project page**: the release buttons moved onto the green band (`PageHeader actions`) — **Release date / Change
release date** (orange) and **Extension** (green; disabled until a release date exists) for Sales Manager · Sales Head ·
RMG · GM, both open `TeamReleaseDialog` (new `initialMode`; title follows the mode); a band stat "next release · N of M"
(`ReleasePlanPanel.releaseSummary`, PURE). The Team tab keeps the per-person Planned release column; its button is gone.
(3) **Assign TAs / Hiring Manager** (`PositionTeamPanel.TaPicker`): every choice shows a load dot (green / amber / red,
`LEVEL_LOOK`) and "N active positions · M live candidates" (`workloadLine`); hovering (or focusing) a name opens
`WorkloadCard` — a portalled fixed card with active positions · open heads · live candidates, last activity (`agoShort`)
and the 5 most recent opportunities; the server's suggested person carries a "Suggested" badge and a purple strip
"Suggested: X — lightest load · Pick X" (`suggestedPick`), saying it is not required. Used by the Assign dialog and the
RMG approval step. ⚠️ Tailwind `violet` is navy here — the new colours use `purple`.
(4) **Careers channel**: the Applied Candidates chip reads "Applied via LinkedIn — interested", the row's stored
`application_details.source_channel` first (`OpeningMailChip channel`, `TaDecision.careersChannel` — the old "Careers page"
= "Karnex careers page"). `CareersLinkModal`: the fifth pill is "Karnex careers page" (the plain link), and a **Where
applications come from** panel (`ChannelStats`, `bestChannel`) shows per channel applications · last 30 days · moved on ·
joined · % with a "Most helpful so far" chip.
(5) **Karnex JD**: `JdSkillsModal` gains a green "Create the Karnex JD from the customer's JD" bar with **Build Karnex JD**
(`GET …/karnex-jd/draft`); text already in the box is replaced only after "Replace / Keep mine". `JdSkillsCard` shows
**PDF** / **Word** download chips beside the RMG JD (authFetch blob of `…/rmg-jd.pdf|docx`, named "Karnex JD - <title>").

**5 Nov 2026 (later) — "What happened" on the Integrity row; self-applied candidates in TA's default list (server half
in B-V2 `CLAUDE.md`).** ⚠️ Shell down — tsc / vitest NOT run. (1) **`components/interview-diagnosis/
InterviewDiagnosisPanel.tsx`** (`InterviewDiagnosis` type, PURE `factsText`) renders the server's `diagnosis` at the top of
the open Integrity row (`IntegrityLogs.RowDetail`): toned card with the headline, the explanation lines, **What to do**,
flag chips ("Opened BEFORE the scheduled time" …), the journey stepper (scheduled → link opened → device check →
verified → signed in → first question → answers → ended → report → recording; done / missing / bad, `fmtDateTime12`
times) and collapsible **Technical details** with "Copy for a ticket". `IntegrityRow` gains `not_attempted` / `voided`;
the AI L1 fact reads "Not attempted — nothing was scored" instead of "0% · Failed". (2) **Applied Candidates**
(`Requirements.tsx` `ResumesTab`): when "Applied by" is the login's own name (the TA default) the request adds
`with_public=1`, so careers-page / apply-link candidates (whom no TA applied) are listed; the option reads
"<name> (me) + self-applied".

**6 Nov 2026 — careers CTC in lakhs + the Careers Applications tab (`crm/pages/CareersApplications.test.ts` 2,
`scripts/tests/careers_logic.test.mjs` +1; server half + migration 0153 in B-V2 `CLAUDE.md`):** (1) **Careers form**
(`careers.html`, `careers.js?v=4`, logic import `?v=4`): the Current / Expected CTC boxes are `type="text"
inputmode="decimal"` with "e.g. 10 L or 10,00,000" and a hint that says what was understood as the candidate types
("= ₹10 lakh a year", red "Type it in lakhs…" when unreadable; `data-ctc` / `data-ctc-hint`). PURE `ctcLakhs` (mirror of
the server: 10,000+ = rupees, 1,000–9,999 unreadable, Cr ×100), `ctcText` ("10.25 LPA"), `ctcHint`; `applyProblems`
refuses an unreadable CTC; submit sends `ctcText(lakhs)` or nothing. `UploadResumeModal.ctcToRupees` follows the same
lakh-box rule. (2) **`crm/pages/CareersApplications.tsx`** (route `careers-applications`, lazyRetry; sidebar "Careers
Applications" (Inbox) for Admin · TA · RMG by role, or the requirements grant, or `canApprove("profile.rmg_screening")` —
a GM): teal `PageHeader` (all · today · 7 / 30 days · over budget; Careers link + Refresh), chip rows Came through
(Careers page · Application link · Sent a resume) · Channel · Stage now with server counts, search + customer → position
+ date range, Clear all; one card per applicant — avatar, route + channel chips, applied time, email / phone /
LinkedIn, facts (exp · notice / LWD · CTC current → expected in lakhs · Over budget · locations · skills), the position
card (title · REQ / OPP · customer → `requirements/{id}`, or "No position — in the Talent Pool"), `CandidateStatusBadge`,
ATS, TA owner, and Open in Applied Candidates (`path`) · Resume (`fileViewHref`) · Profile · Other matching positions.
A TA ticks Sourcing rows and sends them for Technical Screening (`POST /api/candidate-profiles/send-for-screening`).
Filters + page in `useSessionState("careers.apps.*")`. PURE `appsQuery`, `activeFilterCount`, `canSendForScreening`.

**6 Nov 2026 (later) — the CEO money words on the Finance and Customer tabs (`crm/pages/dashboard/moneySeries.test.ts`
3, `CeoDashboard.test.tsx` re-pinned; server half in B-V2 `CLAUDE.md`):** **`crm/pages/dashboard/moneySeries.ts`** (PURE)
— `MONEY_SERIES` (Revenue (Ex. Tax) · Revenue (Inc Tax) · Receivable Bank · Receivable TDS · Received Bank · Received
TDS · Due Bank · Due TDS · Total Due · Predicted revenue (project count); ten explicit hex colours — the palette has
eight), `MONEY_PRESETS` (Overview · Revenue · Receivable · Received · Due · All), `presetSeries(preset, withPredicted)`
(every series listed, the preset decides which start ticked), `moneyRows` (falls back to billed / collected for an
older server), `moneyDrill` (received → collected, due → outstanding, else billed), `moneyTooltipNote` ("12 projects ·
40 people" on a Predicted bar). `controlTower.FilteredBars` gains `tooltipNote(row, series)`. **Finance tab**: the
work-month chart is those series with a **Show** segmented control (`key` remounts the ticks); People cost left the
chart (Gross margin dial). Tiles: **Revenue (Ex. Tax)** (sub "Inc Tax ₹x"; with `headline.comparison_partial` the delta
becomes "no like-for-like comparison yet", and YoY hides at the FY zoom), **Received (Bank + TDS)** (% of Inc Tax, Bank ·
TDS), **Total Due** (Bank · TDS; "all open to date ₹x" foot), Gross margin warns "N heads without a CTC". Collection
rate dial = received ÷ Inc Tax. **Customer tab**: Totals view uses the Overview preset (+ People cost / Margin off);
tiles Revenue (Ex. Tax) / Received Bank. Revenue report's billed tile follows the same comparison flags.

**7 Nov 2026 — "How the year unfolded" redesigned; the Billed page carries the dashboard's ticks
(`moneySeries.test.ts` +2, `CeoInsightPage.test.ts` +1, `CeoDashboard.test.tsx` re-pinned; server half in B-V2
`CLAUDE.md`):** (1) **`crm/pages/dashboard/MoneyStoryChart.tsx`** — ONE chart for the Finance tab and the Billed page:
gradient header (title · Show presets · "Your pick" when custom · Columns / Trend · `headerExtra` — the Finance tab
puts `GlassToggle` "Counted by" there) with four period figures (Revenue, Received ring, Total Due, Predicted); series
chips grouped Revenue · Receivable · Received · Due · Forecast, each with its period total (`moneyTotals`), hover one
to fade the rest; a recharts `ComposedChart` — gradient columns (or areas in Trend), **Predicted as a dashed fuchsia
line over a soft area** (so it never dwarfs the actual columns), future months shaded "Forecast" and nulled for actual
series, a "Today" line, the focused month as a highlighted band + pill tick; a **month spotlight** beside it that
follows the mouse (collection ring, bank / TDS received-vs-due bars, Total Due, predicted with projects / people,
an "Open the invoices of …" button); a month strip (mini bars; click to hide / show, All · Actuals only · None).
Ticks + view survive Back (`storageKey`, sessionStorage). Clicking a month calls `onOpen(row, series|null, ticked, e)`.
⚠️ Colours are explicit hex in `MONEY_SERIES` (+ `group`, `short`); `MONEY_GROUPS`, PURE `presetKeys`, `presetOf`,
`parseSeriesParam`, `seriesParam`, `asMoneyKey`, `moneyTotals`, `shareOf`. (2) **Finance tab**: the work-month view is
the new chart; a month click opens **`insights/billed`** with the dashboard's period + `fmonth` (the month) · `series`
(the ticks, CSV) · `bar` (the bar clicked) — `insightLink` takes them, `router.CRM_FILTER_KEYS` += `fmonth`, `series`,
`bar`. The cash view keeps `FilteredBars`. (3) **Billed page** (`CeoInsightPage.tsx`): reads those params; a chart with
`kind: "money"` renders `MoneyStoryChart` with the dashboard's ticks (`onTickedChange` keeps `series` in the address),
the month highlighted and the table opened on that month's invoices narrowed to the bar's field (PURE exported
`moneyMonthFocus`; predicted names no field); clicking another month re-narrows in place and the address follows
(`fmonth` / `bar`). When the payload carries `money`, **`BilledMoneyBoard.tsx`** replaces the tile grid: Revenue →
Receivable (bank / TDS share bar) → Received (progress per side) → Due (Total Due big), plus "N fully paid" and
"Overdue" chips — every figure opens its rows like the tile it replaces. Tables: **column chooser** (`ColumnChooser`,
server `hidden` columns start off, remembered in `localStorage["crm.insight.cols.<metric>.<table>"]`, a clicked
figure's column always shows; CSV = shown columns); money-word cells carry their series colour.

**8 Nov 2026 — every CEO tab opens with the Finance tab's story chart (`CeoDashboard.test.tsx` re-pinned; UI only, no
server change):** CEO ask — "same design as the Finance tab on Customer, Sales, People and the Billing Tracker".
**`crm/pages/dashboard/StoryChart.tsx`** is the generic twin of `MoneyStoryChart`: the caller gives `series`
(`{key, label, color, group, hint, line?, agg?: sum | last | max}` — a `line` series is a dashed line over a soft area;
`agg` makes a stock (headcount, deployed) chip show the latest bucket, a flow the sum), `groups`, `presets`, four header
`stats` (optional `ring`), `format`, `rowLabel`, `stripKeys`, `ring(row)`, `spotlightSub` / `spotlightExtra` (`SpotLine`)
and `onOpen(row, series|null, ticked, e)`. `STORY_THEMES` = one gradient per tab (finance · customer sky→teal · sales
violet→pink · people amber→orange · billing rose→pink); `STORY_PALETTE` / `paletteColor` for series named by the data
("Others" slate). PURE `storyTotals`, `storyPresetOf`. Ticks + view in sessionStorage (`crm.ceo.customer.<view>`,
`crm.ceo.deployed.<group>`, `crm.ceo.sales.trend`, `crm.ceo.people.trend`, `crm.ceo.billing.months`). Mounted:
**Customer** — "How the year unfolded" (Totals = the money words + People cost + Margin, presets Overview · Revenue ·
Received · Due · Profit · All; By customer = one column per customer, Top 3 · Top 5 · All; `GlassToggle` in the header)
and "Deployed on customer sites" (Total deployed as a line + customers / locations, By customer / By location ×
Monthly / Quarterly / Yearly in the header); **Sales** — positions brought in vs onboarded / internal / external /
unknown (Overview · Internal vs external · All, zoom in the header, internal-share ring); **People** — Headcount (line) ·
Deployed · Bench · Joiners · Exits (Deployment · Joiners & exits · All, utilisation ring, people / bench cost in the
spotlight; HR's desk gets the same chart with Employees links); **Billing Tracker** — "How the work moved" (one series
per stage group + All work as a line; Open work · Every stage · Paid vs all; a column narrows the tracker table as
before). Every column opens exactly what its old bar opened (`openLink` skips a bucket the server could not read).
`MoneyStoryChart` now exports `HeadStat` / `Ring` (with label / sub colours) and `GlassToggle` takes `ink`. Tests: the
chips are buttons (`aria-pressed`), the buckets a strip of buttons in a group named Months / Quarters / Years.

**8 Nov 2026 (later) — "Cash received month" in the same design (UI only):** screenshot report — the Counted by ▸
Cash received month view of "How the year unfolded" was still the old `Panel` + `FilteredBars`. It is now a
`StoryChart` (theme finance, `storageKey` `crm.ceo.cash`): `CASH_SERIES` Mapped to invoices (emerald) · Still on account
(amber) · Cash received (cyan dashed line) · Billed (work month, for comparison), `CASH_GROUPS` Cash in · Compare,
`CASH_PRESETS` Overview · Mapping · Cash vs billed · All; header stats Cash received · Mapped (% ring of cash) · Still on
account · Billed; the spotlight ring = mapped ÷ cash in; an amber footer while money is on account. The same
`GlassToggle` "Counted by" sits in the header of both views. Clicks open what they did before (Collected, or Billed for
the billed series). Rows now carry `billed` = `revenue_ex`.

**8 Nov 2026 (later still) — DSO tile wording (UI only):** the Finance tab's DSO tile said "paid N days after due on
average", but the server's `collections.avg_days_to_pay` is measured from the INVOICE date to the payment date
(amount-weighted, `revenue_report._collections`). The sub-line now reads "paid N days after the invoice date on average".

**8 Nov 2026 (latest) — PO cover tile names its basis (server half in B-V2 `CLAUDE.md`):** the Finance tab's PO cover tile
gains a foot "team bills ₹x / month" (`pipeline.cover_basis === "team"`, `monthly_burn`) or "at ₹x / month billed"
(fallback); the Revenue report's Coming up panel adds "Team deployed today bills" and labels the cover accordingly
(`RevenueReportData.pipeline` gains optional `monthly_burn` / `cover_basis`). Gross margin needs no client change — the
server now stops people cost at today.

**8 Nov 2026 (last) — gross margin hidden until people cost is tracked (server half in B-V2 `CLAUDE.md`):** user:
"for now Gross margin — we do not track expense". The Finance / Customer payloads and the Revenue report carry
`track_people_cost` (absent = shown, so an older server changes nothing). While it is **false** (the default):
**Finance tab** — the Gross margin tile becomes **Ready to bill** (`pipeline.approved_uninvoiced`, → `timesheets?tab=all`),
the Gross margin dial becomes **Overdue share** (overdue ÷ all open to date, `invert`, limit 20 %), the cash-flow panel
drops People cost / Net / "Covers cost" (On agreed terms + Days paid late instead), `NetRevenuePanel showCost={false}`
drops net profit. **Customer tab** — no People cost / Margin series or Profit preset (`CUSTOMER_*_NO_COST`), the 4th
header stat is Overdue, "Blended margin" becomes **Overdue share**, no cost / margin bars and no People cost / Margin
columns in customer → project → person (`EmployeeRows` / `ProjectRows` take `showCost`). **Revenue report** — Gross
margin tile → Ready to bill, "Gross margin by customer" panel hidden (Forecast goes full width), cost / margin out of the
cash flow, project and employee charts and tables, no loss-making chip. Settings ▸ Organisation ▸ Billing ▸ **"Show
people cost & gross margin"** turns it all back on.

**12 Nov 2026 — one candidate name everywhere (server half in B-V2 `CLAUDE.md`):** reported — a name TA corrected with
Edit applicant never reached the Candidates master. The server now renames the master and every position's row
(`services/candidate_names`). UI: `UploadResumeModal.EditApplicantModal` prints under Candidate name "Changing the name,
email or phone here updates the candidate everywhere — Candidates, the profile and every other position they are in";
Upload resume toasts the server's message when it says "already in Candidates as “X” — use Edit applicant…" (an upload for a
known candidate keeps the name on record). The Candidates page edit and bulk-ZIP Verify already PUT `/api/candidates/{id}`,
which now syncs the rows too. tsc green.

**12 Nov 2026 (later) — "How the year unfolded" stops faking figures from an older backend (`moneySeries.test.ts`
now 6; no server change):** screenshot — Revenue (Inc Tax) equal to Ex. Tax in every month, Receivable / TDS / Due all
₹0, Received Bank above revenue, "0 invoices" / "0 projects" in the tooltip. That is the client fallback: the backend
answering the page was older than 6 Nov 2026 (no `revenue_inc`, `total_due`, `invoices`, `predicted_projects` on the
month rows), and `moneyRows` copied billed into BOTH revenue words and collected (cash with GST) into Received Bank.
The current server sends every key (re-checked against a seeded book: Inc Tax 1.18 × Ex. Tax, TDS expected at 10 %,
Due = receivable − received). Now PURE `moneySplitMissing(rows)` + `FALLBACK_MONEY_KEYS` (revenue_ex · received_bank ·
predicted): `moneyRows` no longer copies Ex. Tax into Inc Tax, and `MoneyStoryChart` on such rows shows only those three
series, the header reads "Collected (with GST)" / "Inc Tax not sent — update the server" / Total Due "—", and an amber
notice says to deploy the backend and reload. Fix for the numbers themselves = deploy the current backend.

**13 Nov 2026 — anti-cheating checks per template + the Integrity lobby, silent watch and Terminate
(`scripts/tests/proctoring_logic.test.mjs` 7, `components/interview-template/ProctoringSettings.test.ts` 2; server
half in B-V2 `CLAUDE.md`; `app.js?v=54`):** all 7 decisions taken with the recommendations — random gesture prompts
(not hands-on-camera all interview), "Required" blocks / "Recommended" records before the interview and nothing ends
it during, headphones wired or Bluetooth, room scan included as a switch, the candidate is ALWAYS told when watched,
per template, TURN set up by ops (B-V2 `docs/TURN_SETUP.md`).
**Candidate runtime.** `js/proctoring_logic.js` (PURE): `normalizeProctoring`; headphones — `goertzelPower`,
`dbAbove`, `headphonePlan` (2–4 beeps at 1250–2750 Hz), `headphoneVerdict` (wrong count → `wrong_count`; the raw
microphone hearing a tone ≥ `SPEAKER_LEAK_DB`=10 dB above the room → `speaker_leak`), `outputLabelHint` (device names,
a hint only); lighting — `meanLuma`, `lightingVerdict` (`LIGHT`: face < 55 dark; background ≥ 45 brighter and face
< 100 backlit), `LightMonitor` (bad 8 s → one `low_light`, 60 s cooldown); hands — `extendedFingers` / `fingerCount` /
`isOpenPalm` / `isThumbsUp` (wrist-distance rule, rotation-proof), `GESTURES`, `PALMS`, `randomGesture`,
`gestureMatches`, `GestureHold` (held 0.8 s), `gestureFailReason`, `pickPromptTurns` (never question 1); gaze —
`CALIBRATION_DOTS` (centre + 4 corners), `calibrate` (the candidate's own range × 1.35, clamped); reading —
`ReadingDetector` (≥ 3 quick return sweeps against the drift within 12 s → one `reading_pattern`, 30 s cooldown). ⚠️
Sentinels are `null`, never 0 — `now = 0` is a real time in the tests. `js/mediapipe_loader.js` is the ONE vision
loader (bundle + fileset once; `modelBytes(urls)`) — `face_detection.js` now uses it. `js/hand_monitor.js` — Hand
Landmarker (2 hands, VIDEO, GPU→CPU), self-hosted `vendor/mediapipe/hand_landmarker.task` (README has the hash),
loaded only when a gesture is asked. `face_detection.js`: `setMonitorOptions({lighting, reading})`,
`setGazeCalibration(cal)` (the look-away rule starts from the calibrated base + thresholds), `measureLight(video,
face)`, `detectFacesOnce(video)` (the lighting check and the calibration, outside the interview), lighting + reading
ride on the 400 ms scans (`_softNotice` for light); `camera_monitor_logic.faceMetrics` adds `box`.
**`js/proctoring_checks.js`** — `setProctoringConfig` (from the lookup's `schedule.proctoring`),
`runProctoringChecks({onStage})` after the Device Check (one overlay, step chips, Back / Try again / Continue;
Headphones: Play test → "How many beeps did you hear?" 1–5; Lighting: live preview + meter, passes after 2 s good;
Gesture: both palms, then a random gesture, 20 s each; Eye calibration: full-screen dot; never a dead end — two
failed calibrations or no model → "Continue anyway"), `reportCheck` → `/candidate/invite/{token}/device-check`,
`runRoomScan` (after sign-in, BEFORE question 1 — `app.js` starts the feed + recorder first so it is recorded; the
clock has not started; 12–40 s), `runHeadphoneTest({blocking})` (mid-interview), `getChecksCameraStream` /
`releaseChecksCamera` (released at sign-in — two webcam holders freeze one on Windows), `restoreGazeCalibration`.
`.kxpc` theme (light / `html.kx-dark`), `:where(.kxpc)` reset of the global button rules, `.kxpc [hidden]` forced.
**`js/interview_proctoring.js`** — `startInterviewProctoring({getVideo, report, isPaused, isTyped,
totalQuestions})`, `onQuestionShownForProctoring` (called by `candidate.js` per question; a prompt card 4–9 s into a
planned spoken question, 10 s, `gesture_prompt_ok/missed`; a paused / typed turn defers it), `devicechange` watch
(headset gone → `headphones_disconnected` + `runHeadphoneTest`, blocking when "require"; else
`audio_device_changed`), `stopInterviewProctoring` (submit + logout). `interview_security.js`: the new types are
SILENT (no strike modal) and `endByRecruiter(message)`. `candidate.js`: `code: "recruiter_terminated"` from /next or
/answer → `endByRecruiter`. **`live_join.js`**: `startLobbyWatch(token, getStage, hooks)` (POST presence;
`pokeLiveJoin()` reports a new stage now), `startLiveJoinWatch` switches transport when already running (lobby →
interview), silent WATCH (`_answerWatch`: the offer's three recvonly m-lines get clones of camera · screen · mic,
`sendonly`; ended by `watch_ids`), the red **"<name> from Karnex is watching"** badge (`#kxWatchBadge`), a lobby
call opens its own camera / mic, `hooks.onTerminated`. `app.js`: lobby from STEP-1 (`setLobbyStage` at welcome ·
rules · device check · checks · verify · waiting · signed in · room scan), `runProctoringChecks` after the Device
Check, room scan before the first question, monitors after STEP-5. Rules page: `#rulesProctorRule` lists the checks
(`interview_rules._applyProctoringRule`). Rendered in headless Chromium with a fake camera / mic: headphone test,
lighting, room scan, headphone card, light + dark, no page errors.
**Dashboard.** `components/interview-template/ProctoringSettings.tsx` (PURE `proctoringFromWeights` /
`proctoringToWeights` / `proctoringCount` / `proctoringSetupMinutes`, Off · Recommended · Required pickers, switches,
prompts 1–5, "Use recommended" / "Turn all off") under Two-way conversation in `TemplateForm` (`weights.proctoring`).
`LiveJoinPanel.tsx`: lobby state strip ("In the lobby · On the device check", a call guides without pausing —
PURE `isInLobby`), **Watch live (real time)** (recvonly camera · screen · audio, side by side; max 2 watchers; the
candidate is told), **Terminate** (`DecisionDialog`, PURE `terminateSpec`, `TERMINATE_PICKS`), amber "No TURN relay"
note. `IntegrityLogs.tsx`: every unfinished row is joinable (PURE `isOpenInterview`), "In lobby · <stage>" chip
(pulsing when online), "N watching" chip, families gesture · audio · light · reading, `?live=<token>` (the bell)
expands the row with the panel open, auto-refresh every 20 s while anything is live or in the lobby.
`components/candidate-report/ProctoringSummary.tsx` on the report (pre-checks, gesture prompts, reading, headphones,
light, room scan, flags, recruiter watch / Terminate; PURE `proctoringVerdict`). tsc green, eslint clean on the new
files, vitest 2/2, `vite build` green.

**18 Nov 2026 — Send Response / Skip Question always on screen (`app.js?v=55`; CSS only, `index.html`; no server
change):** screenshot report — for some candidates the spoken-question screen showed the question, the AI stage and a
big full-width camera, and NO Send / Skip buttons. ⚠️ Cause: interview mode locks the page (`body.interview-mode .main`
= 100vh, `overflow: hidden`). (1) `@media (max-width: 1200px)` dropped `.qc-grid` to ONE column, so in any window
761–1200 px wide (a 1366 px laptop at 125 % zoom ≈ 1093 px, or a window that is not maximised) `.qc-right` — camera,
status, Skip / Send — went below the question + stage, past the bottom, with no way to scroll. (2) In two columns on a
short screen (≈ 620 px tall, plus Chrome's screen-sharing bar) the camera (max 340 px) + status + buttons were taller
than the column and the buttons were cut. Reproduced in headless Chromium: Send at y 852–1035 in a 526–800 px viewport.
Fix (block "Send / Skip always on screen", after the phone block): one column only ≤ 900 px; `.qc-grid
grid-template-rows: minmax(0,1fr)`; in `.qc-right` the CAMERA flexes (`flex: 1 1 auto`, min 110, max 300 / 340, no
aspect-ratio) while status + response card never shrink; `.qc-ai-stage` `flex: 1 1 0` (min 150) and a long question
scrolls inside `.qc-question-card`; `(min-width: 901px) and (max-height: 800px)` tightens padding / gaps / fonts;
≤ 900 px the page scrolls, `.qc-left` / `.qc-right` become `display: contents` and the order is question → buttons
(sticky to the bottom edge) → status → transcript → stage → camera. Checked at 1093×526 · 1280×650 · 1366×620 ·
1100×800 · 1440×820 · 860×700: Skip + Send inside the viewport every time. Every id / class hook unchanged.


**18 Nov 2026 (last) — the two-column interview layout on every laptop / PC, sized to the window (`app.js?v=56`; CSS
only, `index.html`; no server change):** user ask with a screenshot of the fixed layout — "this design for all
candidates, automatically adjusting to the device". Block "Two columns on every laptop / PC" (replaces the morning's
"Send / Skip always on screen" block, same place): two columns (question + AI stage | camera · status · Skip / Send)
from **641 px** wide up — CSS px, so browser zoom is covered (1366 px at 150 % = 910 px); one scrolling column only
below 640 px (the old 760 / 900 px cut-offs moved to 640). Sizes follow the window: camera `max-height: min(64vh,
720px)` (shares the column, `min(34vh, 380px)`, while the live transcript `.is-visible` — the transcript then flexes),
question type `clamp(17px, 0.7vw + 0.9vh + 5px, 26px)`, the AI stage takes what is left, status + buttons sit at the
bottom (`margin-top: auto` on the status) level with the AI stage. Tiers: ≥ 1600 px wide (layout up to 1680 px, right
column ≥ 360 px) · 641–1100 px (columns 1.45fr / ≥ 250 px, tighter padding, the soft chip hidden) · 641–860 px (timer
on its own row) · height ≤ 800 px (tighter) · height ≤ 600 px (AI stage a band, its label hidden, camera ≥ 90 px).
Checked in headless Chromium at 700×560 · 800×600 · 911×512 · 1093×526 · 1280×650 · 1366×620 · 1440×820 · 1920×1080 ·
2560×1300, light and dark, transcript on and off: two columns and Skip + Send inside the viewport every time, no
sideways scroll. ⚠️ Never give `.cand-skip` / `.cand-send` a flex-basis — `.qc-response-card .cand-chat-input` is a
COLUMN, so a basis becomes the button's height. Every id / class hook unchanged.

**18 Nov 2026 (very last) — a live interview closed when a TA joined; the Rules page redesigned (`app.js?v=57`;
`scripts/tests/auth_session_scope.test.mjs` 1, node tests 27 pass; no server change):** (1) ⚠️ **Root cause of "TA
joins → the candidate's interview closes and they must open the link again"**: the candidate runtime and the
/admin dashboard used the SAME localStorage keys (`authToken` / `authUser` / `authTokenExpiryIst`). With both in one
browser (every local test, or a TA trying the link) the candidate's sign-in overwrote the recruiter's token; the
dashboard's next call (bell poll, /api/me refresh, the live-join action) answered 401, `authFetch` cleared the keys,
and the candidate page's `storage` listener (`app.js`) saw `authToken` removed and RELOADED the page — the interview
was gone. A TA logging back in overwrote the candidate's token the other way (`/candidate/live/state` → 404 with an
HR token, `/answer` → no session). **`js/auth/session.js`** now has two scopes: `isInviteAuthScope()` = the address
carries `?invite=`; an interview tab reads / writes / clears ONLY sessionStorage keys `kxInvite.authToken` etc. (this
tab, survives a reload); every other page keeps localStorage as before (an HR login on `/` still carries into /admin).
`app.js`: the `storage` listener ignores everything in an interview tab; the version-change sweep
(`maybeAutoClearCache`) leaves the staff keys and the dashboard's settings (`authToken…`, `karnexAdmin/Theme/UiDark/
Accent`, `crm.*`, `app.*`) alone during an invite. ⚠️ A candidate mid-interview at deploy time re-enters through the
link once (the old localStorage token is no longer read; the bound device passes `/verify` as `already_verified`).
⚠️ Testing on ONE computer is still not the real setup: clicking into the dashboard window takes focus from the
candidate's window, which the interview counts as a warning (window blur) until the pause reaches the page — test
with two devices or two browser profiles. (2) **Rules page v4** (`#screenInterviewRules.rules-v4`, CSS block
"Interview rules v4", every id `interview_rules.js` fills unchanged): v3's icons sat in the tile corner
(`.rv-rule span {display:block}` beat the tile's grid — icon tiles are now `.rv-ico`, inline-flex `!important`), the
summary column was clipped on a 768-px laptop and Back looked like the main button. Now: header with a numbered
stepper (Welcome ✓ · 2 Rules · 3 Device check · 4 Interview); a strip of four summary tiles (Time · Questions with
the mix chips · You answer by with the skills note · How it ends); the rules as four group cards in a grid with named
areas (`stop setup answer` / `stop know answer`; 2 columns ≤ 1180 px, 1 ≤ 760 px) — ⚠️ not CSS columns: multi-column
in a fixed-height scroller spills into hidden columns and its balancing left one empty. "Stay in the interview" comes
first, red header + "Can end it" tag and a warnings meter (1 · 2 · 3 · ✕). Summary + rules scroll together in
`#rulesScroll`; a sticky "More rules below" button (`#rulesMoreBtn`, scrolls 80 % of a view) hides at the end
(`_wireMoreHint` toggles `.is-at-end`); consent bar turns green when ticked (`:has`), Back is a ghost button,
Continue a gradient; one screen from 900 px wide and 560 px tall, tighter ≤ 860 px tall (stat hints hidden).
Checked in headless Chromium at 1100×700 · 1280×600 · 1280×650 · 1366×768 · 1920×1080 · 2560×1300 and 420 px.

**18 Nov 2026 (latest) — AI L1 "In Review" until RMG / GM decide; the Integrity tab's real reason + advice; a reload
no longer ends an interview (`crm/lib/aiDecision.test.ts` 3; `app.js?v=58`; server half in B-V2 `CLAUDE.md`):**
(1) **`crm/lib/aiDecision.ts`** is the ONE client rule: `aiDecisionLabel(row)` → In Review / Selected / Rejected / On
Hold / Pending (an older payload's raw Passed / Failed / Completed reads In Review), `aiIsDecided`, `aiSuggestion`
("AI suggests: above / below the pass mark" — advice only), `aiDecisionTone` (In Review = sky), `AI_DECISION_WORDS`.
Used by `AiInterviewCell` (rewritten: the chip is the status, the AI's read under it), Applied Candidates' Interview
column + Rounds chip + `rescheduleSeed` / new `aiCountsAsPass` (Selected, or an undecided AI pass — the server's
reschedule refusal), the profile header chip + `AiResultBadges`, `AiInterviewOverview` ("Waiting for RMG / GM", "AI
suggests: …"), `RoundProgress` (green / red only for Selected / Rejected), `InterviewLadder` (In Review = warn, "— your
decision"). RMG / GM's buttons read **Select · Put on hold · Reject** (was "Proceed to review"); `AiL1DecisionModal`
copy speaks "In Review" / "the AI suggests" and asks a reason only to Select over a low AI score (the modal gets the
AI's raw read via `ai_suggestion`). TA sees "AI L1 In Review — with RMG / GM". **Screening Desk**: `AiL1DecisionCard`
(Select · Hold / Release · Reject + Open AI report) under the next step when it is `ai_review` / `ai_on_hold`; the AI
outcome filter gains "In Review — waiting for your decision", Selected / Rejected words. **Interview Reports**
(`pages/InterviewReports.tsx`): `ReviewStatus` + `reviewStatusOf` + `STATUS_LOOK` — the pills and row chip are the
STATUS (In Review · Selected · Rejected · On Hold · Not attempted · Terminated · Report pending), the AI's read moved to
an "AI suggestion" column; stats "Selected" / "In Review — your decision". Report page: "AI suggestion (advice)" card
with "Not a decision" until decided. `roundResultTone("In Review")` = info.
(2) **Integrity** (`InterviewDiagnosisPanel.tsx`): `warnings` → "Warnings — N of M allowed" with a meter and each
warning (time, question, the one that "Ended the interview" in red); `causes` → "Why it happened · what to tell the
candidate" cards + **Copy message for the candidate** (PURE `candidateGuidance`, `endingWarning`). `IntegrityLogs`:
the Termination reason tile follows the detail (empty = not terminated); a proctor echo shows dashed with "Same incident
· not counted".
(3) ⚠️ **`candidate.js` no longer submits the interview on `pagehide`** — the keepalive /submit on any close / reload
ended the interview as "ended early" and closed the link. Reopening the same link resumes; an abandoned session is
closed by the server's recovery job after 35 idle minutes.

**20 Nov 2026 — Undo "received" TDS; Admin unmaps / deletes in one step (server half in B-V2 `CLAUDE.md`):**
`invoice/TdsDeduction.TdsDetailModal` (the TDS chip pop-up, for Finance / Admin — `canMark`) gains a rose
**Undo "received"** section whenever anything is marked received: reason ≥ `UNDO_MIN`=10 →
`POST /api/invoices/{id}/tds-payments/undo`; the TDS reads Pending from client again (the deduction stays), so the
invoice can then be unmapped or deleted. `ReceiptWorkbench` unmap confirm says what happens to received TDS
(Admin: undone with it; Finance: undo it first on the TDS chip) — `useHasRole()` from `CrmApp`. `RowActions` gains
`deleteNote` (an extra line under the delete question); the Invoices list passes it for Admin / CEO (payments and TDS
go with the invoice, Received Amount cash goes back on account, credit notes still block).

**20 Nov 2026 (later) — Customer Ledger tab, Settle in full, the earlier-year part of a receipt (`crm/lib/ledgerPeriod.test.ts`
3; server half + migration 0154 in B-V2 `CLAUDE.md`):** (1) **`crm/lib/ledgerPeriod.ts`** (PURE): `LedgerPeriod` {mode fy ·
month · custom · all}, `ledgerRange` (FY = 1 Apr → 31 Mar; month = 1st → last day, local dates), `ledgerRangeProblem`,
`fyChoices`, `defaultLedgerPeriod` (current FY). `FinanceReports.CustomerLedgerTab` (now exported) replaces its From / To
with `LedgerPeriodPicker` (segmented Financial year / Month / Custom dates / All time + an FY select / month input / two
dates), prints "Period: FY 2026-27 · opening balance = everything before …", names the CSV after the period, and colours the
new "Adjustment" line violet. `CrmReports.tsx`: tab **Customer Ledger** (`customer_ledger`, BookOpen, HOSTED) for
`useHasRole("Finance")` (Admin / CEO pass) when its sub-tab is allowed or Financial Reports is shown. (2)
**`crm/components/invoice/SettleInFull.tsx`** — `SettleInFullDialog` (`DecisionDialog`: emerald settle / rose undo, reason ≥ 10
with picks, posts `…/settle-in-full[/undo]`). Invoice page Amounts card: TDS and "Settled (adjusted)" rows, a violet "Settled in
full by … — reason" line, and **Settle in full (₹x)** / **Undo settlement** when the server sends `can_settle` /
`can_undo_settlement`. (3) **Add received amount**: a dashed box under the amount — "Part of this amount pays an earlier
financial year" → Earlier-year part + which invoices; "Counted here ₹x of ₹y"; the allocation preview uses the counted part;
posts `prior_period_amount / prior_period_note`. **Edit receipt** has the same two fields + "All that is not on invoices is for
an earlier year". The list's Amount cell shows "− ₹x earlier FY"; the workbench's Received tile names it.


**20 Nov 2026 (latest) — Received TDS, a lighter Received Amount list, bulk settle (`crm/pages/ReceivedTds.test.ts` 3;
server half + migration 0155 in B-V2 `CLAUDE.md`):** (1) **Received Amount list** (`CustomerReceipts.tsx`, every home —
sidebar, customer, branch): the "Invoices settled" column is gone; an **On account** column (amber amount / "Fully mapped")
takes its place; the receipt's invoices, TDS and the new **"TDS received for these invoices"** links (`receipt.tds_receipts`
→ `received-tds?entry=`) live in the workbench. `?q=` pre-fills the search. (2) **`crm/pages/ReceivedTds.tsx`** —
`ReceivedTdsPage({scope?, standalone?})`: sidebar **Received TDS** (`received-tds`, Percent icon, Finance only like Received
Amount) and Customers ▸ customer ▸ **Received TDS** tab (after Received Amount, Invoices grant). List: date · customer ·
branch · TDS amount · certificate / quarter / section / proof · mapped ("₹x to map" / fully mapped) · received amount links.
**Add received TDS** (`TdsMapDialog`, amber): customer, date, amount ("Use the ticked TDS"), Form 16A no., quarter (PURE
`quarterOf`, Indian FY), section, reference, "Goes with the received amount" (optional select), proof (same upload as
receipts), then the invoices with an editable **TDS on this invoice ₹** per row (PURE `tdsPlan` = the server's
`plan_tds`). `TdsEntryModal`: three stats, mapped invoices with **Unmap** ("booked here" chip), linked received amounts +
"Name the received amount" select, **Map to invoices**, Delete. `?entry=<id>` opens one (`entry` in `CRM_FILTER_KEYS`).
(3) **Invoice page step 4** (`InvoiceJourney`): Record payment / Record TDS are gone — **Map in Received Amount** /
**Received TDS** links (`?q=<invoice number>`) and, when TDS exists, the TDS chip button (details / undo). (4) **Every issued
invoice is mappable**: `receiptShared.blockNote(payment_block)` turns the approval / IRN note into amber information
("Customer approval pending — you can still map it"); no lock in Add received amount or Map invoices. **Add received
amount** takes **Amount on this invoice ₹** per ticked invoice (`typed`, preview through `mapPlan`, posts `items`).
(5) **Invoices ▸ Partially paid**: **Settle small balances…** (Finance by role) → `SettleInFull.BulkSettleDialog` (every
partly paid invoice, balances ≤ ₹100 pre-ticked — PURE `smallBalances`, a limit box, search, reason with picks) →
`POST /api/invoices/settle-in-full/bulk`.


**20 Nov 2026 (last) — invoice step 4 = Admin / CEO approval; the "Invoice approvals" Dashboard tab
(`crm/pages/dashboard/InvoiceApprovals.test.ts` 2; server half + migration 0156 in B-V2 `CLAUDE.md`):** user ask with a
screenshot — the Payment step replaced by an Admin / CEO approval once payment and TDS are collected, and a tab on their
Dashboard. (1) **`InvoiceJourney`** (title now "From invoice to approval"): step 4 **Admin / CEO approval** reads the
server's `closure` block (types `Closure` / `ClosureCheck`): a checklist Payment collected · TDS collected (✓ / dashed amber
with the server's detail; an older server falls back to balance / TDS), the collected bar, then "Approved — invoice closed"
(who · when · note), a rose "Approved — but the money changed since" for `changed`, or "Everything is done — waiting for
Admin / CEO". Buttons from the flags: **Approve & close** / **Re-approve** (`DecisionDialog` → `POST …/closure-approval`),
**Undo approval** (reason ≥ 10 → `…/closure-approval/undo`); Finance keeps Map in Received Amount (balance > 0), Received
TDS (TDS pending) and TDS details until approved. Step 4 is "done" only when approved (`journeyStates` 3rd flag).
(2) **`crm/pages/dashboard/InvoiceApprovals.tsx`** — `InvoiceApprovals` (emerald → sky header, "Approve N selected"), five
`Tile`s (Ready for your approval · Oldest waiting · Changed after approval · Approved this month · Not ready yet — each
switches the state), state pills with counts (Ready · Changed · Not ready · Approved · All), search / customer / work-month
filters (`useSessionState("dash.invoiceApprovals")`), "Still to do" chips on Not ready, and the table: checkbox (ready /
re-approvable rows), invoice link + date, customer · branch · employee · period, total, how it was collected (PURE
`collectedLine`), five `CheckDots`, where it stands (waiting days, next step, approved by), Approve / Re-approve / Undo /
Open; paged 25, re-reads on `DESK_CHANGED_EVENT`. Exports PURE `approvable`, `approveSpec`, `undoSpec`, `STATE_LOOK`.
(3) **`CeoDashboard`**: tab `approvals` "Invoice approvals" (BadgeCheck, after Billing Tracker; `OWN_TABS` = billing ·
approvals — no period controls), shown to Admin / CEO only (the Finance / Sales mounts pass their own `tabs`), with a
green count badge of ready invoices (`useApprovalsBadge`, `meta.counts.ready`, every 60 s while visible); 6 tabs →
`xl:grid-cols-6`.

**20 Nov 2026 (very last) — the Finance tab's two views reconcile, and every money page follows Finance's mapping
(server half in B-V2 `CLAUDE.md`; `CeoDashboard.test.tsx` re-pinned — it picks the `/api/dashboard/ceo` call, the
Invoice approvals badge reads first):** (1) **Cash received month** (`CeoDashboard.tsx`): `CASH_SERIES` = Paid this
period's invoices (`cash_this_period`, emerald) · Paid earlier invoices (`cash_earlier`, purple) · Still on account ·
Cash received (line) · Revenue (Inc Tax) for comparison (cash carries GST, so it is never compared with Ex. Tax);
presets Overview · Mapping · Cash vs revenue · All; stats Cash received · Mapped · Paid earlier invoices · Still on
account; the spotlight drops "Cash in ÷ billed" (it read 1366 % on a month with one small invoice); `CashReconcile`
footer: "Mapped ₹x = ₹y for this FY's invoices (Received Bank there: ₹z) + ₹w for invoices from before this FY". An
older server (no split) reads all mapped cash as this period's. (2) **Total Due tile**: sub "Bank · TDS (₹x expected)",
foot "₹x received, not mapped · really owed ≈ ₹y" from `money.on_account` / `total_due_net` / `due_tds_expected`; the
work-month chart footer says the same. (3) **Live**: `useDeskData(url, {live: 60_000})` on the CEO dashboard, drill
pages 60 s (was 120 s); **`crm/lib/useDataChanged.ts`** (`DESK_CHANGED_EVENT` + storage at once, focus / visibility
throttled 15 s, a timer while visible) drives quiet re-reads in the Revenue report (`quietRef`) and Financial Reports
(Profit · Who owes us · Customer ledger — `load(quiet)`; Refresh / Retry call `load()` so the click is never `quiet`).

**20 Nov 2026 (final) — Map invoices finds every invoice (`crm/pages/receipts/searchMapFlags.test.ts` 3; server half in
B-V2 `CLAUDE.md`):** screenshot — an IRN-added Unpaid invoice read "No invoice matches" in a receipt's Map invoices
because it is billed to another branch / customer record. `ReceiptWorkbench.MapInvoicesModal`: the search box always
shows (also before a branch is picked or when the branch has no open invoices); from 3 characters it also calls
`GET /api/customer-receipts/{id}/find-invoices` (debounced 350 ms) and lists the matches not already in the list in
**`FoundElsewhere`** (dashed sky panel: number · date · month · fit chip This branch / Another branch / Another
customer / Fully paid / Proforma · customer · branch · employee · project · balance · the server's reason · Open (new
tab) · **Tick / Move receipt & tick / Map anyway / Can't map**). A picked one joins the list on top (`extra`) with its
reason line; PURE exported **`searchMapFlags(selected, extra, receiptCustomerId)`** decides the POST: another customer's
invoice → `move_receipt` (only with no invoice of the receipt's own customer — else "Tick invoices of one customer
only"); every ticked invoice from ONE other branch → `move_receipt`; mixed with the receipt's branch →
`other_branches`. The aside says "This receipt moves to …" or "Mapped across branches". Types `FoundInvoice`,
`InvoiceFit`, `FIT_LOOK`.

**20 Nov 2026 (after) — Invoices opens on an All tab; Invoices in the sidebar under Projects (`invoiceStages.test.ts`
now 4; server half in B-V2 `CLAUDE.md`):** user ask with a screenshot. (1) `lib/invoiceStages.ts`: `ALL_INVOICES_TAB_KEY`
"All" is the FIRST tab and the default (`?tab=Unpaid` etc. still work); `invoiceTabParams(tab, stages)` sends no stage
on All, or the picked stages as CSV; `INVOICE_STAGE_FILTERS`, `OPEN_STAGES`, PURE `allInvoicesCount` (the tab count =
every stage added up), `toggleStage`, `stageWords`. (2) `Finance.InvoicesPage` on All: a **Stage** pill row
(`StageFilterPills`: All stages · Still open · each stage with its count, several at once, kept in
`useSessionState("inv.stages")`), the Status pills follow the stages picked (reset when they change), a **Stage**
column before Status (`StageChip`, one colour per stage), every other filter as on the other tabs; the "found in
another tab" jump is off on All (it already lists everything). (3) Sidebar: `nav.ts` `invoices` moved right under
Projects, roles Admin · Finance · Sales · Sales Head (the server's `INV_READ`); `CrmApp` drops it from `HUB_COVERED` and
shows it like E-invoices (role + the Invoices grant), so Admin sees it too. Same page as Projects ▸ Invoices.


**20 Nov 2026 (latest-final) — Admin deletes an employee in one step (server half in B-V2 `CLAUDE.md`):**
`Employees.tsx` `EmployeesListPage`: the row's delete dialog carries a `deleteNote` — for Admin / CEO (`useHasRole()`) it
says their project assignments, timesheets, leave applications, leave ledger and balances go too and a tax invoice must be
deleted first; for HR that a person with history cannot be deleted (deactivate instead). The toast is the server's message.

**20 Nov 2026 (closing) — map money from the Invoices list; Received / Due (Ex. Tax) on the CEO dashboard
(`crm/components/invoice/MapMoneyDialog.test.ts` 3, `moneySeries.test.ts` re-pinned; server half in B-V2 `CLAUDE.md`):**
(1) **Invoices list** (`Finance.InvoicesPage`, Finance's write right): the flat table is `selectable` — only issued
invoices with money open count (PURE `mappableInvoice`), ticked ones kept as `MapPick`s across pages; an emerald sticky
bar "N ticked · ₹ open · customer · Clear · **Map money…**" (disabled with "Tick invoices of one customer — now: A, B",
PURE `pickCustomers`); a green **Map** button on every open row (beside the row actions); in the By-customer view each
customer group has "**Map money to these N…**" (first 100). A hint line on Unpaid / Partially paid says so. Selection
clears on a tab change and after mapping. (2) **`crm/components/invoice/MapMoneyDialog.tsx`** (`Modal wide`, emerald
`DialogHero` with the customer + open total): **1 Where is the cash from?** — cards for each received amount on account
(Likely match chip, date, mode / UTR, branch), **Record a new received amount** (date · amount — blank = the cash typed,
more stays on account · mode · UTR) or **No cash now**; **2 TDS** — No TDS · Deducted, certificate pending · each Received
TDS entry not mapped · **Record new Received TDS (Form 16A)** (date · TDS · 16A no. · quarter); **3 How much on each
invoice** — per invoice open / pending TDS, Cash ₹ and TDS ₹ inputs, "After" (Paid tick), "Fill cash oldest first" (PURE
`fillCash`: oldest first up to balance − TDS, out of what is on account) and "TDS at N% before GST" (the server's
`tds_open`); aside totals + left on account + what happens; footer hint from PURE `mapProblem` (the server's rules); one
POST `/api/receipt-mapping`, Ctrl+Enter. (3) **Money words**: `moneySeries` gains `received_ex` "Received (Ex. Tax)" and
`due_ex` "Due (Ex. Tax)" (12 series now; an older server: due = revenue − received_ex); **Overview** preset = Revenue
(Ex. Tax) · Received (Ex. Tax) · Due (Ex. Tax) · Predicted, Received / Due presets include them. `MoneyStoryChart` header:
Received (Ex. Tax) with a % of Revenue (Ex. Tax) ring ("with GST ₹x" under it) and Due (Ex. Tax) ("Total Due ₹x · Bank ·
TDS"); the spotlight shows both under Revenue. Finance tab tile **Received (Ex. Tax)** (falls back to Bank + TDS on an older
server), Total Due's sub adds "Ex. Tax ₹x"; Customer tab Totals view and its presets follow; the Billed page's money board
shows Received (Ex. Tax) and Due (Ex. Tax) first in their stages. A paid invoice moves its whole value before GST from Due
to Received; the dashboards re-read within a minute and at once after the mapping (`DESK_CHANGED_EVENT`).


**20 Nov 2026 (latest) — Employment Type on the Employees list and the New Employee form (`employeeFields.test.ts` 6;
server half in B-V2 `CLAUDE.md`):** `lib/employeeFields.ts` `EMPLOYMENT_TYPES` = Full-Time · Part-Time · Contract /
Consultant · Intern (keys Full_Time · Part_Time · Contract · Intern) + PURE `employmentTypeLabel`. `Employees.tsx`: the list's
"Type" column (Internal / External) is now **Employment Type** (`EmploymentTypeBadge`, one colour per type, "Not set" when
blank) and the "All types" filter is **All employment types** (four + Not set → `employment_type`); the employee header shows
the badge beside Internal / External; **New Employee** has a required four-button "Employment type" choice (`role="radio"`),
sent as `employment_type` (Edit keeps it optional). Profile type (Internal / External) stays on the form and the Job details
card.


**20 Nov 2026 (end) — Move to another branch on a mapped receipt (server half in B-V2 `CLAUDE.md`):** the
`AssignBranchModal` move note no longer says "unmap them first" — a sky note says the invoices it pays stay mapped and keep
their own branch and the move is on the Activity Log; Edit receipt ▸ Branch says the same. The toast is the server's
"moved to …" message.

**21 Nov 2026 — Finance tab invoice strip; Partially paid = cash (server half in B-V2 `CLAUDE.md`):**
`CeoDashboard.InvoiceStagesStrip` under the Finance tiles: "N invoices in FY 2026-27" + Paid · Partially paid · Unpaid ·
Pending e-invoice · Awaiting customer chips (count · amount before GST), each opening that Invoices tab, and a line naming
the invoices of the period before (data window) that the Invoices tabs also count. `invoiceStages.ts` hints: Unpaid = no
cash yet (TDS may be booked), Partially paid = part of the cash received. tsc green.

**23 Nov 2026 — Bench & Deployed, My Workspace, the company resume editor (`crm/components/resume/ResumeEditor.test.ts`
3; server half + migration 0157 in B-V2 `CLAUDE.md`):** (1) **`crm/pages/BenchDesk.tsx`** — route `bench`
(`BenchDeskPage`): teal `PageHeader` (on the bench · deployed · bench 30+ days · bench with no log today · resume not
ready), `StagePills` **Bench | Deployed** (`?tab=`), search (name · Emp ID · skill · designation · project · customer,
debounced) + skill + days-on-bench + "needs attention" filters (session-kept), person cards (bench-days chip green /
amber > 30 / red > 60, last or current project + release date, skills, resume bar, open / overdue tasks, today's log,
"No login"). Route `bench/:id` (`BenchPersonPage`, sections via `?sec=` — added to `CRM_FILTER_KEYS`): Overview (where
they are today · skills · before Karnex · education · contact + uploaded CV · this week's missed days / overdue tasks),
History (`HistoryTimeline`: projects with customer, role, release date and rate, and bench periods between them),
Tasks (`TaskDialog` assign / change incl. status, delete), Daily activity (60 days, weekday gaps flagged), Resume
(`ResumeEditor`). An amber note tells Admin how to create the login when there is none. Writers =
`useBenchWriter()` (RMG, the screening approval, or the `bench` Edit grant). (2) **`crm/pages/MyWorkspace.tsx`** —
route `my-workspace`; `?tab=` today · tasks · resume · history: today's entry (day picker within the server's 7-day
window, hour picks, what you did, tasks worked on as chips, "Days without an entry" chips that open that day),
tasks (Start · Mark done · Reopen + progress note), the same `ResumeEditor` on `/api/my-workspace/resume`, own history
(no rates). An unlinked login sees the server's reason. (3) **`crm/components/resume/ResumeEditor.tsx`** — status bar
(completeness ring, "File: <name>.docx / .pdf", draft / unsaved chips, Edit ⇄ Preview, Word / PDF download — refused
while unsaved), seven numbered sections (about you · summary with a character count · skill groups · experience ·
projects — "never name the customer" · education · certifications), rows reorder / remove, bullets one per line
(PURE `textToBullets`), a sticky "What changed?" + Save bar, a **live preview** (`ResumePreview`) in the Word layout
beside the form on xl, change history. PURE `completenessOf` mirrors the server. (4) **`crm/components/bench/
BenchParts.tsx`** — shared types, `HistoryTimeline`, `TaskCard`, `TaskDialog`, `ActivityList`, PURE `missingDays`,
`daysText`, `benchTone`, `BenchCard`. (5) Wiring: `nav.ts` "Bench & Deployed" (Armchair; CrmApp shows it on the `bench`
grant or the screening approval) and "My Workspace" (NotebookPen; never Admin / CEO); `CrmApp.isWorkspaceOnlyLogin`
→ `pages/DashboardHome.tsx` makes My Workspace the Dashboard of an Employee-only login; `MANAGEABLE_TABS` +
`TAB_MODULES` gain `bench` / `my-workspace`. ⚠️ Textareas need `!min-h-[…]` (or `rows`) — `inputCls` carries
`min-h-[40px]`. Rendered in headless Chromium from the real service output (`/tmp/story`). tsc green, eslint clean.


**24 Nov 2026 — Bench groups; Talent Pool groups, skill tags, fit check and direct apply (`components/bench/BenchGroups.test.ts`
2, `pages/talentPool/TalentGroups.test.ts` 2; server half + migration 0158 in B-V2 `CLAUDE.md`):** two screenshot asks.
(1) **`crm/components/bench/BenchGroups.tsx`** — types `BenchGroup` / `PersonGroup` / `Suggestion` / `MovePerson`,
`GROUP_COLORS`, `GROUP_LOOK` + `lookOf(color)` (chip · dot · gradient per colour, literal classes; the Talent Pool reuses it),
PURE `groupEffect`, `suggestionPlan`, `suggestWords`; `GroupChip`; **`MoveToGroupDialog`** (indigo: group cards with members
and "Leaves the Bench tab" / "Stays on the Bench tab", **New group** inline — name, colour, counts as bench or not — "Put back on
the bench" when anyone moved is grouped, note with picks; `POST /api/bench/move`, a new group is `POST /api/bench/groups` first);
**`SuggestionsDialog`** (purple: the server's suggestions per group, tick / untick, one move per group); **`ManageGroupsDialog`**
(list with members, edit, delete — members back on the bench). `BenchDesk.tsx`: tabs **Bench · Deployed · Groups** (`?tab=`),
Groups view has a group pill row (session `bench.group`, `group_id` to the server); a header **Groups** button; the suggestions
banner on the Bench tab; every card is now an `<article>` with the link body and, for a writer (`useBenchWriter`), a footer
strip — **Select**, "Looks like management / internal staff", **Move to group** / **Change group**; "Select all shown" + a
sticky bar **Move N to a group** / **Put back / move**; the card shows the group chip, note and who filed it, the avatar takes
the group's colour when the group leaves the pool. Person page: **Move to group** / **Change group** in the header and a
"Group: …" line above the sections. `BenchRow` gains `group` / `suggested_group`. (2) **`pages/talentPool/TalentGroups.tsx`** —
types `TalentGroup` / `GroupPosition` / `MemberRow` / `GroupChipData`, PURE `addGroupSkill`, `applicable`,
`useCanApplyFromPool()` (TA · RMG · a screener — GM · Admin), `TalentGroupChips`, **`AddToGroupDialog`** (pick a group or make
one — name, position, skills ★ must / nice, notes, colour; a new group from a search starts with the search's skills),
**`TagSkillDialog`** (several skills, suggestions from the master list, "already" marked; `POST …/candidates/{id}/skills`),
**`FitApplyDialog`** (`GET …/matching-positions`: every open position with the ATS score, good fit, matched / missing skills,
band, budget, already applied; tick, pick the resume version, then the resume library's `MultiApplyDialog`),
**`ApplyPeopleDialog`** (several people → one position; asks the position when none is given — replaces the old
`ApplyToPositionDialog` in `TalentPool.tsx`), **`GroupsMode`** (left: the shared groups; right: `GroupPage` — position card
with Open for sourcing, skills, filter pills All · Available now · Good fit · Not applied yet, and a compare table: candidate
with availability · CV · note, experience ✓ in band / ✗ outside, notice · CTC now → expected · Over budget, group skills x/y must
+ what is lacking + proven in interview, Fit to the position ring, status on the position, **Fit** and remove; select →
**Apply N to <position>** (each with their best resume version), **Apply to another position…**, **Remove**; Edit, Find more
like this (switches to Search with the group's skills), Add people (`AddPeopleDialog`, search by name), Delete; the first group
opens on arrival). `TalentPool.tsx`: mode **Groups** (session `talent.group`), every candidate card has **Check fit & apply**
(TA + RMG / GM; "Check fit" for others), **Add to group**, **+ Skill** and its group chips (a chip opens the group); Search mode
ticks cards → sticky bar **Add N to a group** / **Apply N to a position…**; Match a position offers **Save as a group** beside
Apply and lets RMG / GM apply. Harness `/tmp/ft/src/__story/story.tsx` (`?page=bench|pool|move|suggest|fit|addgroup`, mocks
from the real services via `/tmp/story/seed2.py`).

**24 Nov 2026 (later) — job-board Talent Pool, skills on reject, Suggested Candidates for RMG / GM, Interview readiness
(`crm/pages/candidates/InterviewReadiness.test.ts` 7; server half in B-V2 `CLAUDE.md`):** (1) **`TalentPool.tsx`**:
`PoolFilters` += `ctc_min`, `cur_ctc_min`, `cur_ctc_max`, `added_days`, `has_phone`; ⚠️ a session value saved before
today lacks them — `withFilterDefaults` fills the blanks (used on read and on a saved search; `FilterShape` in
`TalentPoolExtras` carries them optional). The filter panel is always open: `AddedInChips` (Any time · Last 7 … 180 days,
counts from `/meta.added_counts`), a grid Experience · Location · Notice (+ Serving) · Current CTC · Expected CTC
(`RangeInputs`) · "Only people with a mobile number"; "More options" keeps untouched / proven / bench employees. Sort
"Newest added". Cards: `PhoneChip` (tel link + copy; "No mobile"), a notice chip coloured by bucket (`noticeLook`,
"Serving notice · LWD …"), "Added N d ago by …". Groups tab opens with **`SkillGroups`** (PURE `skillGroups(meta.skills)` —
skill families by live counts, top 8 skills each, a skill opens Search with it as a must-have). (2) **`crm/components/
RejectSkills.tsx`** — `useRejectSkills({candidateId|profileId})` (reads the skills on record; via the profile when only a
profile id is known), `RejectSkillsField` (skills on record + add more with the master list as suggestions),
`rejectSkillsProblem` (at least one skill when the candidate is known — never blocks on a failed read), `saveRejectSkills`
(posts each new skill after the reject). Mounted in `TaDecisionModal` (reject), `ScreeningDecisionModal` (Rejected),
`AiL1DecisionModal` (reject) and the three RMG verdict rejects (Screening Desk `VerdictModal`, Applied Candidates,
profile banner). (3) **Suggested Candidates**: the opportunity page shows the tab to a screener-only login (RMG / GM) and
`canApplyHere` includes `useCanApprove("profile.rmg_screening")`; the position page's `showSuggestedTab` is `!hmOnly`
and its `canApplyHere` adds `screensCandidates`. Rows show "In process elsewhere (N)", "Cleared Technical L2 with us" /
"AI L1 N% with us", "Technical L1 No Hire · date" and serving notice / LWD; filters Available now · Cleared an interview
with us · Joins within 30 days (PURE `joinsWithin30`) · Hide recent technical No Hire. (4) **Candidates ▸ Interview
readiness** — `CandidatesListPage` gets `StagePills` All candidates | Interview readiness (`usePageTab("sub")`), the
second lazy-loads `InterviewReadiness`: five verdict tiles (filter), search · skill · sort, filters AI score ·
communication · technical L1 / L2 · customer round · interviewed within · notice · experience · location · expected CTC
(session `cand.readiness`); a card per person — contact (tel), notice, skills, AI meters (overall · technical ·
communication, `scoreBand`), technical / customer outcome chips, best technical round + feedback, "Train on" weak skills,
the verdict with next steps; Open candidate · CV · Matching positions & apply; "Every interview" opens the timeline,
why, skill ratings and applications. Harness `/tmp/ft/src/__story/story.tsx` (`?page=pool|readiness|reject`,
`&tab=groups`). tsc green, eslint 0 errors.

**24 Nov 2026 (last) — Invoice tracker on the Revenue page (`crm/pages/reports/InvoiceTrackerPanel.test.ts` 2; server half
in B-V2 `CLAUDE.md`):** **`InvoiceTrackerPanel`** ({query, tick, onError}) right under the KPI tiles of `RevenueReport.tsx`,
reading `GET /api/reports/revenue/invoice-tracker` with the page's own query (period · customer · branch · project), re-read
with the page's tick. A 21-column table in Finance's order (navy sticky header, sticky Resource column, horizontal scroll,
max 34rem tall): a collapsible customer heading row ("N invoices · ₹ total · N not received"), the invoice rows (Resource →
the timesheet, "part N", Emp ID; Billing Month + the window when it is not the calendar month; Invoice No. → the invoice;
Received green / Not Received red chip; Diff red when money is still open), the customer's total row and a navy grand total
footer. Search (resource · customer · project · invoice no. · month), chips All · Received · Not Received with counts,
Expand / Collapse all; totals are re-added for what is shown. **Download Excel** = `?format=xlsx` (the same table as a
sheet); the **Excel pack** opens on the same sheet. PURE `money2` (en-IN, 2 decimals), `days`, `ddmmyyyy`, `filterTracker`,
`sumRows`.

**24 Nov 2026 (latest) — Talent Pool: Cards | List (`TalentPool.test.ts` now 8; UI only, no server change):** user ask
with a screenshot — the same candidates in a second, easier-to-read layout. `TalentPool.tsx`: **`ViewSwitch`** (Cards ·
List, radiogroup) beside the availability chips in Search the pool AND beside the match count in Match a position; the
choice is per login in `localStorage["crm.talent.view"]` (`usePoolView`, PURE `readPoolView`, try/catch; default cards).
**`PoolList`** — one table, sticky header, sticky checkbox + Candidate columns, zebra rows, `max-h-[75vh]`, `min-w-[1040px]`
(scrolls sideways only below that): ☐ (select all on the page, indeterminate) · Candidate (avatar, name, availability chip
(+ Emp ID), "New", `ContactLine` = mobile with call / copy + email) · Match (`ScoreIndicator sm`, "—" without skills) ·
Skills (PURE `listSkills`: asked skills by evidence, missing nice-to-haves struck, else their own; 4 + "+N"; domain) ·
Exp. · location · CTC (now / expected) · Notice (`noticeLook` chip, LWD when serving) · With us (PURE `historyLine`:
"2 applications · 1 live · 1 closed", latest OPP + stage coloured by outcome, "Added … · active …"; "New to us") ·
Actions (Fit & apply → `FitApplyDialog`, CV, Add to group, open card). A row click (not on a link / button / input,
`isOwnDomClick` for the row's portalled dialogs) opens the full `PoolCard` under the row (+ Open all / Close all cards), so
every card action (+ Skill, Remove from pool, groups) stays one click away. Selection feeds the same sticky bar as the
cards (Add N to a group · Apply N to a position…). Rendered at 1440 / 1886 px, light + dark, a row opened — no console errors.

**24 Nov 2026 (final) — Change last working day; Correct invoice amounts (`crm/components/invoice/CorrectAmounts.test.ts`
2; server half + migration 0159 in B-V2 `CLAUDE.md`):** (1) **`ProjectClosure.tsx`** — `ChangeEndDateButton` ("Change
last working day", beside Edit project on the project's Overview; same right as Close project, shown once the project has
a last working day) → `ChangeEndDateModal` (emerald dialog kit): the new day with "Extend by +1 / +2 / +3 / +6 months"
(PURE `endDatePicks`), a live preview from `GET …/end-date-preview` (who moves from → to, "back on project", the months
that get Draft timesheets, what blocks an earlier day), reason ≥ 10 with picks, what happens next → `PUT …/end-date`.
(2) **`CorrectAmounts.tsx`** — `CorrectAmountsDialog` (indigo): amount before GST, CGST + SGST / IGST switch (GST follows
the amount at 18 % until typed; "Work out 18 %"), optional round-off or "type the invoice total" (works the round-off out),
a Now → After table with the difference, an amber note when more was already received than the new total, reason ≥ 10,
what happens → `PUT /api/invoices/{id}/amounts`; `UndoAmountsDialog` (`DecisionDialog`) → `…/amounts/undo`;
`AmountCorrectionNote` ("Amounts corrected by hand by … (was ₹x) — reason"). PURE `toNum`, `gstFor`, `figuresOf`,
`amountsProblem`, `money` mirror the server. `Finance.tsx` invoice page: the Amounts card shows the note and, when the
server sends `can_correct_amounts` (Admin / CEO), **Correct amounts** / **Undo correction**; the change history prints
"Amounts corrected by hand" with each amount from → to (`describeChanges` reads `changes.amounts`).


**24 Nov 2026 (closing) — invoice PDFs named after the employee; Received Amount branch-wise on the customer page
(`crm/pages/receipts/BranchSummary.test.ts` 2, `EInvoiceBand.test.ts` +2 asserts; server half in B-V2 `CLAUDE.md`):**
(1) `invoice/InvoicePage.fileStem(data, id, einvoice)` returns the server's `file_stem` / `einvoice_file_stem`
(`InvoiceData` + `mapApiInvoiceToData` carry them) — "Tax Invoice (PDF)", Download PDF, the e-invoice PDF and the Word
fallbacks in `Finance.tsx` all save `<Employee>_<number>` like the Word file; an older server still falls back to
`TaxInvoice_<number>`. (2) **Customers ▸ customer ▸ Received Amount** (`CustomerReceiptsPage` with a customer scope and
no branch): **`crm/pages/receipts/BranchSummary.tsx`** — PURE `branchTotals` (per branch: receipts · received · on
account · TDS pending · last date; biggest payer first, "No branch on record" last, amber) and `allTotal`; `BranchSummary`
cards (All branches + one per branch with a share bar; a click narrows the list to that branch — `branch_id`, 0 = no
branch — a second click lets go); `BranchModeToggle` **By branch / One list** (per browser,
`localStorage["crm.receipts.customerView"]`, default By branch) and `PickChip` ("Only <branch> ×"). By branch = the
receipts grouped one section per branch, every section open, in the cards' order. The cards always cover every branch
(a separate `fetchAllMaster` without the branch, same search / filters). `CustomerGroupedList` gains `defaultOpen` and
`groupOrder`. Branch page and the sidebar page unchanged. Harness `story.tsx?page=receipts`.

**24 Nov 2026 (after closing) — the last working day inside Edit project (`crm/components/ProjectDates.test.ts` 2; no
server change):** reported — the date could not be changed from Edit project (the "Change last working day" button sat
beside it on the Overview and only showed once a last day existed). `EditProjectWizard` edit mode now starts with a
**Project Dates** step (`EDIT_DATES_SECTION`, key `projectDates`, CalendarClock): one `WizardGroup` with
**`ProjectClosure.ProjectDatesBody`** — the last working day (or "Open-ended"), a Closed / Last day set / Open-ended chip,
the server's reason, and **Change last working day** (opens the existing `ChangeEndDateModal`) or **Set last working day**
(the existing `CloseProjectModal`, which schedules / closes) for `useCanCloseProject()`; others read "Ask Sales Head, RMG
or HR". The change saves at once with its reason (the other steps still save with "Save changes"); afterwards the wizard
re-reads `GET /api/projects/{id}` for the closure and calls the new `onDatesChanged` (Projects passes `reload`). PURE
`datesSummary(closure, today)`. While a dates dialog is open the wizard's Esc does not close the wizard and its Enter
handler ignores keys from the portalled dialog (`!e.currentTarget.contains(e.target)`). `ProjectWizardInitial` gains
`end_date` / `closure`. The Overview buttons stay.

**24 Nov 2026 (latest-last) — Edit project ▸ Project Start Date (`crm/components/ProjectStartDate.test.ts` 3; server
half in B-V2 `CLAUDE.md`):** user ask with a screenshot — remove the "Last working day" card from Edit project and show
the project's start date instead, editable, with Draft timesheets opening from the changed month. The wizard's first
edit step is now **Project Start Date** (`EDIT_DATES_SECTION`, always "complete"), rendering
**`ProjectStartDateBody`** (inline, no dialog): the current start (the team's earliest onboarding) from
`GET /api/projects/{id}/start-date`; a date input + PURE `startPicks` (1st of the month · 1 / 3 / 6 months earlier) +
Undo; "Who starts on the new date" checkboxes pre-ticked by the server; a debounced server preview per person (new
Draft months as green chips, days added, removals, blocks, the data-start note); an optional note; **Update start
date** (PURE `startProblem` says what is missing) → `PUT …/start-date`, toast = the server's message, then the
project page reloads (`onDatesChanged`). Writers = `useCanAct("projects","edit", Sales_Head · Finance)`; others read
it. The form carries `data-wizard-enter-off` so Enter inside it never moves the wizard. `ProjectDatesBody` / the
end-date dialog are no longer used by the wizard (the project page's Close project / Change last working day buttons
stay). Harness `story.tsx?page=editproj` mocks `/start-date`.

**25 Nov 2026 — phone interviews per template; "RMG Desk" (`scripts/tests/phone_mode.test.mjs` 4 — node tests 31 pass,
`components/interview-template/DeviceSettings.test.ts` 2; server half in B-V2 `CLAUDE.md`; `app.js?v=59`):** user ask — some
candidates have no laptop; RMG decides on the template whether a phone may be used, and the page manages its own phone layout.
(1) **Template form**: `DeviceSettings` under the anti-cheating checks — "Allow a phone or tablet" switch, the phone controls
(`PHONE_CONTROLS`) and an amber note (the screen is not recorded; slow code typing when the template has pseudo-code /
coding questions — counted with `askedByKind`). PURE `devicesFromWeights` / `devicesToWeights` → `weights.devices.allowPhone`.
(2) **Candidate runtime** — `js/phone_mode.js`: `phoneAllowedForInvite(token, fetchJson)` (the lookup's
`schedule.devices.allow_phone`; any failure = no), `enablePhoneMode()` (`kx-phone` on html + body), `isPhoneMode()`,
`startPhoneGuards({report, isPaused, isTyped, getVideo})` / `stopPhoneGuards()` (called by `deactivateInterviewSecurity`):
reports `phone_interview` once (PURE `phoneDeviceDetails`); **split screen / floating window** (PURE `splitScreenReason` —
the page ≥ 20 % narrower, or ≥ 40 % shorter while no input / code editor has focus (soft keyboard), held 1.5 s, 20 s
cooldown, base = biggest portrait size seen, `growBase`) → `split_screen` strike; **sideways** during a spoken question →
"Turn your phone upright" cover + `orientation_changed` (allowed while a typed panel or a pause is open); the camera
track muted / ended (a call) → `camera_interrupted`; Wake Lock keeps the screen on. `app.js` STEP-1: a handheld device asks
the lookup first — allowed → phone mode, else the old "use a laptop" screen; guards start beside `startInterviewProctoring`.
`interview_security.js`: phone mode never asks for / restores full screen (`requireFullscreenBeforeInterview` resolves,
`onFullscreenChange` ignored), the warning modal uses `PHONE_WARNING_REASON` (left the app · something covered it · split
screen), the four new types are known (three silent). `interview_rules.js` `_applyPhoneRules(config.devices)`: the
stay / device / recording / reopen / consent / keyboard texts speak of the phone (ids `rulesStayRuleText`,
`rulesDeviceRuleText`, `rulesRecordRuleText`, `rulesReopenText`, `rulesConsentText`). Screen share already passes as "not
available" where `getDisplayMedia` is missing. **CSS block "Phone interview"** (end of the second `<style>`, only under
`html.kx-phone`, ≤ 900 px): a grid `cam status / cam stage / q / tr / resp` — 108×144 camera tile top-left, status + an
88 px AI band beside it, the question full width, Skip | Send side by side in a sticky bottom card, no Fullscreen button;
rules screen without the stepper. Laptops / PCs never get the class. (3) ⚠️ **Removed stray markup** from `index.html`: three
v3 rule groups + a footer sat at `<body>` level after `#screenInterviewRules` (visible under every screen, and duplicating the
ids `rulesProctorRule`, `rulesGazeRule`, `rulesGazeLimit`, `interviewRulesBackBtn`, `interviewRulesContinueBtn`). (4)
**Integrity**: `IntegrityRow.device` → sky "On a phone" chip on the row. (5) **RMG Desk**: the sidebar entry, page header,
buttons ("Open RMG Desk"), notices and copy say RMG Desk; route `screening-desk` and the component names are unchanged.
Rendered at 393×852 (Android UA, fake camera): interview screen and rules page, no page errors.

**25 Nov 2026 (later) — training, bench insights, Talent Pool round 3 (`crm/components/training/TrainingParts.test.ts` 3;
server half + migration 0160 in B-V2 `CLAUDE.md`):** (1) **`crm/components/training/TrainingParts.tsx`** — types,
`useTrainingMeta` (one read of `/api/training/meta`), `useTrainingWriter` (RMG · screener · bench Edit grant — a copy of
`useBenchWriter` so Training ⇄ BenchDesk never import each other), PURE `suggestTemplate` / `addPlanSkill` / `plusDays`,
`TrainingChip`, **`PlanDialog`** (start / edit: skills with level now → target, picks from their skills / weak skills,
target date picks, trainer, notes, "one task per skill on My Workspace"), **`TrainingInterviewDialog`** (Practice |
Re-interview, template suggested by skill overlap, skills ticked, IST time picks, email + send; shows the link + access key
after), `ClosePlanDialog`. (2) **`crm/pages/Training.tsx`** — `TrainingPlansView` (Bench ▸ Training tab: tiles, status
pills, plan cards with tasks bar and before / after, success rate by skill / trainer) and `TrainingPlanPage` (route
`training/:id`; sidebar highlights Bench via `crmNavItemActive`). ⚠️ Panels in stacked columns use `className="!h-auto"`
(Panel is `h-full`). (3) **`crm/components/bench/BenchInsights.tsx`** — `BenchInsightsView` (Bench ▸ Insights tab),
`ShareResumeDialog`, `PickBenchPerson`, `BenchSnapshot` (Dashboard card for RMG / GM / Admin / CEO; renders nothing on a
403). `BenchDesk.tsx`: tabs Insights · Training (list views only fetch for bench / deployed / groups — `LIST_VIEWS`), person
header **AI interview** (opens the open plan's interview dialog, or starts a plan first), **Start training / Training
plan**, **Share resume**, training chip. (4) **Interview readiness** cards: training chip + **Start training** (weak skills
prefilled with their rated level). (5) **`crm/pages/talentPool/TalentPoolMore.tsx`** — `ReadyMode` (one-click Apply per
fitting position via multi-apply), `ReengageDialog` (also "Email N about new roles" in Search's selection bar),
`FreshMode` (+ `ConfirmDetailsDialog`, CTC in lakhs), `DupesMode` (+ `MergeDialog`); TalentPool modes Ready to place ·
Keep up to date · Duplicates. Harness `/tmp/ft/src/__story/story.tsx` (`bench.html?w=plan|list|insights|ready|fresh|dupes|iv`).

**25 Nov 2026 (latest) — Revenue / Customer Ledger; the Revenue page without charts (UI only, no server change):** user
ask with screenshots. (1) `CrmReports.tsx`: the separate **Customer Ledger** report card is removed; the Revenue card is
labelled **"Revenue / Customer Ledger"** (just "Revenue" or "Customer Ledger" when the login has only one) and opens with a
Revenue | Customer Ledger switch (`usePageTab("sub")`, `RevenueView`). `?tab=customer_ledger` maps to the Revenue card's
ledger view (`wantedTab`); the same role / sub-tab rules decide each view (`showRevenue`, `showLedger`). (2)
`reports/RevenueReport.tsx` v5: removed the 12-month trend, the three dials (`PeriodTargetCard` · `FyTargetCard` ·
`CollectionsCard` deleted with `Attainment`, `topRows`, `DIM_OPTIONS`), Revenue by customer, Cash flow, Receivables ageing,
Billing by dimension, Gross margin by customer, Forecast and the bar charts above the project / employee tables. The page
is: header + scope → alerts → 8 tiles → Invoice tracker → Customer placements → Revenue by project (table) → Revenue by
employee (stats + table) → Coming up · Efficiency · Leakage. The server payload and the Excel pack are unchanged (the pack
still carries every section).

**25 Nov 2026 (last) — every sidebar page in Access Control; the Finance tab without dials (server half + migration
0161 in B-V2 `CLAUDE.md`; `CeoDashboard.test.tsx` re-pinned):** (1) `lib/rbac.MANAGEABLE_TABS` + `TabPermissionMatrix.
TAB_MODULES` gain `screening-desk` · `careers-applications` (Recruitment) · `e-invoices` · `received-amounts` ·
`received-tds` · `expenses` (Projects & Finance); the matrix reads the rest (sub-tabs) from `/api/roles/registry`.
(2) `CrmApp` sidebar: each of the six is `crmTabVisibleFromMe(me, page, <old rule>)` — a configured role decides by its
tick, otherwise the old rule (approval · requirements grant · Finance role · invoices); E-invoices also needs Invoices;
Received Amount / TDS stay off for Admin / CEO (user rule). `ScreeningDesk` opens on the page grant too (decisions still need
the approval); Received Amount / Received TDS `canEdit` = invoices Edit OR the page at Edit. (3) Sub-tabs: `BenchDesk`
(`useSubTabs("bench")` filters the view pills + `usePageTab` allow-list), `MyWorkspace` (sections), `CrmCandidates`
(Interview readiness pill hidden when switched off), `CeoDashboard` → a wrapper filters `TABS` through
`subTabVisible(me.access, me.roles, "dashboard", key)` (safe outside CrmApp via new `CrmApp.useMeMaybe`) and renders
`CeoDashboardInner` (`key` = the tab list); nothing left → renders nothing. (4) **Finance tab**: the row of three dials
(period target · collection rate · gross margin / overdue share) is removed; the Target tile now says "of ₹x · ₹y to go"
with an "FY projection" foot. Unused locals (collectionState, overduePct/State, targetMax) removed.


**25 Nov 2026 (very last) — several custom roles from the Users list (`crm/components/access/RolesPickerCell.test.tsx` 3; no
server change):** reported with a screenshot — Employee and Interviewer could not be given to one person: the Users tab's
"Permissions from" was a single `<select>` posting `access-source {kind: role}`, which REPLACES every custom role with the one
picked. The column is now **`RolesPickerCell`**: a button ("Employee + Interviewer" with a count chip, or "Built-in role (Sales)")
opening a portalled popover (fixed position, flips up near the bottom, Esc / outside click close): the custom roles as
checkboxes (search past 6; an inactive role shown only while held), the built-in roles with "change in Edit Roles" (opens
`EditRolesModal`), Save → `POST /api/users/{id}/roles {roles: <unchanged built-in>, custom_roles: ids}` (the Edit Roles route —
audited, refuses "no role at all"); a refusal shows inside the popover. PURE `rolesPickerLabel`, `samePicked`,
`pickerProblem`. `UsersAdminPage` now keeps EVERY custom role in state (the Role filter lists active ones), so saving never
drops a held inactive role. Admin / CEO rows still read "Full access". The person's permissions are every role's, added up.

**26 Nov 2026 — My Workspace is the employee's dashboard (`crm/components/workspace/EmployeePortal.test.ts` 2; server
half in B-V2 `CLAUDE.md`):** user ask — nothing about billing, just about the person; every AI interview report in their
login; every open position with just the name and JD and Apply; the resume they write; anything else useful.
**`crm/components/workspace/EmployeePortal.tsx`**: `EmployeeHome` (`/api/my-workspace/home`: eight tiles — Today ·
Open tasks · My resume % · Open positions (fit count) · My applications · AI interviews · Best AI score · Between
projects / Current project (no rate), each opening its section; "Your next steps" list; "Positions that fit you"; skills on
record), `OpenPositions` (search title / JD / skills, All · Good fit · Not applied · Applied pills with counts; a card per
role: fit ring + band chip, skills green when they have them ★ = must, the JD collapsed past 420 characters, "To learn: …",
**Apply** → `DecisionDialog` (emerald, optional note with picks, the resume % notice) → `POST
…/opportunities/{id}/apply`; an amber "Finish it first" banner while the resume is under the server's 70 %),
`MyApplications` (title · applied · plain-words chip `APP_LOOK`), `MyInterviewReports` (cards with ring + three scores,
"Open my report" → `InterviewReportModal`: score ring, technical / communication / problem solving, summary, What went
well / What to work on, Skill by skill, Question by question accordion with the answer, what was right / missed and what a
good answer covers — no hiring recommendation), `MyTraining` (plan cards: skills level now → target, tasks bar, before →
after, scheduled interview). PURE `filterRoles`, `interviewWords`, `FIT_LOOK`. `MyWorkspace.tsx` sections (`?tab=`): home
(default) · opportunities · applications · interviews · training · today · tasks · resume · history — each a sub-tab Admin
can switch off. Rendered at 1400 / 400 px, light + dark, report and apply dialogs open, no console errors.

**25 Nov 2026 (evening) — the `frontend/` folder was deleted and restored (no server change):** `rebuild_all.bat` stopped
with "Frontend builder not found … frontend\start.bat": the whole `F:\AI-Interview-Model-F-V2\frontend` folder
(candidate runtime, admin dashboard, `node_modules`, `dist`) disappeared at 16:32 IST (the backend log turned every page
into 404 from 16:32:02; not caused by a tool run). Restored: `admin-dashboard/src` from a working copy taken at 16:10 the
same day (every change through the employee portal), everything else from git `d53fa6b` (20 Nov). Re-done on top:
the stray v3 rules markup removed from `index.html` again; the phone interview runtime rewritten — `js/phone_mode.js`
(PURE `isLandscape` · `growBase` · `splitScreenReason` · `phoneAllowedForInvite` · `phoneDeviceDetails`;
`enablePhoneMode` / `isPhoneMode` / `startPhoneGuards` / `stopPhoneGuards`: `phone_interview` once, `split_screen` held
1.5 s, sideways cover + `orientation_changed`, `camera_interrupted`, Wake Lock), `interview_security.js` (phone types,
`PHONE_WARNING_REASON`, no full screen in phone mode, guards stopped on deactivate), `interview_rules.js`
`_applyPhoneRules` (ids `rulesStayRuleTitle/Text`, `rulesDeviceRuleTitle/Text`, `rulesRecordRuleTitle/Text`,
`rulesReopenText`, `rulesConsentText` added to the v4 markup), `app.js` STEP-1 asks the lookup before the "use a laptop"
screen and starts the guards beside `startInterviewProctoring`, CSS block "Phone interview" before `</head>`,
`app.js?v=59`. `dist/` rebuilt (tsc green, vitest 458 / 2 known failures, node tests 31). `node_modules` is gone —
`rebuild_all.bat` (or `frontend\start.bat`) runs `npm install` first. ⚠️ **Commit both repos** — nothing since 20 Nov
was committed, which is why a deleted folder cost work.

**26 Nov 2026 (later) — Opportunities for an employee = Open positions (`crm/employeeRoutes.test.ts` 3; server half in B-V2
`CLAUDE.md`):** screenshot report — an Employee + Interviewer login saw the Sales pipeline, the opportunity page with the
CTC slab and commercials. `CrmApp.isEmployeeOnlyLogin(me)` (PURE, mirror of the server's `employee_only`: held roles —
`display_roles`, else `roles` — include Employee and are all Employee / Interviewer). **`crm/employeeRoutes.tsx`** —
`employeeAware(Normal, kind)` wraps the `opportunities`, `opportunities/:id`, `requirements` and `requirements/:id` routes
(`routes.ts`): such a login gets the lazy **`pages/EmployeeOpportunitiesPage`** (teal `PageHeader` "Open positions" with My
applications · My AI interviews · My resume) instead; PURE `employeeFocus(kind, id)` makes an old link open that role.
**`EmployeePortal.OpenPositions` redesigned** (My Workspace uses it too): cards with a briefcase tile, fit chip, a 3-line JD
preview (PURE `jdPreview`), skills (green = you have it), "Read the job description" → `RoleDialog` (xl, teal hero: the JD
as headings / paragraphs / bullets — PURE `jdBlocks` — beside a sticky aside: fit ring, skills, to learn, **Apply with my
Karnex resume**); `focus` prop (PURE `findFocusRole`, by requirement or opportunity id) opens that role on arrival, or says
it is no longer open; `resumePercent` optional (falls back to the list's `meta.resume_percent`). The server refuses the deal
endpoints to such a login as well. dist/ rebuilt.

**26 Nov 2026 (latest) — My AI reports, the employee Dashboard (`crm/pages/dashboard/EmployeeDashboard.test.ts` 3;
server half in B-V2 `CLAUDE.md`):** three screenshot asks. (1) **`lib/employeeLogin.ts`** — `EMPLOYEE_ONLY_ROLES`, PURE
`isEmployeeOnlyRoles(roles, display_roles)` (kept out of CrmApp so the shell needn't load the CRM bundle; CrmApp's
`isEmployeeOnlyLogin` delegates). `App.tsx`: `employeeOnly` from `/api/me` → platform nav = one tab, **"My AI reports"**
(view key `candidates`), `isViewAllowed` closes every other platform view (dashboard, templates, ATS, AI Costs, Integrity,
report pages), and the view renders **`pages/MyAiReports.tsx`** (purple header + `EmployeePortal.MyInterviewReports` —
their own interviews and learning reports). The server refuses the staff report endpoints too. (2) **AI Costs**: the
server now answers a database sign-in failure with a plain 503 message (no host); the page shows it as before.
(3) **`crm/pages/dashboard/EmployeeDashboard.tsx`** — `DashboardHome` renders it for `isEmployeeOnlyLogin(me)` (before the
My-Workspace-only rule): teal → indigo hero (initials, greeting, designation · Emp ID · experience, "On <project> · since"
/ "Between projects · N days", actions Log today's work · Open positions · My resume % · My AI reports · My interviews
(Interviewer) · Refresh); **This week's daily log** (Mon–Fri: Logged / Missed / Log today / —, PURE `weekDays`);
`EmployeeHome` (tiles, next steps, positions that fit, skills); **My tasks** (open, overdue first — PURE `tasksToShow`) |
**What I logged lately**; and for an Interviewer **Interviews you are taking** (`PanelDashboard`). No "My work today", no
hiring control tower (the server refuses it). An unlinked login gets the "not ready" notice (+ the panel dashboard).

**26 Nov 2026 (very last) — Invoices ▸ Pending work (`crm/components/invoice/PendingWorkPanel.test.ts` 3; server half
in B-V2 `CLAUDE.md`):** `lib/invoiceStages.ts` `PENDING_TAB_KEY` "Pending" — the second tab ("Pending work", count =
every pending row, read once on mount and updated by the panel's `onCount`). `Finance.InvoicesPage`: `pendingTab` /
`ownTab` (E-invoice + Pending render their own panel; the invoice list, its counts request, the search jump, Map money
and the Status / More filters stay off on them). **`PendingWorkPanel`**: eight cards (All pending + one per step —
No timesheet · Not submitted · Rejected · For approval · PI to raise · PI returned · PI with Finance — count, amount,
"With Sales / GM / Finance"; several at once, PURE `toggleStage`); filters search (debounced 350 ms) · customer → branch
(incl. "No branch on record") → project · employee · work month · Sales owner · waiting 3 / 7 / 15 / 30+ days · sort
(waiting longest / newest / work month / employee / amount), Clear N filters, "N shown · ₹ total", Refresh, CSV
(`authFetch` of `format=csv`); kept per session (`inv.pending`, `inv.pending.page`). Table: employee (avatar, Emp ID) ·
customer · project link · branch · Sales owner · `WorkMonth` · stage chip + "Next: …" + the reason quoted · hours · days ·
Proforma link + PO · amount · waiting chip (green < 3, amber < 15, red after — PURE `waitTone`) + since + by · the next-step
button (PURE `rowAction`: Create timesheet → `timesheets?tab=due`, Open / Fix & resubmit, Review & approve, Raise /
Reissue Proforma → the timesheet, Generate tax invoice / Open Proforma → the invoice; wording follows `meta.can`).
Re-reads on `DESK_CHANGED_EVENT` and every 60 s while visible. Rendered light / dark / 420 px from the real service
output; `dist/` rebuilt (`assets/index-DfjIktr1.js`).

**26 Nov 2026 (bug-fix round) — invoice number checked while typed (`crm/components/invoice/InvoiceNumberCheck.test.ts`
2; server half + migration 0162 in B-V2 `CLAUDE.md`):** **`InvoiceNumberCheck.tsx`** — PURE `normalizeInvoiceNumber` /
`invoiceNumberKey` (the server's twins: case, spaces and dash look-alikes ignored), `useInvoiceNumberCheck(number,
{excludeId, currentNumber})` (debounced 350 ms `GET /api/invoices/number-check`; the invoice's own number is never
"taken"; a failed read says nothing — the save still checks) and `InvoiceNumberHint` ("Checking…" · green "X is free" ·
red "X is already present in the tool — Tax invoice … · Open it. Use a different number."). Used by
`ProformaActions.ConvertProformaModal` (Generate original invoice) and `Finance` Request a change: the button is disabled
and a submit refused while the number is taken. The server refuses a duplicate with a 409 on every path anyway. Every
other fix of this round (staff gates on the interview endpoints, candidate routes for employee-only logins, Received TDS,
timesheet window, Joined savepoint) is server-side — no client change. `dist/` rebuilt (`assets/index-CEKtyqrG.js`).


**26 Nov 2026 (after the bug-fix round) — Pending work made friendlier; Projects ▸ Invoices removed
(`PendingWorkPanel.test.ts` now 4; server half in B-V2 `CLAUDE.md`):** user ask with screenshots. (1)
`crm/components/invoice/PendingWorkPanel.tsx` rewritten (same route, same exports + new PURE ones): a summary line
("N pieces of work not billed yet · ₹ in Proformas and approved sheets · N waiting over 30 days" + "How this list
works" steps); the 7 step cards became **three lanes by whose move it is** (`LANES`: With Sales — No timesheet ·
Not submitted · Rejected; With the GM — For approval · Proforma to raise · Proforma returned; With Finance — Proforma
with Finance) joined by arrows — a lane header picks all its steps (`toggleLane`), a step picks itself
(`toggleStage`); the filter card is search + customer + employee + work month with **More filters** (branch ·
project · Sales owner, open state in session `inv.pending.more`), a **Waiting** chip row (Any time · 3+ · 15+ · 30+
days with the server's `wait_buckets` counts), **Group by** (customer · project · employee · work month — sends the
matching server sort; collapsible group rows with count + ₹, PURE `groupRows`) or Sort, and every filter that is on
as a removable chip + Clear all. Table: 6 columns — Employee · month (Emp ID, work month chip, period) · Project ·
customer (truncated, full name on hover, Sales owner) · Where it stands (**five-dot `StepRail`** Timesheet →
Submitted → Approved → Proforma → Tax invoice, `stepOf`; the stage chip, "<who>'s move", "Sent back —" for
rejected / returned, the reason quoted) · Work & billing (hours · days or "No hours yet", PI link, PO, amount) ·
Waiting (`waitText`: "239 days" + "about 8 months", since, `byLabel` "Submitted by / Approved by …") · Next step.
Header "Showing a–b of N", footer rows per page 25 / 50 / 100 + First / Previous / Next / Last. `PendingFilters`
gains `groupBy` / `pageSize` (an older session value is filled from `EMPTY_PENDING_FILTERS`). (2)
`pages/Projects.tsx`: the hub's **Invoices** tab and its lazy `InvoicesPage` are gone (`HUB_TABS` allow-list
projects · employees · timesheets · pos); an old `?hub=invoices` link navigates to `invoices`. `dist/` rebuilt
(`assets/index-D0aZBDO_.js`). Harness `/tmp/ft/src/__story/pnd.tsx` (`?group=customer&more=1`).

**26 Nov 2026 (Employees round) — Working by default, bench groups on the list, Joining Documents, a better employee
page (`crm/components/employee/JoiningDocuments.test.ts` 2, `employeeFields.test.ts` +1; server half + migration 0163 in B-V2
`CLAUDE.md`):** five screenshot asks. (1) **`lib/pageState.usePageTab(param, fallback, allowed, {remember: false})`** — arriving
without the param always opens `fallback` (Back / Forward still restore from the address). The Employees list uses it:
`status` defaults to **Active** ("Working") on every arrival (reverses the 26 Aug "All first"). (2) **Deployment dropdown**
(`Employees.tsx`, PURE `deploymentChoice`): Bench & deployed · On the bench · Deployed · optgroup "Groups (not on the bench)"
with every bench group + member count · Everyone in a group (`group:<id>` / `grouped`, URL `?deployment=` read on load).
`DeploymentCell` shows the group chip (`BenchGroups.GroupChip`) instead of "Bench" for a group that leaves the pool; hero stat
"in groups (management, internal…)". For a writer: rows are selectable → "Move to a group" (`MoveToGroupDialog`), a purple
banner on On the bench when the server sends `bench_suggestions` (→ `SuggestionsDialog`), and a **Groups** button
(`ManageGroupsDialog`). (3) **Employee page**: Profile type removed (header badge, Job details, New Employee form —
`TypeBadge` deleted); header facts = Designation (+ department) · Reporting manager (+ HR) · **Based at** (+ works at) · Joined
(+ PURE `tenureText` "4 yrs 2 mos with Karnex") · Deployment (project / customer or On the bench), each with an icon tile;
`employeeFields`: core `based_location` before `work_location` (with hints); Experience Details removed from More details
(`ExperienceSection` / `ExperienceModal` deleted; the server keeps the data); Projects / Leave empty states are one line
(`QuietEmpty`). (4) **`crm/components/employee/JoiningDocuments.tsx`** — `JoiningDocumentsTab` (tab "Joining Documents" after
Project History, shown when `useHasRole("HR")` — HR, Admin, CEO): progress ring of required documents, "HR only" chip, stat
chips, the documents still to collect, filter pills All / Still to collect / To verify / Done (PURE `docFilter`); one card per
group (PURE `groupIcon`, progress bar); each document: state icon + Required / Optional + state chip (`STATE_LOOK`), files as
chips (open → `FilePreviewPane` in a modal, download through `authFetch`, remove with confirm), **Upload** (several files,
drag-and-drop onto the row), **Mark verified**, **Not needed** (+ note), **Undo**. `ManageListDialog` (Admin / CEO, "Manage the
list"): add / edit (group with suggestions, name, hint, required), make optional / required, move up / down, delete (hidden when
someone already gave it), show again. Harness `src/__story/emp.tsx` (`?p=employees&deployment=bench`, `?p=employees/136`,
`&tab=documents`). Verified: tsc green, eslint clean, vitest 473 / 2 known failures, rendered 1500 / 420 px with no console
errors, `dist/` rebuilt (`assets/index-BZe-SVc0.js`).

**26 Nov 2026 (last) — the candidate never sees the interview's total (`app.js?v=60`; no server change):** screenshot
report — the live-interview strip drew a tile for EVERY question in the template (and "Question 4 of 9"), so the candidate
knew how long the interview was. User rule: show only what was attempted. `skill_bank.buildStrip` draws tiles only for
questions 1…current (answered filled, current solid — no "upcoming" tiles); the legend names the kinds seen so far with no
counts and reads "Question N · <skill>" (before question 1: "Your questions appear here as you answer them"). The typed
panel header, the `#progressPill` (`candidate.js`) and the resume message (`app.js`) say "Question N" — never "of M".
`interview_rules.applyRulesConfig`: the Questions tile shows the KINDS ("Spoken, pseudo-code & coding") and the mix chips
carry no numbers; the skill picker's plan pills name the kinds only; `live_voice._questionPayload` no longer sends
`total_questions` to the realtime model. The server still sends `total` / `question_map` (the page needs the kinds and
the dashboard reports keep the counts). Verified: `node --check`, node tests 31 pass, the strip rendered in jsdom (24-question
plan at question 4 → 4 tiles, "Question 4 · Embedded C").

**27 Nov 2026 (evening) — the employee portal round (`crm/components/workspace/EmployeeHistory.test.ts` 5; server half +
migration 0165 in B-V2 `CLAUDE.md`):** five screenshot asks. (1) ⚠️ **One sidebar for every employee login** — reported:
one employee saw Dashboard · Opportunities · My Interviews · My Workspace · Interview Calendar, another only Dashboard · My
Workspace. The sidebar was built from role grants and the Employee role grants only My Workspace. `nav.EMPLOYEE_NAV` is a
FIXED list for `isEmployeeOnlyLogin(me)` — Dashboard · **Open positions** (the opportunities route, which renders the
employee view for such a login) · My Workspace · **Refer a friend** (route `refer-a-friend` → `MyWorkspace.ReferFriendPage`,
My Workspace opened on that section) — plus My Interviews + Interview Calendar only when the login holds the
`my-interviews` grant (`EMPLOYEE_INTERVIEWER_ONLY`). (2) **Open positions** (`EmployeePortal.tsx`): `Role` gains `code`,
`location`, `cities`, `work_mode`, `experience`, `openings`; `RoleFacts` chips on every card and in the JD dialog's hero;
a **location** select (PURE `roleCities`) and the search reads the location too (`filterRoles(roles, q, f, city)`);
PURE `jdIsPlaceholder` — "Imported from Zoho position …", a bare title or under 40 characters reads "The full job
description is being written — ask TA" instead of the marker. (3) **`crm/components/workspace/EmployeeHistory.tsx`**:
`CareerEntriesPanel` (entries grouped Project · Job · Education · Certification, `KIND_LOOK`; `EntryForm` with the kind
picker, dates, "I am still on this", skills; PURE `draftProblem` = the server's rule, `spanText` "Jan 2022 – Jun 2023 ·
1 yr 6 mos"), `MyHistory` (My Workspace ▸ My history: own entries with Add / Edit / Remove beside the Karnex timeline),
`EmployeeCareerEntries` (the staff twin on Bench & Deployed ▸ History and Employees ▸ Project History — edit / remove
only when the server says `can_edit`, i.e. Admin / CEO), `ReferFriend` (a violet hero with counts, the referrals list
with phase chips, the dialog: name · email · mobile · experience · location · open position (or the Talent Pool) · resume
· a note; PURE `referralProblem`; multipart through `authFetch`). My Workspace sections += `referrals`; the employee
Dashboard hero gains **My project history** and **Refer a friend**. (4) **Access Control ▸ Users ▸ Manage ▸ Employees
record** (`UserManageModal.EmployeeLinkCard`): the linked record (Open · Unlink), records whose email matches (Link), or
**Create an Employees record from this login** — the fix for an employee who reads "Your login is not linked". Verified:
tsc green, vitest 5/5, `vite build` green, `dist/` rebuilt (`assets/index-QNoaKRI-.js`).

**27 Nov 2026 (night) — the employee portal, round 2; My team; the Customer Ledger by invoice date
(`crm/pages/reports/CustomerLedgerReport.test.ts` 5; server half in B-V2 `CLAUDE.md`):** five screenshot asks.
(1) **Open positions** (`EmployeePortal.tsx`): the card no longer says "ask TA" — a real JD shows its preview, a role with only
a file says "JD attached (N files) — open it below", a role with nothing shows no line; **Read the job description** renders
the text and then `JdFiles` — the JD files RMG / the customer attached, read INLINE (`FilePreviewPane`, tabs when several,
"Open in new tab" through `fileViewHref`); a role with files but no text opens on the file. `Role.jd_files`.
(2) **Refer a friend** (`MyWorkspace.ReferFriendPage`) renders `ReferFriend` alone — no workspace hero or section strip
(the strip lost its Refer a friend button; `?tab=referrals` still works as a link). `EmployeeHistory.EmployeeReferrals`
(staff: who the person referred, each name → the candidacy / candidate) sits under the career entries on Employees ▸ Project
History and Bench & Deployed ▸ History.
(3) **Employee Dashboard** (`pages/dashboard/EmployeeDashboard.tsx` rewritten): a deep navy → violet hero with the day, avatar,
standing pill and quick actions, beside a **"Where you stand"** card — three rings (days logged this week · resume % · open
tasks, red when overdue) and a streak line (PURE `logStreak`: consecutive working days logged, back from today or yesterday);
the week grid; four accent-bar tiles (tasks · open positions · applications · best AI score) reading `/api/my-workspace/home`
directly; a 3:2 grid — next steps (incl. "N of your team have not logged today") · my tasks · skills | **My team** snapshot
(managers: people · logged today · open · overdue, opens My team) · positions that fit · what I logged lately; the panel
dashboard for an Interviewer. `weekDays` / `tasksToShow` unchanged.
(4) **My team** (`crm/pages/MyTeam.tsx`, routes `my-team` + `my-team/:id`; `nav.EMPLOYEE_NAV` entry filtered by
`me.manages_people`): `PageHeader` with team counts, four stat cards (team · logged today · open tasks · resume incomplete —
each a flag), search + flag pills (Reports to me · No log today · Overdue tasks · Resume incomplete · On a project · Between
projects), cards ordered by attention (PURE `attentionOrder`: overdue tasks, then no log today) with level ("via <lead>"),
standing, overdue chip, logged-today dot, open tasks / resume / skills. The person page: header stats (project · days logged
this week — PURE `weekLogged` · open tasks · resume), **Assign a task**, sections Overview (7-day grid, where they are, open
tasks, recent log) · Tasks (assign / change / delete through `TaskDialog` + `TaskManageButtons`) · Daily activity · History
(Karnex timeline + the person's own entries read-only + HR education) · Resume (`ResumeEditor canEdit={false}` on
`/api/my-workspace/team/{id}/resume`).
(5) **Customer Ledger** (`crm/pages/reports/CustomerLedgerReport.tsx`, Reports card `customer_ledger`; the Revenue card is
Revenue alone again): period row (Financial year with an FY select · Quarter · Month · Custom dates · All time, ‹ › — PURE
`shiftAnchor`, `fyLabelOf`), Refresh · CSV · **Excel**; scope row Customer (active list) · Branch · Project (scoped to the
customer) · Employee · search · **More filters (n)** (payment status + stage as multi-chips, GST type, TDS, PO, Sales owner,
IRN, customer approval, grand-total range, days late, due window) with removable chips + Clear all (PURE `activeFilterCount`);
a six-tile money board (opening · basic + GST · grand total with the CGST / SGST / IGST split · received with the collection %
· TDS received / pending · closing with the overdue count); the table — Invoice Date · Invoice No. (→ invoice, PI under it) ·
Customer · branch · Project · employee · Work month · Basic · CGST · SGST · IGST · Grand Total · Received (+ date) · TDS
(+ pending / rate) · Balance (+ adjusted) · Due · status chip (+ days late, IRN) — with **Group by** (customer · branch ·
project · employee · work month · Sales owner; collapsible group rows with totals), sort, rows per page, a totals footer with
the opening and closing balance; filters kept per session (`reports.ledger`). PURE `ledgerQuery`, `money` (en-IN, 2 dp).
Verified: tsc green, vitest 5 + EmployeeHistory 5, `vite build` green, `dist/` rebuilt (`assets/index-BzEXjaYq.js`).

**26 Nov 2026 (latest) — failed sign-ins keep their message (`app.js?v=61`; server half in B-V2 `CLAUDE.md`):** the server
now answers a wrong password with **401** (was 200 + `error`). `js/core.js::apiFetch` clears the session and reloads the
page on a 401; that would have reloaded the login screen and lost "Invalid username or password." when the browser still
held an old token. A 401 from `/auth/login` or `/auth/register` (`isSignInCall`) is now left alone; every other 401 still
signs out. `hrAuth.js` needed nothing — `handleJson` already reads `error` whatever the status. Checked in jsdom: failed
login keeps the token and the message; a 401 from `/next` still clears it.

**28 Nov 2026 — My history = the career journey; bench follows recorded projects (`crm/components/workspace/
CareerJourney.test.ts` 3; server half in B-V2 `CLAUDE.md`):** screenshot report — Avinash recorded Harman_Project
(Apr 2021 – Dec 2025) and still read "5.6 years on the bench"; plus "redesign this page so employees engage". (1)
**`crm/components/workspace/CareerJourney.tsx`** — `MyHistory({toast, person, onChanged})` (My Workspace imports it from
here; the old two-card version left `EmployeeHistory.tsx`, which now exports `EntryForm`): a teal → indigo → violet hero
("N years · M projects", why it matters, Add a project / job / education / certificate, a **Profile strength** ring with
the next step), four stat cards (experience · projects — Karnex + recorded · skills on record · where you stand), **Your
journey** — ONE timeline of Karnex projects, the person's own entries and bench gaps (PURE `buildJourney`), newest first,
grouped by year with a "Now" group (`groupByYear`), filter pills with counts, legend, each card editable when it is the
person's (a project with no description gets "Describe what you did"; a running bench says "add the project you were on");
an aside — **Complete your profile** checklist (`historyStrength`: project 25 · descriptions 20 · skills 15 · job 15 ·
education 15 · certificate 10, each line opens the right form or entry), **Skills you have used** (`skillCounts`) and
**How your bench time is counted**. Saving reloads the hero (`onChanged`). (2) `BenchParts.standingOf(row)` (PURE) — Karnex
project · self-recorded project · bench since … · last on … — used by the My Workspace hero, the employee Dashboard, My team
and the home tile; `HistoryTimeline` draws `own_project` items teal with a "Self-recorded" / "Before Karnex" chip;
`BenchRow` gains `own_projects_count` / `own_current` / `own_last_project`. Bench & Deployed: a "Self-recorded project"
chip instead of bench days, and "Projects so far" counts both. Verified: tsc green, vitest 3/3, `vite build` green, `dist/`
rebuilt (`assets/index-C1wI4IIz.js`).

**30 Nov 2026 — Bulk upload fills missing employee details (`crm/components/employee/EmployeeBulkUpload.test.ts` 2; server
half in B-V2 `CLAUDE.md`):** `EmployeeBulkUploadModal` (Modal `xl`, emerald `DialogHero` with the Download → Fill the blanks →
Upload & check → Save flow) replaces the old `BulkEmployeeUploadModal` in `Employees.tsx`. Step 1 three download cards
(`DOWNLOADS`: Employees with missing details = `export?status=active&missing_only=true` · Every employee · Blank sheet for new
people) through the page's `downloadXlsx`; step 2 a drop zone (PURE `fileProblem`: .xlsx, ≤ 10 MB) and the mode radios (fill
/ overwrite); **Check the file** posts `dry_run=true` and shows `ResultView` (five stat tiles, the fields each person will get
as chips, "Different from the record — kept", failures with the server's reason, view-only columns not read); the button then
reads "Save N employees" (PURE `changeCount`; disabled when nothing would change) and posts for real; the saved view links
every person and offers "Upload another file". The Export button already downloads every field (server). `dist/` rebuilt
(`assets/index-a8ljXN2g.js`).

**30 Nov 2026 (later) — SOW / PO billing: Billing plan card, invoice dialog with a typed number (`crm/lib/billingPlan.test.ts`
3; server half + migration 0166 in B-V2 `CLAUDE.md`):** user ask (Brakes India, no timesheets). (1) **`crm/lib/billingPlan.ts`**
(PURE): types `BillingPlan` / `PlanItem` / `DraftRow` / `LineDraft`, `splitEven` (last part takes the paise),
`monthlyRows(start, end, total)` (one row per month dated the month end, "Monthly fee — Apr 2026"), `parsePercents` (must
add up to 100), `milestoneRows` (amounts by %, dates spread over the PO), `planProblem` (the server's rules), `linesTotal`,
`invoiceProblem` (number typed · not taken · project · dates · lines · within the PO balance), `rupees`, `STATE_LOOK`.
(2) **`components/invoice/BillingPlanCard.tsx`** on the PO page (`Finance.PODetailPage`, before Linked Invoices; edit =
`useCanAct("pos","edit", Finance)`, raise = `useCanAct("invoices","edit", Finance)` and PO Active): header, tiles PO value ·
Planned · Invoiced · To raise, a note when other invoices drew the PO outside the plan, the rows (description · % of PO ·
planned date · amount before GST · state chip · invoice link + stage · **Raise invoice**), an empty state with "Make a plan";
edit mode: quick fill of what is not invoiced (equal monthly over the PO dates, or milestones from "30, 40, 30"), editable
rows (amount ⇄ % of PO kept in step), raised rows locked green, "Plan ₹x of ₹y", Save → `PUT …/billing-plan`.
(3) **`components/invoice/ManualInvoiceDialog.tsx`** (`mode="new" | "plan"`, Modal xl, emerald hero + flow Invoice →
Customer approval → IRN → Payment mapped): 1 **Invoice number** (typed, `useInvoiceNumberCheck`, "Use the next number"
chip) · 2 customer → project → PO (new) / project (plan) · 3 invoice + due date (blank = credit days, the date shown) ·
4 lines (description with picks, qty, rate, amount; one line on a plan row with "the plan said ₹x" when changed) · round off;
aside: before GST · GST at the PO slab · total, PO left now → after, what happens next; footer names what is missing;
Ctrl+Enter. Replaces `Finance.InvoiceFormModal` (deleted — it took one amount, no number, and a tax box the server
ignored). (4) **Pending work**: stage `sow_to_raise` ("PO billing due", teal, Finance lane, step "Tax invoice", button
**Raise invoice** → `pos/{po_id}`); `PendingRow.po_id` / `plan_item_id`. Rendered from a harness (card, edit, raise, new,
dark) with no console errors; `dist/` rebuilt (`assets/index-BMS1hJAX.js`).

**30 Nov 2026 (last) — "Amount received" in the TDS pop-up (`crm/components/invoice/TdsDeduction.test.ts` 3; server half in
B-V2 `CLAUDE.md`):** `TdsDeductionModal` step 2 is now "How the TDS is worked out" with THREE cards — Value before GST ·
Invoice total · **Amount received · you type it**. The third shows a big amount box ("Amount received from <customer> for
<invoice>"), Section, one-tap fills (balance less 10 % / 2 % of the value before GST), and the sum "Open balance − received =
TDS ₹x · that is N % of the value before GST · ₹y is mapped to this invoice as cash"; the aside reads "TDS (N %) rest after ₹y
received" and To receive = the typed amount; the footer names the server's refusals (nothing typed · whole balance · part
payment > 30 %). PURE `receivedSplit`, `tdsPayload` (the ONE body for a choice — `received_amount` + `tds_base: "received"`,
no rate), `tdsChipText`, `tdsBasisText` (TDS detail pop-up + invoice page), `MAX_TDS_RATE`; `TdsChoice.received`. Add
received amount (`CustomerReceipts.tsx`) and Map invoices (`ReceiptWorkbench.tsx`): choosing it sets that invoice's "Amount on
this invoice" to the received amount and locks it (Change reopens the pop-up; switching back unlocks); the chip reads
"Received ₹x · TDS ₹y (N %) pending from client". `dist/` rebuilt (`assets/index-DoRBQQjL.js`).

**30 Nov 2026 (latest) — T&M or SOW project; Milestones tab; invoices without Rate / Qty (`crm/lib/milestones.test.ts` 3;
server half + migration 0167 in B-V2 `CLAUDE.md`):** user ask with a screenshot of Raise invoice. (1) **`crm/lib/milestones.ts`**
(PURE): `BillingModel`, `BILLING_MODELS` (title · short · sub · points), `billingModelOf` / `billingModelLabel`, types
`PoOption` / `Milestone` / `MilestonesData` / `MilestoneDraft`, `MILESTONE_PICKS`, `newDraft`, `milestoneProblem`,
`draftsProblem` (blank rows skipped), `filledDrafts`, `draftsTotal`, `splitContract(total, "3" | "30, 40, 30")` (last part
takes the paise), `gstPreview(amount, slab, roundOff)`, `milestoneInvoiceProblem`, `poLine`. (2) **`EditProjectWizard.tsx`**:
`billingModel` state (from `initial.billing_model`); create = Project Details (with `BillingModelChooser` on top — two big
radio cards, T&M indigo / SOW teal) → T&M: Leave & holiday · Billing properties · Map employees; SOW: **Milestones**
(`MilestonesStep`: quick fill + rows description · date · amount) · Map employees (no rate / unit for SOW — posted with rate 0);
create posts `billing_model`, skips leave policies for SOW and posts each milestone (best-effort, toast names failures). Edit
starts with a **How the project is billed** step (amber note when the type changes); a SOW project has no policy steps and the
PUT sends `billing_model` without the policy fields. `maxReached` follows the section count. (3)
**`crm/components/ProjectMilestones.tsx`** — `ProjectMilestonesTab({projectId, projectName, customerName, notify})`: gradient
band (Add milestone), four stats (all milestones + PO value · invoiced with a progress bar · still to invoice · next
milestone) and a strip one segment per milestone coloured by state; filter pills All · To invoice · Invoiced; a numbered
timeline of cards (description, date, `STATE_LOOK` chip, PO chip or "PO picked when invoicing", amount before GST; invoiced →
invoice link · date · total with GST · stage · Open invoice; else **Generate invoice** (`can.raise`) and Edit / Delete
(`can.edit`)); empty state explains the four steps. `MilestoneDialog` (emerald dialog kit: what it is for with picks · amount
before GST with the GST preview · due date with month-end picks · optional PO + note) and `MilestoneInvoiceDialog` (xl: invoice
number checked while typed + "Use the next number", invoice / due date (blank = credit days), the PO as cards (`PoCard`: balance
bar, "not enough", This project / Expired), round off; aside: total with GST, before GST, GST, the invoice line, PO left now →
after, what happens next; posts `…/milestones/{id}/invoice`). (4) `Projects.tsx`: list column **Billed by**
(`BillingModelChip` T&M · timesheets / SOW · milestones, filter `billing_model`), billing frequency reads "By milestone" for
SOW; detail eyebrow "SOW project · …", tab **Milestones** instead of Timesheet (same sub-tab key `timesheets`), Overview shows
Billed by and hides the timesheet policy rows for SOW. (5) `ManualInvoiceDialog`: lines are Description + **Amount before GST**
(qty always 1; `invoiceProblem` says "enter the amount"). (6) Pending work: `sow_to_raise` reads "Milestone due" and opens
`projects/{id}?tab=milestones` (Generate invoice), a PO plan row still opens the PO. tsc green, vitest milestones 3 +
billingPlan 3 + PendingWorkPanel 4, rendered (tab, empty, add, generate, create steps) with no console errors; `dist/` rebuilt
(`assets/index-CXzjDFfX.js`).

**30 Nov 2026 (final) — the TDS pop-up's Amount received takes any amount; no Section box there (`TdsDeduction.test.ts`
re-pinned; server half in B-V2 `CLAUDE.md`):** `receivedSplit` no longer refuses a TDS above `MAX_TDS_RATE` % of the value before
GST (only nothing typed and the whole open balance), and the "Section (optional)" box is removed from the Amount received card
(the two rate cards keep theirs). `dist/` rebuilt (`assets/index-Cd6Gxofa.js`).

**30 Nov 2026 (after final) — the Employees record card links any record; "Not Found" explained (`crm/routeMissing.test.ts`
1; server half in B-V2 `CLAUDE.md`):** reported — a new Employee login (Payal) read "not linked" everywhere and "Not Found"
on Refer a friend and in Manage ▸ Employees record. The backend was older than the dashboard (its routes did not exist).
(1) `crm/api.ts`: `isRouteMissing(body, status)` (404 whose body is exactly `{detail: "Not Found"}` — the server never sends
that text itself) → `ROUTE_MISSING_MESSAGE` ("This screen needs a newer server — restart or deploy the backend"), for every
CRM call. (2) `UserManageModal.EmployeeLinkCard`: `EmpLinkRow` (name · Emp ID · inactive · official + personal email · Link /
"linked to another login"); when not linked, "Same name, another email — is this them?" (`name_matches`) and **Find their
Employees record** (debounced 350 ms `?q=`, ≥ 2 characters) above "Create an Employees record from this login". `dist/`
rebuilt (`assets/index-trGCaO1T.js`).

**30 Nov 2026 (latest-final) — part payment in the TDS pop-up; GST vs value before GST on the invoice (`TdsDeduction.test.ts`
now 7; server half + migration 0168 in B-V2 `CLAUDE.md`):** Finance report — a customer paid only the GST now and the rest
later. (1) `TdsDeduction.tsx`: `TdsBase` += `"part"`; PURE `partPayment(inv, amount)` (mirror of
`services/payment_split.split_payment`: open GST / base, gst_first · pro_rata · final · no_gst, GST + base now, still due per
side, round off, `next` at 10 % / 2 %, problem when nothing typed or it pays the whole balance), `sendsTds`, `locksCash`,
`HIGH_TDS_PCT` 20; `tdsPayload` returns null for a part payment; `tdsChipText` "Part payment ₹x · no TDS now · the rest stays
due". `TdsDeductionModal` step 1 is **What did the customer pay?** — Yes TDS · No TDS · **Part payment** (choose mode only;
the invoice page's record-TDS mode has two). Part: sky hero + flow Invoice → Part paid now → Rest due → Rest paid (less TDS),
step 2 "How much was paid now" with picks "just the GST" / "half", `PartSplitTable` (Invoice · Paid earlier · Paid now · Still
due × Value before GST · GST · Total + why it split that way + "When the rest comes" expectations), aside "Mapped now" / "Still
due — invoice reads Partially paid", footer "Use · map ₹x now". "Amount received" above 20 % TDS shows a rose box — **Record ₹x
as a part payment** or tick "It really is TDS" (required to save). `TdsInvoice` / `InvoiceOption` gain `gst_paid`,
`tds_deducted`, `settled_adjustment`. (2) Add received amount (`CustomerReceipts.tsx`) and Map invoices (`ReceiptWorkbench.tsx`):
a part payment locks the invoice's amount to the typed one (`locksCash`), sends no TDS (`sendsTds`), and "To receive" reads
the part amount. (3) **`crm/components/invoice/MoneyParts.tsx`** — `MoneyPartsCard` (two bars Value before GST / GST: received
· still due; how it was counted; "Still to come: at 10 % TDS expect ₹x"), PURE `paymentSplitText` ("GST only", "GST ₹x ·
before GST ₹y"), `sharePct`; the invoice page shows the card above Payment History and a **Paid for** column. `dist/` rebuilt
(`assets/index-vTgq18i8.js`).

**1 Dec 2026 — the payment pop-up made simple (`TdsDeduction.test.ts` now 10, new `QuickPayment.test.tsx` 3; no server change):**
Finance found the three-card TDS pop-up confusing. `TdsDeductionModal` is now a wrapper: choose mode opens **`QuickPaymentModal`**
(record mode and a TDS on the invoice total keep the old view, renamed `TdsDetailedModal`, reachable from "Other ways (TDS rate, TDS on
the invoice total)" with a "Back to the simple view" link). The simple pop-up: emerald hero "How much did <customer> pay for <invoice>?",
three figures (invoice total · received so far · still due), ONE big amount box (focused, selected) prefilled by PURE `startAmount` —
the earlier choice, else what is left on the received amount (`available` prop, passed by Map invoices and Add received amount = the
receipt's amount minus what the other ticked invoices take), else the balance; one-tap fills (PURE `quickFills`: All of this received
amount · Whole balance · Balance less 10 % / 2 % TDS · Just the GST). PURE **`readPayment(inv, amount, {available, rates})`** decides:
nothing / more than the balance / more than the receipt has left (each a plain-words refusal), **full** (clears the invoice →
choice `base: "full"`, cash locked, no TDS — new `TdsBase`; `sendsTds` false, `locksCash` true, chip "Paid in full ₹x · no TDS"), or
**short** — then one question "The other ₹x is…": **Coming later** (part payment) or **TDS taken off** (`base: "received"`), auto-picked:
a rest equal to a usual rate (`USUAL_TDS_RATES` 10 · 2 · 1 · 5 + the customer's sections, ±₹1) → TDS with that rate's section, anything else →
Coming later ("Likely" badge); TDS already booked → only Coming later; an unmatched rest above 20 % as TDS needs a "confirmed it really is
TDS" tick. An aside shows the result live: "<invoice> reads Paid / Partially paid", cash mapped now, TDS pending or still due, the GST /
value-before-GST split and what to expect next time. The confirm button says the outcome ("Map ₹2,00,000 · ₹40,464 still due").
`CustomerReceipts.dueFor` treats "full" like a part payment. `dist/` rebuilt (`assets/index-Ci9Kg5L5.js`).

**2 Dec 2026 (later) — ledger columns, no Financial Reports card, month-true chips (`CeoInsightPage.test.ts` +2; server half
in B-V2 `CLAUDE.md`):** (1) `reports/CustomerLedgerReport.tsx`: columns Invoice Date · Invoice No. · Employee (PO under it) ·
Work month · Basic · CGST · SGST · IGST · Grand Total · Received · TDS · Balance (closing under the footer balance); Customer ·
branch, Project, Due · status (and `STATUS_TONE`) removed; the filters are unchanged. (2) `CrmReports.tsx`: the Financial
Reports card is gone (`FINANCIAL_TAB` removed; an old `?tab=financial` falls to the first card); its permission still opens
the Customer Ledger. The `finance-reports` route stays. (3) `CeoInsightPage.TablePanel`: PURE `scopedSegments(segments, rows,
narrowed)` — with a month bar or tile focus the chips (and "All") count and sum only the narrowed rows (amount from the
server's `amount_key`); with no focus the server's counts stand. Reported: April's Revenue drill read "All · 283 · Paid · 140"
while showing 39 April rows.

**3 Dec 2026 — training library, module tests, the employee's courses (`crm/components/training/LearningParts.test.tsx` 3;
server half + migration 0171 in B-V2 `CLAUDE.md`):** (1) **`crm/components/training/LearningParts.tsx`** — types
`TrainingFile` / `ProgressRow` / `Assignment` / `CatalogueCourse`; PURE `courseLine`, `unanswered`; `FileViewer` (video /
audio with our own player, Office files from OneDrive in the Graph preview iframe, PDF / image / Word / text through
`FilePreviewPane` on the signed URL, anything else Download); `TakeTestDialog` (xl, all questions on one page, radio
options, "N not answered" hint, result with every right answer and why, Take it again); `ModuleViewer` (wide: file list +
viewer, Take the test / Mark complete); **`MyLearning`** (a gradient card per active course with a progress bar and the
modules as numbered steps — done ✓ / open / locked, due and last score — Start / Continue / Review; finished courses
folded); `AssignTrainingDialog` (course cards, module checklist, due picks 2 weeks / 1 month / 2 months, note, "Only a
pass opens the next module" switch — off by default); `LearningProgressPanel` (each course with %, overdue, a module table
with every test score, cancel). (2) **`crm/pages/TrainingLibrary.tsx`** — `CourseLibraryView`: `OneDriveCard` (amber
"not connected — the server needs MS_GRAPH_*" until set; Folder settings owner / path / share link; **Sync from
OneDrive**), "Course without OneDrive" (works before OneDrive is connected), course cards (source, modules, tests
approved, learning now, "N test(s) to approve") with their modules and `testWords` chips; `ModuleDialog` (files open
inline, upload for hand-made courses, description + key points, `TestEditor` — Draft with AI (count), edit question /
options / right answer / why, add, pass mark, Save (back to draft), Approve, Back to draft; PURE `questionProblem` = the
server's rule). (3) Wiring: `BenchDesk` view `courses` ("Courses · OneDrive library", "Training" pill renamed "Training
plans") and person section `training` ("Training courses" → `LearningProgressPanel` on `/api/training-library`);
`MyTeam` person section `training` on `/api/my-workspace/learning/team/{id}`; `MyWorkspace` ▸ Training = `MyLearning` then
the older skill plans (`MyTraining hideEmpty`). `dist/` rebuilt (`assets/index-BT4t8kzS.js`).
**Later:** reported "Give training shows no OneDrive courses" — the dialog reads only courses already in Orbit, and the
server log showed no Courses-page visit or Sync yet. The empty state now says so with a link to `bench?tab=courses`, and the
due-date step is numbered 2 when no course is picked. `dist/` rebuilt (`assets/index-Bp_vdmVB.js`).

**4 Dec 2026 — files open one by one (`LearningParts.test.tsx` now 5; server half + migration 0172 in B-V2
`CLAUDE.md`):** reported — every CAN video was open and CAN-TP opened after one Day-1 test. (1) `LearningParts.tsx`:
`TrainingFile` / `ProgressRow` carry the per-file progress (`status`, `label`, `has_test`, `questions`, scores) and
`files_total` / `files_done` / `final_test` / `final_ready`; PURE `nextWords` (what opened next), `startIndex` (the file to
show first). **`ModuleViewer` rewritten**: aside = a progress bar + `StepButton` per file in order (✓ done, number = open,
🔒 locked and disabled — no URL from the server) and a last "Module test" step when one exists (locked until every file is
done); right = the file + a bar with the one thing to do — **Take the test (N questions)** (`TakeTestDialog fileKey`) or
**Mark as done** (`…/files/{key}/complete`); after a test the module reloads and moves to the next open file. Opening a file
posts `…/files/{key}/open` once. `TakeTestDialog` takes `fileKey` (`?file_key=`), its hero says "Test on this file",
`onDone(result)`; the result line uses `nextWords`. `ModuleStep` shows "N of M files done" and "Opens when the module before
is finished"; `courseLine` adds files. `LearningProgressPanel` shows each module's files as numbered chips with status and
last score. (2) `TrainingLibrary.tsx`: the module dialog lists the files in order with each file's test chip; picking one
opens **`FilePanel`** (the file, "Key points of this file", its `TestEditor` with `fileKey`); section 3 is the optional
module test. `TestEditor` takes `moduleId` / `test` / `fileKey` / `keyPoints`; PURE `moduleTestWords` for the course list,
course header shows "N test(s) to approve" and "N file(s) without a test". `dist/` rebuilt (`assets/index-C3zjfdMe.js`).

**4 Dec 2026 (later) — ₹ / $ POs, GST 0 % under LUT, one PO divided between employees (`crm/lib/currency.test.ts` 4;
server half + migration 0173 in B-V2 `CLAUDE.md`):** **`crm/lib/currency.ts`** (PURE): `CURRENCIES`, `currencyOf`,
`symbolOf`, `isForeign`, `fmtMoney(v, code)` (₹ en-IN / $ en-US), `toInr`, `rateProblem` (the server's rule), `isZeroRated`
(blank ≠ 0), `sharesProblem` (one row per person, > 0, total ≤ the PO value), `splitEqually` (last share takes the paise).
**PO form** (`Finance.POFormModal`, now exported for the harness): Commercial Details ▸ PO value gains **Currency** (₹ Rupees /
$ Dollars radio chips, locked once the PO has invoices) and the PO value label follows it; GST: picking **GST 0%** replaces
the Supply choice with a green "No tax on this PO's invoices — LUT line" card and the calc strip reads "0 % · LUT"; new
**Employees on this PO (optional)** group — "Divide this PO between employees" → rows of employee (SearchableSelect) + share
(in the PO currency), Add employee, Split equally, "x of y divided", the server's error words, checked on Next; the live strip,
calc and Review print in the PO currency (Review adds Currency and "Divided between"). Posts `currency` + `employee_shares`.
The `icon="hash"` on the chip fields (Currency, PO Type, Tax Slab) is gone — it sat on top of the first chip. **PO page**:
money in the PO currency, Currency + "0 % · export under LUT" facts, a "Divided between employees" card (each person: invoiced of
share, left, bar). **Lists**: PO and invoice rows print `rowMoney(row, v)` ($ for a dollar row). **Invoice page**: amounts in the
invoice currency, a "in ₹ at ₹x / $" header stat, a Currency fact, `InvoiceGstSection` takes `currency` / `zeroRated` / `lut`
(0 % rows + the LUT line). **Sheet** (`components/invoice`): `utils.setSheetCurrency` (set by `TaxInvoiceDocument`) makes
`formatINR` print "USD 40,000.00" and `amountInWordsINR` the US-dollar words (`amountInWordsUSD`); `AmountWords` shows the
currency code and the LUT line; `InvoiceData` gains `currency`, `zero_rated`, `lut_line`. **Rate**:
`components/invoice/ExchangeRateField.tsx` (sky card, "rupees for 1 USD", live "$x = ₹y") in `ConvertProformaModal` (new
props `currency`, `grandTotal`), `ManualInvoiceDialog` (`PlanContext.currency`, PoRow currency) and the milestone invoice
dialog; round-off is hidden for a dollar invoice; the button stays off until a rate is typed. **Raise Proforma**:
`PoPicker` PO cards show "In $", "GST 0 % · LUT", "Their share: $x left of $y" / "Divided — no share for this employee".
**Add received amount**: a ₹ INR / $ USD switch beside the amount (starts in $ when every open invoice is in $), the invoice list
shows only that currency, posts `currency`. Settings ▸ Invoice ▸ "Export under LUT (GST 0 %)": LUT number + the printed line.
Verified: tsc green, eslint 0 errors, vitest currency 4 + TimesheetApprovals 18 + invoice tests, the PO form rendered at 1440 px
(0 % and 18 %, shares) with no console errors; `dist/` rebuilt (`assets/index-Df_E7Vkj.js`).

**5 Dec 2026 — self-filling PO shares, every employee in the pickers, project currency, Edit project ▸ Team
(`crm/lib/currency.test.ts` now 5; server half + migration 0174 in B-V2 `CLAUDE.md`):** three screenshot asks.
(1) **PO ▸ Employees on this PO**: PURE `currency.autoShares(rows, total)` (the PO value split equally between the rows
that name an employee — every row while nobody is picked) + `sameShares`; `POFormModal` keeps `sharesAuto` (true for a
new division, false for saved shares or once an amount is typed) and an effect re-splits on every pick / PO-value change;
a green "Split equally by itself — type an amount to change it" chip, else **Split equally again**. (2) ⚠️ **Pickers that
held 100 people**: `crm/lib/employeeOptions.ts` — `useEmployeeOptions()` / `loadEmployeeOptions()` (every page via
`fetchAllMaster`, cached per page load, working people first, "· Emp ID", "(Relieved)"), PURE `toEmployeeOptions`. Used
by Projects ▸ Team ▸ Assign employee (now a `SearchableSelect`, people already on the project left out) and the Team
step; Map Employee (`ProjectEmployees.tsx`), the branch timesheet tab and Leave Applications page their lists too.
(3) **`EditProjectWizard`**: `currency` state (`initial.currency`, re-read from GET); `ProjectCurrencyChooser` (₹ Rupees /
$ Dollars radio cards) under the T&M / SOW choice on create and on Edit ▸ How the project is billed (amber note when
changed: rate numbers are not converted, refused once invoiced); create posts `currency`, edit sends it only when changed;
Map Employees rate label "Billing rate ($)"; SOW milestones step in the currency. Edit sections: How billed → **Team** →
Start date → policies. **`crm/components/ProjectTeamStep.tsx`** — the team as cards (rate in the project currency,
Active / Exited); **Change employee** (search every employee, reason with picks → `POST …/change-employee`), **Remove**
(`ConfirmModal` → `DELETE /api/projects/employees/{pe}`), both hidden with the server's `change_block` in amber once the
person has submitted / approved / invoiced work; **Add employee** (employee · onboarding · rate ($/₹) · unit · location →
`POST …/employees`); `data-wizard-enter-off`; PURE `addableOptions`. (4) Rates in the project currency: Projects
Overview "Currency" fact, Team tab `RateHistory currency=` / `fmtMoney`, Assign employee rate field, Map Employee shows a
"type every rate in $" note for a dollar project, `ProjectMilestones` prints every amount in `data.currency`
(`MS_CURRENCY`). `PoPicker`: `currency_mismatch` → "Not the project's currency" chip (the server marks it not selectable).
Verified: tsc green, vitest currency 5 + ProjectEmployees + TimesheetApprovals 25, Edit project rendered (currency choice,
Team step, change panel, blocked member) with no console errors; `dist/` rebuilt (`assets/index-Cmq1P_1O.js`).

**5 Dec 2026 (later) — $ on a dollar timesheet, working people only, blank GSTIN gone, State + Add
(`crm/lib/sheetCurrency.test.ts` 3; server half in B-V2 `CLAUDE.md`):** four screenshot asks. (1)
**`crm/lib/sheetCurrency.ts`** — `setSheetCurrency(code)`, `sheetCurrency()`, `isSheetForeign()`, PURE
`sheetMoney(v, code?)` ("$8,400" / "₹2,40,000", cents only when present). `Timesheets.tsx`: `inr` = `sheetMoney`;
`TimesheetDetailPage` sets it from `ts.currency` on every render (back to INR on unmount); `PoSelectModal` sets it from
`po-options.project_currency` and gives back the page's value on close; for a foreign sheet the round-off and per-day
round-off are hidden and never sent. `PaymentBreakdownModal.rupee` and `SplitAcrossPos` money use it too. (2) Project
mapping lists WORKING employees only (user ask): `employeeOptions` (`?is_active=true` + filter — Assign employee, Edit
project ▸ Team), the New Project Map Employees step, Project Employees ▸ Map Employee. The PO shares picker keeps relieved
people (backfilled POs). (3) `invoice/BuyerCard.partyTaxLines` (PURE) — the buyer / shipping cards print GSTIN / PAN /
State only when set. (4) State / Province `SearchableSelect`s gain `allowAdd` (customer form ×2, Customers page, branch
wizard, employee address). `dist/` rebuilt (`assets/index-D-2fLlHt.js`).


**5 Dec 2026 (latest) — export (LUT) invoices without GST rows (`invoice/ExportSummary.test.ts` 2; server half in B-V2
`CLAUDE.md`):** `invoice/GSTSummary.tsx` — PURE `exportRows({currency, lutNumber, exchangeRate, grandTotalInr})` and
`ExportSummary` (blue "Export of Services" box: Tax treatment · Place of supply · LUT No. · Billing currency · on a tax invoice
the exchange rate + value in INR, then the LUT note); `TotalsPanel zeroRated` = Sub Total · GST "Not applicable (LUT)" · Round
Off · "Total Amount Payable". `InvoicePage.TaxInvoiceDocument` uses them when `data.zero_rated`; `AmountWords zeroRated` drops
"Tax Amount (In Words)"; `InvoiceHeader` prints an "Export of services · under LUT · no GST" tag under the title. `InvoiceData`
gains `lut_number`, `lut_note`, `exchange_rate`, `grand_total_inr`. Finance's invoice page card (`InvoiceGstSection`) and the
Payment breakdown ("GST · Not charged") follow. `dist/` rebuilt (`assets/index-DCWMqlbu.js`).

**6 Dec 2026 — the module test over every file (`crm/pages/TrainingLibrary.test.ts` 2, `LearningParts.test.tsx` +1;
server half in B-V2 `CLAUDE.md`):** `TrainingLibrary.tsx`: `ModuleRow` / `ModuleFull` / `Course` / `Q` carry
`module_test_required`, `module_test_missing`, `module_test_per_file`, `module_test_sources`, `module_tests_missing`,
`src` / `src_key`; PURE `groupBySource`; `moduleTestWords` says "File tests ready · module test to write / approve";
`TestEditor moduleTest={{perFile, files}}` — no count box ("5 new questions × 6 files = 30"), "Draft module test with AI",
the files as chips and a "From <file>" heading where the source changes; the module dialog's step 3 on a 2+ file module is
"Module test — 5 new questions from every file" with an amber line saying what is missing and the hero flow File tests
approved → Module test drafted → approved → employees; the course card adds "N module test(s) not approved".
`LearningParts.tsx`: `ProgressRow.final_required` / `final_waiting`, `Result.module_test_waiting`; the module viewer
always lists "Module test — all files" on a 2+ file module ("Being prepared — you will be told" while waiting, an amber
panel instead of the start button), the footer and `nextWords` say so. dist rebuilt (`assets/index-mQoiHNj_.js`).

**6 Dec 2026 (later) — Test results tab (`crm/components/training/TestResults.test.ts` 2; server half in B-V2 `CLAUDE.md`):**
**`TestResults.tsx`** — `TestResultsPanel({url, employeeName})`: four stats (tests taken · passed · average score with
right / asked · best score), search (module · file · question words), course select, All / Passed / Not passed, "Latest
attempt only", "Wrong answers only", Open all / Close all; tests grouped course → module (PURE `groupResults`,
`filterResults`), each a card (file or module-test icon, date, attempt N of M, x of y right, pass mark, score chip) that opens
to every question with all options — the right one green "Right answer", theirs "Their answer" (red when wrong), "Not
answered", the why, and the source file on a module-test question. Mounted as section **`tests` "Test results"** after
Training courses on `BenchDesk.BenchPersonPage` (`/api/training-library/results?employee_id=`) and after Training on
`MyTeam.MyTeamPersonPage` (`/api/my-workspace/learning/team/{id}/results`). dist rebuilt (`assets/index-DhvgwWWE.js`).

**7 Dec 2026 — deployed by `B-V2/ops/deploy_production.sh` (no frontend change):** the script resets this repo on the EC2
box to `origin/main`, runs `npm ci && npm run build` in `frontend/admin-dashboard` as the repo owner (the app is not restarted
if the build fails) and checks `/admin/` and `/careers` through nginx afterwards. See B-V2 `CLAUDE.md`.

**7 Dec 2026 (latest) — every file ends with a test; the employee's own test results (server half in B-V2 `CLAUDE.md`;
tsc green, vitest not run — this shell lacks rollup's linux binary):** `LearningParts.ModuleViewer`: the emerald "Mark as
done" button is replaced by **"I've finished it — get my test"** (same `…/files/{key}/complete` route, which now only tells
RMG) and, after pressing it, an amber "Test being prepared" chip; the file panel is amber with "Every file ends with a test…
you will be told when the test is ready"; the footer says "finish each and take its test". `TrainingFile.test_waiting`.
`TestResults.TestResultsPanel` takes `mine` ("you", "Your answer"); My Workspace ▸ Training mounts it on
`/api/my-workspace/learning/results` between the courses and the skill plans.

**7 Dec 2026 (last) — the test appears by itself (server half in B-V2 `CLAUDE.md`; tsc green):** `LearningParts.ModuleViewer`:
opening a file with no approved test calls `…/files/{key}/open` (every time, until it has one — that starts the writing); while
the open file has no test the panel reads "Your 10-question test on … is being written now from what the video says — usually a
minute or two; Take the test appears here by itself", a spinner chip "Writing your test…", and the module re-reads every 10 s
(visible tab only); when the test arrives, a toast "Your test on … is ready" and the normal **Take the test** button. The
"I've finished it — get my test" button is gone.

**7 Dec 2026 (end) — "My test results" in plain sight (UI only):** the employee's results panel sat under every course
module, off screen. `MyWorkspace.TrainingSection`: two big tab cards at the top of Training — **My courses** (the courses +
skill plans) and **My test results** (`TestResultsPanel mine` on `/api/my-workspace/learning/results`: score per test,
average / best, filters, every question with their answer, the right answer and why); remembered in `?sub=` (`usePageTab`).

**7 Dec 2026 (end, later) — "My test results" is its own tab:** user ask — a tab beside Training. The two-card switch inside
Training is removed; `MyWorkspace` section `tests` ("My test results", ClipboardCheck) right after Training renders
`TestResultsPanel mine` on `/api/my-workspace/learning/results`. B-V2 `access_registry.SUB_TABS["my-workspace"]` gains
`tests` so Access Control can switch it off.


**9 Dec 2026 — Office training files as PDF; Reports ▸ Candidate Billing Data.** See §0. tsc green.

**11 Dec 2026 (evening) — the employee area from the four mock-ups (`crm/pages/employee/parts.test.ts` 4; UI only, no server change):**
user report — the morning's employee redesign existed only as pictures. Built for real for an employee-only login (`isEmployeeOnlyLogin`):
(1) **`crm/pages/employee/parts.tsx`** — `useWorkspace`, `useGet`, PURE `scoreBand` (≥75 strong green, ≥60 good amber, else red) / `BAND_*`,
`topicOf`, `scoredInterviews`, `topicAverages`, `APP_STEPS` + `appStep`, `firstName`, `karnexLine` ("with Karnex since Jan 2026 (trainee) ·
full-time from …"), `initials`; atoms `Ring`, `ScoreRing`, `PageTitle`, `Panel`, `UnderTabs`, `Stat`, `NotLinked`, `LoadingBlock`.
(2) **Home** (`dashboard/EmployeeDashboard.tsx`, PURE `weekDays` / `tasksToShow` / `logStreak` kept): gradient hero with Log today's work ·
Continue <course> · My latest report and three rings (days logged · resume · course), "Do next" (≤ 3), "My AI interview scores" bars (last 12) with
best / latest / strongest / work on, Learning, Positions that fit you, Interviews I take (interviewer), My team.
(3) **`crm/pages/EmployeeArea.tsx`** — `MyWorkPage` (Daily log | My tasks), `MyLearningPage`, `MyReportsPage` (AI interview reports — four
stats, score bars, topic by topic, the list with topic filter + sort, Open report → `InterviewReportModal` | Training test results | Learning plan),
`MyProfilePage` (header + profile strength; Career journey (`MyHistory compact`) | Resume | Personal details | Skills). Routes `my-work`,
`my-reports`, `my-learning`, `my-profile`.
(4) **Open positions** (`EmployeeOpportunities.tsx`): filters in the header, `OpenPositions variant="list"` (`RoleRow`: fit ring, ✓ / × skills)
beside `ApplicationsPanel` (5-step bar) + `ReferCard`.
(5) **Sidebar** (`nav.ts` `group`, `EMPLOYEE_NAV` regrouped; `CrmApp.useEmployeeBadges`: "Log today", report count, "N fit", feedback due).
`MyWorkspacePage` sends an employee's old `my-workspace?tab=` link to the matching page (`EMPLOYEE_AREA_FOR`); staff keep My Workspace.
`App.tsx`: an employee-only login has no top-bar tabs (the `candidates` view stays allowed for old links). Checked: tsc green, eslint 0
errors on the device; vitest and vite build not run here (npm registry blocked) — `rebuild_all.bat` builds `dist/`.

**11 Dec 2026 (night) — the employee area made to look like the mock-ups (UI only; no server change):** user screenshot of the live Home
vs mock-up 1. (1) **One top bar**: `PlatformTopBar` takes `employee` — a wide "Search positions, courses, reports…" button (Ctrl K; the
palette lists the employee pages, group "My pages") and a `#kx-topbar-bell-slot` before the account menu; `CrmApp` portals the
`NotificationsBell` into it and hides its own header bar on desktop (`md:hidden`) for an employee-only login. (2) **Light sidebar** for an
employee: `bg-surface-1` + border, no "Karnex" row, `CrmNavLinks light` (brand-50 pill, 15 px), the name card right under the links
(`SidebarUserBlock subtitle` = "Designation · Emp ID" from `useEmployeeCardLine`). (3) Every employee page `max-w-[1920px]` (was 1300–1500).
(4) Home: `isInterviewer` also by `crmTabVisibleFromMe(me,"my-interviews")`, lower grid follows the card count, positions with fit 0 hidden
(dashed box + "Add your skills"), `ScoresEmpty` placeholder bars, overdue red only when > 0, lighter hero type and glass buttons.
(5) **My profile ▸ Career journey** (`MyHistory compact`): no stat strip, journey card titled "Career journey" with an "Add to your story"
box (job · project · education · certificate) under the list; right column **Time with Karnex** (PURE `monthsLength`), **Between projects /
On a project** ("I was on a project in this time"), **Finish your profile** checklist, bench note. (6) Reports with no AI interview: the
four stat tiles + three numbered steps. Device: tsc exit 0, eslint 0 errors (2 warnings).


**11 Dec 2026 (late night) — Leave, Leave Desk, readiness meter, mentors (`crm/pages/leave/leaveModel.test.ts` 5 —
the leave helpers checked by hand on the device, vitest not run here; server half + migration 0176 in B-V2 `CLAUDE.md`):**
(1) **`crm/pages/leave/leaveModel.ts`** (PURE): types, `daysByMonth` (weekends / holidays skipped unless the policy counts
weekends, half day 0.5), `applyCheck` (monthly cap incl. this month, balance), `ruleWords`, `whenText`, `canCancel`,
`STATUS_LOOK`. **`MyLeaveDesk.tsx`** — route `my-leave` (the old `pages/MyLeave` stays only as the Timesheets embed):
balance cards, **Apply leave** (`ApplyLeaveDialog`: type cards, Full / Half / Several days, dates, reason picks, the
balance after, suggests Additional Leaves when short), my requests with `StageLine` (RM / HR steps) and Withdraw / Cancel,
coming up, who approves, holidays; managers get **Team requests (N)** with `DecideButtons` (Approve / Reject, reject needs
a reason) and "Away in the next 2 weeks"; `?focus=` scrolls to the request. **`LeaveDeskHr.tsx`** — route `leave-desk`
(sidebar "Leave Desk" for Admin / HR, follows the Leave Applications grant): Requests (status pills with counts, search,
month, HR decide), On leave (today + next 7 / 14 / 30 / 60 days), **Leave policies** (cards with roles, rules in words,
people covered, Edit / Copy / Delete; `PolicyEditor` — name, start month, applies-to chips by kind, default switch, a rule
per leave type (no limit · paid · half day · credited every month / quarter / January / none · days · year end lapse /
carry all / carry up to · max per month), approval Manager OR HR / Manager then HR, count weekends; "Start from the
trainee policy"; PURE `policyProblem`, `TRAINEE_TEMPLATE`), Balances (table per leave type; a row opens the person:
cards, Adjust ±days with a note, requests, this year's ledger; "Credit balances now"). (2) **Sidebar**: employee
`EMPLOYEE_NAV` gains **Leave** (My day; amber chip = team requests waiting) and **My mentees** (My team; shown only to a
mentor, chip "N due"); staff `CRM_NAV` gains **Leave Desk** and **My leave** (never Admin / CEO). (3)
**`crm/components/workspace/ReadinessMentor.tsx`**: `ReadinessCard` (ring + six parts + what's left), `MyReadinessCard` /
`MyMentorCard` (Home, under Do next), `PersonMentorPanel` (Bench and My team person pages, new section **Readiness &
mentor**: the meter, the mentor, Assign / Change / Remove, write this week's check-in, past check-ins),
`CheckinDialog` (1–5 rating cards, went well / to improve with picks, next week's goal; PURE `checkinProblem`),
`AssignMentorDialog`, `MyMenteesPage` (route `my-mentees`). ⚠️ `admin-dashboard/chk_tmp.ts` is an empty scratch file from
a check (the device could not delete it) — delete it.

**11 Dec 2026 (last) — Unapproved Absence in red (`leaveModel.test.ts` +1; server half + migration 0177 in B-V2
`CLAUDE.md`):** `leaveModel.ts`: `ABSENCE_NAME`, PURE `leaveLabel(name)` (an old "Additional Leaves" reads "Unapproved
Absence"), `isAbsence`, `absenceText`. `MyLeaveDesk`: that type's balance card has a rose border, a warning icon, the line
"Unpaid and recorded as an unapproved absence — use it only when no leave is left" and a red **Apply Unapproved Absence**
button; in the Apply dialog its type card is rose (the red warning box under the cards was removed at the user's request), the dialog's button turns rose
("Send absence request"), and the "no leave left" suggestion is red; requests print the name in red. `LeaveDeskHr`:
`TRAINEE_TEMPLATE` uses `ABSENCE_NAME`, the policy texts, request rows, balance table and person modal use the label in red.
Device: tsc exit 0, eslint clean on `pages/leave`.


**11 Dec 2026 (latest) — Leave Desk tabs in day mode (UI only):** screenshot — only "On leave" showed. `LeaveDeskHr.LeaveDeskPage`'s section buttons render as `PageHeader` children, i.e. on the white strip below the gradient, but were styled for the gradient (`text-white/90 ring-white/40`). Now the `StagePills` look: selected `bg-brand-600 text-white`, others `bg-surface-2 text-secondary ring-subtle`. Device tsc exit 0.

**11 Dec 2026 (evening) — Holiday calendar on the Leave pages (`crm/pages/leave/holidayModel.test.ts` 3 — not run here;
server half + migration 0178 in B-V2 `CLAUDE.md`):** **`holidayModel.ts`** (PURE): types, `KINDS`, `KIND_LOOK` (National indigo ·
Festival amber · Regional teal; optional = outlined slate), `lookOf`, `awayText`, `dayParts`, `weekdayOf`, `filterHolidays`,
`groupByMonth`, `nextHoliday`, `monthWeeks` (Monday first), `isoOf`, `draftProblem` (a regional holiday needs an office),
`emptyDraft`, `draftOf`, `NAME_PICKS`. **`HolidayCalendar.tsx`** — `HolidayCalendarView({mode: "hr" | "employee", toast})`
on `GET /api/leave/holidays?year=`: a teal → violet hero (year ‹ › with a select listing each year's count; Holidays · Office
closed · Optional · Next holiday with "in N days"), a strip with the year's official calendar file (View in a modal through
`FilePreviewPane` · Download · HR: Replace / remove, or a dashed "Upload the official … calendar" button) and HR's **Add
holiday** · **Upload Excel** · **Add national days** (only while the year is empty); filters search · kind pills with counts ·
office (HR) · "Coming up only" · List | Year at a glance; List = month sections of cards (gradient date tile, kind / optional /
long-weekend / office chips, note, "in N days", the next one ringed, HR edit / remove on hover); Year = 12 mini months with
coloured holiday days, today ringed, the month's holidays listed (HR clicks a day to edit); a legend; an empty state with the
three ways to start. `HolidayDialog` (dialog kit, indigo: date + holiday with picks, type cards, optional switch, office chips +
"Add an office", note; POST / PUT), `ImportHolidaysDialog` (emerald: drop zone, "Download the template", "Only <year>",
"Replace the year's list", **Check the file** = dry run → New · Updated · Already there · Removed · Skipped rows with the lists,
then "Save N changes"), remove via `ConfirmModal`. An employee sees only `mine` (their office); with no office on record the
hero says to ask HR. `NextHolidaysCard` (4 coming holidays, "Holiday calendar →") replaces the Leave page's holidays panel.
Wiring: `LeaveDeskHr` tab **Holiday calendar** (CalendarHeart) after Leave policies; `MyLeaveDesk` always shows
`UnderTabs` My leave · Holiday calendar · Team requests (managers); `LeaveSummary.holidays[].kind` + `office`. Device: tsc exit 0,
eslint 0 errors on `pages/leave`.


**13 Dec 2026 — employee area redesign, step 1 (UI only, no server change; behaviour untouched):** the user approved the
Day / Night mock-ups and asked to start the redesign without breaking anything. Only the visual layer changed; every
route, request, button and prop keeps its meaning. (1) **`crm/pages/employee/parts.tsx`** — `PageTitle` is now a gradient
hero (new optional props `eyebrow`, `icon`, `accent` (`HERO_BG`: indigo · teal · rose · violet · amber · sky · emerald —
explicit hex, same in day and night) and `stats`), drawn with `HeroOrbit` (orbit lines + a pulsing dot, decoration only)
and `HeroStat` (glass figure). `Panel` and `Stat` are rounded-2xl `emp-card`s (`Stat` takes an optional gradient `icon`,
`STAT_ICON_BG`); `UnderTabs` is a pill segment (selected = indigo → purple gradient) with an optional per-tab `icon`.
(2) Pages: My work (eyebrow My day, hero figures Logged · last 7 days / Open tasks (+ overdue) / Done; tab icons),
Learning (teal), Reports & tests (violet; hero figures AI interviews · Best score + topic · Latest), My profile (gradient
cover band with the avatar overlapping it; tab icons), Open positions (sky), Leave (emerald), My mentees (rose); the Home
hero uses `HERO_BG.indigo` + `HeroOrbit` and its cards the new card style. My team / My interviews already use the shared
`PageHeader` hero and are unchanged. (3) **`CrmApp`** (employee login only): `<main>` gets `emp-area` (soft violet / sky
glow on #f4f6fb, #070b18 at night) instead of `bg-surface-0`; the sidebar (`emp-side`) active item is `emp-nav-pill`
(tinted gradient + a left accent bar) and the icon sits in a gradient tile when active. (4) **`PlatformTopBar`**: an
employee login gets a Day / Night switch (sun / moon, `toggleTheme`) beside the theme picker. (5) `styles.css`: the
`.emp-area`, `.emp-card` (night), `.emp-hero-dot`, `.emp-nav-pill`, `.emp-side` rules, all scoped so no staff page
changes. Next steps from the mock-ups (Home charts, My work heatmap / kanban, Leave calendar + long-weekend tip, Learning
"continue" card, Reports radar, Refer-a-friend steps, My team attention strip) come after the user has seen this one.


**13 Dec 2026 (later) — employee redesign, step 2: the rest of the mock-ups (UI only, no server change):** user: "do this all".
New **`crm/pages/employee/extras.tsx`** (PURE helpers tested in `extras.test.ts`: `heatLevel`, `heatmapWeeks`,
`boardColumns`, `monthGrid`, `longWeekend`, `radarPoints`, `scorePath`). (1) **Home** — the AI-score bars became
`ScoreAreaChart` (gradient line + area, dots coloured by band, a dashed "Strong · 75+" line, month labels).
(2) **My work** — Daily log tab adds `ActivityHeatmap` (14 weeks × Mon–Sun from `data.activity`, level by hours, today
ringed, days logged · hours · weekday streak, legend) and "Hours per week" bars (last 8 weeks); My tasks tab has a
**Board | List** switch (default Board, `useState`) — `TaskBoard` columns To do (Open) · Doing (In progress) · Done,
late cards outlined red, Start / Done / Reopen call the SAME `PUT /api/my-workspace/tasks/{id}` as `TasksSection`
(keeping the progress note); List is the old section (and shows when there are no tasks). (3) **Leave** (My leave tab) —
`MonthCalendarCard` (‹ › months, holidays red, your approved / pending leave amber, today ringed) at the top of the right
column; `LongWeekendTip` under My requests: the first non-optional holiday in 90 days on Mon / Tue / Thu / Fri whose
bridging day is a working day → "take Thu 24 Dec and get 4 days off", **Plan it** opens the Apply dialog. (4) **Learning** —
`ContinueLearningCard` (reads `/api/my-workspace/learning`: the first active course as a video-style cover with the module
/ file it is on, the modules as steps done / open / locked, a % ring, four tiles: courses on now · finished · files done ·
average test); its cover scrolls to the course (`LearningParts` sections now carry `id="learn-course-<id>"`). (5)
**Reports & tests** — `TopicRadar` (3–8 topics, band-coloured dots) above the topic list; the four tiles got gradient icons.
(6) **Refer a friend** — `ReferFriend` takes an optional `extra` slot (rendered under its hero, which now uses
`HERO_BG.rose` + `HeroOrbit`); `ReferFriendPage` passes `ReferSteps` (share resume → pick a position → TA takes it →
they join). (7) **My team** — `TeamAttention` above the tiles: leave requests waiting (`/api/leave/team?status=pending`,
→ `my-leave?tab=team`), people with an overdue task and people not logged today (chips set the existing filter); a green
"Nothing needs you today" when all clear.

**14 Dec 2026 — production deploy (no code change):** `ops/deploy_production.sh` run through EC2 Instance Connect (karnex-app, 13.200.87.125): backend 8f9e359 · frontend 68c566c, migrations 0176–0178 after a pg_dump backup (`karnex-predeploy-20261214-114139.dump`), dashboard `index-5SpthB63.js`, workers rolled, nginx restarted, database / interview store / S3 / HTTPS / TLS checks all PASS (log `/tmp/deploy-20261214-114139.log` on the server). Open item: the server asks for a reboot (kernel updates) — schedule it. Rollback tag `predeploy-20261214-114139`.

**14 Dec 2026 (after deploy) — long-weekend tip removed (UI only):** user ask with a screenshot — the "Make a long weekend · Plan it" card is gone from the employee Leave page (`crm/pages/leave/MyLeaveDesk.tsx`). `LongWeekendTip` / `longWeekend` stay in `crm/pages/employee/extras.tsx` (still tested) but nothing renders them. tsc green, eslint clean. Not yet on production.

**14 Dec 2026 (later) — My team ▸ person: AI reports, Applications, skill plans (server half in B-V2 `CLAUDE.md`):**
`MyTeam.MyTeamPersonPage` sections gain **AI reports** (`ai`, right after Overview — `MyInterviewReports base=/api/my-workspace/team/{id}
who=<name>`: every interview card with scores and "Open report" → the full question-by-question report) and **Applications**
(`applications`, `MyApplications`); **Training** also lists their skill training plans (`MyTraining hideEmpty`). `EmployeePortal`:
`MyInterviewReports`, `InterviewReportModal`, `MyApplications` (now `go` optional) and `MyTraining` take optional `base`
(default `/api/my-workspace`) and `who` (third-person wording: "Ravi's AI interviews", "Ravi's answer", "Open report").
tsc green, eslint 0 errors.

**14 Dec 2026 (evening) — Stop emails for chosen logins (`crm/components/access/EmailStopDialog.test.ts` 2 — not run here; server half
in B-V2 `CLAUDE.md`):** Access Control ▸ Users header **Stop emails · N** → **`EmailStopDialog`** (rose hero: a stopped login gets no
email at all, can still sign in): pills All logins · Look like test accounts · Emails stopped · Emails on (counts), search, an amber
"N logins look like test accounts — Show them" hint, Select all shown + **Stop emails for N** / **Turn back on for N**, and a switch
per row (Emails on / Emails stopped; Test? and Deactivated chips) — saved at once to `/api/email-stops`; `onChanged` keeps the Users
list's chips in step. PURE `filterStops`. The Users column is now **Emails** (On / Stopped) and Manage ▸ "Stop all emails" / "Turn
emails back on". tsc green, eslint 0 errors.


**14 Dec 2026 (evening, deploy) — production deploy (no code change):** `ops/deploy_production.sh` run through EC2 Instance Connect (karnex-app, 13.200.87.125): backend 8f9e359 → 00ef91b (stop emails per login; reporting manager sees each report's AI interviews / applications / skill plans) · frontend 68c566c → b531832 (Stop emails dialog, My team AI reports + Applications, long-weekend tip removed). No migration (database already at 0178, so no backup was needed). Dashboard `index-CEX52hXJ.js`, both workers rolled one at a time, nginx config valid + restarted; /readyz on :2020 / :2021, CRM DB (314 employees, 0178), interview store on Postgres, S3 put / get / sign / delete, https /healthz · /admin/ · /careers 200, /api/me 401, TLS to 5 Feb 2027, no app-log errors — ALL CHECKS PASSED. Still open: the server's "System restart required" (kernel updates) — plan a reboot window. Rollback tag `predeploy-20261214-142602` in both repos.

**15 Dec 2026 — DSO / PO cover tiles and the Received / Overdue page charts removed (`test_ceo_drilldown` +1, `CeoDashboard.test.tsx` +2 asserts; no migration):** user ask with screenshots — "I don't want this kind of graph in the tool". (1) `CeoDashboard.tsx` Finance tab: the DSO and PO cover `Tile`s are gone (grid `xl:grid-cols-6`; `c = d.collections` dropped). (2) `services/ceo_drilldown.py`: `m_collected` (Collected month by month · Who paid us · Purchase orders · How it came in) and `m_outstanding` / `m_overdue` (How late · Who owes us · When it should land) return `charts: []` and the helper computations behind them are deleted; KPIs, status chips and tables are unchanged; `related` no longer offers DSO / Purchase orders. `CeoInsightPage` already renders nothing for an empty chart list. Also written up for Finance: how every Finance-tab tile is worked out (Revenue Ex / Inc Tax, Received (Ex. Tax), Total Due, Overdue, Ready to bill, FY target, the two alerts) with the points where two tiles count on different bases. Deploy: restart, rebuild the dashboard.

**15 Dec 2026 (later) — Finance tiles open their invoices, no graphs (server half in B-V2 `CLAUDE.md`):** `CeoDashboard.FinanceTab` links: Received (Ex. Tax) → `insights/billed?scope=received` (older server without `received_ex` → collected), Total Due → `insights/billed?scope=due` (no `money` → outstanding), Ready to bill → `insights/ready` (was the Timesheets list); Revenue / Overdue / Target unchanged. `CeoInsightPage.InsightBody`: a month opened from the dashboard (`fmonth`) narrows the table even when the page has no chart; new PURE `monthWords("2026-04")` → "Apr 2026" names it. The server sends `charts: []` on every Finance page, so the page is tiles → chips → the invoices. tsc green, eslint clean.

**15 Dec 2026 (last) — Customer tab drill links count like the ledger (server half in B-V2 `CLAUDE.md`):** the Customer
tab now counts by invoice date (the Customer Ledger's rule). `CeoInsightPage`: `InsightExtra.basis` ("invoice" | null),
`insightLink` sends it, `readParams` reads `?basis=invoice`, the page keeps it in the address, sends it to
`/api/dashboard/ceo/drill/{metric}` and passes it on "Next:" links and tile `go.metric` links; `filters.basis` typed.
`CeoDashboard.CustomerTab`: `drill()`, the unfolded-chart bars and the customer bars all pass `basis: "invoice"`, so the
Billed / Collected page they open adds up to the Customer tab. Finance tab links are unchanged (work month). tsc green,
eslint clean.

**15 Dec 2026 (latest) — Overdue tile removed; Total Due shows what awaits customer approval (server half in B-V2
`CLAUDE.md`):** `CeoDashboard.FinanceTab`: the Overdue tile is removed (5 tiles, `md:grid-cols-3 xl:grid-cols-5`);
`money` type gains `awaiting_approval` / `awaiting_approval_ex`; the Total Due tile's foot adds a sky line
"+ ₹x awaiting customer approval — not in Due" (tooltip: joins Total Due the moment Sales confirms). Every Due figure on
the tab and on the drill pages now excludes invoices the customer has not approved (server rule). tsc green, eslint clean.

**15 Dec 2026 (evening, deploy) — production deploy (no code change):** `ops/deploy_production.sh` run through EC2 Instance Connect (karnex-app, 13.200.87.125): backend 00ef91b → 267bcf5 · frontend b531832 → d3ed547. No migration (0178). Dashboard `index-BWTjJbdB.js`, both workers rolled one at a time, nginx config valid + restarted; /readyz on :2020 / :2021, CRM DB (316 employees, 0178), interview store on Postgres, S3 put / get / sign / delete, https /healthz · /admin/ · /careers 200, /api/me 401, TLS to 5 Feb 2027, no app-log errors — ALL CHECKS PASSED. ⚠️ In the Instance Connect terminal a pasted command waits for an Enter (bracketed paste), and opening a second Instance Connect tab with preview_start REPLACED the first session — run the script with `nohup bash /tmp/kdeploy.sh > /tmp/deploy-<date>.log 2>&1 &` (copied out of the repo first) and read the log, so a closed tab cannot stop it. Log `/tmp/deploy-20261215.log` on the server. Still open: the server's "System restart required" (kernel updates). Rollback tag `predeploy-20261215-190654` in both repos.

**16 Dec 2026 — Customer Ledger approval switch (`CustomerLedgerReport.test.ts` +1; server half in B-V2 `CLAUDE.md`):**
`reports/CustomerLedgerReport.tsx`: `ApprovalSwitch` under the period row — three cards Customer approved (emerald, the DEFAULT:
`EMPTY_LEDGER_FILTERS.approved = "true"`) · Not approved yet (amber) · All invoices, each with the server's count, grand total
and open balance; the line under it says the CSV / Excel download exactly that view (`approvalViewWords`, PURE; also the
download buttons' tooltip). The approval choice left More filters and the chips, does not count in "More filters (n)" and
survives Clear all. Not approved view: an amber banner "N invoices (₹x) still waiting for the customer's approval — Sales confirms
from My Tasks ▸ Confirm with customer". All view: an amber "Not approved" chip under each unapproved invoice number. Session key
is now `reports.ledger.v2` so everyone opens on the new default. tsc green, eslint 0 errors.

**16 Dec 2026 (later) — no tile rows; the band's cards open their records in a new tab (`CeoDashboard.test.tsx` re-pinned —
not run here, no rollup linux binary; tsc green, eslint 0 errors; server half in B-V2 `CLAUDE.md`):** (1) `MoneyStoryChart.HeadStat`
takes `to` + `linkLabel`: the card becomes an `<a href={crmUrl(to)} target="_blank" rel="noopener noreferrer">` with an "Open … ↗"
line and a hover state; `MoneyStoryChart` gains `statLinks {revenue, received, due, predicted}`; `StoryChart`'s `StoryStat` gains
`to` / `linkLabel`. (2) **Finance tab**: the tile grid is removed for every login; the band's cards open Revenue → `insights/billed`,
Received (Ex. Tax) → `billed?scope=received` (older server → collected), Due (Ex. Tax) → `billed?scope=due` (no money split →
outstanding), Predicted revenue → `insights/predicted` — all with the tab's customer / branch / project scope; `InvoiceStagesStrip`
takes `extra` and shows **Ready to bill** (→ `insights/ready`), the period / FY target (→ target; hidden under a scope) and, while
people cost is tracked, Gross margin (→ margin) as chips; the "+ ₹x awaiting customer approval — not in Due" line moved into the
chart footer; the Cash received month view's four cards open Collected. (3) **Customer tab**: the tile grid is removed; Totals view
cards open billed / received / due / margin-or-overdue with `basis=invoice` (the Customer Ledger's count), the By customer view's
Revenue and Top customer cards open billed / customers. `dist/` NOT rebuilt here — run `rebuild_all.bat`.

**16 Dec 2026 (evening) — "Basic Amount" in the TDS / payment pop-ups (UI only, no server change):** user ask with a screenshot of the TDS dialog. Every user-visible "Value before GST" / "value before GST" in `crm/components/invoice/TdsDeduction.tsx` (the simple payment pop-up, the TDS dialog's base card and aside, the part-payment table and notes, `tdsBasisText`) now reads **Basic Amount**; code comments and every other page unchanged. tsc green.

**16 Dec 2026 (evening, later) — ticking an invoice opens the TDS dialog, not the green pop-up (UI only, no server change):**
user ask with screenshots. A first try removed the pop-up from ticking altogether; the user then asked for the orange dialog
instead, so that was undone (`CustomerReceipts.tsx` / `ReceiptWorkbench.tsx` are back to the committed code: tick → `setTdsAsk`,
"TDS deducted? Add it" / "Change" links under a ticked invoice). `TdsDeduction.TdsDeductionModal` now always renders
`TdsDetailedModal` (What did the customer pay? Yes TDS · No TDS · Part payment; How the TDS is worked out — Basic Amount ·
Invoice total · Amount received; aside with To receive / TDS pending) — no "Back to the simple view" link. `QuickPaymentModal`
(the green one) is exported and unused (`onDetailed` optional); `QuickPayment.test.tsx` imports it directly. The invoice
page's record-TDS (`mode="record"`) already used the detailed dialog. tsc green, eslint 0 errors.

**16 Dec 2026 (evening, last) — the TDS dialog redesigned, No TDS card removed (UI only, no server change):** user ask with
screenshots. `TdsDeduction.TdsDetailedModal` step 1 "What did the customer pay?" has two cards — **Paid less TDS** (usual,
amber) and, in choose mode, **Part payment** (rest later, sky) — drawn by the new `ChoiceCard` (icon tile that fills with the
tone's gradient when chosen, title + tag, a short line, a check ring; `CARD_TONE` amber · sky · emerald; `compact` for the
smaller cards). The **No TDS** card is removed; the same answer (`answer = "none"` → `onSave(null)` in choose mode, Close in
record mode) is kept behind a small link under the cards, "Customer paid the full balance with no TDS? Map without TDS", which
shows an emerald "No TDS — the full balance ₹x is expected in the bank · Undo" strip. Step 2's three base choices are
`ChoiceCard compact` with icons (Calculator · FileText · Landmark). `choiceCls` removed (unused). Every calculation, refusal,
payload and the aside are unchanged. tsc green, eslint 0 errors; not rendered here (no build tools in this session).

**16 Dec 2026 (night) — the TDS dialog shows its working (UI text only):** user asked why "₹1,68,000 × rate" led to "receive ₹1,81,440". Both are right (TDS 10% on the Basic Amount = ₹16,800; cash = open balance ₹1,98,240 − ₹16,800), the screen just did not say so. `TdsDetailedModal`: the chosen base card prints `TDS on <base> → r% = <TDS>`, the aside's To receive box adds `Open balance − TDS · i.e. Basic + GST − TDS` (the second part only before any payment), and the confirm button reads `Map <cash> cash · TDS <tds> pending` (was "Use · receive …"). Nothing calculated differently. tsc green, eslint 0 errors.


**16 Dec 2026 (late night) — "Partially Paid" records the TDS; cash measured against Basic + GST − TDS (`TdsDeduction.test.ts` chip text re-pinned — not run here; tsc green, eslint 0 errors; no server change):** user ask, CA view — TDS u/s 194J / 194C is deducted at credit or payment, whichever is earlier, so a customer paying in parts has already deducted the whole TDS when it booked the invoice. `TdsDeduction.tsx`: `TdsChoice.partial`; `locksCash` true for it; `tdsChipText` "Partially paid ₹x · TDS r% ₹y pending from client". `TdsDetailedModal`: the card is **Partially Paid** ("Only part of Basic + GST − TDS came now"); its step 2 **TDS on this invoice** (section pills + No TDS, rate + section boxes, "Basic ₹ + GST ₹ − TDS ₹ = ₹x to receive in cash"; when TDS is already booked it says so and the payment is cash only), step 3 **How much was paid now** measured against that cash (`partInv` = the invoice with the TDS booked, `partPayment(partInv, …)`; "just the GST" / "half" picks); saves `{base: "taxable", rate, section, amount: TDS, received: cash, partial: true}` (No TDS → the old `base: "part"`); a typed amount that clears everything after TDS is refused ("choose Paid less TDS"). Hero flow Invoice → TDS recorded → Part paid now → Rest paid → Paid; button "Map ₹x cash · TDS ₹y pending"; aside shows TDS, Cash due, Cash still due and TDS pending from client; `PartSplitTable` takes `tdsNow` (a "TDS recorded now" row). `CustomerReceipts.dueFor` uses the typed cash for a partial choice. Lock hints say "partially paid".


**16 Dec 2026 (night, last) — TDS only on the Basic Amount (no test change; tsc green, eslint clean; no server change):** user report with screenshots — "Invoice total" booked 10% of ₹1,98,240 = ₹19,824 (TDS on GST, wrong under CBDT circular 23/2017 when GST is shown separately), and "Amount received" ₹1,00,000 booked the rest ₹98,240 as TDS (a part payment, not TDS). `TdsDetailedModal`: `base` is fixed to `"taxable"`; the three base cards and the received-amount box / "looks like a part payment" warning are gone; step 2 "TDS on the Basic Amount" = an explanation strip (TDS = Basic × rate, cash to receive = Basic + GST − TDS or open balance − TDS, "paying only part → Partially Paid") + the rate pills, rate and section boxes. Older saved TDS records keep their basis text (`tdsBasisText`).


**16 Dec 2026 (night, very last) — 0% TDS; bank and TDS shown apart (tsc green, eslint clean; no server change):** user ask with screenshots. `TdsDetailedModal`: `zeroTds` (rate typed 0); Partially Paid's pills end with **0% · No TDS** (sets rate 0 — the payment is cash only, `base: "part"`), the rate box says "0 = no TDS" and is always shown; Paid less TDS gets the same pill (switches to the no-TDS answer) and a typed 0 there says to press it. Separation: the aside's green box reads "From the received amount (bank)", the amber one "TDS — not in the received amount" with "Map it in Received TDS when the Form 16A / 26AS shows it"; the button is "Map ₹x from the bank" (Partially Paid: "… · rest stays due") and the footer says the TDS is recorded on the invoice, not taken from the received amount; What happens next spells out bank → invoice, TDS → pending on the invoice → Received TDS → invoice Paid. Data flow unchanged: the cash comes from the receipt, the TDS is a `TdsRecord` on the invoice (pending), cleared later by a Received TDS entry.

**16 Dec 2026 (night, after the last) — "TDS received" card (tsc green, eslint 0 errors; server half in B-V2 `CLAUDE.md`):**
`TdsDeduction.tsx`: `TdsChoice.tdsIn` ({id} = an existing Received TDS entry, else date · certificate · quarter · reference
of a new one) and `exact` (the typed TDS amount is sent as `tds_amount`, no rate); `TdsReceiptOption`; PURE `fyQuarter`;
`tdsPayload` adds `tds_receipt_id` / `new_tds_receipt`; chip "TDS ₹x received · Form 16A …". `TdsDetailedModal`: Answer
`"received"`, the cards are a 3-column grid — Paid less TDS · **TDS received** (emerald, FileCheck2) · Partially Paid. On it:
step 2 = the same rate pills + "TDS the customer actually deducted (₹)" (blank = the rate; a different figure says how much
more / less), step 3 **Where the received TDS goes** — Record the Form 16A now (date, certificate, quarter auto from the date,
reference) or Already in Received TDS (the customer's entries with money left, `GET /api/tds-receipts?customer_id=`; an entry
with too little left is refused); emerald hero / button "Map ₹x from the bank · TDS ₹y received"; What happens next and a
teal aside box say the TDS goes into Received TDS and is marked received — nothing stays pending, the invoice reads Paid.
New prop `customerId` passed by Add received amount (`CustomerReceipts.tsx`) and Map invoices (`ReceiptWorkbench.tsx`).

**16 Dec 2026 (night, latest) — "Paid less TDS" renamed (UI text only):** user found the name confusing. The first card of the TDS dialog is now **TDS pending** (tag "Form 16A awaited", "Full bill paid less TDS; the Form 16A has not come yet — the TDS is followed as pending from client"), so the three cards read by what happened to the TDS: TDS pending · TDS received · Partially Paid. The refusal text that pointed at "Paid less TDS" now names TDS pending / TDS received. Nothing else changed.

**16 Dec 2026 (night, very latest) — renamed again (UI text only):** at the user's ask the first card of the TDS dialog is **Paid Amount (TDS pending)** (tag "Form 16A awaited"); the refusal text that names it follows.

**16 Dec 2026 (night, final) — the Customer Ledger request storm (`crm/requestStorm.test.ts` 2 — not run here; tsc green, eslint clean):**
reported — Reports ▸ Customer Ledger, pick HARMAN, and the whole application went down. ⚠️ Cause: `CustomerLedgerReport`
did `const filters = { ...EMPTY_LEDGER_FILTERS, ...f }` on every render; `query = useMemo(…, [filters, page])` therefore
changed every render, `load = useCallback(…, [query])` too, and `useEffect(() => load(), [load])` fired a new
`GET /api/finance/reports/invoice-ledger` after every response (setReport → render → new filters → new request) —
non-stop, as fast as the server answered. A small customer answers fastest, so HARMAN looped hardest; every request
reads all the customer's invoices, facets and payments, so the worker threads and DB pool filled and every other page
waited. Fix: `filters` is `useMemo(() => ({...EMPTY_LEDGER_FILTERS, ...f}), [f])`. Defence: `crm/api.ts`
`isRequestStorm(path, now)` / `STORM_LIMIT` 20 / `STORM_WINDOW_MS` 10 s — a page that asks for the same GET more than 20
times in 10 s gets a CrmApiError 429 ("This page kept asking the server for the same data…") and a console error, never the
server. ⚠️ Rule: anything that feeds a `useMemo` / `useCallback` / effect dependency must itself be memoised (or be a
string). Checked the look-alikes: Pending work (string key), Candidate Billing (string query), Interview readiness and
Talent Pool (memoised) are fine.

**16 Dec 2026 (night, final, later) — the same check on every page (tsc green, eslint 0 errors):** an AST scan of every
component for a value rebuilt on each render that feeds a fetching effect, plus every eslint "could make the dependencies
… change on every render" warning on a `useEffect`: only the Customer Ledger fetched in a loop. AskAiPanel (`messages` →
scroll only) and the unrouted old `pages/Dashboard.tsx` (a guarded `sel.clear`) cannot loop. For safety Pending work
(`filters`) and Candidate Billing (`f`) are now `useMemo`'d too. The browser request-storm guard in `crm/api.ts` covers every
CRM page.

**17 Dec 2026 — dashboards follow other logins' changes (tsc green, eslint 0 errors; server half in B-V2 `CLAUDE.md`):**
`crm/pages/dashboard/DeskWidgets.tsx`: module-level `watchVersion(fn)` (exported) — ONE shared poller of
`GET /api/dashboard/data-version` every `VERSION_POLL_MS` = 10 s while the tab is visible, started by the first watcher and
stopped by the last; when the version changes every watcher re-reads. `useDeskData(url, {live, watch})` — `watch: true` on
`CeoDashboard` and `CeoInsightPage`; `BillingTracker`, `InvoiceApprovals` and the approvals badge subscribe too. ⚠️
`useDeskData` no longer throws away the request in flight on a quiet re-read: a re-read asked for while one runs sets
`again` and runs once after it finishes (`inFlight` / `seq` refs); before, focus / timer / change events could keep
cancelling a running read so a fresh answer never landed.


**17 Dec 2026 (evening) — TDS dialog: cash from the invoice total (`TdsDeduction.test.ts` +1 — not run here; server half + migration 0179 in B-V2 `CLAUDE.md`):** screenshot — the green "From the received amount (bank)" read open balance − TDS, and the open balance carried a stale ₹3,040 settlement. `TdsDeduction.fromInvoiceTotal(inv)` (PURE): balance = invoice total − cash received − TDS already booked, settlement 0; `TdsDetailedModal` works on it (`invoice: invoiceIn`). Step strips, the aside (Invoice total · Already received · TDS already booked · Still open — the last two only when money is in) and the green box explanation read "Invoice total ₹x (− received ₹y) − TDS ₹z"; an amber note says an old "Settle in full" no longer applies and is cleared on save. tsc green, eslint clean.


**17 Dec 2026 (night) — Received TDS: branch + TDS in plus (`crm/pages/ReceivedTds.test.ts` +2; server half in B-V2 `CLAUDE.md`):**
`ReceivedTds.tsx`: PURE `tdsPlan` returns `extra` (per invoice) and `plus` — a typed figure above an invoice's TDS
settles its TDS and the rest stays with the customer (the server's `plan_tds_plus`); "more than this TDS" is still
refused. PURE `invoicesOfBranch`, `plusForBranch`; `useTdsOptions` returns the branches, `useTdsPlus` reads
`/api/tds-receipts/plus`. **Add received TDS**: "Branch this TDS is for" (one branch → picked; "Not sure / more than one
branch"), the invoice list follows it, posts `branch_id`; `TdsPlusNote` shows the customer's TDS in plus with **Use it**
(closes the dialog and opens that entry on Map to invoices). Invoice rows show "₹x settles this invoice's TDS · ₹y stays
with <customer> as TDS in plus"; the aside adds a TDS in plus line. **Entry pop-up**: a Branch select (PUT `branch_id`),
the third tile is "TDS in plus · on no invoice", a purple note, mapping lists that branch's invoices. **List**: "₹x TDS in
plus" chip, a purple banner with the customer's plus per branch (chips filter), a Branch filter when a customer is chosen
(or on the customer page). Purple, not violet (violet is navy here). vitest 16 pass, tsc green, eslint 0 errors.


**17 Dec 2026 (night, later) — TDS dialog without "TDS received" (UI only, no server change):** user ask with a screenshot. `TdsDeduction.TdsDetailedModal` step 1 drops the emerald "TDS received · Form 16A in hand" `ChoiceCard`; choose mode is a 2-column grid (Paid Amount (TDS pending) · Partially Paid), an earlier `tdsIn` choice opens on Paid Amount, and the "pays everything" hint no longer names it. The `received` answer path stays in the code, unreachable. Received TDS (Form 16A / 26AS) is recorded on the Received TDS page. tsc green.


**17 Dec 2026 (night, last) — Received TDS accepts whatever is typed (`ReceivedTds.test.ts` re-pinned; server half in B-V2):** `tdsPlan` never sets `over` for amounts; it returns `raised` (typed above what the credit holds). Add received TDS posts `amount = entered + raised`, the aside shows the TDS received as that total with an amber "You typed x … saved as x" note, Save is enabled; the entry pop-up's mapping line says the credit is raised. 15,000 entered + 17,000 typed (12,480 pending) → 17,000 received, 12,480 mapped, 4,520 TDS in plus.

**17 Dec 2026 (night, very last) — the extra TDS shown against its invoice (`ReceivedTds.test.ts` now 6; server half +
migration 0180 in B-V2 `CLAUDE.md`):** `ReceivedTds.tsx`: `TdsAllocation.extra`; the Received TDS entry's invoice table
prints "+ extra ₹x · TDS in plus" under the TDS; `TdsPlus.entries[].extra_from` + PURE `extraFromText` → the TDS in plus
note says "extra typed on KRSW… ₹4,520". `TdsDeduction.TdsDetailModal` (invoice ▸ TDS details) prints "+ extra TDS ₹x ·
in plus" on the received line. Nothing else changed. tsc green, vitest 6, `dist/` rebuilt locally.

**17 Dec 2026 (latest) — the payment dialog opens for an invoice whose TDS is already on record (`crm/components/invoice/TdsOnRecord.test.tsx` 2; no server change):**
user report with screenshots — in receipt #109 (APTIV-ASUX) ticking KRNX26-27-45-CT ("TDS ₹5,141.59 · received") opened no dialog. ⚠️ Cause:
both tick handlers (`ReceiptWorkbench.MapInvoicesModal.toggle`, `CustomerReceipts` Add received amount) did `if (o.tds) { tick; return; }` —
an invoice with ANY TDS record was ticked straight away. Aptiv's TDS is entered through Received TDS before the cash is mapped, so it hit
this on almost every invoice; other customers' invoices usually have no TDS yet. Now the tick always opens `TdsDeductionModal`.
`TdsDetailedModal`: `tdsOnRecord` (choose mode and `tds_deducted > 0`) → new `Answer` **"full"**; step 1 shows "TDS ₹x is already recorded
… this payment is cash only · Still open ₹y" and two cards — **Paid in full** (emerald, default; saves `{base: "full", amount: 0, received:
open balance}` → cash locked, no TDS sent; invoice reads Paid) and **Partially Paid** (cash only — the existing `tdsAlready` path, `base:
"part"`; type the amount, GST / Basic split, rest stays due, invoice reads Partially paid). The "Paid Amount (TDS pending)" card and the
"Map without TDS" link are not shown there (no second TDS can be booked). Hero / flow / footer / What happens next follow; `tdsChipText`
full = "Paid in full ₹x · cash, no new TDS". Both lists show a "Paid in full or part?" link beside the TDS chip until answered, then the
usual chip + Change. tsc green, vitest TdsOnRecord 2 + TdsDeduction 11, eslint 0 errors, `dist/` rebuilt.

**17 Dec 2026 (very latest) — Customer Ledger: TDS closing + Closing balance rows (`CustomerLedgerReport.test.ts` +1; server half in B-V2 `CLAUDE.md`):**
user ask — at the end of the ledger, beside the Total row, the TDS closing "as per finance thinking". `reports/CustomerLedgerReport.tsx`:
type `TdsClosing`, PURE `tdsClosingOf(report, withOpening)` (the server's `tds_closing`, else worked out the same way). The footer is now
three rows: **Total** (the TDS cell adds "₹x received (16A)"; the opening moved out of the label) · **TDS closing — pending from client (TDS
receivable)** (amber: "Opening pending ₹a + TDS deducted ₹b − received (Form 16A) ₹c =" and the closing pending in the TDS column) ·
**Closing balance** ("Opening ₹ + balance on these invoices ₹ =", closing TDS pending under TDS, the closing balance under Balance). The TDS
tile's sub-line says "closing ₹x pending"; the notes explain the rule. As with the balance, received / pending are as of today.

**18 Dec 2026 — Recruiter Productivity: Graph view | Table view (`crm/pages/reports/RecruiterProductivity.test.ts` 4; server labels in B-V2 `CLAUDE.md`):**
user ask with a screenshot — two tabs (graph · table), names RMG / TA / GM read the same way, more interactive for RMG. `RecruiterProductivity.tsx`
rewritten on the SAME endpoint and rows. View switch `?sub=graph|table` (`usePageTab`, default graph). Shared: period presets + From / To, "TA team only",
**"Hide people with no work (N)"** (default on — test logins / idle people leave the list; PURE `isIdle`), a **focus** on one recruiter (chip "Looking at X ×";
the six tiles then show that person), tiles carry rates ("x% of applied", "x% of those sent to RMG") and clicking one picks the compared column.
**Graph view** (`GraphView`): "The team — from applied to joined" flow (PURE `flowOf` over `FLOW_STEPS`, % of applied; in focus the grey bar is the team;
a note that a later step can exceed an earlier one because figures are events in the period), **Worth a look** (PURE `notesFor`: most applied · best RMG
shortlist rate (≥ 5 sent) · applied ≥ 20 but < 15 % sent to RMG · ≥ 60 % rejected · sent ≥ 5 with none shortlisted · joined · who has no work — a line
focuses its recruiter), **Compare recruiters** (column pills by group, ranked bars, "% of team"), and a card per recruiter (mini flow, Sent to RMG % ·
RMG shortlist % · Rejected %, "Look at this recruiter" / "In the table"). **Table view** (`TableView`): find a recruiter, click a header to sort
(PURE `sortRows`), a shaded bar behind each figure (share of the column's best), row click = focus, Team total, definitions open and grouped.
Groups read Sourcing · Progress · Outcome · Pace. PURE `rate`, `sumRows`. ⚠️ purple, never `violet` (navy here). tsc green, eslint clean, `dist/` rebuilt.

**18 Dec 2026 (later) — Recruiter Productivity: Today / Yesterday presets (UI only):** `RecruiterProductivity.presetRange` gains `today` and `yesterday` (one-day From = To, sent to the same endpoint); the pills sit first in the Period row and apply to Graph and Table view alike; test +1.

**18 Dec 2026 (latest) — Partially Paid accepts an amount that clears the invoice (`TdsOnRecord.test.tsx` now 3; UI only):** reported — Visteon KRSW26-27-07-VT, ₹38,016 open: typing 38016 under Partially Paid was refused ("pays the whole open balance"), 38015 left ₹1 due. `TdsDetailedModal`: `partClears` (typed ≥ cash due) → no refusal; saves `base: "full"` with the cash due (or, with TDS being recorded now, the ordinary Paid-less-TDS choice), button "Map ₹x from the bank · invoice reads Paid", aside "Nothing left due — invoice reads Paid"; a typed amount above what is left maps what is left and says the extra stays on the received amount. `partPayment` (PURE) unchanged.

**18 Dec 2026 (very latest) — USD Invoice | Rupees Invoice (`components/invoice/rupeeInvoice.test.ts` 5, `CustomerLedgerReport.test.ts`
+1; server half in B-V2 `CLAUDE.md`):** user ask — the USD invoice is for the customer; our books need the rupee one.
**`components/invoice/rupeeInvoice.ts`** (PURE): `canShowRupeeCopy(data)` (a TAX invoice in another currency with its
exchange rate — a Proforma has none), `toRupeeInvoice(data)` (a copy of the sheet's data with currency INR and every amount
× the rate to the paisa: lines rate / amount / per-day / monthly cost, the billing breakdown, sub total, GST parts, round off;
grand total = the server's `grand_total_inr`; the last line absorbs a rounding paisa; "(USD)" in column labels → "(INR)";
`converted_from {currency, rate, grand_total}`), `copyStem(stem, copy)` (`…_INR`). `InvoicePage`: a joined **USD Invoice |
Rupees Invoice** button pair in the toolbar when `canShowRupeeCopy`; the choice is in the address (`?copy=inr`, in
`CRM_FILTER_KEYS`), the sheet, Print and Download PDF follow it; Download Word says "(USD copy)" in the rupee view (the
server Word file is USD). `GSTSummary.exportRows` takes `convertedFrom`: the rupee copy's Export of Services box prints Billing
currency · Invoice value in USD · Exchange rate · "Shown in Indian Rupee (INR) — for our books". Invoice page header: "View Tax
Invoice (USD)" + **View Rupees Invoice**. Customer Ledger: `LedgerRow.foreign`, PURE `foreignWords`, a sky link under the
invoice number ("USD 8,640.00 at ₹91.9857 · in ₹") that opens the Rupees Invoice; the notes say a dollar invoice is counted in
rupees. tsc green, `dist/` rebuilt.

**18 Dec 2026 (last) — Dashboard "Date wise" + Recruiter Productivity redesign (`crm/components/controlTowerRange.test.ts` 4, `RecruiterProductivity.test.ts` now 6; server half in B-V2 `CLAUDE.md`):**
(1) **`controlTower.tsx`**: types `DateRange` / `PeriodChoice`; PURE `todayIso`, `rangeParam`, `parseRangeParam`, `rangeDays`, `shiftRange`, `rangeProblem`, `quickRange` (`RANGE_PICKS`: Today · Yesterday · Last 7 / 30 days · This month · Last month · This quarter (Indian FY) · This FY to date), `pickOfRange`; `PeriodSwitcher` takes optional `range={{active, onPick}}` → a fourth button **Date wise**; **`RangeStepper`** (quick-dates select + ‹ From – To › that moves by the range's own length, never past today, "N days", a backwards range shown in red). The range travels as `period=custom&month=YYYY-MM-DD:YYYY-MM-DD`.
(2) **`CeoDashboard`**: state `range` (null = Month / Quarter / FY as before; FY stays the default; Date wise opens on This month); a half-typed range is never sent (`sentRange`); every tab's request uses it; `CeoPeriod.kind` is `PeriodChoice`; the unfolded chart's hint says "by the invoice date" for a range; `revenueLink` opens the Revenue report on the range's last month (that page has no range). Cards / bars open the drill pages with the same range (the payload's `anchor_month` is `from:to`). **`CeoInsightPage`**: reads `period=custom`, shows the same switch + `RangeStepper`, keeps the range in the address; a month bar or picking Month / Quarter / FY leaves the range.
(3) **`reports/RecruiterProductivity.tsx`** — same endpoint, rows, pure helpers and both views (`?sub=graph|table`); new look, max width 1600 px: a gradient header (title or the recruiter in focus, period presets + From / To on glass, Graph | Table switch, Export CSV, six headline numbers — click one to compare on it); **Graph view**: a centred funnel (step chips, gradient bars, % of applied), a **Leaderboard** card (column pills by group, a 1st / 2nd / 3rd podium, ranked bars with share of team), "Worth a look" as cards (Going well · Check this · Note), a card per recruiter (four numbers, step bars, three rings: Sent to RMG · RMG shortlist · Rejected); **Table view**: avatars + rank, coloured group headers, heat-map cells (darker = higher in the column), navy Team total row, definitions as four cards. PURE `tint(hex, alpha)`. Explicit hex colours (same in day and night); purple, never `violet`. Rendered light + dark from a story build (no console errors); the Date wise control was not rendered on screen here. `dist/` rebuilt (`assets/index-D7oJ7b-i.js`).

**18 Dec 2026 (very last) — Customer approved revenue card, Due = Total Due, invoice count (`moneySeries.test.ts` +2; server half in B-V2 `CLAUDE.md`):**
`moneySeries.ts`: `MoneyRow` gains `invoices` / `approved_invoices` / `approved_ex` / `approved_inc`; PURE `approvedTotals(rows)` (months to come skipped; `sent` false on an older server). `MoneyStoryChart` header: five cards when the server sends the approved figures (`lg:grid-cols-3 xl:grid-cols-5`, else the old four) — **Revenue (Ex. Tax)** with "N invoices · Inc Tax ₹x" and link "Open all N invoices"; **Customer approved revenue** ("N invoices approved · Inc Tax ₹x · M not approved yet", `statLinks.approved` → `insights/billed?scope=approved`); Received (Ex. Tax); **Due** = `total_due` big, sub "Bank · TDS · Ex. Tax" (the Due (Ex. Tax) chip in the series row is unchanged); Predicted. The Customer tab's Totals view Due card follows. Every login with the Finance tab (Admin / CEO, Finance, Sales, Sales Manager, Sales Head) renders this same component. ⚠️ `CeoDashboard.test.tsx` has 2 stale assertions from the 16 Dec tile removal ("₹46.0L" billed tile; "Customers billing" still printed by a MiniStat) — they fail before this change too; re-pin them. tsc green, eslint clean, `dist/` rebuilt (`assets/index-CfJIOrkb.js`). Not rendered on screen here.

**18 Dec 2026 (final) — the Due card = the Customer Ledger's balance (`moneySeries.test.ts` re-pinned; server half in B-V2 `CLAUDE.md`):**
`moneySeries.ts`: `MoneyRow.due_balance` / `tds_cert_pending`; `approvedTotals` also returns `dueBalance` (null on an older server) and `certPending`. `MoneyStoryChart` Due card: big = `dueBalance`, sub "cash still to collect · as in the Customer Ledger · TDS certificates pending ₹x"; older server → Total Due as before. The Customer tab's Totals-view Due card follows (`due_balance`, else `total_due`). The Due (Ex. Tax) / Due Bank / Due TDS / Total Due chips in the series row are unchanged. The drill page renders the server's new tables with no code change. tsc green, `dist/` rebuilt (`assets/index-C2QnLXtm.js`). Not rendered on screen here.

**18 Dec 2026 (final, later) — approved revenue − received amount = Due on the band (`moneySeries.test.ts` re-pinned, 8 pass; server half in B-V2 `CLAUDE.md`):**
`moneySeries.ts`: `MoneyRow.approved_received / approved_cash / approved_tds / approved_due`; `approvedTotals` returns `approvedReceived` (null on an older server), `approvedCash`, `approvedTds`, `approvedDue`. `MoneyStoryChart` header: Customer approved revenue big = `approvedInc` ("N invoices approved · grand total with GST · Ex. Tax ₹x · M not approved yet"); **Received amount** = `approvedReceived`, sub "Bank ₹x + TDS deducted ₹y (+ adjusted ₹z)", ring = share of approved revenue; **Due** = `approvedDue`, sub "Approved revenue − Received · as in the Customer Ledger · TDS certificates pending ₹x". Older server → the previous cards. Revenue (Ex. Tax) and Predicted cards and every chip are unchanged. tsc green, `dist/` rebuilt. Not rendered on screen here.

**18 Dec 2026 (final, last) — no frontend change:** the Cash received month view's "paid earlier invoices" follows the invoice date on a Date wise period (server fix, B-V2 `CLAUDE.md`).

**18 Dec 2026 (final, very last) — Due card's small line (UI text only):** under the Due amount the band prints "TDS pending ₹x · as in the Customer Ledger" (`approved.certPending` = the ledger's TDS pending: TDS deducted, Form 16A not in). tsc green, `dist/` rebuilt.

**18 Dec 2026 (night) — Received amount card = bank only (server half in B-V2 `CLAUDE.md`):** `MoneyStoryChart` Received amount shows `approvedCash` (the Customer Ledger's Received column), small line "TDS received ₹x" (`approvedTdsReceived` from `approved_tds_received`); the "Bank + TDS deducted + adjusted" line is gone; ring = bank share of approved revenue. `moneySeries.approvedTotals` returns `approvedTdsReceived`. tsc green, `dist/` rebuilt.

# OWL PoC: Project Context (Single Source of Truth)

Keep this file updated. It holds everything needed to continue the project without losing context.

Source documents:
- `POC Document (1).pdf`: Requirements Definition Document (PoC), Kashiwagi Koki / StratAspire. Confidential.
- `OWL POC — User Roles & Workflows.pdf`, `OWL_Workflows_Diagrams.pdf`, `kashiwagi_palette.pdf`: roles/permissions, swimlanes, colour palette (all copied to `docs/`).
- `SOWA_FADEOUT（2025-26秋・冬）.pdf`: sample Japanese workwear catalog (pages 274-281). Used as the test input.

---

## 1. Project summary
- **Name:** OWL. LLM-based Product Information Management (PIM).
- **Client:** Kashiwagi Kogyo (trading company). Document by StratAspire / New Business Strategy Div.
- **Concept:** AI extracts product data from unstructured PDFs (plus Excel/CSV) and registers it in a database.
- **Problem:** about 600,000 products managed, always growing. Staff transcribe catalog PDFs by hand and link images by hand. About **3,550 hours/year** are lost on registration. Supplier Excel files are error-prone. Delays hurt orders, quotes, shipping and accounting.
- **Business flows:**
  - 6.1 Supplier sends Excel: over a month, high workload on both sides.
  - 6.2 Supplier sends PDF only: manual transcription, huge workload for the client.
  - 6.3 After OWL: catalog PDF -> OWL -> PIM registration, low workload.
- **Target users:** SCM, EC, SP staff and system administrators.

## 2. Goals and success criteria
- **Goal 1:** cut product-info management man-hours by **90%**.
  - KPI_01: average time to register one PDF (before vs after).
  - KPI_02: new product registrations per month.
  - KPI_03: man-hours saved and cost-effectiveness.
- **Goal 2:** fewer data-entry errors.
  - KPI: data revisions per product item per hour.
  - KPI: correction rate of LLM-extracted data and of "low" confidence data.
- **Goal 3:** a system that can be sold externally (Phase 2+), SaaS potential.
  - KPI: number of business opportunities or adopting companies.
- PoC results feed four decisions: PoC evaluation, contract quote, board approval, offshore base selection.

## 3. PoC scope
**In scope:**
1. Basic PDF upload.
2. LLM extraction of the main fields (manufacturer part number, JAN, product name, specs, price, image).
3. Preview with easy editing.
4. Basic mapping of extracted data to defined field names.
5. Simple registration into a simple database.
6. Fuzzy keyword search (if possible).

**Three core functions that decide success:** product management, file upload, mapping, and that they work together.

**May be postponed or simplified:** user-management details, version control, advanced/chat search, report output, detailed NFRs, integration with existing systems.

## 4. Functional requirements
**User management (FR-UM)**
- 001 Login. **Required.**
- 002 Admin register/update/delete users. Simplified in PoC.
- 003 Change password. Low priority.
- 004 Approver approves/rejects registration. Rejected items return to the user.
- 005 Returned user corrects and resubmits.
- 006 Approval/rejection history viewable.

**Product management (FR-PM)**
- 001 CRUD with list and detail views.
- 002 Fields: supplier name, manufacturer name, manufacturer part number, product name, JAN code, price, specifications, image data.
- 003 Show last-updated date (yyyy/mm/dd) and the updating user.
- 004 Per-product version control (deferrable).
- 005 Flags per product: public/private, approved/unapproved, EC-usable. Individual and bulk via admin screen.

**File import (FR-FP)**
- 001 PDF import (embedded-text PDFs mainly; image PDFs if possible).
- 002 LLM extracts text and images.
- 003 Confidence per item: high / medium / low.
- 004 Check, edit and save in a preview screen.
- 005 Show read errors on screen.
- 006 Max **100 MB or 100 pages** per upload.
- 007 Multiple PDFs at once, within that limit.
- 008 Excel and CSV import.
- 009 Media import (jpg, png, mp4, etc.).

**Mapping (FR-MP)**
- 001 Map imported products to imported images/media.
- 002 System suggests matches, user selects and decides.
- 003 Choose main image and sub-images.

**Search (FR-SH)**
- 001 Filters: supplier, manufacturer, product name, part number, registrant, period (from-to).
- 002 Fuzzy (partial-match) search.
- 003 Chat-style search (future).

**Report (FR-PG)** (likely out of PoC)
- 001 CSV/Excel export, images as zip.
- 002 Export by conditions.
- 003 Custom column order.
- 004 Column layouts as named templates (CRUD).
- 005 Export using a template.

## 5. Non-functional requirements
- **Performance:** screens within 1 s; 20 concurrent users at launch, 500 long-term (limits must be raisable); search within 1 s on 1M records. Several are "to be decided at PoC meeting".
- **Security:** HTTPS; hashed passwords; optional IP allow-list; role-based access control; unauthorized-access detection (TBD).
- **Availability:** 99.9%+, at most 8 h unplanned downtime/year; daily backup at 01:00 (TBD).
- **Operability:** access/error/operation logs kept 1 month; admin alert on failure; non-engineer back office (users, item names, **LLM model switching**, log view, settings); Google Analytics 4 for feature usage.
- **Scalability / Maintainability:** performance holds as users grow, easy to add features, readable and commented code, small blast radius for changes.
- **Usability:** intuitive UI, help per function, input validation. (The Japanese-specific wording is replaced by the English decision, see section 8.)
- **Typo in source:** NFR-PR-003 says "The game" and should say "The system".

## 6. Interfaces and constraints
- Browsers: latest Chrome, Firefox, Edge. Responsive design.
- P3 (existing PIM): CSV link, not required.
- Shift (new core system) and Oasys (new B2B EC): API/FTP, future.
- Cloud: **AWS**. LLM: Gemini / ChatGPT etc. (TBD, must be switchable).
- Legal: Japan Personal Information Protection Act.
- Delivery: lab-type development. Phase 1 date set at contract signing.
- Roadmap: India offshore team. Phase 1 (to Dec 2025): 2-3 people. Phase 2 (2026-27): up to 5. Phase 3 (2028+): subsidiary up to 10.

## 7. UI flow and expected import behavior
- Login -> Home (product list with thumbnails, side menu: list / upload / settings, keyword search, accordion filter: supplier, manufacturer, part number, JAN).
- Product detail popup: main image, 4 sub-images, manufacturer, part number, JAN, name, specs.
- Import screen: tabs for PDF / CSV-Excel / media, drag and drop, result list with "Importable: n / Error: n", pagination, preview popup with Save.
- PDF import list columns: preview, category, confidence, status, supplier, manufacturer, part number, JAN, name, specs, price. Missing required fields are outlined in red.
- Excel/CSV samples (docs 002, 003, 004) have different column layouts, so **flexible column mapping** is needed. CSV has Japanese text, so handle encoding (Shift-JIS/UTF-8).

## 8. DECISIONS MADE (with the user)
1. **UI language: English**, built with **i18n** (all strings in translation files so Japanese can be added later).
2. **Extracted text: Option C, store both.** Each text value has an English field and a Japanese (original) field. The user picks which to show. The LLM translates to English and keeps the original.
3. Model numbers, JAN codes and prices are not translated, only normalized (e.g. ¥13,400 -> 13400, full-width -> ASCII).
4. Search must work across English and Japanese text (e.g. "blouson" should find ブルゾン).
5. Field names stay in English as in the requirements document.
6. **No public sign-up/register page.** Users are **seeded** with the four roles from the roles document: **SCM, EC, SP, Admin** (confirmed by the user). "Approver" is a flag on certain SCM users, not a role. Permissions live in `src/data/users.js` (`can()`, `menuFor()`, `canSeeProduct()`); SCM/Admin see all products, EC sees approved, SP sees approved + public + EC-usable. Login is required. A small admin Users screen (add/edit/deactivate) is optional and built last if time allows. Change password is low priority.
7. Next step agreed: start with **architecture and data model**. (Done, see section 13.)
8. **Where we build:** the React app in `owl-prototype/` (Vite + React + Tailwind v4). Its **green theme and layout are the standard**, keep them.
9. **Reference for behaviour:** the older vanilla-JS prototype in `Desktop/Owl/prototype` (+ `Desktop/Owl/diagrams/*.mmd`) is the *functional* reference only (what each role can do, import flow, approval, export, settings). Port its logic into React; do not copy its look (brown theme).
10. **Product list has two views:** List (table) and Card (grid), toggle in the search bar, choice remembered in localStorage.

## 9. Sample catalog (SOWA FADEOUT 2025-26) and extraction challenges
Japanese workwear catalog, 4 spreads (pages 274-281): blousons, cargo pants, slacks, coveralls, polos, vests, cold-weather gear, hi-vis items.

Per product:
- model number (4-5 digits, sometimes with suffix like `1022-00`, `0522-08`, `7095-40`);
- Japanese name;
- material (素材);
- sizes (S~4L, 70~130, SS~GL);
- price excluding and including tax (¥13,400 / ¥14,740);
- color variants as code + name, e.g. （1）ネイビー, （22）シルバーグレー;
- footnotes (e.g. "3L以上は価格が変わります（P3参照）", handling cautions on P2);
- one photo per color.

Challenges:
1. **No JAN codes** in the catalog. Many fields will be empty, so confidence scoring and red flags matter.
2. Supplier and manufacturer names are not in the page text, so they must come from user input or file metadata.
3. Photos are not labeled with model numbers. Mapping photo -> model/color depends on layout position.
4. Text is fragmented and out of order. Color labels are split across lines.
5. Footnotes refer to pages not in the file (P2, P3), so the data is incomplete.
6. The pages are image-like, so image-PDF / OCR-style reading is effectively required.
7. Japanese full-width characters and the ¥ and tax notation need normalization.
8. Product vs variant (SKU) model: one model can expand to color x size. Needs confirmation.
9. Labels like FADEOUT 現品限り (stock-limited) should become flags, not data.

## 10. Open questions to raise with the client
1. Approval workflow (UM-004 to 006): in the PoC or not? (Implies draft -> submitted -> approved/rejected.)
2. Product vs SKU model: a model number, or model + color + size + JAN?
3. Which LLM (Gemini or OpenAI), and is admin switching required for the PoC?
4. Baseline numbers for the 90% goal, and a ground-truth set for accuracy and correction rate.
5. Data privacy: confidential catalog data goes to a third-party LLM. Check against C-LR-001.
6. Database choice. Fuzzy search at 1M records suggests trigram/full-text support.
7. Source typos: NFR-PR-003 "game", and the "NFR-OR-003" reference in FR-PM-005.

## 11. Priority plan
1. **Must have:** login with seeded roles, PDF/Excel/CSV upload, LLM extraction with confidence, bilingual (EN + JP) storage, preview/edit, product CRUD, image mapping with main/sub images, LLM switch (admin), logging of time and corrections for the KPIs.
2. **Should have:** approval flow, flags, fuzzy search and filters, image-PDF support, admin Users screen.
3. **Later:** reports/templates, chat search, version control, P3/Shift/Oasys integration, full-scale performance targets.

## 12. Status
- [x] Requirements read and summarized.
- [x] Language decisions made (English UI + i18n, Option C bilingual data).
- [x] User-registration decision made (seed users, no sign-up page).
- [x] Architecture and data model (section 13).
- [x] Phase 1 built (see 13.3).
- [x] Phase 2 built: **Product Import** (see 13.3b). 
- [x] Phase 3 built: **Add Product** + **Image Mapping** (see 13.3c). 
- [x] Phase 4 built: **Approvals** + notification bell (see 13.3d). 
- [x] Phase 5 built: **Export and Templates** (see 13.3e). Phases 6-7 in 13.4 are next, in order.

## 13. Implementation (owl-prototype, React)

### 13.1 Architecture
- `src/data/` seed data: `users.js` (roles, `can()`, `menuFor()`, `canSeeProduct()`), `products.js` (built from the real SOWA catalog), `catalog.json` (decoded catalog text + photo file names, copied from the vanilla prototype), `translate.js` (JA->EN lookups; the LLM would do this for real), `suppliers.js`.
- `src/services/` the ONLY place that reads/writes data (localStorage now, replace with fetch() later): `productService.js` (list/search, create, update, delete, flags, images, submit, approve/reject), `storage.js` (seed version; bump `SEED_VERSION` after changing seed data), `userService.js`.
- `src/context/AppContext.jsx`: logged-in user, language, `t()`, `pick()` (EN/JA field), `rev` (reloads lists after any write), `toast()`.
- `src/i18n/en.js` + `ja.js`: every string; add keys to BOTH.
- `src/components/` Layout, Modal, ProductModal, ProductImage, StatusBadge, Icons, Logo. `src/utils/format.js`: yen, yyyy/mm/dd, JAN check-digit validation.
- `public/assets/img` (catalog photos) and `public/assets/media` (extracted unassigned photos), copied from the vanilla prototype.

### 13.2 Product model
`id, partNumber, jan, supplierId, manufacturer, nameEn/nameJa, price, priceTax, specsEn/specsJa, material, size, colors[], ecDescEn/ecDescJa, images[{file,main}], status (draft|pending|approved|rejected), flags{public,approved,ecUsable}, createdBy/At, updatedBy/At, registrant, source, history[{at,by,action,comment}], versions[{v,at,by,note}]`.
Seed: catalog pages 1-2 are "registered" (statuses cycle approved/pending/rejected/draft); pages 3-4 are held back for the PDF import demo.

### 13.3 Done (Phase 1)
- Login (pick seeded user), role menus, EN/JA toggle, notification bell (icon only).
- Product list: name search, fuzzy search (typo tolerant, EN<->JA, hiragana/katakana), filter panel, **List and Card views**, pagination, real photos, bulk flag actions (EC/Admin), status column and filter only for SCM/Admin.
- Product detail popup: gallery with main/sub images (set main, remove for SCM/EC), Details / History / Versions tabs, edit (SCM/Admin all fields; EC specs + EC description only; JAN check-digit and required-field validation), delete (SCM own drafts/rejected, Admin), flags (EC/Admin, approved products only), submit/resubmit, approve/reject with comment (approver only). Editing an approved product as SCM returns it to draft.

### 13.3b Done (Phase 2): Product Import (menu name is "Product Import", not "Upload"; SCM only)
Files: `pages/ProductImport.jsx`, `components/ImportPreviewModal.jsx`, `components/ConfBadge.jsx`, `services/importService.js` (all logic), `services/mediaService.js` (library of unlinked photos), `services/logService.js` (access/error/operation logs, shown in Admin settings later), `data/importSamples.json`.
- Tabs PDF / Excel-CSV / Media, drag and drop or choose, sample buttons (incl. too large and unreadable files). Checks: type, 100 MB / 100 pages per upload (also in total), read errors shown per file (FR-FP-005/006/007).
- PDF: **simulated AI** (any PDF returns the SOWA catalog result; page count and size checks are real). Progress steps, results table with Importable/Error counts, confidence, status, category New/Update, red empty cells, filters, pagination, select, discard.
- Rows with no image get an error (5 SOWA items have no photo; fix by adding a photo from the library in the preview).
- Preview popup: per-field confidence + note, editable, EN translation fields (decision 2), main image, add library photo, prev/next, Keep. Edited fields become high confidence.
- Register: new products or updates (same part number or JAN), optional "also submit for approval". Blank values never overwrite registered data. An update of an existing product may leave the name empty.
- Excel/CSV: real CSV parsing (UTF-8 or Shift-JIS), `.xlsx` is simulated with sample sheet 004 (no xlsx library yet). Auto column mapping from field synonyms, editable; values for all rows; group size/colour rows into variants.
- Media: auto-suggest by file name, then by image content (simulated); accept / change / reject, main or sub; accepted go to the product, others to the media library.
- Every register writes a KPI record (`kpi` in localStorage: extract time, review time, corrections, low-confidence corrections) for the Analytics screen.
- Verified with a Node smoke test of the service layer (checks, extraction, register new/update, 3 sample sheets, media). The UI was built but not clicked through in a browser yet.

### 13.3c Done (Phase 3): Add Product and Image Mapping
Sidebar names: **Add Product** (not "Entry"), **Image Mapping** (badge = number of unlinked photos). Menus now: SCM = list, import, add, mapping, approvals; EC = list, mapping, approvals; SP = list; Admin = list, approvals, metrics, settings; approver SCM also gets metrics.
- **Add Product** (`pages/AddProduct.jsx`, SCM only): manufacturer, part number*, JAN, supplier, name EN/JA (one required), price*, specs EN/JA, images (upload, pick from library, set main, remove, clear). Validation: required, price > 0, JAN check digit, duplicate part number. "Save as draft" or "Save and submit for approval"; afterwards opens the new product in the list.
- **Image Mapping** (`pages/ImageMapping.jsx`, SCM + EC): tab *By product* (product picker with search and "fewer than 2 images" filter, linked images with set main / reorder / unlink, library photos with Link / Link as main, drag and drop onto the product, photos suggested for that product) and tab *Auto-match suggestions* (accept, change product, dismiss). **EC sees approved products only** and product data stays read-only. SCM also gets an "Upload media" shortcut to the Product Import media tab.
- `services/mediaService.js` now has link, unlink (photo returns to the library), set main, reorder, suggestion override/dismiss; each change adds a product version and an operation log entry.
- Product popup: "Manage images" opens Image Mapping for that product; "Remove" now moves the photo back to the library.
- Verified with a Node smoke test of the service layer (create, submit, link, main, reorder, unlink, role menus/permissions). UI built but not clicked through in a browser yet.

### 13.3d Done (Phase 4): Approvals and notifications
- **Approvals page** (`pages/Approvals.jsx`). Tabs by role: SCM approver = *Waiting for approval* (n), *My submissions*, *History*; SCM = *My submissions*, *History*; EC and Admin = *History* only (read-only; sidebar label "Approval History"); SP has no access. Sidebar badge: items waiting (approver) or returned to me (SCM).
  - Waiting: table with select, thumbnail, part number, name (opens popup), JAN, price, submitted by/at; per-row Approve / Reject; bulk approve. Reject requires a reason, approve comment is optional.
  - My submissions: own non-approved products, returned first with the approver's comment; **Fix and resubmit** opens the popup straight in edit mode, drafts have Submit, pending shows "waiting".
  - History: all submitted / resubmitted / approved / rejected events (newest first), search and action filter, click opens the product. Respects role visibility.
- A rejected product that is submitted again is logged as **resubmitted** (FR-UM-005); `decideMany()` does bulk approve/reject in one write and ignores products that are not pending.
- **Notification bell** (`components/NotificationBell.jsx`): red count and dropdown. SCM: returned products (to fix) and, for approvers, items waiting; EC: approved products not yet EC-usable; Admin: error log entries (links to Settings, built later). Clicking a notice goes to the right tab.
- Verified with a Node smoke test (reject, resubmit, bulk approve, reject with comment, non-pending ignored). UI built but not clicked through in a browser yet.

### 13.3e Done (Phase 5): Export and Templates
- **Export page** (`pages/Export.jsx`, menu "Export", all four roles). Export tab: conditions (supplier, manufacturer, name, part number, registrant, period from-to, status for SCM/Admin), template (column order), format CSV or Excel (SpreadsheetML .xls), **text language EN/JA** (decision 2: both are stored, the user picks), optional image ZIP, live match count and an 8-row preview. Scope: SCM/Admin all, EC approved, SP approved + public + EC-usable (same as the product list).
- **Templates tab:** everyone can view and use; **EC and Admin** can create, edit (add / remove / reorder columns) and delete. Validation: name required, unique name, at least one column. 3 seed templates (EC listing, sales proposal, P3 link).
- Shortcuts: product list rows can be selected by every role and exported ("Export selected", first template); the product popup has "Export" for one product. Flag buttons in the selection bar stay EC/Admin only.
- `services/exportService.js` (columns, values, CSV with BOM for Excel, Excel XML, minimal ZIP writer, download, log entry) and `services/templateService.js` (templates in localStorage). Images in the ZIP are fetched from the app (catalog photos, library photos, uploaded photos); videos and unreadable images are skipped and reported.
- Verified with a Node smoke test (CSV EN and JA, Excel XML, ZIP opens with Python zipfile, template create/duplicate/empty/edit/delete, rows per role). The browser download itself was not clicked.

### 13.3f Done (Phase 6): User Management, Settings, Analytics (Admin)
- **Sidebar (Admin):** Product List, Approvals, Export, **User Management**, Analytics; **Settings is pinned at the bottom** of the sidebar. Analytics is Admin only.
- **User Management** (`/users`, `pages/UserManagement.jsx`, `services/userService.js`): users table (EN/JA name, login, email, role, approver, active), add/edit modal with validation (required, login format, duplicate login, email), delete (not yourself), plus a read-only role permissions matrix. Inactive or deleted users are signed out and cannot log in. No passwords exist in the prototype, so there is no password reset.
- **Settings** (`/settings`, `pages/Settings.jsx`) tabs: Field names (add/edit, synonyms, required; used by Product Import column matching; custom fields are appended to the specification text on import), AI model (Gemini/ChatGPT, temperature, confidence thresholds; saved but extraction is still simulated), System (upload size, max pages, backup time, log retention, session timeout, GA4, IP restriction; upload limits are read by Product Import), Logs (access/error/operation, search, CSV download), Alerts (email settings, test alert; real email is a later phase). The notification bell links admins to the Alerts and Logs tabs.
- **Analytics** (`/metrics`, `pages/Metrics.jsx`, Admin only): average PDF time, registrations this month, 3,550 h to 355 h target, low-confidence correction rate, 6-month registration chart, import run table.
- Services added: `settingsService`, `fieldService`, `logService` (rewritten, retention-aware); login and logout are written to the access log.

### 13.3g Login redesign
- Login page now has User ID (or email) + Password, show/hide, inline errors, "Forgot password?" modal (demo: logged only), and a **Choose a role** grid (3 + 2) that auto-fills the form; pressing Log in opens the home page. All accounts share the demo password `owl1234` (`authenticate()` in `userService.js`); inactive accounts are blocked; failed logins are written to the access log. This supersedes the earlier "no passwords" note in 13.3f.

### 13.3h Theme change (Xccelera tokens)
- Brand colour changed from green to the Xccelera accent blue, on warm neutrals. Done only in `src/index.css` (`@theme`: `brand-50..950` = accent ramp with acc-l/acc/acc-d at 500/600/700, `ink`, `line`, `canvas`, warm `gray-*` ramp) plus the logo, login/showcase gradients and the showcase badge colours. Layout, spacing and type sizes are unchanged. Status colours (green/amber/red/violet badges) stay semantic and match ok/warn/bad/viol. Raleway font from the token file was not applied (colours only); to adopt it, change `--font-sans` and the Google Fonts link in `index.html`. Supersedes the earlier "keep green theme" rule.

### 13.3i Real .xlsx import + English demo files
- `.xlsx` files are now read for real (`read-excel-file`, loaded on demand); old `.xls` is still simulated. Common English column names (Part Number, Item No, Barcode, Unit Price, Colour, Brand...) are always recognised in addition to Admin's synonyms (`EN_SYN` in `fieldService.js`).
- Demo files in `sample-catalog/`: `OWL_Demo_New_Products_English.xlsx` (new, variants, update, 2 error rows) and `OWL_Demo_Price_List_English.csv` (different column names, 3 updates, 1 new, 1 error), plus `KASUMI_Shirts_SS2026_Catalogue.pdf`.

### 13.4 Next phases
3. (DONE) Manual entry and image mapping: entry form, media upload, auto-suggested matches, link/unlink, main/sub choice (SCM + EC).
4. (DONE) Approvals page and notification bell.
5. (DONE) Export and templates.
6. **Settings** for Admin (users, field names, LLM switch, system settings, logs, alerts) and **Analytics** (KPIs from the `kpi` records written by Product Import).
7. Help drawer, polish, responsive checks, browser click-through of every screen.

### 13.5 Run
`cd owl-prototype && npm install && npm run dev`. Reset demo data by clearing localStorage keys starting with `owl.` (or bump `SEED_VERSION`).

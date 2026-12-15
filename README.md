# IQAC & NAAC Accreditation Portal

A web app for IQAC / NAAC / NBA accreditation management. It runs on its own: no install and no build step.

## Run
Double-click **Start Portal.bat**, or in a terminal in this folder run `npm start` (needs Node.js). It opens http://localhost:8080; keep that window open while you use the portal. Opening `index.html` directly also works, but AI with an OpenAI key needs Start Portal.

**Login:** `vignesh.viscom@rathinam.in` (Administrator) with any password of 4+ characters, or click **Institutional SSO**.

Department: **Department of Visual Communication**, School of Fashion Design, Media and Performing Arts. Change this in Settings.

## Modules
| Area | What it does |
|---|---|
| Dashboard | KPI cards, NAAC readiness gauge, criterion bars, key activities, quick access |
| MoM Generator | Paste a meeting description (or load a .txt file) and the Minutes of Meeting is generated automatically in the IQAC format: Circular, Agenda, Attendance sheet, Minutes table, signatories (HOD / Dean / REGISTRAR) and Action Taken. The institution letterhead is on every page. You can edit everything, export to Word (.doc) or Print / PDF, save it (it is also added to IQAC Meetings) and create ATR items |
| AI writing (MoM) | **AI Rewrite** rewrites the whole description into formal minutes with Claude (`claude-opus-5-5`). The **✨** button on each agenda row regenerates that discussion, and **Fill Empty** writes every blank one. It works with an OpenAI key (`sk-...`, model set in Settings, default gpt-4o-mini; requests go through the local Start Portal server) or an Anthropic key (`sk-ant-...`, Claude `claude-opus-5-5`). Enter the key in Settings → AI Assistant; usage is billed to that account. The key is stored only in the browser and is not included in backups. Without a key, built-in topic suggestions fill empty discussions and ✨ rotates the wording |
| IQAC | Meetings, ATR, Quality Initiatives, Academic Audit, Feedback, Best Practices, Distinctiveness, Annual Report (add / view / edit / delete) |
| NAAC | Criteria I–VII with per-metric progress, owners and evidence uploads; CSV export |
| NBA | Programme accreditation & SAR progress |
| AQAR / SSR | Report tracking with criterion-wise readiness; export to Word |
| Data Repository | Folder-based file store with upload, download and search |
| SOP Management | Categories, create / upload (PDF/DOCX) / template / import, view, edit with versioning, duplicate, download (.doc), delete, bulk actions, department view, approval workflow (Prepared → HoD → IQAC → Approved), version history |
| Reports & Analytics | Charts, metrics that need attention, CSV exports, print |
| Users & Roles | User management and role permissions matrix |
| Settings | Profile, institution / school / department, MoM letterhead and signatories, JSON backup / restore, clear all data |

## Cloud database (Supabase)
Portal data can be saved to Supabase as well as the browser. Every change uploads automatically.
1. In Supabase open **SQL Editor**, paste `supabase/schema.sql` and click **Run**. This creates the table `portal_data`.
2. In Supabase go to **Project Settings → API Keys** and copy the **secret** key (`sb_secret_...`, or the legacy `service_role` key).
3. Open `.env` in this folder and paste it after `SUPABASE_KEY=`. `SUPABASE_URL` is already filled in.
4. Restart `npm start`. The terminal shows `Database: connected to Supabase`, and Settings → Cloud Database shows **Connected**.

The key stays in `.env` on this computer; the browser never sees it. Each portal section (sops, moms, users, settings ...) is one row in `portal_data`. The first time you connect, the data already in this browser is uploaded. A new browser or computer then loads it from Supabase.

## Deploy on Vercel
The repository deploys as-is: static files plus serverless functions in `api/` (logic in `lib/portal-api.js`). No build step.
1. Vercel → project → **Settings → Environment Variables**, add:
   - `SUPABASE_URL` = `https://qxmklrpggeolfvdcretz.supabase.co`
   - `SUPABASE_KEY` = the Supabase secret key
   - `PORTAL_PASSWORD` = the password everyone uses to log in (required: the site is public)
2. **Deployments → Redeploy** (environment variables apply only to new deployments).

On Vercel the login checks `PORTAL_PASSWORD` on the server; without it the data API refuses all requests. AI keys entered in Settings stay in each browser.

## Data
The portal starts empty: only the administrator account exists. Data is saved in the browser's `localStorage`. Use **Settings → Export Backup** to keep a copy.
Uploaded files up to 1.5 MB are stored so they can be downloaded later. For larger files only the file details are kept.

## Files
- `index.html` – entry point
- `css/styles.css` – all styling
- `js/icons.js` – SVG icons and logo
- `js/data.js` – seed data and storage layer
- `js/mom.js` – MoM parser, editor and Word / PDF export
- `js/letterhead.js` – default MoM letterhead (also in `assets/letterhead.jpg`)
- `js/logo.js` – RXA logo (embedded copy of `assets/rxa-logo.png`)
- `js/ai.js` – AI calls for MoM writing (OpenAI through the local proxy, or Claude through the Anthropic SDK from esm.sh)
- `server.js` – local web server, the OpenAI proxy (`/api/openai/chat`) and the Supabase data API (`/api/db/*`)
- `api/`, `lib/portal-api.js`, `vercel.json` – Vercel functions (login, database, OpenAI proxy)
- `supabase/schema.sql` – table for the cloud database
- `.env` – Supabase URL and secret key (private, never share)
- `Start Portal.bat` – starts `server.js` and opens the browser
- `js/app.js` – router, pages and actions

## Production next steps
This is a front-end app. For use across several users, add a backend with a database, real authentication (institutional SSO / Azure AD), server-side file storage and role-based access checks.

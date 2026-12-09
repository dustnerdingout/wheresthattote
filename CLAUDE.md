# Where's That Tote

(Formerly "Storage Kept", renamed before launch. Home screen name "That Tote". The IndexedDB name `storage-kept`, old `SK-` codes and `storage-kept` backups are still read for compatibility; SK codes are converted to WT on load.)

A public web app for finding stuff. People create storage spots (bins, totes, shelves, drawers, cabinets, closets), list what's inside, print QR labels, and scan a label to open that spot. Search finds any item across every spot.

## Product direction (decided)

- **No accounts, no logins, no server database.** Each person's data lives on their own device in the browser (IndexedDB).
- Static site. Deploy to Vercel. We never hold user data.
- **Phone is home base.** The app is built for the phone you scan with.
- **Installable PWA** (v1, not v2): home screen icon, works offline. Needed because iPhone Safari can wipe site data after ~7 days without a visit unless the app is installed. Prompt install early and request persistent storage (`navigator.storage.persist()`).
- **Backups are the safety net:** JSON backup and restore, plus a "Last backup: X ago" reminder.
- Moving devices in v1: export backup, import on the other device. Later: one-time "send to another device" QR transfer, still no accounts.

## Scan first adding (decided)

- Adding items **requires scanning the bin's QR label** with the in-app scanner. Scan opens that bin with the add box focused.
- Fallback: "Type the code" (e.g. WT-004) for no camera or a damaged label.
- Editing existing items (qty, notes, move, delete) does **not** require a scan.
- **Blank labels:** print a sheet of unassigned codes (WT-001 to WT-010), stick them on, and scanning an unused code starts "New bin" with that code. Creating a bin in app first, then printing its label, also works.
- Scanning a label with the phone's normal camera opens `/b/<code>` in the browser, same as before.
- In-app scanner needs a JS QR library (iOS has no BarcodeDetector), camera permission, and https.

## Starting point

`prototype/index.html` is a working single file prototype built as a Claude artifact. Use it as the source of truth for **features and copy only**. Its visual design (kraft tags, Big Shoulders, black band) is retired; follow the Design section below.

Prototype parts to replace:

| Prototype | Replace with |
|---|---|
| `claude.use("db")` / localStorage | IndexedDB (e.g. via `idb` or Dexie) |
| `claude.use("user")` | Nothing. No accounts |
| `claude.use("downloads")` | Normal browser downloads, plus a print stylesheet so labels print straight from the browser |
| `APP_URL` hardcoded artifact link | `VITE_APP_URL` env var; QR codes point to `${APP_URL}/b/<code>` |
| Hash routes `#b-<id>`, `#labels` | Real routes `/b/:code`, `/labels`, `/scan` |

## Stack

- Vite + React + TypeScript
- React Router
- IndexedDB for storage
- `qrcode` npm package for QR generation; a QR scanning library for the in-app scanner
- PWA (service worker + manifest)
- Plain CSS with the Design tokens below, light and dark
- Deploy: Vercel

## Design: flat lists, Todoist feel (decided)

Started as "Calm Home" (cards on warm beige). Restyled to cleaner lines: flat white page, thin dividers, no cards, system fonts. Old mockups (https://claude.ai/artifact/DaLfuY8Wb5efs7FSyRzfjv) are outdated for look; flows still apply.

Feel: calm, plain, native. Like Todoist or Things 3. One accent, the logo's orange, used only for actions and highlights.

| Token | Light | Dark |
|---|---|---|
| Background | `#FFFFFF` | `#1E1D1B` |
| Fill (search, segmented, qty box) | `#F5F4F1` | `#2A2926` |
| Line / soft divider | `#E8E6E1` / `#F0EEEA` | `#34322E` / `#2B2926` |
| Ink / muted | `#202020` / `#6B6964` | `#ECEAE6` / `#A29E96` |
| Accent (from logo `#E65101`, 4.5:1) | `#BD4301`, pressed `#963500`, white text | `#FF8A4C`, text `#2A1206` |
| Accent soft | `#FCEADF`, text `#8F3200` | `#3A2216` / `#FFC4A3` |
| Search highlight | `#FFD9C2` | `#5C2E14` |
| Scanner dark | `#2A2926` | same |
| Bin dots | `#C9A24A` `#C0805F` `#6A86A8` `#6F9A82` `#9A7AA0` `#8A857C` | same |

Every text color must pass 4.5:1.

- **Theme:** Light by default, whatever the phone is set to. Menu > Appearance offers Light, Dark or Match phone (saved in localStorage `wt-theme`; an inline script in `index.html` sets `data-theme` before first paint, `src/lib/theme.ts` does the rest). Dark tokens live under `:root[data-theme=dark]`.
- **Accessibility:** one `<main>` landmark, axe (WCAG 2.1 AA plus best practice) passes on every screen in both themes. Rerun it after UI changes.

- Logo: flat tote (orange latch) on a line ending in a QR tag, then "where's that tote" with "tote" in orange. Master: `brand/wheres-that-tote-logo.webp` (transparent). Cuts: `brand/logo-on-light.png`, `brand/logo-on-dark.png` (ink swapped to light, for dark mode), `brand/logo-mark.png` (tote only) and `brand/logo-mark-on-dark.png`. App copies: `public/logo.webp` and `public/logo-dark.webp` (header, swapped by theme), `public/mark.webp` and `public/mark-dark.webp` (empty state), `public/mark-sm.webp` (label footer), icons in `public/icons` (tote on white), `public/favicon.png`. `src/components/Logo.tsx`. Never redraw it. Older logos are in `brand/archive/`.
- Type: the device's system font (San Francisco on iPhone, Roboto on Android). System mono only for bin codes (WT-002). No web fonts.
- Radius: 8px buttons and inputs, 12px sheet tops. No cards, almost no shadows (only the floating button and toast).
- Page title is a bold plain heading ("All storage") with one gray stats line under it. No greetings.
- Lists are flat rows separated by thin lines, grouped under bold section headers with a line under them: color dot, name, peek of items, mono code.
- Add rows look like Todoist's "+ Add task": orange plus, gray text.
- Primary action "Scan to add" is a floating orange pill at bottom right on Home. Print is an icon in the header.
- Menus use plain gray stroke icons, no tinted tiles.
- Touch targets at least 44px. Icons are simple stroke SVGs, never emoji.

## Data model (local)

```
bins   id, code (WT-001, unique), name, type, location, color, notes, created_at, updated_at
items  id, bin_id, name, qty (int >= 1), note, created_at, updated_at
meta   lastCode (highest code handed out, incl. printed blanks), lastBackupAt, installDismissedAt
```

## Features (v1)

1. Home: stats (spots, items, locations), bins grouped by location
2. Search across bin name, code, location, notes, item names, item notes, with highlighted matches
3. Scan to add: in-app scanner, type-code fallback, unused code starts a new bin
4. Bin page: label preview with QR, edit, delete with undo, fast add item (input stays focused), qty +/−, item edit, move item to another bin
5. Labels page: blank labels (any count, or "Reprint older codes" as a series or picked codes like 3, 7, 12; codes that already have a bin print with its name) or pick bins. Print on letter paper (plain paper with dashed cut lines, or Avery 5163 sticker sheets, with a start spot picker to reuse partly used sheets) or a label printer (one label per page, 4x2 or 2x1 in). Print via `@media print`. PNG download optional later
6. Export CSV, JSON backup and restore, backup reminder
7. Empty state with "Try it with sample bins"
8. PWA install prompt, offline, persistent storage
9. Mobile first. The bin page is what people see after scanning, so it must load fast and look great on a phone

## Built so far

- Phase 1: app, local storage, scan to add, blank label flow, Calm Home UI
- Labels: blank or bin labels, letter paper (plain or Avery 5163, start spot) or label printer (4x2, 2x1)
- Phone printing: iPhone home screen apps ignore `window.print()`, so on touch devices and installed apps the Print button builds a PDF (`src/lib/labelPdf.ts`, jsPDF, lazy loaded, same inch layout as the print CSS) and offers it through the share sheet (Print, Save to Files, AirDrop). Computers still use `window.print()`. PDF text uses built-in Helvetica, so non-Latin characters show as "?"
- Phase 2: PWA via vite-plugin-pwa (precaches everything, scanner included, so it works offline), app icons in `public/icons` (made from `brand/icon.svg`), install card (Android one tap, iPhone steps), `navigator.storage.persist()`, "Your data" menu (backup JSON, restore with undo, CSV export with formula guard), backup reminder (never backed up after 2 days, or changed since a backup over 14 days old)
- Money: "Need supplies?" Amazon search links on the labels page (`src/lib/links.ts`, tag from `VITE_AMAZON_TAG`, disclosure shows only when a tag is set) and a tip jar row in Your data (`VITE_TIP_URL`, hidden when empty). No ads, ever.
- Contact: "Email us" footer at the bottom of Home and a "Contact us" row in the menu, both `mailto:hello@wheresthattote.com` with a subject (`src/lib/contact.ts`, `src/components/Contact.tsx`)
- Live: https://www.wheresthattote.com on Vercel (apex 308 redirects to www; backup wheresthattote.vercel.app). `VITE_APP_URL` must stay `https://www.wheresthattote.com` forever, since printed labels point there. Every push to `main` deploys. `public/_redirects` and `_headers` also make it work on Cloudflare Pages.
- Phone app (started): Expo (React Native, SDK 58) in `mobile/`, Expo Router screens in `mobile/src/app` (Home, bin `/b/[code]`, scan, menu, labels), SQLite storage, native scanner and haptics, Your data menu (backup through the share sheet, restore with undo, CSV, contact; no tip jar because of Apple's in app purchase rule) the Home backup reminder, and label printing (`labels.tsx`: same choices as the website, PDF from `shared/labelPdf.ts` through `lib/printLabels.ts`, then Print via expo-print or Save or share; Amazon supply links with `EXPO_PUBLIC_AMAZON_TAG` in `mobile/.env`). Shared rules in `shared/` (codes, types, time, backup format, contact, label rules and supply links in `labels.ts`, the label PDF in `labelPdf.ts`) are used by both the website (re-exported from `src/lib`) and the app. `.vercelignore` keeps `mobile/` out of the website deploy. Backups are the same file on both, so people move between website and app. Next: dark mode, Universal Links, icon, store builds. Plan: marketing site at `/` in plain HTML, CSS and JS, web app moved under it with `/b/<code>` kept forever
- Waitlist and privacy: `/get-the-app` (email + iPhone or Android, posts to a Google Sheet through the Apps Script in `tools/waitlist/`, `VITE_WAITLIST_URL`, hidden when empty; Home card and menu row) and `/privacy` (plain language policy: bins stay on device; waitlist emails used only for our own marketing, never sold or shared). Update `/privacy` before collecting anything new
- Left: polish pass, VoiceOver check, Vercel Pro once money links are on (Hobby is non-commercial)

## v2 ideas (don't build yet)

- Item photos (stored locally)
- Send to another device via one-time QR
- Checkout log: who borrowed what

## Rules

- Never use em dashes or en dashes in any UI copy
- Keep copy short, friendly, plain language
- Escape all user text; never inject it as HTML
- Commit after each working step

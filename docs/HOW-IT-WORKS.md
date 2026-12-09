# How Where's That Tote works

Your map of the code. Read this first, then open the file it points to. Every source file also starts with a comment saying what it does and what to check if it breaks.

## 1. The big picture

Think of the app as three layers, like a restaurant:

| Layer | Restaurant version | Files |
|---|---|---|
| **Screens** (what you see) | The dining room | `src/pages/*.tsx` |
| **Pieces** (reused parts) | Plates, menus, chairs | `src/components/*.tsx` |
| **Brains** (data and rules) | The kitchen | `src/lib/*.ts` |

There is no server. Everything lives in the phone's browser storage (IndexedDB). Vercel only hands out the app files.

## 2. File map

### Start up
| File | What it does |
|---|---|
| `index.html` | The one HTML page. Sets dark mode before the app draws, so there's no white flash |
| `src/main.tsx` | Starts React, wraps the app in the router and toasts |
| `src/App.tsx` | The list of routes (which address shows which screen) |
| `src/index.css` | Every style. Colors are the `--variables` at the top |

### Screens (`src/pages`)
| Address | File | What it is |
|---|---|---|
| `/` | `Home.tsx` | Bin list, search, empty state, New bin sheet, menu |
| `/b/WT-004` | `BinPage.tsx` | One bin: items, add box, edit, delete. Unknown code starts a new bin |
| `/scan` | `ScanPage.tsx` | Camera scanner and "Type the code" box |
| `/labels` | `LabelsPage.tsx` | Pick, preview and print labels |

### Pieces (`src/components`)
| File | What it is |
|---|---|
| `BinForm.tsx` / `ItemForm.tsx` | Forms to make or edit a bin / an item |
| `Sheet.tsx` | Every popup (bottom sheet on phones) |
| `Toast.tsx` | Little bottom message with Undo |
| `DataSheet.tsx` | The menu: backup, restore, CSV, tip, contact, Appearance |
| `HomeNudge.tsx` | The install or backup reminder card on Home |
| `Qr.tsx` | Draws a QR code |
| `LabelSheet.tsx` | Printable labels for computers |
| `Icon.tsx` | Every icon. Add new ones here |
| `Logo.tsx`, `Highlight.tsx`, `InstallSteps.tsx`, `Supplies.tsx`, `Contact.tsx` | Logo, search highlights, iPhone install steps, Amazon links, Email us footer |

### Brains (`src/lib`)
| File | What it does |
|---|---|
| `store.ts` | **The most important file.** Holds all bins and items in memory and every action (createBin, addItem, deleteBin...) |
| `db.ts` | Talks to IndexedDB (the on phone database) |
| `types.ts` | What a Bin and an Item look like, plus colors and kinds |
| `codes.ts` | WT-004 codes and label links |
| `backup.ts` | Backup file, restore checks, CSV export, share sheet |
| `labelPdf.ts` | Builds the label PDF for phones |
| `theme.ts` | Light, Dark, Match phone |
| `install.ts` | Install button logic (Android prompt, iPhone steps) |
| `time.ts` | "3 days ago" and when to nag about backups |
| `links.ts` | Amazon and tip links from env vars |
| `contact.ts` | The Email us address and subject |
| `ids.ts` | Makes unique ids |

### Settings files
| File | What it does |
|---|---|
| `vite.config.ts` | Build settings and the PWA (install and offline) |
| `vercel.json` | Vercel settings. See section 6 |
| `public/` | Images and icons copied as is. `public/_redirects` and `_headers` are for Cloudflare Pages if you ever move |
| `package.json` | The libraries used and the `npm run` commands |

### Shared and phone app
| Folder | What it is |
|---|---|
| `shared/` | Code rules (WT-004), data types, time words, backup file format, contact email, label rules and Amazon supply links (`labels.ts`), the label PDF (`labelPdf.ts`). Used by the website AND the phone app, so labels work the same in both |
| `mobile/` | The phone app (Expo, React Native). See `mobile/README.md` to run it on your phone |

## 3. How data flows

Example: you type "Extension cord" and tap Add on a bin page.

1. `BinPage.tsx` (`AddItem`) calls `addItem(binId, 'Extension cord', 1)` from `store.ts`.
2. `store.ts` adds it to the list in memory and tells every screen "data changed". The screen updates instantly.
3. Then it saves the item to IndexedDB through `db.ts`, so it's still there tomorrow.

On app start, `store.ts` loads everything from IndexedDB once. Screens read data with `useStore()`.

**Rule to follow when you add features:** screens never touch `db.ts` directly. Add a function in `store.ts`, call it from the screen.

## 4. Run it on your computer

```bash
npm install
```

```bash
npm run dev
```
Open the link it prints (http://localhost:5173).

To test the camera on your phone (needs https, same WiFi):
```bash
npm run dev:phone
```
Open the `https://192.168...` link on your phone and accept the warning.

Check for mistakes before you push:
```bash
npx tsc -b
```

```bash
npm run build
```
If both pass with no errors, it's safe to push. Every push to `main` goes live on Vercel in about a minute.

## 5. Env vars (set in Vercel > Settings > Environment Variables)

| Name | What | If empty |
|---|---|---|
| `VITE_APP_URL` | `https://www.wheresthattote.com`. **Never change it.** Printed labels point here | Labels point to the wrong site |
| `VITE_AMAZON_TAG` | Your Amazon Associates tag | Links still work, no commission, no disclosure |
| `VITE_TIP_URL` | Your Ko-fi link | Tip row is hidden |
| `VITE_WAITLIST_URL` | Google Apps Script link for the app waitlist (setup: `tools/waitlist/README.md`) | Get the app links are hidden |

After changing any of them, redeploy (Deployments > ... > Redeploy). They are baked in at build time.

## 6. vercel.json explained

JSON can't hold comments, so here's what each part does:

| Part | Why |
|---|---|
| `framework`, `buildCommand`, `outputDirectory` | Build with `npm run build`, serve the `dist` folder |
| `rewrites` | Any address (like `/b/WT-004`) serves `index.html`, then React Router picks the screen. Without this, scanning a label gives a 404 |
| `/sw.js` header | Browsers always check for a new service worker, so updates reach people |
| `/assets/(.*)` header | Built files have unique names, so they can be cached for a year |

## 7. Where to change common things

| I want to... | Open |
|---|---|
| Change a color | `src/index.css`, the `:root` block (light) and `:root[data-theme=dark]` (dark) |
| Change words on Home | `src/pages/Home.tsx`, the `Empty` function (empty state) or the main JSX |
| Add a bin kind (like "Crate") | `TYPES` in `src/lib/types.ts` |
| Add a bin color | `COLORS` in `src/lib/types.ts` |
| Add a menu row | `src/components/DataSheet.tsx`, copy a `menu-row` block |
| Add an icon | `paths` in `src/components/Icon.tsx` |
| Search more fields | `Results` in `src/pages/Home.tsx` |
| Add a new screen | Make `src/pages/NewPage.tsx`, then add a `<Route>` in `src/App.tsx` |
| Add a field to bins (like "photo") | `types.ts`, then `BinForm.tsx`, then `backup.ts` (so backups keep it) |
| Change label layout | `src/index.css` labels section **and** `src/lib/labelPdf.ts` (phones use the PDF) |
| Change the Amazon products | `src/lib/links.ts` |
| Change the contact email | `src/lib/contact.ts` |

## 8. If X breaks, check Y

| Symptom | Likely cause | Where to look |
|---|---|---|
| Site is blank | A JavaScript error | Chrome: right click > Inspect > Console. The red line names the file |
| Vercel build failed | A TypeScript error | Vercel build log, or run `npx tsc -b` locally |
| Scanning a label gives 404 | `rewrites` missing | `vercel.json` |
| Label opens the wrong website | `VITE_APP_URL` wrong | Vercel env vars, then redeploy |
| "Opening your storage..." forever | Database didn't load (private mode, storage full) | `src/lib/store.ts` load, `src/lib/db.ts` |
| Data gone on iPhone | Safari cleared it (not installed, not opened for 7 days) | Restore from backup. Why we push installing: `HomeNudge.tsx` |
| Camera won't start | Not https, or permission blocked | `src/pages/ScanPage.tsx` |
| Camera works, nothing scans | Light, or QR text not recognized | `codeFromScan` in `src/lib/codes.ts` |
| Print does nothing on phone | PDF step failed | `print()` in `LabelsPage.tsx`, then `labelPdf.ts` |
| Labels don't line up on Avery | Printer not at 100% scale | Print settings first, then margins in `labelPdf.ts` and `index.css` |
| Restore says file is bad | File isn't our backup, or got edited | `readBackup` in `src/lib/backup.ts` |
| Tip row or Amazon tag missing | Env var empty, or no redeploy | Vercel env vars |
| People don't see your update | Old version cached by the service worker | Close and reopen the app twice. Settings in `vite.config.ts` |
| Dark mode flashes white | Inline script broke | `index.html` `<script>` and `src/lib/theme.ts` |

**General fix routine:**
1. Read the red error in the browser Console. It names the file and line.
2. Open that file, read its top comment.
3. Run `npx tsc -b` to catch typos.
4. Still stuck? `git log` shows recent changes. `git diff HEAD~1` shows what the last commit changed. Undo a bad commit with `git revert <commit id>`.

## 9. Practice exercises (do these to learn it)

1. **Change a word.** In `Home.tsx`, change "Try it with sample bins" to "Show me an example". Run `npm run dev`, see it change. Undo it.
2. **Change the accent color.** In `index.css`, set `--accent` to `#2563EB`. Watch every button turn blue. Undo it.
3. **Add a kind.** Add `'Crate'` to `TYPES` in `types.ts`. Open New bin, see it in the Kind list.
4. **Follow the data.** Put `console.log('adding', name)` at the start of `addItem` in `store.ts`. Add an item, watch the Console.
5. **Add a screen.** Make `src/pages/About.tsx` that returns `<div className="page"><h1>About</h1></div>` (App.tsx already wraps every screen in `<main>`), add `<Route path="/about" element={<About />} />` in `App.tsx`, visit `/about`.

## 10. Official docs

| Tool | Docs |
|---|---|
| React | https://react.dev/learn |
| TypeScript | https://www.typescriptlang.org/docs/handbook/typescript-in-5-minutes.html |
| Vite | https://vite.dev/guide/ |
| React Router | https://reactrouter.com/home |
| IndexedDB | https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API |
| idb (our IndexedDB helper) | https://github.com/jakearchibald/idb |
| PWA plugin | https://vite-pwa-org.netlify.app/guide/ |
| jsPDF | https://artskydj.github.io/jsPDF/docs/ |
| qrcode | https://github.com/soldair/node-qrcode |
| jsQR | https://github.com/cozmo/jsQR |
| Vercel | https://vercel.com/docs |
| CSS basics | https://developer.mozilla.org/en-US/docs/Learn/CSS |

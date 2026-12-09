# Where's That Tote: phone app (iPhone and Android)

Built with Expo (React Native). Uses the same code rules as the website from `../shared`.

## Run it on your phone (no Xcode needed)

1. Install **Expo Go** from the App Store or Google Play.
2. On your Mac, in this folder:
   ```bash
   npm install
   ```
   ```bash
   npx expo start
   ```
3. Scan the QR code in the terminal with your iPhone camera (Android: scan it inside Expo Go).
4. Edit any file and save. The app on your phone updates in a second or two.

Your Mac and phone must be on the same WiFi. If it won't connect, run `npx expo start --tunnel`.

## Where things are

| File | What it does |
|---|---|
| `src/app/_layout.tsx` | Wraps every screen, loads saved data |
| `src/app/index.tsx` | Home: list, search, empty state, New bin |
| `src/app/b/[code].tsx` | One bin (`/b/WT-004`), blank label flow |
| `src/app/scan.tsx` | Native scanner and type the code box |
| `src/app/menu.tsx` | Your data: backup, restore, spreadsheet, contact |
| `src/lib/backup.ts` | Saves files through the share sheet, opens the Files picker |
| `src/lib/store.ts` | The brain: all actions, same rules as the website |
| `src/lib/db.ts` | Saves to SQLite on the phone (`db.web.ts` is for browser previews) |
| `src/lib/theme.ts` | Colors and sizes |
| `src/components/` | Buttons, popups, toast, forms, icons, QR |
| `../shared/` | Code rules, data types, time words (shared with the website) |

## Checks before you push

```bash
npm run typecheck
```

## Not built yet

Label printing, dark mode (Appearance), labels opening the app (Universal Links), app icon, store builds.

Docs: https://docs.expo.dev

## Amazon supply links

The labels screen shows "Need supplies?" Amazon links. To earn commission, add your Amazon Associates
tag to a file named `.env` in this folder (the same tag as `VITE_AMAZON_TAG` on the website):

```
EXPO_PUBLIC_AMAZON_TAG=yourname-20
```

Restart `npx expo start` after changing it. Without a tag the links still work, they just don't earn.

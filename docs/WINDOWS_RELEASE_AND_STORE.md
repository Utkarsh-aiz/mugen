# Mugen Premium — Windows Release, Signing & Microsoft Store Guide

## 1. Windows Distributions & Startup Differences

| Distribution | Detection | Auto-Updater | Startup Mechanism |
| --- | --- | --- | --- |
| **NSIS Installer** | Default (`!process.windowsStore`) | Enabled (`electron-updater` + `premium` channel) | `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` (`app.setLoginItemSettings`) |
| **Portable `.exe`** | `PORTABLE_EXECUTABLE_DIR` or `portable.dat` beside `.exe` | Disabled (manual GitHub download) | `app.setLoginItemSettings` (optional) |
| **Microsoft Store (MSIX/AppX)** | `process.windowsStore === true` | Disabled (Store manages updates) | `windows.startupTask` extension in AppX manifest (managed in Windows Settings → Apps → Startup) |

### Portable Mode
Place an empty `portable.dat` file in the same directory as `MugenPremium-Portable-<version>-x64.exe` to store `userData` (settings, window bounds, OAuth encrypted refresh token) in `./data` beside the executable.

---

## 2. Google Sign-In Loopback in MSIX (Development)

Mugen Premium binds its OAuth PKCE loopback listener strictly to `127.0.0.1:<random port>` (no Windows Firewall prompt). During local MSIX sideload testing, Windows AppContainer may block localhost loopback unless exempted:

```powershell
CheckNetIsolation LoopbackExempt -a -n="Mugen.MugenPremium_<publisher-hash>"
```

Production Store submissions that use `internetClient` + system-browser `shell.openExternal` work when the loopback redirect is handled by the desktop browser.

---

## 3. Code Signing & SmartScreen Options (Costs to Verify)

1. **Microsoft Store (MSIX):** Individual developer registration is typically low/one-time or free depending on region; Microsoft signs the published MSIX package, eliminating SmartScreen warnings for Store users.
2. **Direct Download (NSIS / Portable):** Unsigned `.exe` files trigger Windows SmartScreen ("Unknown publisher"). Options:
   - **Azure Trusted Signing:** Cloud-based code signing (~$9.99/month base tier; check current Azure pricing & identity verification eligibility).
   - **Traditional OV/EV Code Signing Certificate (DigiCert, Sectigo, SSL.com):** Typically ~$200–$500/year with hardware token / cloud HSM requirement.
   - **SignPath.io:** Free code signing available for eligible open-source projects (verify current program terms).

Signing is **optional** in `electron/electron-builder.premium.yml`. To sign in CI, add `WIN_CSC_LINK` (base64 `.pfx`) and `WIN_CSC_KEY_PASSWORD` to GitHub Repository Secrets.

---

## 4. Microsoft Store Submission Checklist (Partner Center)

1. **Create Account & Reserve Name:** Sign in to **Microsoft Partner Center** → **Apps and games** → **New product** → Reserve **"Mugen Premium"**.
2. **Set Identity Values:** Copy your assigned **Package Identity Name**, **Publisher** (`CN=...`), and **Publisher Display Name** from Partner Center → **Product Identity** into `electron/electron-builder.premium.yml` under `appx:`.
3. **Store Assets:** Generated automatically in `build/appx-premium/` via `npm run generate:icons:premium` (`Square44x44Logo`, `Square150x150Logo`, `Wide310x150Logo`, `StoreLogo`, scaled & unplated variants).
4. **Screenshots:** Capture at least 3–5 **1920×1080** PNGs showing Obsidian & Ivory themes, Today overview, Focus Orb / Zen mode, Habits matrix, and Reminders.
5. **Age Rating & Privacy Policy:** Complete the IARC questionnaire (Productivity / Utility, no mature content → **Everyone / 3+**) and link your hosted `privacy-premium.html` URL.
6. **Upload & Submit:** Upload the `MugenPremium-*.appx` artifact from GitHub Actions (`mugen-premium-msix`) and submit for certification.

---

## 5. Ready-to-Use Microsoft Store Listing Pack

- **Short Description (≤100 chars):**
  `A calm, intentional personal OS for habits, deep focus, goals, notes, and reminders.`
- **Long Description:**
  `Mugen Premium brings quiet luxury to daily productivity. Unite your daily rituals, focus sessions, goals, rich notes, and intelligent reminders in one cohesive Windows 11 & Windows 10 workspace — crafted with Obsidian and Ivory themes, Mica translucency, precision typography, and real-time sync across Web, Android, and Desktop.`
- **Feature Bullets:**
  - Obsidian (dark) & Ivory (light) themes with 5 curated accents and live Windows theme sync
  - Signature Focus Timer Orb with distraction-free Zen mode & Windows taskbar progress
  - Precision habit matrix, heatmaps, streaks, and exportable Monthly Recap cards
  - Multi-stage reminders with Windows toast actions, tray controls, and sleep/wake recovery
  - Rich block notes, Goals & Tasks linked to focus sessions, and Command Palette (Ctrl+K)
  - Real-time Google Sign-In & Cloud Sync shared seamlessly with MUGEN on Web and Android
- **Keywords:** `habit tracker`, `focus timer`, `pomodoro`, `notes`, `reminders`, `goals`, `productivity`, `minimalist`
- **What's New (v1.0.0):**
  `Initial Windows release of Mugen Premium featuring Windows 11 Mica materials, custom title bar, taskbar progress & overdue badge, Jump List actions, and real-time cloud sync.`

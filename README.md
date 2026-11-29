# 🌱 Farm Manager — Minimalist Crop & Financial PWA

A clean, premium, offline-first Progressive Web App (PWA) inspired by the **Balance** mobile UI design system. Built for market gardeners and farmers to manage multi-bed crop successions, daily harvest logs, cash flow analytics, and daily tasks with seamless two-way Google Sheets sync.

![Theme](https://img.shields.io/badge/Theme-Obsidian%20%26%20Emerald-10b981?style=for-the-badge)
![PWA](https://img.shields.io/badge/PWA-Offline%20First-090c09?style=for-the-badge)
![Backend](https://img.shields.io/badge/Backend-Google%20Sheets-34a853?style=for-the-badge)
![Hosting](https://img.shields.io/badge/Hosted%20on-Vercel-black?style=for-the-badge)

---

## ✨ Highlights

* **Balance-Inspired Minimalist Dark UI**: Deep obsidian surfaces (`#090c09`), high-contrast porcelain cards, glowing emerald indicators (`#10b981`), and pure SVG iconography.
* **Offline-First PWA**: Service Worker (`sw.js`) caches app shell and static assets. Offline field entries queue automatically in `localStorage` and sync when internet reconnects.
* **Dynamic Staggered Crop Succession**: Calculates sowing dates, first harvest, end harvest, expected yields (kg), and 90-day cash flow projections based on bed count and cycle days.
* **Google Sheets Backend**: Two-way sync with a 7-tab Google Sheet (`Plans`, `Harvest`, `Income`, `Expenses`, `Tasks`, `Settings`, `Users`) via Google Apps Script Web App.
* **Interactive Cash Flow & Yield Charts**: Native SVG visual analytics showing month-by-month income, expenditure, and crop-specific revenue breakdown.
* **Quick Log Action Dock**: Slide-up modal sheet to rapidly record daily harvests, sales, expenses, and crop plans in seconds.

---

## 📁 Project Structure

```text
form_management/
├── index.html         # Responsive app shell, header, view containers & quick-log modal
├── styles.css         # Modern CSS custom properties, Balance typography, dock & cards
├── app.js             # Core state manager, crop succession math, error boundaries & views
├── api.js             # Google Apps Script HTTP wrapper with offline queue & auto-retry
├── icons.js           # Lightweight precision SVG vector icon library (zero external icon fonts)
├── sw.js              # Service Worker for offline PWA caching & background sync
├── manifest.json      # Web App Manifest for mobile "Add to Home Screen"
├── Code.gs            # Google Apps Script backend handler for 7-tab Google Sheet
├── vercel.json        # Production hosting configuration & PWA caching headers
└── icon.svg           # High-resolution vector app icon
```

---

## 🚀 Getting Started

### 1. Local Development

You can run this project with any local HTTP server:

```powershell
# Using Python
python -m http.server 3000

# Or using Node
npx serve .
```

Open `http://localhost:3000` in your browser.

---

### 2. Google Sheets Setup

1. Create a new Google Sheet.
2. In Google Sheets, navigate to **Extensions → Apps Script**.
3. Replace the script code with the contents of [`Code.gs`](Code.gs).
4. Click **Deploy → New deployment**:
   * **Select type:** Web app
   * **Execute as:** `Me`
   * **Who has access:** `Anyone` *(required for browser fetch requests)*
5. Copy the generated **Web App URL** (`https://script.google.com/macros/s/.../exec`).
6. In Farm Manager, open **Settings** (or tap `Sheet Not Linked` in the top header).
7. Paste the Web App URL and click **Test Connection**.
8. Click **"Push All to Sheets"** to automatically initialize and populate all 7 tabs.

---

### 3. Deploying to Vercel

```powershell
# Deploy directly to Vercel production
npx vercel --prod --yes
```

---

## 📱 Installing on Mobile (PWA)

1. Open your live Vercel URL in **Safari (iOS)** or **Chrome (Android)**.
2. Tap the browser share/menu button:
   * **iOS:** Select **"Add to Home Screen"**.
   * **Android:** Select **"Install App"** or **"Add to Home Screen"**.
3. Farm Manager will run in standalone full-screen mode with native app performance.

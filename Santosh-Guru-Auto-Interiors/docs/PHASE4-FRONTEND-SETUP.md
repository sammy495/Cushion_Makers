# Phase 4 (Step 1) – Public Website Setup

This step adds the public website: the home page, the vehicle listing, and a vehicle page, all reading live data from the API. It also adds English / मराठी switching.

**Before you start:** the backend must be running (`npm run dev` in `backend`) and PostgreSQL must be running.

## 1. Install dependencies

Open a **new** PowerShell window:

```powershell
cd C:\Users\ASUS\Desktop\CushionMakers\Santosh-Guru-Auto-Interiors\frontend
npm install
```

This takes a minute or two.

## 2. Start the website

```powershell
npm run dev
```

Wait for `Local: http://localhost:5173/`, then open that address in your browser.

Keep this window open. The backend stays in its own window.

## 3. What you should see

- **Home:** the hero text, four vehicle cards from the database, and the navigation bar.
- **Our Vehicles:** all six example vehicles. The category buttons filter them.
- **Vehicle page:** click **Explore Customization** on any card.
- **मराठी button (top right):** switches the whole page to Marathi and stays switched on reload.
- **Unknown address:** shows a 404 page.

Photos show "Photo coming soon" until you upload them in the admin area (a later step).

## How it connects to the backend

In development, `vite.config.ts` forwards `/api` and `/uploads` to `http://localhost:4000`, so the browser never makes a cross-origin request. Nothing needs to be configured.

## Checks run before handing this over

- TypeScript compiles with no errors (strict mode).
- The production build (`npm run build`) succeeds.
- A headless Chromium browser loaded the pages against the live API and passed 11 checks: home content, four vehicle cards, six on the vehicles page, the auto-rickshaw filter, the Marathi switch and its memory, the vehicle page, the 404 page, and no JavaScript errors.

## Not in this step (coming next)

- Product catalogue, search, and filters
- Product detail and the quotation / WhatsApp flow
- About Us with the owners' photograph, and Contact
- The admin area with login
- Hero background photo (the layout is ready for it)
- Charts for the owner dashboard

# Frontend

React 18 + TypeScript + Vite + Tailwind CSS + React Router + Axios.

Setup and running: see `docs/PHASE4-FRONTEND-SETUP.md`.

Structure:

- `src/pages/` – one file per page (Home, Vehicles, VehicleDetail, …)
- `src/components/` – reusable pieces (Navbar, Footer, VehicleCard, StatusMessage)
- `src/layouts/` – PublicLayout wraps public pages with header and footer
- `src/services/api.ts` – every call to the backend in one place
- `src/context/LanguageContext.tsx` – English / मराठी switching, remembered in the browser
- `src/locales/` – `en.json` and `mr.json` translations
- `src/utils/` – shared helpers (names by language, photo URLs)
- `src/hooks/useApi.ts` – loads data with loading and error state

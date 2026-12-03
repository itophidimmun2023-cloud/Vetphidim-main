# Phidim Municipality Artificial Insemination (AI) Service Management System

A full-stack digital livestock artificial insemination management platform connecting farmers across all 14 wards of **Phidim Municipality, Panchthar, Nepal** with municipality-authorized AI service providers.

## Project Structure (`backend/` and `frontend/`)

- **`backend/`**: Node.js, Express, Mongoose (MongoDB Atlas), Firebase Admin token verification, Socket.IO real-time broadcasting, ExcelJS municipal reports, and backend management dashboard hub (`nodemon server.js` on port `5000`).
- **`frontend/`**: React 19 (JavaScript `.js`/`.jsx`), Vite, Tailwind CSS v4, Leaflet/OpenStreetMap live technician locator, Recharts dashboards for Super Admin (`/superadmin`) & Providers (`/provider`), and mobile-responsive Farmer Real-Time Map & Booking Portal (`npm run dev` on port `5173`).

## Nepali Calendar and AI Service Records

Date pickers and date displays use Bikram Sambat (BS). The frontend converts selected BS dates to Gregorian ISO dates at the API boundary, so MongoDB continues storing standard Gregorian dates. The calendar converter supports BS years 2000–2090.

Providers can record services for registered or manually entered farmers and animals. Records retain farmer contact/address, animal type/species and age/lactation, AI service date, probable repeat date, and calving date.

## Language and Municipal Reports

The interface opens in Nepali by default. Users can switch to English from the language control; the selection is remembered in the browser. Super Admin reports can be printed or downloaded as Excel, including the Nepali office report layouts.

Providers can also record animal treatments for goats, cattle, buffalo, pigs, dogs, and chickens. Treatment records are attributed to the signed-in provider; Super Admin can generate municipal treatment reports, while providers can generate reports for their own AI and treatment records.

## Mobile App and Offline Service Entry

The website is an installable Progressive Web App (PWA). On Android, use the header's **Install App** button or the browser's install option. On iPhone or iPad, open the site in Safari, tap **Share**, then choose **Add to Home Screen**. The production site must use HTTPS for installation and offline storage. This provides an app-like install on supported phones; it is not a separately signed Android APK or App Store release.

AI service providers can use manual farmer and animal entry without a connection. Submitted records, including an optional attachment, are stored in that browser's on-device IndexedDB queue and sent automatically while the app is open after connectivity returns, or the next time it is opened and the same account is signed in. The queue status in the header shows waiting or failed records and allows retry/removal. Registered farmer/animal lists and other server data still require a connection. Keep the app's site data intact until queued records have synced; pending entries are device-local and are not a backup.

## Running in VS Code (Two Terminals)

New email/password accounts store a scrypt password hash in MongoDB and use a signed application token. Set `AUTH_JWT_SECRET` to a random secret of at least 32 characters. Firebase remains in use for Google sign-in; existing Firebase email/password accounts continue to work temporarily.

### 1. Backend (`nodemon server.js`)
```bash
cd backend
npm install
cp .env.example .env   # add your MONGODB_URI
npm start              # runs: nodemon server.js (http://localhost:5000)
```

### 2. Frontend (`npm run dev`)
```bash
cd frontend
npm install
npm run dev            # runs: vite --port 5173 (http://localhost:5173)
```

You can also open **Terminal -> Run Task -> Run Full Stack (Backend + Frontend)** in VS Code using `.vscode/tasks.json`.

## Unified Server (Production / AI Studio)
From the repository root:
```bash
npm install
npm run dev            # runs unified server on port 3000
```

## Deploy the Backend API to Netlify

The root `netlify.toml` deploys only the REST API from `backend/`; it does not build or publish the frontend. Connect this repository to Netlify and deploy with the detected configuration. The API will be available at `https://<your-site>.netlify.app/api`.

Set these Netlify environment variables before deploying:

- `MONGODB_URI`
- `AUTH_JWT_SECRET` (a random secret of at least 32 characters)
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` if Firebase token verification is used
- `GEMINI_API_KEY` if AI service endpoints need it
- `CLIENT_URL` to the exact HTTPS origin of the cPanel frontend (for example, `https://example.com`). Set `APP_URL` to a second allowed origin only if needed.

On the cPanel frontend build, set `VITE_API_URL` to the Netlify site origin only (for example, `https://<your-site>.netlify.app`, without `/api`). Then build and upload the frontend as usual; no frontend source changes are required.

Netlify Functions support the REST API, but not the persistent Socket.IO server. Realtime socket updates are therefore unavailable with this backend deployment; use a persistent Node.js host for Socket.IO if those updates are required.

# Roomora — Find Your Space. Find Your People.

A full-stack, privacy-conscious room-finding and roommate accommodation platform built as a final-year academic project. Roomora helps students and working professionals discover rooms near colleges and workplaces, compare listings side by side, calculate shared expenses in Indian Rupees (₹), and communicate with room owners via a private in-app inbox, while providing owners and administrators with dedicated management and moderation workflows.

---

## 1. Key Features Implemented

### Public & Discovery
- **Location Search & Filtering**: Partial location matching across city, locality, landmarks, college area, and workplace area; filters for min/max rent (₹), room type (`private`, `shared`, `pg`), furnishing, tenant suitability, availability, and facilities; sorting by lowest rent, highest rent, newest, and relevance; live available room count and helpful empty states.
- **Listing Details & Gallery**: Multi-photo gallery with thumbnail switcher and keyboard-accessible full-screen lightbox viewer, approximate ~1 km neighbourhood radius preview (never exposing exact home street addresses), similar database listings, save to favourites, comparison toggle, and report modal.
- **Real Listings Only**: Roomora ships with an empty database — no demo accounts, fake listings, or simulated responses. Every room in the product was published by a registered owner through the same flows you use.

### Room Seeker
- Registration as **Student** or **Working Professional**, sign-in, password reset token flow, and profile/privacy settings (including account deletion request).
- **Saved Rooms** and **Side-by-Side Comparison** (up to 3 rooms across rent, deposit, facilities, location, occupancy, and verification status).
- **Private In-App Inbox**: Send enquiries on specific listings and read owner replies with unread counters, timestamps, block/unblock controls, and user reporting.
- **Rent & Shared-Expense Calculator**: Real-time INR (₹) calculator for rent, electricity, water, internet, and maintenance split equally or with custom roommate percentage shares.
- **AI Rental Assistant**: Converts natural-language requests into real database filter queries and cost explanations without ever inventing listings. Shows an honest configuration notice when external LLM keys are not set.

### Room Owner
- **Owner Studio**: Create, edit, pause, mark unavailable, and delete listings; track views, saves, and enquiry thread counts.
- **Validated Photo Uploads**: Upload up to 6 JPG/PNG/WebP images (max 5 MB each) with instant previews, cover image selection, and photo removal.
- **Privacy & Contact Controls**: Owners decide per-listing whether direct phone/email contact details are revealed alongside the in-app inbox.
- **Verification Workflow**: Submit verification documents stored in non-public `server/private_uploads/verifications/` for admin inspection.

### Administrator
- **Protected Admin Console**: Role-guarded dashboard with platform statistics, listing moderation (approve, hide, reject, restore with recorded reason), report queue resolution, user account activation/deactivation, private document inspection for owner verifications, and chronological **Audit History**.

---

## 2. Technology Stack

- **Frontend**: React 19, React Router v7, Lucide Icons, and a premium custom CSS design system (`client/src/styles/theme.css`) — glassmorphism, 3D hero scene with mouse parallax, pointer-tilt room cards with glare, scroll-reveal sections (`Reveal`/`Tilt` components), animated stats, and full `prefers-reduced-motion` support on mobile and desktop.
- **Backend**: Node.js (v26+), Express 4, REST APIs, `helmet`, `cors`, `express-rate-limit`, `multer`.
- **Database**: MongoDB via Mongoose 8 (`MONGODB_URI`, default `mongodb://127.0.0.1:27017/roomora`; MongoDB Atlas supported). Schema-validated models with enums, indexes, and timestamps live in `server/src/models/`.
- **Authentication**: `bcryptjs` password hashing + `jsonwebtoken` (JWT Bearer tokens) + server-side role & ownership checks.

---

## 3. Local Installation & Setup

### Prerequisites
- Node.js **v22.5+** (tested on **v26.13.1**) and `npm`.
- A reachable MongoDB instance: a local MongoDB server (default `mongodb://127.0.0.1:27017`) **or** a MongoDB Atlas connection string in `MONGODB_URI`.

### Step-by-step Setup
1. **Install dependencies** (root, server, and client):
   ```bash
   npm run install:all
   ```
2. **Configure environment variables**:
   - Copy `.env.example` to `server/.env` (a local development `server/.env` is already included without external paid credentials).
   - Edit `JWT_SECRET` before any non-local deployment.
   - Set the **bootstrap admin** (see below) to create the first administrator.
3. **Run the application** (starts Express API on `http://localhost:5000` and Vite React app on `http://localhost:5173`):
   ```bash
   npm run dev
   ```
   The database starts **empty** — there is nothing to seed. On startup the server creates the bootstrap admin (if configured) and nothing else.

### Creating the First Administrator
Public registration can only create **seeker** and **owner** accounts — never admins. To create the first admin, set these in `server/.env` and restart the server (idempotent: created once if missing):

```bash
BOOTSTRAP_ADMIN_EMAIL=you@example.com
BOOTSTRAP_ADMIN_PASSWORD=<strong-password>
BOOTSTRAP_ADMIN_NAME=Your Name
```

`npm run seed` runs the same bootstrap check on demand and prints current user/listing counts. Rotate the bootstrap credentials after first sign-in by updating the env values and signing in with the new password (existing sessions keep working until token expiry).

---

## 4. First Accounts & Evaluation Flow

There are **no demo accounts**. Create real accounts through the app:

1. **Create the admin** via `BOOTSTRAP_ADMIN_*` env vars (above), then sign in at `/signin`.
2. **Register an owner** at `/register` (Room Owner / Host) → **Owner Studio** → **Add New Listing**: upload room photos, set rent/facilities, publish.
3. **Register a seeker** (Student or Working Professional) → **Browse Rooms**: search by partial locality/city, observe the live available count, open your new room, save it, add rooms to **Compare**, and send an enquiry.
4. **Owner reply**: sign back in as the owner → **Inbox** → reply to the enquiry.
5. **Moderation**: as the seeker, **Report Listing** → sign in as admin → inspect **Reports** and **Listings**, hide or restore with a reason, review **Verifications**, and confirm the **Audit History** entry.
6. **Calculator & AI**: open **Rent Calculator** to test unequal roommate splits in ₹, then **AI Assistant** for natural-language queries grounded in real database rows.

The homepage hero, featured rooms, statistics, and city chips are all populated live from MongoDB — on a fresh install the homepage honestly shows its "No rooms listed yet" state until the first owner publishes.

---

## 5. Configuration Notes (Optional External Services)

| Feature | Default Local Behavior | Optional Configuration (`server/.env`) |
| :--- | :--- | :--- |
| **Bootstrap Admin** | No admin exists until configured (registration cannot create admins) | Set `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`, `BOOTSTRAP_ADMIN_NAME` to create the first admin on startup |
| **Image Uploads** | Stored locally in `server/uploads/listings/` | Set `STORAGE_MODE=cloudinary` + `CLOUDINARY_*` keys if migrating to cloud hosting |
| **AI Assistant** | Parses natural-language queries into MongoDB filters and cost breakdowns; displays unconfigured notice | Set `AI_PROVIDER=openai` and `AI_API_KEY=...` (PII is never sent to external AI) |
| **Approximate Maps** | Renders privacy-preserving ~1 km locality radius card + OpenStreetMap area link | Set `ENABLE_APPROX_MAPS=false` to disable map previews |
| **Password Reset / Alerts** | Password reset generates a local dev token; messages stay inside In-App Inbox | Add SMTP/SMS provider for outbound email/SMS delivery in production |

---

## 6. Deployment

Roomora is a standard two-piece deployment (static frontend + Node API) backed by MongoDB:

1. **Database — MongoDB Atlas (free tier works):**
   - Create a cluster, whitelist your app's egress IPs, and copy the connection string.
   - Set `MONGODB_URI=mongodb+srv://...` on the backend. No seeding required — collections are created automatically by Mongoose on first write.
2. **Backend — any Node host (Render/Railway/Fly.io/VPS):**
   - Root directory: `server/`. Build: `npm install`. Start: `npm start`.
   - Environment: `PORT`, `NODE_ENV=production`, `CLIENT_URL=https://<your-frontend-origin>`, `JWT_SECRET` (long random), `MONGODB_URI`, `BOOTSTRAP_ADMIN_*` (first deploy only).
   - The API serves uploaded photos from `server/uploads/` — on ephemeral hosts, enable `STORAGE_MODE=cloudinary` with `CLOUDINARY_*` keys so photos persist.
   - Terminate HTTPS at the platform/reverse proxy (required for secure cookies/tokens in production).
3. **Frontend — Vercel/Netlify/static host:**
   - Root directory: `client/`. Build: `npm run build`, output `dist/`.
   - Set `VITE_API_BASE_URL=https://<your-backend-origin>/api` before building. The client falls back to `/api` (same-origin dev proxy) when unset.
   - Add a SPA rewrite (`/* → /index.html`) so deep links like `/rooms/:id` resolve correctly.

Optional paid integrations (never required to run): Cloudinary image hosting (`STORAGE_MODE=cloudinary`), an AI provider (`AI_PROVIDER` + `AI_API_KEY` — listing search works fully without it), and outbound email/SMS for password-reset delivery and enquiry alerts (currently in-app only).

---

## 7. Testing Notes & Known Limitations

### Automated Verification
Run the backend API & security integration test suite (uses an isolated `roomora_test` MongoDB database; all fixtures are created through the real registration/listing APIs):
```bash
npm test
```
Run the frontend production bundle check:
```bash
npm run build
```

### Known Limitations (Honest Scope)
- **No Outbound Email/SMS**: Password reset tokens are returned in development mode rather than sent via SMTP; enquiry notifications are in-app only (no WebSocket/Socket.IO push or SMS alerts).
- **Local Disk Image Storage**: Uploaded listing photos and verification documents reside on the local filesystem; `STORAGE_MODE=cloudinary` env placeholders are documented for cloud deployment.
- **Approximate Coordinates**: Newly created listings derive approximate city/locality coordinates locally rather than calling a paid geocoding API, ensuring zero-credential local operation while protecting exact residential addresses.

---

## 8. Suggested Future Improvements (For Final-Year Report)
1. **Real-Time Messaging**: Add Socket.IO authenticated rooms for instant chat updates and typing/read receipts.
2. **Cloud Object Storage**: Integrate signed Cloudinary or S3 uploads for horizontal scaling.
3. **Roommate Matching Profiles**: Add lifestyle preference tags (quiet hours, food habits, budget band) for compatible roommate pairing.
4. **Automated Transactional Emails**: Connect Nodemailer/Resend for password reset links and unread enquiry digests.
5. **Deployment Hardening**: Managed MongoDB Atlas backups/connection pooling, HTTPS termination, and outbound email/SMS providers for production.

---

## Documentation Index
- [Database Model Overview & REST API Reference](docs/DATABASE_AND_API.md)
- [Environment Configuration Example](.env.example)

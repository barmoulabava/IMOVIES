# IMOVIES — MERN Stack Monorepo (JavaScript)

Full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) cinema discovery and 3D ticket booking platform written in pure JavaScript (`.js` / `.jsx`).

## Key Features

- **Multi-language catalog (TMDB)**: Browse All, English, Hindi, Telugu, Tamil, Malayalam, and Kannada movies (Now Showing, Upcoming, Trending, search, and localized posters).
- **3D Theatre Hall & Interactive UI**: Three.js / React-powered red-lit cinema hall with instanced seating, aisle LED strips, rotating movie screen, intro fly-through, curved 3D poster ring, curtain transitions, and 2D fallback for weak devices / reduced motion.
- **India City & Nearby Cinema Search**: Bundled GeoNames India city dataset with pincode search, state grouping, geolocation, Overpass API cinema lookup with retries/mirrors/caching, and Directions + BookMyShow links.
- **Real-time Seat Locking & Dynamic Pricing**: Socket.IO live seat locks with a 5-minute hold timer, weekend/time/occupancy dynamic pricing, and 3D/2D seat selection.
- **Auth, Payments & QR Tickets**: bcrypt + JWT access/refresh cookie authentication, Razorpay test-mode checkout, atomic booking confirmation, downloadable PDF tickets, and single-use admin QR check-in.
- **Personalized Recommendations & Admin Dashboard**: Booking/favourite-based recommendations and Recharts analytics dashboard for revenue, bookings, and top movies.

## Folder Structure

```text
IMOVIES/
│
├── frontend/                    # React.js + Vite + Tailwind CSS + Three.js
│   ├── public/assets/aistudio/  # Cropped pure-black IMOVIES logo
│   ├── src/
│   │   ├── assets/              # Bundled cinema & hero imagery
│   │   ├── components/          # common/, movie/, theatre/, three/
│   │   ├── pages/               # client/, auth/, admin/
│   │   ├── layouts/             # Navbar.jsx, Footer.jsx
│   │   ├── hooks/               # useAuth.js, useScrollToTop.js
│   │   ├── services/            # api.js
│   │   ├── context/             # AuthContext.jsx
│   │   ├── utils/               # languages.js, poster.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── backend/                     # Node.js + Express.js + MongoDB (Mongoose)
│   ├── config/                  # env.js, paths.js, store.js, seedData.js, india-cities.json
│   ├── controllers/             # adminController.js, authController.js, bookingController.js, movieController.js, theatreController.js
│   ├── middleware/              # auth.js
│   ├── models/                  # mongooseSchemas.js
│   ├── routes/                  # api.js, adminRoutes.js
│   ├── services/                # tmdb.js, indiaCities.js, nearbyTheatres.js, pricing.js, seats.js, socketService.js, seedMovies.js
│   ├── utils/                   # security.js, notifications.js
│   ├── .env.example
│   ├── server.js
│   └── package.json
│
├── .env.example
├── .gitignore
├── package.json                 # Root npm workspaces scripts
└── README.md
```

## Quick Start

```bash
# 1. Install dependencies (works with npm or bun)
npm install

# 2. Configure environment variables (copy .env.example -> .env)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 3. Run unified dev server (Express API + Socket.IO + Vite frontend on port 3000)
npm run dev
```

### Running Frontend & Backend Separately

```bash
# Terminal 1 — Backend API (default port 5000)
npm run dev:backend

# Terminal 2 — Frontend Vite dev server (proxies /api and /socket.io to backend)
npm run dev:frontend
```

## Available Scripts (Monorepo Root)

| Script | Description |
| --- | --- |
| `npm run dev` | Start unified Express + Socket.IO + Vite server (`node backend/server.js`) |
| `npm run dev:backend` | Run backend only with `node --watch server.js` |
| `npm run dev:frontend` | Run Vite dev server for `frontend/` |
| `npm run build` | Build frontend (`frontend/dist`) and bundle backend (`backend/dist/server.mjs`) |
| `npm run start` | Run production server (`node backend/dist/server.mjs`) |
| `npm run lint` | Syntax-check all frontend `.js`/`.jsx` and backend `.js` files |
| `npm run seed:movies` | Seed sample/TMDB movie catalog |
| `npm run clean` | Remove `frontend/dist` and `backend/dist` |

## Environment Variables

See `backend/.env.example` and `frontend/.env.example`.

- **Backend**: `PORT`, `NODE_ENV`, `CLIENT_URL`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `TMDB_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`.
- **Frontend**: `VITE_API_URL`, `VITE_SOCKET_URL`, `VITE_BACKEND_PROXY`, `VITE_DEV_PORT`.

When `MONGODB_URI` is not set, the backend automatically uses an atomic local JSON store (`.data/imovies-store.json`) so the app runs out of the box while keeping Mongoose schemas ready for MongoDB Atlas or local MongoDB.

## API Overview (`/api/v1`)

- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/profile`, `POST /auth/change-password`, `POST /auth/forgot-password`, `GET /auth/admin-status`, `POST /auth/admin-setup`, `POST /auth/admin-login`
- **Movies & TMDB**: `GET /movies`, `GET /movies/featured`, `GET /recommendations`, `GET /movies/:idOrSlug`, `GET /tmdb/catalog`, `GET /tmdb/search`, `GET /tmdb/telugu`, `GET /tmdb/movie/:tmdbId`
- **Theatres & Shows**: `GET /theatres/india-cities`, `GET /theatres/geocode`, `GET /theatres/nearby`, `GET /theatres`, `GET /cities`, `GET /shows`, `GET /shows/:id/seatmap`
- **Bookings & Payments**: `POST /bookings/lock`, `POST /bookings/:id/apply-coupon`, `POST /bookings/:id/release`, `GET /bookings/my`, `POST /bookings/:id/cancel`, `POST /payments/create-order`, `POST /payments/verify`, `POST /payments/webhook`, `GET /payments/my`
- **Tickets & User**: `GET /tickets/my`, `GET /tickets/:id`, `GET /tickets/:id/pdf`, `POST /tickets/verify`, `GET /coupons`, `GET /favourites`, `POST /favourites/toggle`, `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all`
- **Admin (`/api/v1/admin`)**: `GET /analytics`, `GET /customers`, `PATCH /customers/:id/toggle-active`, `POST /staff`, `GET /bookings`, `GET /payments`, `GET /refunds`, `GET /audit-logs`, `GET /scan-logs`, `GET /export/bookings.csv`, movie/theatre/screen/show/coupon CRUD, `POST /movies/tmdb-sync`, `GET/PATCH /settings`

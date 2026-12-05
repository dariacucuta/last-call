# Last Call 🥑

**A grocery manager that won't let food go to waste.**

Last Call keeps track of the groceries in your fridge, warns you before they expire, and builds a
smart shopping list from what is expiring, what ran out and what you usually buy.

Built as a project for the Web Technologies course, with React + Vite (SPA, PWA), Node.js + Express
(REST API), and Sequelize with SQLite on the laptop or PostgreSQL online.

---

## Contents

1. [What the app does](#what-the-app-does)
2. [Install and run on Windows](#install-and-run-on-windows)
3. [Demo push notifications in 1 minute](#demo-push-notifications-in-1-minute)
4. [Deploy (Render + Neon, free)](#deploy-render--neon-free)
5. [Architecture](#architecture)
6. [Data model](#data-model)
7. [How the shopping list decides what to suggest](#how-the-shopping-list-decides-what-to-suggest)
8. [REST API](#rest-api)
9. [Which course topic each part uses](#which-course-topic-each-part-uses)
10. [Project structure](#project-structure)
11. [Decisions](#decisions)
12. [Known limitations and what a real product would need](#known-limitations-and-what-a-real-product-would-need)

---

## What the app does

| My Fridge | Shopping list | Rescue Report | Settings |
|---|---|---|---|
| ![My Fridge on a phone](docs/screenshots/fridge-mobile.png) | ![Shopping list on a phone](docs/screenshots/shopping-mobile.png) | ![Rescue Report on a phone](docs/screenshots/report-mobile.png) | ![Settings on a phone](docs/screenshots/settings-mobile.png) |

- **Login with a username only.** Type a name or click "🎲 Pick one for me". A new name creates an account.
- **My Fridge.** Every grocery is a card, most urgent first. Each card has a freshness face
  (😄 fresh, 😬 expiring soon, 😱 expires today, 👻 expired), a freshness bar that shrinks, and buttons for
  **Use 1**, **Used it all**, **Tossed it**, **Edit** and **Delete**. Filter chips: All / Expiring soon /
  Expired / Finished.
- **Empty fridge? Start in one click.** A new user sees **🧺 Fill with sample groceries**, which adds 8 sample
  groceries in every state (fresh, expiring soon, expires today, expired, finished) plus some usage history, so
  the shopping list and the Rescue Report have something to show right away. It only adds, it never deletes.
  Next to it, **Quick add** buttons (Milk, Eggs, Bread, Bananas, Chicken, Yogurt, Tomatoes, Cheese) add a common
  grocery with a usual quantity and the category's typical expiration date.

  ![The empty fridge with the sample and quick add buttons](docs/screenshots/fridge-empty-desktop.png)
- **Add grocery.** Choosing a category fills in a typical shelf life (dairy 7 days, bakery 4, produce 5,
  meat 3, frozen 90, pantry 180). You can still change the date.
- **🛒 What should I buy?** A shopping list with a reason for every item ("Expired", "Expires in 2 days",
  "Ran out", "You buy this about every 6 days"). Each item has **✕ Remove suggestion** and **✓ Bought it**.
  **📋 Copy list** copies it as plain text.
- **Rescue Report.** This month's items used in time vs. wasted, your zero-waste streak, your most wasted
  item, and a CSS bar chart of the last 7 days.
- **Push notifications.** Every day at 09:00 the server sends **one** grouped notification, for example:
  *"🍞 Bread expired yesterday, check it before eating! 🥛 Milk has 1 day left."* Clicking it opens the
  shopping list.

On a desktop screen:

![My Fridge on desktop](docs/screenshots/fridge-desktop.png)

---

## Install and run on Windows

You only need **Node.js 22.12 or newer**. Download it from <https://nodejs.org> and install it with the
default options. Check the version in PowerShell with `node -v`.

1. **Open the project folder in PowerShell** (or in the VS Code terminal):
   ```powershell
   cd path\to\last-call
   ```
2. **Install everything** (root, `server/` and `client/`), and create the push keys in `server/.env`:
   ```powershell
   npm install
   ```
3. **Load the demo data.** This creates the holder `demo` with 8 groceries in every state, plus usage history.
   It **deletes the existing data** first.
   ```powershell
   npm run seed
   ```
4. **Start the app.** This starts the API on port 3000 and the React app on port 5173.
   ```powershell
   npm run dev
   ```
5. Open **<http://localhost:5173>** and log in as **`demo`**.

Other commands (run them from the root folder):

| Command | What it does |
|---|---|
| `npm test` | Runs all the tests (Node's built-in `node:test`) |
| `npm run check` | Runs the daily notification check right now |
| `npm --prefix server run vapid` | Creates the VAPID keys in `server/.env` if they are missing |
| `npm run build` | Installs everything and builds the React app into `client/dist` (used by Render) |
| `npm start` | Starts only the Express server; it also serves `client/dist` if it exists (used by Render) |

**API documentation:** <http://localhost:3000/api-docs> (Swagger UI). Use it to try every endpoint from the
browser. Log in with `POST /api/sessions`, copy the token, then click **Authorize**.

**Look at the database:** install the VS Code extension **"SQLite Viewer"** (by Florian Klampfer) and click
`server/database.sqlite` in the Explorer. Each table opens like a spreadsheet.

**On your phone:** connect the phone to the same Wi-Fi network as the laptop. Then open the
`Network:` address that `npm run dev` prints, for example `http://192.168.1.23:5173`. Everything works
there except push notifications (see [Known limitations](#known-limitations-and-what-a-real-product-would-need)).
If Windows asks, allow Node.js through the firewall on private networks.

---

## Demo push notifications in 1 minute

Use **Chrome or Edge on the laptop**, at `http://localhost:5173`.

1. `npm run seed`, then `npm run dev`, and log in as `demo`.
2. Go to **Settings** and click **Enable notifications**. Allow them when the browser asks.
   The status changes to "✅ On for this device".
3. Click **🧪 Send test notification**. A notification appears in the corner of the screen.
4. Click **⏰ Run daily check now**. One notification lists the demo groceries that expired, expire today
   or expire soon.
5. **Click the notification.** The app opens on the **Shopping list**.
6. Click **Run daily check now** again. This time nothing is sent, because every grocery is notified only
   once per stage (soon → today → expired). Run `npm run seed` to start over.

If nothing shows up, check Windows **Settings → System → Notifications**: notifications must be on for
Chrome/Edge, and "Do not disturb" must be off.

---

## Deploy (Render + Neon, free)

The app can run on the internet on **one link**, for free:

| Piece | Service | Free plan notes |
|---|---|---|
| Server + React app | [Render](https://render.com) Web Service | Sleeps after 15 minutes without visitors; the first visit after that takes ~1 minute |
| Database | [Neon](https://neon.tech) PostgreSQL | Plenty for this app |
| Daily check at 09:00 | [cron-job.org](https://cron-job.org) | Calls the server, which also wakes it up |

**How production differs from the laptop** (nothing changes for `npm run dev`):

- **One server.** `npm run build` builds React into `client/dist`. Express serves those files and sends
  `index.html` for any other non-API URL, so react-router works on refresh (`/report`, `/shopping-list`).
- **Database.** If `DATABASE_URL` is set, Sequelize connects to **PostgreSQL** over SSL (certificate
  checked). Otherwise it uses the SQLite file, as before. The models are the same for both; the whole test
  suite passes on both (`DATABASE_URL=... DATABASE_SSL=false node --test --test-concurrency=1` runs it
  against a local PostgreSQL without SSL).
- **Secrets come from environment variables**, set on Render, never committed: VAPID keys, `DATABASE_URL`,
  `CRON_SECRET`. Variables set in the environment win over `server/.env`.
- **First start.** If the database has no holders, the server creates `demo` with the sample groceries.
- **Daily check.** Render's free plan sleeps, so `node-cron` can't be trusted there. When `CRON_SECRET` is
  set, the server skips `node-cron`, and cron-job.org calls `POST /api/cron/daily-check` with the header
  `X-Cron-Secret: <CRON_SECRET>` every day at 09:00 (wrong or missing secret → 401).

**Render settings**

| Setting | Value |
|---|---|
| Build Command | `npm run build` |
| Start Command | `npm start` |
| Instance Type | Free |

| Environment variable | Value |
|---|---|
| `DATABASE_URL` | Neon connection string (`postgresql://…neon.tech/neondb?sslmode=require`) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | A pair printed by `npm --prefix server run vapid:print` |
| `VAPID_SUBJECT` | `mailto:` + your e-mail address |
| `CRON_SECRET` | A long random string (the same one goes into cron-job.org) |
| `TZ` | `Europe/Bucharest` (Render's servers use UTC; "today" should be your day) |

**cron-job.org job:** URL `https://<your-app>.onrender.com/api/cron/daily-check`, every day at 09:00
(time zone Europe/Bucharest), method **POST**, header `X-Cron-Secret` = the `CRON_SECRET` value.
A second job at 08:55 that opens `/api/health` wakes the server up first, so the 09:00 call doesn't hit a
cold start.

A step-by-step guide for beginners (in Romanian), from creating the GitHub account to the first
notification, is in [EXPLICATII.md](EXPLICATII.md#10-ghid-pas-cu-pas-aplicația-pe-internet).

**Test production mode locally** (PowerShell, from the root folder, after stopping `npm run dev`):
```powershell
npm run build
npm start          # then open http://localhost:3000: the React app is served by Express
```

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    SPA["React SPA<br/>(Vite, react-router)"]
    SW["Service worker<br/>(sw.js)"]
  end

  subgraph Server["Node.js server"]
    API["Express REST API<br/>(JSON, Bearer token)"]
    ORM["Sequelize models"]
    CRON["node-cron<br/>every day at 09:00"]
    WP["web-push<br/>(VAPID keys)"]
  end

  DB[("SQLite<br/>database.sqlite")]
  PUSH["Browser push service<br/>(Google FCM / Microsoft WNS)"]

  SPA -- "fetch /api/... (JSON)" --> API
  API -- "JSON responses" --> SPA
  API --> ORM --> DB
  CRON --> WP
  API -- "test / run check now" --> WP
  WP -- "encrypted message" --> PUSH
  PUSH --> SW
  SW -- "click opens /shopping-list" --> SPA
```

- **React SPA** (`client/`). One HTML page; react-router swaps the screens without reloading.
  During development, Vite forwards every `/api/...` request to Express, so there are no CORS problems.
  In production, Express serves the built files (`client/dist`) itself, so there is one origin there too.
- **Express REST API** (`server/`). Resources as nouns, HTTP methods as actions, JSON in and out.
  A middleware checks the `Authorization: Bearer <token>` header on every private route.
- **Sequelize + SQLite / PostgreSQL.** Models with validations and associations. `sequelize.sync()` creates the
  tables when the server starts. SQLite on the laptop, PostgreSQL (Neon) when `DATABASE_URL` is set.
- **Push notifications.** `node-cron` starts the daily check (online: cron-job.org calls `POST /api/cron/daily-check`). `web-push` encrypts the message and sends it
  to the browser's push service, which delivers it to the service worker. The service worker shows the
  notification.

---

## Data model

```mermaid
erDiagram
  Holder ||--o{ Grocery : "has many"
  Holder ||--o{ Session : "has many"
  Holder ||--o{ UsageEvent : "has many"
  Holder ||--o{ DismissedSuggestion : "has many"
  Holder ||--o{ PushSubscription : "has many"
  Holder ||--o{ NotificationLog : "has many"
  Grocery ||--o{ NotificationLog : "has many"

  Holder {
    UUID id PK
    string username "unique"
    int reminderDaysBefore "default 2"
  }
  Grocery {
    UUID id PK
    string name
    float historicQuantity "bought, never changes"
    float availableQuantity "left"
    date expirationDate
    string unit "pcs, L, kg, g"
    string category
    UUID holderId FK
  }
  Session {
    string token PK
    UUID holderId FK
  }
  UsageEvent {
    UUID id PK
    string groceryName
    string type "USED, WASTED, RESTOCKED"
    float quantity
    date date
    UUID holderId FK
  }
  DismissedSuggestion {
    UUID id PK
    string groceryName
    string reason
    datetime dismissedAt
    UUID holderId FK
  }
  PushSubscription {
    UUID id PK
    text endpoint "unique"
    json keys
    UUID holderId FK
  }
  NotificationLog {
    int id PK
    string stage "SOON, TODAY, EXPIRED"
    datetime sentAt
    UUID holderId FK
    UUID groceryId FK
  }
```

In plain words:

- A **Holder** is a user. Every other table has a `holderId` column that says who the row belongs to
  (Sequelize `Holder.hasMany(...)` + `X.belongsTo(Holder)`). Every query filters by the logged-in holder,
  so nobody can see someone else's data. Deleting a holder deletes all their rows (`onDelete: 'CASCADE'`).
- A **Grocery** is one batch you bought. `historicQuantity` is how many you bought and never changes.
  `availableQuantity` goes down when you use or toss some. The model checks that names are not empty,
  that quantities are ≥ 0, and that `availableQuantity` ≤ `historicQuantity`.
- A **Session** is created at login. Its random token is the "key" the browser sends with every request.
- A **UsageEvent** is one line of history: used, wasted or bought (restocked). It stores the grocery's
  **name**, not its id, so the history survives when a grocery is deleted. The shopping-list
  predictions and the Rescue Report are built from this table.
- A **DismissedSuggestion** remembers "✕ Remove suggestion" together with the **reason**, so the item can
  come back when the reason changes.
- A **PushSubscription** is a browser that agreed to receive notifications.
- A **NotificationLog** row means "we already told this holder about this grocery at this stage", so
  there are never duplicate notifications.

The status of a grocery (fresh / soon / today / expired / finished) is **not stored**. It depends on
today's date, so the server computes it every time it sends a grocery (`server/services/freshness.js`).

---

## How the shopping list decides what to suggest

The logic is in [`server/services/shoppingList.js`](server/services/shoppingList.js), a pure function with
tests in [`server/tests/shoppingList.test.js`](server/tests/shoppingList.test.js).

1. **Expired** – a batch has passed its expiration date and still has some left.
2. **Expires soon** – a batch expires within `reminderDaysBefore` days (default 2), today included.
3. **Ran out** – a batch has `availableQuantity` 0.
4. **Predicted** – you bought this name **at least twice** (two `RESTOCKED` events) and you have none of it
   now. "You buy this about every N days" uses the average number of days between purchases.

Then:

- **Merge duplicates** by name, ignoring case ("milk" = "Milk"), and keep the most urgent reason.
- **Skip names you still have fresh at home.** If you have finished milk *and* a fresh bottle, milk is
  not suggested.
- **Hide dismissed items**, but only for the same reason. If "Expires soon" becomes "Expired", the item
  comes back. Buying the item again also clears its old dismissals.
- **Sort by urgency:** expired → expires soon (fewest days first) → ran out → predicted.

---

## REST API

Every endpoint is documented in [`server/openapi.yaml`](server/openapi.yaml) and can be tried at
<http://localhost:3000/api-docs>.

| Method | URL | What it does | Success |
|---|---|---|---|
| POST | `/api/sessions` | Log in (creates the holder if new) | 201 + `Location` |
| DELETE | `/api/sessions/current` | Log out | 204 |
| GET | `/api/me` | The logged-in holder | 200 |
| PATCH | `/api/me` | Change `reminderDaysBefore` | 200 |
| GET | `/api/groceries?status=expired` | My groceries, most urgent first (optional filter) | 200, or 204 if empty |
| POST | `/api/groceries` | Add a grocery | 201 + `Location` |
| POST | `/api/groceries/samples` | 🧺 Fill with sample groceries (adds 8 + history, deletes nothing) | 201 + `Location` |
| GET | `/api/groceries/:id` | One grocery | 200 |
| PATCH | `/api/groceries/:id` | Change some fields | 200 |
| DELETE | `/api/groceries/:id` | Delete a grocery | 204 |
| POST | `/api/groceries/:id/usages` | `{ "type": "USED" \| "WASTED", "quantity": 1 }` | 201 |
| GET | `/api/shopping-list` | What to buy, and why | 200, or 204 if empty |
| POST | `/api/shopping-list/dismissals` | ✕ Remove suggestion | 201 + `Location` |
| POST | `/api/shopping-list/purchases` | ✓ Bought it (new grocery + RESTOCKED) | 201 + `Location` |
| GET | `/api/stats` | Rescue Report numbers | 200 |
| GET | `/api/vapid-public-key` | Key the browser needs to subscribe | 200 |
| POST | `/api/push-subscriptions` | Save this browser's subscription | 201 (200 if it already existed) |
| POST | `/api/notifications/test` | Send a test notification | 200 |
| POST | `/api/daily-checks` | Run the daily check now, for me | 200 |
| POST | `/api/cron/daily-check` | Daily check for everyone; header `X-Cron-Secret` instead of a token (cron-job.org) | 200 |

Errors: **400** invalid input (Sequelize validation errors become a clear message), **401** missing or
invalid token, **404** not found (including another holder's grocery), **500** unexpected error.
The React app shows every error message as a toast.

---

## Which course topic each part uses

| Course topic | Where in the app |
|---|---|
| **HTTP** | Methods (GET/POST/PATCH/DELETE), status codes (200, 201, 204, 400, 401, 404, 500), headers (`Authorization`, `Location`, `Content-Type`) |
| **REST API design** | Nouns in URLs (`/api/groceries/:id`), sub-resources (`/groceries/:id/usages`), filtering with a query string (`?status=expired`), `openapi.yaml` + Swagger UI |
| **Node.js + Express** | `server/app.js` (middleware chain), `express.Router` in `server/routes/`, auth and error-handling middleware |
| **Sequelize ORM + SQLite** | `server/models/` (`sequelize.define`, validations, `hasMany`/`belongsTo`, `UUIDV4`), `sync()`, transactions in `services/groceries.js` |
| **JavaScript (functions, objects)** | Pure functions in `services/shoppingList.js` and `services/stats.js`, `Map`/`Set`, array methods, `async/await` |
| **SPA architecture** | One page, client-side routing, all data through `fetch` + JSON (`client/src/api.js`) |
| **React function components + hooks** | `useState`, `useEffect`, `useCallback`, `useContext` (toasts), custom hook `useLocalStorage` |
| **react-router** | `BrowserRouter`, `Routes`, `NavLink`, `useNavigate` in `App.jsx` and the pages |
| **Vite** | Dev server, `/api` proxy, production build (`client/vite.config.js`) |
| **HTML** | Real `<button>`s, `<form>` + `<label>`, `<nav>`, `<main>`, `<section>`, `<figure>` |
| **CSS (flexbox, grid, media queries)** | Card grid (`grid`), card layouts (`flex`), the CSS bar chart, mobile-first `@media (min-width: …)` breakpoints, CSS variables |
| **Testing** | `node:test` + `node:assert` for the shopping list, stats, push and the whole API (`server/tests/`) |

---

## Project structure

```
last-call/
├─ package.json            npm run dev / seed / check / test (from the root)
├─ server/                 Express REST API
│  ├─ index.js             starts the server, creates "demo" on an empty database, daily cron job
│  ├─ app.js               middleware, routes, and the React build (client/dist) when it exists
│  ├─ database.js          the Sequelize instance (SQLite file, or PostgreSQL if DATABASE_URL is set)
│  ├─ openapi.yaml         API documentation (Swagger UI at /api-docs)
│  ├─ models/              one file per model, associations in index.js
│  ├─ routes/              sessions, me, groceries, shoppingList, stats, push, cron
│  ├─ middleware/          auth.js (Bearer token), errors.js (400/404/500)
│  ├─ services/            business logic: shoppingList, stats, dailyCheck, push, freshness, sampleData, dates
│  ├─ scripts/             seed.js (uses services/sampleData.js), dailyCheck.js, generateVapidKeys.js
│  └─ tests/               node:test tests
├─ client/                 React + Vite SPA
│  ├─ public/              sw.js (service worker), manifest.webmanifest, icons
│  └─ src/
│     ├─ main.jsx, App.jsx entry point and routes
│     ├─ api.js            every fetch call in one place
│     ├─ hooks/            useLocalStorage
│     ├─ pages/            Login, Fridge, ShoppingList, Report, Settings
│     ├─ components/       GroceryCard, GroceryForm, FridgeStarter, Modal, Toast, NavBar...
│     ├─ utils/            dates, groceries, push, clipboard, randomName
│     └─ styles.css        all the styles
└─ docs/screenshots/
```

---

## Decisions

Small choices made while building, with the reason for each.

**API and data**
- **Backend in CommonJS** (`require`), as the project brief asks, even though the teacher's newest
  examples use ES modules.
- **Empty lists return `204 No Content`**, following the course. `client/src/api.js` turns a 204 into an
  empty list, so the rest of the frontend never deals with it.
- **`PATCH` returns `200` with the updated object** (instead of 204), so the UI can show the new values
  without another request.
- **`POST /groceries/:id/usages` returns `201`** with the usage and the updated grocery. Usage events have
  no URL of their own, so the `Location` header points to the grocery that changed. Dismissals and push
  subscriptions get a `Location` too, but have no GET endpoint because the app doesn't need one.
- **`historicQuantity` can't be changed** with PATCH (400). It records how many you bought.
- **Quantities are decimals** (`FLOAT`, rounded to 3 decimals) because of kg and L. "Use 1" uses
  less than 1 when less is left (for example 0.5 kg).
- **The grocery status is computed, not stored** (it changes every day). Filtering by status happens in
  JavaScript after the query. "Expiring soon" means *soon + today*.
- **Usernames** are saved in lowercase, 2–40 characters, letters, digits and dashes.
- **Sessions don't expire**; they end with Log out.
- **Every new grocery logs a `RESTOCKED` event**, both from the form and from "Bought it". That's how
  predictions know how often you buy something.
- **No `dotenv` and no `uuid` package:** Node's `--env-file-if-exists` reads `.env`, Sequelize's
  `UUIDV4` makes ids, and Node's `crypto` makes session tokens.
- **VAPID keys are created automatically** after `npm install`, so a fresh clone works straight away.
  Existing keys are never overwritten (that would break existing subscriptions).

**Shopping list, stats and notifications**
- A name with a **fresh batch at home is not suggested**, even if an older batch ran out.
- **Buying a name again clears its dismissals**, so it can be suggested again when it runs out next time.
- **Stats count events (clicks), not quantities**: adding grams of spinach to litres of milk makes no
  sense. The **streak** is the number of days since the last waste (wasted today = 0); if you never wasted
  anything, it counts from the day you signed up. The **bar chart** shows the last 7 days.
- The daily check **doesn't log anything for holders without a subscription**, so they still get the
  warning once they enable notifications.
- **"Run daily check now"** runs only for the logged-in holder (`POST /api/daily-checks`). The 09:00
  cron job and `npm run check` run for everyone.
- A notification **names at most 3 groceries** and adds "…and N more", because notifications are small.
- If the VAPID keys are missing, the push endpoints answer **503** with a message explaining how to fix it.

**Frontend**
- **Toasts use React context** (`useContext`) so any component can show one.
- **The modal is a simple custom component** rather than `<dialog>`, which behaves oddly with React's
  StrictMode double effects.
- **After login you stay on the page you opened**, for example the shopping list from a notification.
- **Copy list** has a fallback for phones on plain `http://`, where `navigator.clipboard` isn't available.
- **The emoji list exists twice** (`client/src/utils/groceries.js` and `server/services/emoji.js`):
  the client and the server can't share code without a build step.

**Tests**
- API tests use an **in-memory SQLite database** (`DB_STORAGE=':memory:'`), never the real file.
- Push tests **replace the sending function** (`transport.send` in `services/push.js`) with a fake one,
  so they never contact a real push service.

---

## Known limitations and what a real product would need

- **No passwords.** Anyone who types your username gets into your fridge. A real app would need
  passwords (stored as hashes, for example with bcrypt) or, better, **passkeys**, plus sessions that expire.
- **HTTPS.** Push notifications only work on `https://` or `http://localhost`, so on the phone opened
  through the laptop's IP address everything works **except push**. The [deployed version](#deploy-render--neon-free)
  is on `https://`, so push works there on phones too (on iPhone only after "Add to Home Screen").
- **Free hosting.** Render's free plan sleeps after 15 minutes, so the first visit after a break is slow.
  A real product would pay for an always-on server.
- **Schema changes.** `sequelize.sync()` only creates missing tables; it doesn't change existing ones.
  After changing a model, run `npm run seed` (which recreates the tables). A real app would use migrations.
- **Time zones.** Dates use the server's time zone (`TZ` on Render). Everybody shares it; a real app would
  store a time zone per holder.
- **Daily check timing.** On the laptop the 09:00 job only runs while the server is running; online it
  depends on cron-job.org calling the server.

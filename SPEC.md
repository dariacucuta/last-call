# Project: "Last Call" 🥑 — a grocery manager that won't let food go to waste

## About me & how to work with me
- I'm a beginner programmer. This is my project for a Web Technologies course.
  I must present it and explain every part, so readable code matters more than clever code.
- Talk to me in Romanian. Write code, comments and the README in English.
- Before writing any code: read this whole spec, ask me up to 5 questions if something
  is unclear, then show me a plan (folder structure, data model, phases). Wait for my OK.
- If you think part of this spec is a bad idea, tell me before building it.
- Build in the phases at the bottom. At the end of each phase:
  1. run it yourself and fix any errors,
  2. give me a "How to test this" checklist in plain Romanian (what to click, what I should see),
  3. make a git commit with a clear message,
  4. stop and wait for me before the next phase.
- Run terminal commands yourself (I'm on Windows, PowerShell) and tell me in one line what each one does.
- No Docker, no cloud deployment, no TypeScript.

## Stay close to what my course taught
My course covered: HTTP, JavaScript (functions, objects), HTML, CSS (flexbox, grid, media queries),
Node.js + Express, REST API design, Sequelize ORM with SQLite, SPA architecture, and React
(function components, hooks, react-router, Vite). The teacher's demo code is at
https://github.com/nemedi/tehnologii-web. Follow its style where it makes sense.
- Use these technologies. Only add a library from outside the course when there's no other way
  (web-push, node-cron, concurrently). When you add one, explain to me in one sentence why it's needed.
- Backend: CommonJS (`require`), like the course examples.
- Frontend: React function components + hooks only (no class components), `fetch` (no axios),
  plain CSS (no Tailwind or Bootstrap).

## Tech stack
- Frontend: React + Vite (an SPA), `react-router-dom` for pages, set up as a PWA
  (manifest + service worker) for push notifications.
- API: Node.js + Express, REST with JSON.
- Database: SQLite in a file, through Sequelize (models, associations, validations).
  Use `sequelize.sync()` on start. Tell me how to look at the data
  (for example with a VS Code SQLite viewer extension).
- Push notifications: the `web-push` library + the service worker. VAPID keys go in `.env`,
  created by a script, with a `.env.example` file committed.
- Daily job: `node-cron`.
- Folders: `server/` (Express API) and `client/` (React app).
- From the root folder, `npm run dev` starts both, and `npm run seed` loads demo data.

## Core concepts
- A **holder** is a user. A **grocery** is the resource. A holder has many groceries
  (Sequelize `hasMany` / `belongsTo`) and can only ever see or change their own.

## Data model (Sequelize models)
**Grocery** (required by the brief):
- `id` (UUID, `defaultValue: UUIDV4`), `name`, `historicQuantity` (how many were bought in this
  batch; never changes), `availableQuantity` (how many are left), `expirationDate` (DATEONLY),
  `holderId`
- extras: `unit` (pcs / L / kg / g), `category` (dairy, produce, bakery, meat, pantry, frozen, other).
  `createdAt` / `updatedAt` come automatically from Sequelize.
- Model validations: name not empty, quantities ≥ 0, `availableQuantity` ≤ `historicQuantity`.

**Holder**: `id` (UUID), `username` (unique), `reminderDaysBefore` (default 2)

**Session**: `token`, `holderId`

**UsageEvent**: `id`, `holderId`, `groceryName`, `type` (USED | WASTED | RESTOCKED), `quantity`, `date`.
This history powers the smart shopping list and the stats.

**DismissedSuggestion**: `id`, `holderId`, `groceryName`, `reason`, `dismissedAt`

**PushSubscription**: `id`, `holderId`, `endpoint`, `keys` (JSON)

**NotificationLog**: `holderId`, `groceryId`, `stage` (SOON | TODAY | EXPIRED), `sentAt`.
This makes sure we never notify about the same item at the same stage twice.

## Authentication (username-only, done smartly)
- One screen: type a username, or click "🎲 Pick one for me" to get a fun one like `brave-avocado-42`.
- If the username doesn't exist yet, create it. Sign up and log in are the same action.
- The API returns a random session token. The frontend keeps it in localStorage
  (a custom `useLocalStorage` hook, like in the course) and sends `Authorization: Bearer <token>`.
- An Express middleware checks the token on every `/api/groceries...` route.
  Asking for another holder's item returns 404.
- A logout button deletes the session.
- In the README, say honestly that a real app would need passwords or passkeys.

## Screen 1: "My Fridge" (the consulting interface)
- Groceries shown as cards (CSS grid, responsive with media queries), most urgent first.
  Each card has: a category emoji, the name, "2 of 6 left", the expiration date, and a
  human label ("in 3 days", "expired yesterday").
- **Freshness mood**: each card has a face that changes: 😄 fresh, 😬 expiring soon,
  😱 expires today, 👻 expired. Add a colored freshness bar that shrinks as the date gets closer.
  Always show text next to the color, never color alone.
- Buttons on each card: **Use 1**, **Used it all**, **Tossed it** (logged as WASTED), edit, delete.
  At quantity 0 the card turns grey and says "Finished".
- "+ Add grocery" form: name, quantity, unit, category, expiration date.
  Choosing a category fills in a typical shelf life (dairy 7 days, bakery 4, produce 5, meat 3,
  frozen 90, pantry 180), and the user can change it.
- Filter chips: All / Expiring soon / Expired / Finished.
- A big button, **"🛒 What should I buy?"**, opens the shopping list.

## Screen 2: Shopping List
- Groceries the holder should buy, each with a reason badge:
  "Expired", "Expires in 2 days", "Ran out", or "You buy this about every 6 days" (predicted).
- Each item has **✕ Remove suggestion** (saved in DismissedSuggestion) and
  **✓ Bought it**. Bought it opens a small form with name, unit and category already filled in,
  creates a new grocery, and logs RESTOCKED.
- A "📋 Copy list" button copies the list as plain text so it can be pasted into a chat.
- Put the suggestion logic in its own file, `server/services/shoppingList.js`, with clear comments
  and a few simple tests (Node's built-in `node:test`, no extra test library):
  1. expired groceries that still have quantity left
  2. groceries expiring within `reminderDaysBefore`
  3. groceries with `availableQuantity` 0
  4. predicted: names the holder has used up at least 2 times and doesn't currently have
  - Merge duplicates by name (ignoring case) and sort by urgency.
  - Hide dismissed items, but bring them back if the reason changes
    (for example, "expires soon" turns into "expired").

## Screen 3: "Rescue Report" (small, fun stats)
- This month: items used in time vs. items wasted
- A zero-waste streak: days in a row with nothing wasted
- The most-wasted item. Keep it simple: numbers plus one CSS bar chart.

## Push notifications
- Settings screen: an "Enable notifications" button (asks the browser for permission, registers the
  service worker, saves the subscription), a "Send test notification" button, and a
  "remind me X days before" setting.
- Daily check with node-cron every day at 09:00. It can also be run by hand with `npm run check`
  or with a "Run daily check now" button on the Settings screen, so I can demo it live.
  - For each holder, find groceries with quantity > 0 that expire soon, expire today, or have expired.
  - Send ONE grouped notification per holder, with personality, for example:
    "🥛 Milk has 1 day left. 🍞 Bread expired yesterday, check it before eating!"
  - Clicking the notification opens the app on the Shopping List.
  - Use NotificationLog so there are no duplicate notifications.
  - Delete subscriptions that no longer work (when the push service returns 404 or 410).
- It must work on localhost in Chrome or Edge.

## REST API (follow the course's REST rules)
- Resources as nouns in URLs, HTTP methods for the actions.
- Correct status codes: 200 OK, 201 Created (with a `Location` header), 204 No Content
  (empty list or successful delete), 400 Bad Request (invalid input), 401 (no or invalid token),
  404 Not Found, 500 for unexpected errors.
- Endpoints:
  - `POST /api/sessions` (log in), `DELETE /api/sessions/current` (log out), `GET /api/me`, `PATCH /api/me`
  - `GET /api/groceries` (supports filtering, e.g. `?status=expired`), `POST /api/groceries`,
    `GET /api/groceries/:id`, `PATCH /api/groceries/:id`, `DELETE /api/groceries/:id`
  - `POST /api/groceries/:id/usages` (body: `{ "type": "USED" | "WASTED", "quantity": 1 }`)
  - `GET /api/shopping-list`, `POST /api/shopping-list/dismissals`, `POST /api/shopping-list/purchases`
  - `GET /api/stats`
  - `POST /api/push-subscriptions`, `POST /api/notifications/test`
- Turn Sequelize validation errors into clear 400 responses, and show them in the UI as friendly toasts.
- Document the API in an `openapi.yaml` file (OpenAPI 3, like in the course) and serve it with
  Swagger UI at `/api-docs`, so I can test the API from the browser.

## Look & feel
- Theme: a fridge door. Warm off-white background, cards that look like magnets or sticky notes,
  rounded and playful but clean, with one accent color.
- Layout with flexbox and grid. Mobile-first (I'll demo on my phone), but it should look good
  on desktop too.
- Friendly empty states, e.g. "Your fridge is empty. Suspiciously clean. 🧊"
- Accessible: real `<button>`s, form labels, good contrast, visible focus.

## Demo data (`npm run seed`)
A holder called `demo` with about 10 groceries covering every state: fresh, expires tomorrow,
expires today, expired, finished. Add enough usage history that predicted suggestions and
Rescue Report stats show up right away.

## Phases (stop after each one)
1. Project setup (`server/` + `client/`), Sequelize models + associations, SQLite, seed script.
   Test: I can see the demo data in the database.
2. Auth + Groceries REST API + `openapi.yaml` with Swagger UI. Test from `/api-docs`.
3. Frontend: login screen + My Fridge (add, use, waste, edit, delete, filters).
4. Shopping list: logic + tests + screen.
5. Push notifications + daily check + settings.
6. Rescue Report + visual polish + README.

## README (for me and my teacher)
- What the app does, with screenshot placeholders
- Step-by-step install and run on Windows, assuming only Node.js is installed
- A Mermaid architecture diagram: React SPA ↔ Express REST API ↔ Sequelize ↔ SQLite,
  plus node-cron → web-push → browser
- The data model with associations, explained in plain words
- How the shopping list decides what to suggest
- "Demo push notifications in 1 minute" steps
- Which course topic each part of the app uses (HTTP, REST, ORM, SPA, React hooks, CSS grid…)
- Known limitations and what I'd do in a real product (passwords, HTTPS, hosting)

## Definition of done
- `npm install` then `npm run dev` works on a fresh clone
- Every brief requirement is met: UUIDs, all the listed fields, holders only see their own data,
  mark as used, shopping list with remove, daily push notification
- No errors in the browser console, and all tests pass
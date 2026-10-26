# Restaurant manager (MVP)

QR-code menus per table, orders from the guest's phone, a live board for waiters and the kitchen, printable bills and kitchen tickets, and orders tied to the agent on shift for that table's zone.

Live demo: https://restaurant.oussama-khayi.com (sample restaurant "Riad Zellij").

## How it works
- Each table has a fixed QR link `/t/<token>`. Guests pick dishes, add a note, send.
- The order is assigned to the agent whose shift covers the table's zone at that moment (Casablanca time) and the name is stored on the order.
- Staff sign in with a 4-digit PIN at `/login`. Board: New, Preparing, Served, then Paid. Unassigned orders go to whoever moves them first.
- Print an 80 mm bill or kitchen ticket from any order. Print A4 table cards with QR codes from Tables and QR.
- Orders page: filter by day, agent, status, with takings per agent.

Demo PINs: Salma (manager) 1111, Youssef 2222, Imane 3333, Hamza 4444, Karim 5555. A manager can reset demo data from the Team page.

## Run
- Production: set `DATABASE_URL`, `BASE_URL`, `SESSION_SECRET`, `TZ=Africa/Casablanca`. Seeds demo data on first start unless `SEED_DEMO=false`.
- Local: `npm install && npm run dev` (uses embedded PGlite in `.pglite/`, no Postgres needed).

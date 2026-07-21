# Match Mock

A single **Next.js** test harness with two tabs:

- **Match** — simulates the external system driving an AFL match's `status` /
  `periods`. Enter a **Match ID + SDP auth token**; it fetches the real match from
  SDP, then **generates** each state (TEAMC → Q1 → QT → …) as you click through
  them, serving the current state from Redis at `GET /match/{matchId}`.
- **Transactions** — a test double for the ICC transaction API. The app POSTs
  interchange transactions and reads them back on reload; here you can seed a
  scenario or inspect what the app wrote. Backed by Redis, upserted by
  `transactionId`.

```
                          fetch base (Bearer token)
control panel (/)  ─┐
                    ├─▶ Next.js app (:4000) ───▶ SDP  /matches/{id}
app-under-test ─────┘         │
   GET /match/{id} ───────────┴──▶ Redis (session + generated state)
```

UI and server are one process — the control panel is the Next.js page, the
endpoints are Next.js route handlers.

## Structure

```
match-mock/
  app/
    page.js                       control panel (client component)
    layout.js  globals.css
    match/[matchId]/route.js      GET — served to the app-under-test
    match-panel.js  txn-panel.js   the two tabs (client components)
    api/
      fetch/route.js              POST — fetch from SDP, seed session
      advance/route.js            POST — generate & store a state
      state/[matchId]/route.js    GET (preview) / DELETE (clear)
      states/route.js             GET — state order + defs
      health/route.js             GET — { ok, redis, sdp }
      icc/                        mirrors the real ICC transaction API
        getSquadTransactions/[matchId]/[squadId]/route.js   GET — app reads
        setSquadTransactions/[matchId]/[squadId]/route.js   POST — app writes (upsert)
      txn/[matchId]/[squadId]/route.js   control plane — GET / POST (seed) / DELETE
  lib/
    logic.js         match state machine (newSession / advance / reconstruct)
    logic.test.mjs   node test — `npm run test:logic`
    txn-store.js     transaction merge (upsert by transactionId)
    txn-store.test.mjs  node test — `npm run test:txn`
    redis.js         ioredis singleton + key helpers
    states.js        button labels
    api-client.js    browser fetch helpers
```

Run both node tests: `npm test`.

## Prerequisites

- Node 18+
- An [Upstash](https://upstash.com) Redis database — copy the `rediss://` string.
- An SDP Bearer access token for the match you want to load.

## Run

```bash
cd match-mock
cp .env.example .env.local     # paste your Upstash REDIS_URL (SDP_API_URL if different)
npm install
npm run dev                    # single process on http://localhost:4000
```

Open <http://localhost:4000>.

## Configuration (`.env.local`, Next auto-loads it)

| var           | default                              | meaning                                     |
| ------------- | ------------------------------------ | ------------------------------------------- |
| `REDIS_URL`   | `redis://localhost:6379`             | Upstash `rediss://` connection string       |
| `SDP_API_URL` | `https://api.afl.championdata.io/v1` | SDP base; server fetches `.../matches/{id}` |

Port is fixed to **4000** via the `dev`/`start` scripts so the app-under-test's
existing `localhost:4000/match/{id}` wiring keeps working.

## Using it

1. Put your Upstash `REDIS_URL` in `.env.local`, then `npm run dev`.
2. Point the app-under-test's match API base at `http://localhost:4000/match/{matchId}`.
3. Enter **Match ID** + **SDP auth token**, click **Fetch match**.
4. Click **Confirm** → endpoint serves TEAMC. Click **Q1**, **QT**, **Q2** … in order;
   each click regenerates the served state (live quarters tick on each request).
5. **Reset** clears the key (endpoint returns 404); fetch again to start over.

## Transactions tab

The app writes interchange transactions to the ICC API and reads them back to
restore state on reload. To point it at the mock, set **one env var** in the
app-under-test:

```
TRANSACTION_API_URL=http://localhost:4000/api/icc
```

(The app's `pages/api/match/[matchId]/[squadId].ts` has no `MOCK_DATA` branch, so
this env var is the only redirect point — no code change needed.)

- **App writes** → `POST /api/icc/setSquadTransactions/{matchId}/{squadId}` upserts
  the posted transactions by `transactionId` (the app posts a delta per action;
  prior transactions are kept — see `utils/generate-payload.ts` in the app).
- **App reads** → `GET /api/icc/getSquadTransactions/{matchId}/{squadId}` returns
  the accumulated `SquadTransaction[]`.
- **You** use the Transactions tab (or `/api/txn/...`) to **seed** a scenario
  (POST replaces the stored set), **inspect** what's stored, or **clear** it.

Squad IDs come from the match — e.g. for `183470114`, home `COLL` is `40`, away
`CARL` is `30`.

## HTTP API

| method   | path                    | purpose                                                    |
| -------- | ----------------------- | ---------------------------------------------------------- |
| `GET`    | `/match/:matchId`       | **served to the app** — current generated state, clock ticked |
| `POST`   | `/api/fetch`            | `{ matchId, token }` → fetch from SDP, seed session        |
| `POST`   | `/api/advance`          | `{ matchId, state }` → generate & store that state         |
| `GET`    | `/api/state/:matchId`   | preview (current state + ticked blob)                      |
| `DELETE` | `/api/state/:matchId`   | clear the match                                            |
| `GET`    | `/api/states`           | state order + definitions                                  |
| `GET`    | `/api/health`           | `{ ok, redis, sdp }`                                       |
| `GET`    | `/api/icc/getSquadTransactions/:matchId/:squadId` | **served to the app** — stored `SquadTransaction[]` |
| `POST`   | `/api/icc/setSquadTransactions/:matchId/:squadId` | **app writes** — upsert by `transactionId`         |
| `GET`    | `/api/txn/:matchId/:squadId`  | control — `{ count, transactions }`                  |
| `POST`   | `/api/txn/:matchId/:squadId`  | control — seed (replaces the stored set)             |
| `DELETE` | `/api/txn/:matchId/:squadId`  | control — clear                                      |

## State definitions

Status ids 10–15 come from real SDP samples. **3QT (16), Q4 (17), FT (30)** are
inferred — if your SDP feed differs, edit `STATE_DEFS` in `lib/logic.js`.

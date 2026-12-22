# HumanVoice – Human Response Research Platform

*Every Voice Matters. Every Answer Counts.*

HumanVoice collects people's own answers to a fixed set of Bangla and English questions, so they can be compared with the existing answers in your dataset. Participants need no account. Researchers get a protected dashboard, analytics and exports.

## Contents

[Features](#features) · [Technology stack](#technology-stack) · [Run it on your computer](#run-it-on-your-computer) · [Environment variables](#environment-variables) · [Frontend and backend separately](#frontend-and-backend-separately) · [Put it online](#put-it-online) · [The question bank](#the-question-bank) · [API](#api) · [Tests](#tests) · [Project structure](#project-structure)

## Features

**For participants**
- Interface in Bangla and English, light and dark mode, made for phones first
- Consent page and privacy notice; no name, phone number or email asked
- 20 questions each (10 Bangla, 10 English), drawn and shuffled on the server
- Autosave, a clear *Saved* indicator, offline protection and session resume
- Review page, one-time submission and a submission reference
- A virtual chocolate to unwrap, shown only after a successful submission

**For researchers** (`/admin`)
- Dashboard and analytics with charts that can also be read as tables
- Question management, with existing and human answers side by side
- Search and filters for responses and participants
- CSV and JSON exports with correct Bangla text
- CSV import with a preview, and study settings

## Technology stack

| Part | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Framer Motion, React Router, React Hook Form, Recharts, Lucide |
| Backend | Node.js, Express 5, TypeScript, Mongoose 9, Zod, JWT, bcrypt, Helmet, express-rate-limit, PapaParse |
| Database | MongoDB (Atlas or a local replica set) |
| Tests | Vitest and Supertest against a real MongoDB |

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.19 or newer and a MongoDB database. The easiest database is a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

**1. Prepare the database (Atlas)**
1. Create a cluster.
2. Under *Database Access*, add a user with a password.
3. Under *Network Access*, allow your IP address.
4. Press *Connect > Drivers* and copy the connection string. Add a database name before the `?`, for example `...mongodb.net/humanvoice?retryWrites=true`.

**2. Install and configure**, in the `humanvoice` folder:

```
npm run setup
npm run secret
npm run secret
```

Copy `.env.example` to `.env`. Fill in the connection string, the two secrets you just generated, and the email and password you want for your administrator account.

**3. Create the administrator and import the 100 questions**

```
npm run db:init
```

This reads `backend/data/labels_to_review.csv`. If that file is missing from your copy, put it there first. It is a research file and must not be published where participants could read the existing answers.

You should see `records: 100` and `added: 100`. Running it again is safe and adds nothing.

**4. Start**, in two terminals:

```
npm run dev:backend
npm run dev:frontend
```

- Participants: http://localhost:5173
- Researchers: http://localhost:5173/admin

### Local MongoDB instead of Atlas

HumanVoice uses transactions, which MongoDB only offers on a replica set. One server is enough:

```
mongod --replSet rs0 --dbpath <an empty folder>
mongosh --eval "rs.initiate()"
```

Then use `MONGODB_URI=mongodb://127.0.0.1:27017/humanvoice?replicaSet=rs0`.

## Environment variables

On your computer, all of them live in one `.env` file in the main folder. Git ignores it. **Never commit it.** Online, enter them in your host's settings.

| Name | Needed | Meaning |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string, including a database name |
| `JWT_SECRET` | yes | Signs administrator sign-ins; 32 characters or more |
| `SESSION_SECRET` | yes | Protects participants' resume tokens; 32 characters or more, different from the first |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | for `db:init` | Your administrator account; password of 10 characters or more |
| `CLIENT_URL` | no on Vercel, otherwise set it when online | Address where people open the website, if it differs from the API's address |
| `PORT` | no (5000) | Port of the backend |
| `NODE_ENV` | `production` when online | Turns on HTTPS-only cookies |
| `TRUST_PROXY` | no (0, or 1 on Vercel) | Number of proxies in front of the app |
| `ANALYTICS_TIMEZONE` | no (`Asia/Dhaka`) | Time zone of daily charts and date filters |
| `START_LIMIT` | no (300) | Session starts allowed per network address every 15 minutes |
| `COOKIE_SAMESITE` | no (`lax`) | `none` only when website and API are on different domains |

Do not change `SESSION_SECRET` during a study: unfinished sessions could no longer be resumed.

## Frontend and backend separately

`npm run setup` installs both. To work on one alone:

| | Backend | Frontend |
|---|---|---|
| Folder | `backend/` | `frontend/` |
| Install | `npm ci` | `npm ci` |
| Develop | `npm run dev` (port 5000) | `npm run dev` (port 5173, passes `/api` to port 5000) |
| Check types | `npm run typecheck` | `npm run typecheck` |
| Build | `npm run build` | `npm run build` |

After `npm run build` in the main folder, `npm start` serves the website and the API together on port 5000. If you host the frontend on another domain, build it with `VITE_API_URL=https://your-api-address` and set `COOKIE_SAMESITE=none`. Some browsers block such cookies, so one shared address is safer.

## Put it online

HTTPS is required in production, because the sign-in and resume cookies are only sent over HTTPS. The hosts below provide it.

### Vercel

The whole repository is **one** Vercel project with one address. `vercel.json` divides it into two [services](https://vercel.com/docs/services) (a Vercel beta feature):

| Service | Folder | Public path |
|---|---|---|
| `backend` | `backend/` (starts at `src/index.ts`) | `/api/...` |
| `frontend` | `frontend/` | everything else |

Neither service calls the other from server code, so there are no bindings. The browser calls `/api` on the same address.

1. Import the repository in Vercel. Leave **Root Directory** empty. If you already have a project with `backend` or `frontend` there, clear it under *Settings > Build and Deployment*.
2. Under *Settings > Environment Variables*, add `MONGODB_URI`, `JWT_SECRET`, `SESSION_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Nothing else is needed.
3. In Atlas, under *Network Access*, allow `0.0.0.0/0`. Vercel has no fixed address, so your database password is the protection: make it long and random.
4. Deploy. The build also runs `npm run db:init`, which creates your administrator and imports the 100 questions. Later deployments add nothing twice.
5. Open `/api/health`, then `/admin`.

After changing an environment variable, redeploy. Preview deployments use the same database if you give them the same `MONGODB_URI`.

The API runs in Mumbai (`bom1`). It is fastest when the Atlas cluster is there too (AWS `ap-south-1`). For another place, change `regions` in `vercel.json`.

### Another Node.js host

One Node.js service can also deliver both the website and the API (Render, Railway, Fly, your own server).

| Setting | Value |
|---|---|
| Build command | `npm run setup && npm run build` |
| Start command | `npm start` |
| Health check | `/api/health` |

Environment variables: everything in `.env.example`, plus `NODE_ENV=production`, `TRUST_PROXY=1` (behind one proxy, which is usual on hosting platforms) and `CLIENT_URL` set to your public `https://` address. Allow the host's IP addresses in Atlas. Run `npm run db:init` once with the production `MONGODB_URI`, from your computer or the host's shell.

**Before you invite participants**
- [ ] Sign in and fill in *Researcher contact details* and *Data retention policy* under *Import and settings*. Both appear on the privacy page.
- [ ] Check the consent text (`frontend/src/utils/i18n.tsx`) against your ethics approval. It asks participants to confirm they are 18 or older.
- [ ] Turn on backups in Atlas, or export regularly.
- [ ] Complete one session yourself, or use a separate database for trials.

**Change the administrator password:** set the new `ADMIN_PASSWORD` in `.env`, then run `npm run db:init -- --reset-admin`. Older sign-ins stop working.

## The question bank

`backend/data/labels_to_review.csv` holds 100 records. Each becomes its own question (`HV-001` to `HV-100`), with its text untouched. Its existing answer is stored separately and never sent to participants.

The 100 records contain **30 different question texts** (15 Bangla, 15 English); the others repeat the same wording. All 100 stay in the database and can be given out, but one participant never sees the same wording twice.

**To use a different set of questions,** sign in, open *Import and settings*, choose the CSV, give it a new dataset name such as `V2`, tick *Use only this dataset from now on*, preview, then import. Or:

```
npm run db:import path/to/file.csv V2 -- --replace
```

Nothing is overwritten or deleted. If a known id arrives with different content, it is reported and left alone.

## How questions are chosen

The server makes the draw (`backend/src/services/allocation.ts`). The browser cannot influence it.

1. Take the active questions and split the total evenly: 10 Bangla and 10 English.
2. In each language, choose 10 different texts. Each text gets a score that mixes chance (60% by default) with how many responses it already has.
3. For each text, choose one of its records in the same way.
4. Shuffle all 20 into one order.
5. If another participant already has exactly this set, draw again (up to 10 times).

Every session stores its question IDs, order, seed and the counts used for the draw, so any draw can be replayed. Counts will not be perfectly equal: a record whose wording appears once in the CSV is given out more often than one of eight records sharing a wording. *Analytics* shows the actual numbers.

## How answers are kept safe

- Each answer is stored in the browser immediately and on the server moments later. *Saved* appears only after the server confirms.
- Without a connection, answers wait on the device and are sent when it returns.
- Every save is numbered, so a delayed older save cannot replace a newer one.
- An unfinished session can be resumed in the same browser for 30 days, using a random token in an HTTP-only cookie. The database only holds a keyed hash of it. There is no way to continue on another device.
- Submitting needs all 20 answers. Repeated submissions return the first result.
- The chocolate reward appears only when the server says the session is completed.
- Answers are stored exactly as typed. Unfinished sessions keep their answers, and the session export lists the questions left unanswered.

## Data

| Collection | Contents |
|---|---|
| `questions` | Question records with assigned and answered counts |
| `existing_answers` | The original answers and labels from the CSV |
| `participants` | Random code, preferred language, optional age range and education, consent time |
| `sessions` | Assigned questions, order, status, dates, reference, allocation record |
| `human_responses` | Answer, word count, time spent, dates |
| `admins`, `settings` | Administrator accounts (hashed passwords) and study settings |
| `rate_limits` | Short-lived counters against misuse, deleted automatically |

IP addresses are not stored in readable form. For rate limiting, the database keeps a keyed hash of the address for a short time, separate from participants and answers. Your hosting provider may keep its own logs.

A session counts as *abandoned* after 7 days without activity. The participant can still return to it.

## API

Participant routes use the resume cookie. Admin routes use a separate sign-in cookie that lasts 8 hours.

| Method and path | Purpose |
|---|---|
| `GET /api/study` | Public study details |
| `POST /api/participants/start` | Record consent, create a participant |
| `GET /api/participants/current` | The participant and session of this browser |
| `POST /api/sessions/create` | Draw questions (once per participant) |
| `GET /api/sessions/:sessionId` | Session status |
| `GET /api/sessions/:sessionId/questions` | Assigned questions with saved answers |
| `GET /api/sessions/:sessionId/progress` | Progress |
| `POST /api/responses/save` | Save one answer |
| `POST /api/sessions/:sessionId/submit` | Submit |
| `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me` | Sign in and out |
| `GET /api/admin/dashboard`, `GET /api/admin/analytics?days=30` | Numbers and charts |
| `GET, POST /api/admin/questions`; `GET, PUT, DELETE /api/admin/questions/:id` | Questions |
| `GET /api/admin/responses`, `GET /api/admin/responses/:id` | Responses |
| `GET /api/admin/participants` | Participants |
| `GET /api/admin/export/csv?type=...`, `GET /api/admin/export/json?type=...` | Exports: `responses`, `responses-bn`, `responses-en`, `participants`, `sessions`, `questions` |
| `POST /api/admin/import` | CSV import with preview (files up to 3 MB) |
| `GET, PUT /api/admin/settings` | Study settings |

## Tests

```
npm run typecheck
npm test
```

The tests need a MongoDB replica set and **erase the database they use**. The default is `humanvoice_test` on your computer. Set `TEST_MONGODB_URI` to use another one; its name must contain `test`.

## Project structure

```
humanvoice/
  backend/
    data/        place for the research CSV
    src/         config, controllers, middleware, models, routes, scripts, services, utils, validators
    tests/
  frontend/
    src/         components, hooks, layouts, pages, services, styles, types, utils
  .env.example
  vercel.json    services and routes for Vercel
```

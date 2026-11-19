# Codeway Case Study

A configuration management system for mobile apps, built for Codeway's full-stack case study:

- an **admin panel** (Vue) where managers sign in and edit the configuration parameters, including values for specific countries and AI-suggested values that they review and approve
- a **config API** (Node.js) that serves each app its configuration as JSON, tailored to its country and built for massive traffic
- an **admin API** (Node.js) that the panel uses to read and change the parameters

The parameters are stored in Firestore, and managers sign in with Firebase Authentication.

Note: The full README is being finalized and will be added shortly.

## Live deployment

| Service    | Address                                                                                                                                                         |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Panel      | <https://codeway-assignment.web.app>                                                                                                                            |
| Config API | `GET https://config-api-87967969868.europe-southwest1.run.app/v1/config?country=TR`, with the `x-api-key` header                                                |
| Admin API  | `GET https://admin-api-87967969868.europe-southwest1.run.app/v1/parameters`. The panel calls it on its own address: `https://codeway-assignment.web.app/v1/...` |

The panel's sign-in email and password, and the config API's key, are in the submission email and page.

```bash
curl -H 'x-api-key: <api-key>' 'https://config-api-87967969868.europe-southwest1.run.app/v1/config?country=TR'
```

> **The first request after a quiet period takes a few seconds.** To keep this demo deployment free, both APIs scale to zero when idle. Cloud Run stops an idle instance within about 15 minutes, and the next request waits while a new one starts. After that, responses are immediate. Under real traffic, the config API would keep at least one instance running at all times (`--min-instances=1`), so apps never wait.

## Architecture

```text
Managers                                        Mobile apps
   │                                              │  GET /v1/config?country=TR
   ▼                                              ▼  with the x-api-key header
Panel (Vue, on Firebase Hosting)                Config API (Cloud Run)
   │        │                                   config kept in memory
   │        └── signs in ──► Firebase Auth        ▲
   │ /v1/*                    ▲                   │ pushes every change
   ▼                          │ checks ID tokens  │
Admin API (Cloud Run) ────────┘                   │
   │ reads and writes                             │
   ▼                                              │
Firestore ────────────────────────────────────────┘
```

### Stack

- **Backend:** Node.js 24 and [Hono](https://hono.dev), with [zod](https://zod.dev) for validation. Node 24 runs the TypeScript files directly, stripping the types as it loads them, so the APIs have no build step. `npm run typecheck` checks the types.
- **Frontend:** Vue 3, Vite and Vue Router, with the Firebase JS SDK for sign-in, and [jsdiff](https://github.com/kpdecker/jsdiff) to highlight what differs between two versions in the conflict view.
- **Data and auth:** Firestore and Firebase Authentication, which the APIs reach through the Firebase Admin SDK (Firebase's server-side library). The admin API reads and writes the parameters and checks the panel's sign-in tokens. The config API listens for parameter changes. Browsers never reach the database directly.
- **AI:** Anthropic Claude, through its official SDK and behind a small interface.
- **Tooling:** TypeScript 6 (strict), ESLint, Prettier, Vitest, and [jscpd](https://github.com/kucherenko/jscpd), a copy-paste detector (`npm run lint` fails if the same block of code appears twice, so repetition is caught automatically, not only in review).

### Project structure

```text
apps/
  admin-api/   REST API for the panel: parameters, AI suggestions, and the seed and create-admin scripts
  config-api/  REST API for mobile apps: serves the configuration
  panel/       Vue admin panel
packages/
  shared/      Used everywhere, including the browser: parameter schemas, config building, countries, error codes
  server/      Used by both APIs: settings, Firebase, data access, app setup, errors
```

## Environment variables

All settings live in one `.env` file at the repo root, which git ignores. [`.env.example`](.env.example) is the template: `cp .env.example .env`.

Example `.env`:

```bash
# Backend: admin API
CORS_ORIGINS=http://localhost:5173
ANTHROPIC_API_KEY=sk-ant-...

# Backend: config API
CONFIG_API_KEYS=local-dev-key

# Frontend: panel
VITE_FIREBASE_API_KEY=AIza...
```

### Backend: admin API

| Variable                 | Default             | What it is                                                                                           |
| ------------------------ | ------------------- | ---------------------------------------------------------------------------------------------------- |
| `PORT`                   | required            | The port to listen on. Cloud Run sets it, and `npm run dev` uses 3001.                               |
| `CORS_ORIGINS`           | required            | Browser origins allowed to call the API (where the panel runs), comma-separated.                     |
| `ANTHROPIC_API_KEY`      | none                | Anthropic's API key. Without it, the API still runs and only the suggestions endpoint answers `503`. |
| `AI_MODEL`               | `claude-sonnet-5-5` | Another Claude model, for example a newer one.                                                       |
| `AI_REQUESTS_PER_MINUTE` | `10`                | AI requests each admin may make per minute.                                                          |

### Backend: config API

| Variable                | Default  | What it is                                                                                  |
| ----------------------- | -------- | ------------------------------------------------------------------------------------------- |
| `PORT`                  | required | The port to listen on. Cloud Run sets it, and `npm run dev` uses 3002.                      |
| `CONFIG_API_KEYS`       | required | API keys apps may send in the `x-api-key` header, comma-separated.                          |
| `SAFETY_RELOAD_SECONDS` | `300`    | How often the whole configuration is reloaded, in case the live connection stopped working. |

### Frontend: panel

Vite reads these when it builds the panel, and they end up in the browser, so they must never be secrets.

| Variable                | Default                 | What it is                                                                                                                         |
| ----------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_FIREBASE_API_KEY` | required to deploy      | The Firebase project's web API key (public by design). Not needed for `npm run dev`, which uses the local Auth emulator.           |
| `VITE_ADMIN_API_URL`    | the panel's own address | The admin API's address, only if the panel calls it on another origin. That origin must then be in the admin API's `CORS_ORIGINS`. |

### Set automatically, never in `.env`

- **The Firebase project and credentials:** on Cloud Run, the APIs get them from the service's account. The scripts on your machine get them from `gcloud` and `GOOGLE_CLOUD_PROJECT`.
- **The emulator addresses** (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, `GCLOUD_PROJECT`): `firebase emulators:exec` sets them during `npm run dev` and `npm test`. The ports are configured only in `firebase.json`.

## Run locally

Needs Node.js 24+, Java 21+ and the Firebase CLI (`npm install -g firebase-tools`).

```bash
npm install
cp .env.example .env
npm run dev
```

Open <http://localhost:5173> and sign in as `admin@example.com` / `admin123`. Everything runs on local Firebase emulators with sample data.

## Deployment

The live version runs in one Firebase project, region `europe-southwest1`:

- **APIs** on Cloud Run, from the same Dockerfile:

  ```bash
  gcloud run deploy config-api --source . --args=apps/config-api/src/main.ts \
    --allow-unauthenticated --no-cpu-throttling --max-instances=10 \
    --set-env-vars=CONFIG_API_KEYS=<apps-api-key>
  gcloud run deploy admin-api --source . --args=apps/admin-api/src/main.ts \
    --allow-unauthenticated --max-instances=1 \
    --set-env-vars=CORS_ORIGINS=https://<project-id>.web.app,ANTHROPIC_API_KEY=<anthropic-api-key>
  ```

- **Panel** and Firestore rules on Firebase Hosting, after the APIs (it needs `VITE_FIREBASE_API_KEY` in `.env`):

  ```bash
  npm run deploy:firebase -- --project <project-id>
  ```

- **Sample data and an admin account**, with `gcloud auth application-default login` done and `GOOGLE_CLOUD_PROJECT=<project-id>` set: `npm run seed` and `npm run create-admin -- <email> <password>`.

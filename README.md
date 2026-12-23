# The Shop at the End of the Galaxy

![Demo](./demo.png)

[galaxyend.com](https://galaxyend.com)

Full-stack marketplace where you can window-shop near-earth objects, powered by a Next.js frontend and a GraphQL API that wraps NASA's data services.

## Features

- Browse asteroids and cosmic curiosities with live pricing and availability.
- GraphQL API backed by MongoDB for caching and richer querying.
- Authentication handled by Firebase for secure user sessions.

## Tech Stack

- **Frontend**: Next.js 16 (App Router), Tailwind CSS 4, Zustand, Apollo Client.
- **Backend**: Node.js, Express, Apollo Server, Mongoose, Firebase (for authentication).
- **Database**: MongoDB 7.
- **Infrastructure**: Vercel (production), Docker Compose (development & self-hosting).

## Repository Layout

- `frontend/` – Next.js app with UI, routing, and client state.
- `backend/` – Express + Apollo server, data loaders, and Firebase admin integration.
- `docker-compose.dev.yaml` – Dev-friendly stack (MongoDB + hot reloading services).
- `docker-compose.yaml` – Production stack.

## Getting Started

### TL;DR

Copy env files and run `docker compose up --build` from the repo root.

### Prerequisites

- Node.js 24+ and npm 11 (check with `node -v && npm -v`).
- Docker Desktop (or Engine) with Docker Compose, if you want the containerized workflow.
- MongoDB 7+ if you prefer running the database locally instead of Docker.
- Optional integrations:
  - NASA API key (https://api.nasa.gov/) to avoid demo rate limits.
  - Firebase Admin service account credentials.

### Environment Variables

Create local environment files from the checked-in examples and adjust the values as needed:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Key settings:

- `backend/.env`: MongoDB connection string, NASA API key, Firebase Admin credentials, session secret.
- `frontend/.env.local`: GraphQL endpoint, backend URL, Firebase client credentials.

> **Note:** The Firebase private key in `backend/.env` must stay quoted exactly as shown in the example so multi-line keys load correctly.

### Install Dependencies

Install packages for both application layers:

```bash
cd backend && npm install
cd ../frontend && npm install
```

Feel free to use `pnpm` or `yarn` if that matches your local tooling, just keep the lockfiles in sync.

## Local Development (with Docker Compose)

From the repository root run:

```bash
docker compose up --build
```

This starts MongoDB, the backend (with Nodemon), and the frontend (Next.js dev server) in watch mode. Containers mount your local source folders, so code edits immediately reflect inside the services. Use `docker compose down` to stop everything, and `docker compose logs -f <service>` for live logs. Use this file strictly for local development.

## Local Development (without Docker)

1. **Start MongoDB**
   - If you have MongoDB locally, ensure it is running (`mongod`).
   - Otherwise, spin up only the MongoDB container: `docker compose -f docker-compose.dev.yaml up mongo -d`.
2. **Run the backend**
   ```bash
   cd backend
   npm run dev
   ```
   The GraphQL API serves at `http://localhost:3001/graphql`.
3. **Run the frontend**
   ```bash
   cd frontend
   npm run dev
   ```
   Visit `http://localhost:3000` to browse the shop.

Changes in either project hot-reload automatically.

## Production Deployment (Vercel)

`vercel.json` deploys the frontend and backend together as one Vercel project, on the free Hobby plan. Every push to `main` goes live automatically.

1. Import the repository in Vercel and keep the root directory at the repository root.
2. Add a free MongoDB Atlas database from the Vercel Marketplace, which sets `MONGODB_URI`.
3. Add the environment variables: `SESSION_SECRET`, `CRON_SECRET`, `NASA_API_KEY`, the `FIREBASE_*` values from `backend/.env.example` and the `NEXT_PUBLIC_FIREBASE_*` values. Leave `PORT`, `FRONTEND_URL`, `NEXT_PUBLIC_GRAPHQL_URI` and `NEXT_PUBLIC_BACKEND_URL` unset.
4. Add the domain to the authorized domains in Firebase Authentication.
5. Run the `/cron/refresh-asteroids` cron job once from the Vercel dashboard to load the asteroids. After that it runs daily.

## Self-Hosting (Docker)

```bash
docker compose -f docker-compose.yaml up --build
```

Pass `-d` to run the stack detached. Nothing refreshes the asteroids on its own here, so call this daily, or once after the first start:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3001/cron/refresh-asteroids
```

## Useful Commands

- `npm run format` / `npm run format:check` – Format source files (both backend and frontend).
- `npm run lint` (frontend) – Run ESLint against the Next.js app.
- `npm run test:smoke` (backend) – Boot the server against a throwaway database and check the main features. Needs MongoDB, but no credentials.
- `npm run test:cache` (backend) – Validate the cached asteroid data script.

## Dependency Updates

Dependabot (`.github/dependabot.yml`) opens update PRs weekly, and right away for known vulnerabilities. CI (`.github/workflows/ci.yml`) tests every PR and merges Dependabot's minor and patch updates automatically; major updates need a manual review. Vercel deploys `main`, so merged updates go live on their own.

The frontend has two lockfiles: `pnpm-lock.yaml` is used in production and `package-lock.json` in development. Update both when changing dependencies.

## Troubleshooting

- **MongoDB connection errors**: confirm the `MONGO_URI`/`MONGODB_URI` in `backend/.env` matches either your local MongoDB or the Docker service (`mongodb://localhost:27017/galaxy-shop`).
- **NASA DEMO_KEY limits**: replace `NASA_API_KEY` with your personal key to avoid hitting the public rate limits while developing.
- **Firebase configuration**: both backend and frontend must agree on the Firebase project configuration when you enable authentication features.

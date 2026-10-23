# Convey — MERN Blogging Website

Convey is a full-stack blogging platform. The frontend and backend are kept in separate folders in this repository, so they can be run and deployed independently.

## Features

- Create, edit, publish, and save blog drafts with the Editor.js editor.
- Browse, search, and read blogs and author profiles.
- Like blogs, comment, reply to comments, and receive notifications.
- Sign in with email and password or Google authentication.
- Reset forgotten passwords by email.
- Upload blog images through Cloudinary.
- Generate draft content with Gemini AI.
- Use the responsive interface on desktop and mobile.

## Project layout

```text
.
├── blogging website - frontend/   # React, Vite, and Editor.js
├── server/                        # Express API, MongoDB, and Vercel config
├── deploy/aws/                    # Optional AWS ECS and Terraform deployment
├── docker-compose.yml             # Optional local Docker setup
└── Readme.md
```

## Requirements

- Node.js 20 or newer and npm.
- A MongoDB database, such as MongoDB Atlas.
- Optional services for the features you want: Firebase Authentication, SMTP email, Cloudinary uploads, and a Gemini API key.

## Run locally

### 1. Configure the backend

From the repository root, copy the backend example environment file and edit it:

```powershell
Copy-Item server/.env.example server/.env
```

At minimum, set:

| Variable          | Purpose                                                    |
| ----------------- | ---------------------------------------------------------- |
| `DB_LOCATION`     | MongoDB connection string                                  |
| `JWT_SECRET`      | Secret used to sign login tokens; use a long, random value |
| `FRONTEND_DOMAIN` | Frontend origin, locally `http://localhost:5173`           |

Optional backend variables enable email password resets (`MAIL_HOST`, `MAIL_USER`, `MAIL_PASS`), image uploads (`CLOUD_NAME`, `API_KEY`, `API_SECRET`, `UPLOAD_PRESET`), AI writing (`GEMINI_API_KEY`), and Google sign-in verification (`FIREBASE_PROJECT_ID`, `FIREBASE_PRIVATE_KEY_ID`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_CLIENT_ID`). Keep real credentials private; do not commit `.env` files.

### 2. Configure the frontend

Create `blogging website - frontend/.env` with the local API URL:

```env
VITE_SERVER_DOMAIN=http://localhost:3000
```

Vite reads this value when it starts or builds, so restart the frontend after changing it.

### 3. Install dependencies and start both apps

Open one terminal for the backend:

```powershell
cd server
npm install
npm run dev
```

Open a second terminal from the repository root for the frontend:

```powershell
cd "blogging website - frontend"
npm install
npm run dev
```

Open the frontend URL printed by Vite (usually `http://localhost:5173`). The API listens on `http://localhost:3000` by default. Ensure your MongoDB deployment allows connections from your development environment.

## Deploy the frontend and backend separately on Vercel

Create two Vercel projects from this same Git repository:

1. For the frontend project, set **Root Directory** to `blogging website - frontend`. Set `VITE_SERVER_DOMAIN` to the deployed backend URL, such as `https://your-api.vercel.app`.
2. For the backend project, set **Root Directory** to `server`. Add the backend environment variables from `server/.env.example` in Vercel Project Settings. Set `FRONTEND_DOMAIN` to the deployed frontend origin, such as `https://your-site.vercel.app`.
3. Redeploy both projects after changing root directories or environment variables.

Keep the frontend and backend origins aligned: the frontend points to the backend through `VITE_SERVER_DOMAIN`, and the backend uses `FRONTEND_DOMAIN` for CORS and password reset links. For additional allowed frontend origins, set `FRONTEND_DOMAINS` to a comma-separated list.

## Optional Docker setup

With Docker Desktop running, create `server/.env` as described above, then run from the repository root:

```powershell
docker compose up --build
```

The frontend is available at `http://localhost:8080`, and the backend at `http://localhost:3000`.

## Optional AWS deployment

The repository includes Dockerfiles and Terraform configuration for deploying the frontend and API as separate ECS Fargate services behind an Application Load Balancer, with CPU-based autoscaling. See [the AWS deployment guide](deploy/aws/README.md) for networking, secrets, image publishing, and DNS setup. AWS deployment is independent of the existing Vercel setup.

## Useful commands

| Location                       | Command           | Description                           |
| ------------------------------ | ----------------- | ------------------------------------- |
| `server/`                      | `npm run dev`     | Run the API with automatic restarts   |
| `server/`                      | `npm start`       | Run the API                           |
| `blogging website - frontend/` | `npm run dev`     | Run the Vite development server       |
| `blogging website - frontend/` | `npm run build`   | Build the frontend for production     |
| `blogging website - frontend/` | `npm run preview` | Preview the production frontend build |

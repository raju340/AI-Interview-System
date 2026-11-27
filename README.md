# AI Interview System

A student-facing interview practice website with registration/login, interview question generation, answer evaluation, history, and an administrator dashboard.

## Run on Windows (simple)
1. Install **Node.js 18 or newer** from https://nodejs.org/ (one-time requirement).
2. Extract this ZIP.
3. Double-click `start.bat`.
4. Open http://localhost:5000 if it does not open automatically.

No `npm install`, MongoDB, or API key is required for the built-in local demo mode.

## Demo administrator
- Email: `admin@interviewai.demo`
- Password: `Admin@12345`

Change these credentials before any public deployment. The database is stored in `data/database.json` and is retained between local restarts. Keep the `data` folder with the project.

## AI mode (optional)
Without a Gemini key, or if Gemini is temporarily unavailable, the app uses built-in interview questions and a basic practice-scoring fallback. This is suitable for demonstrating the complete workflow, but it is **not an LLM-generated assessment**. To enable Gemini, copy `.env.example` to `.env` and add a valid `GEMINI_API_KEY`. The app reads `.env` without installing packages. Never share or commit the key.

## Test
Run `npm test` (Node.js 18+) to execute the automated HTTP smoke test. It checks the main user and admin flows using a clean temporary project copy/database.

## Important deployment note
This version stores data in a local JSON file. Many free cloud hosting services use ephemeral filesystems, so records may disappear after restart/redeploy. For persistent public hosting, configure a persistent disk or migrate the database to a managed database. Use a strong `JWT_SECRET` and new admin credentials in production.

# Escential Studio

Private perfumery workbench: ingredient library, formulas, projects and a live formula bench that checks IFRA limits, CMR and allergens for the chosen category and every other application. Reads and writes your Airtable base. Sign-in is Google, restricted to the addresses you list.

Stack: Next.js (hosting, sign-in, server API) plus static screens in `public/`. The Airtable token stays on the server.

## Set up (about 30 minutes, once)

1. **Airtable token.** airtable.com/create/tokens, new token. Scopes: `data.records:read` and `data.records:write`. Access: only the Escential base. Copy it.
2. **Google sign-in.** console.cloud.google.com, create a project, then APIs & Services > OAuth consent screen (External or Internal), then Credentials > Create credentials > OAuth client ID > Web application.
   Authorized redirect URIs: `https://YOUR-DOMAIN/api/auth/callback/google` and `http://localhost:3000/api/auth/callback/google`.
   Copy the client ID and secret.
3. **Put the code on GitHub** (a private repo) and import it at vercel.com/new.
4. **Environment variables** in Vercel (Settings > Environment Variables), see `.env.example`:
   `AIRTABLE_TOKEN`, `AIRTABLE_BASE_ID`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_SECRET`, `ALLOWED_EMAILS`.
5. Deploy. If your domain differs from the one in step 2, add the real one to the Google redirect URIs and redeploy.

Run locally: copy `.env.example` to `.env.local`, fill it in, `npm install`, `npm run dev`, open http://localhost:3000.

## How it behaves

- Everything, including the static files, is behind sign-in. An address not in `ALLOWED_EMAILS` is refused, and an empty list refuses everyone.
- **Save to Airtable** always creates a new Draft formula with its component lines and never edits or overwrites an existing one. It refuses a name that already exists.
- The formula compliance fields in Airtable calculate after saving. Airtable counts each line as neat, so line strengths set on the bench are noted in Bench notes.
- The unsaved bench is kept in your browser between visits.

## Files

- `public/engine.js` IFRA engine and data model. `public/app.js` shell and screens. `public/bench.js` formula bench.
- `app/api/data` reads Airtable. `app/api/formulas` saves a formula. `auth.js` and `middleware.js` handle sign-in.
- `lib/schema.js` and `public/engine.js` hold the Airtable field ids. Change both if you rename or add fields.

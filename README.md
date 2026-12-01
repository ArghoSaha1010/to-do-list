# Work Log — shared to-do workspace

Work Log is a server-backed to-do platform with a Next.js frontend and a separate Express/Mongoose REST API. Groups and their tasks belong to one account. A shared/imported group is copied into the recipient's account; subsequent edits do not sync between copies.

## Requirements

- Node.js 20 or newer and npm
- MongoDB 7 or MongoDB Atlas

## Run locally

1. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` and a unique, random `SESSION_SECRET` (at least 32 random characters). A local MongoDB URI is included as the example. For Atlas, use its URI with the database username and host; you can put the raw database password in the optional `MONGODB_PASSWORD` setting. The backend percent-encodes that password when building the final URI.
2. From the repository root, run `npm install`.
3. Start both apps with `npm run dev`.
4. Open `http://localhost:3000`. The API health endpoint is `http://localhost:4000/api/health`.

The frontend reads `NEXT_PUBLIC_API_URL`; it defaults to the local API for development. Set `NEXT_PUBLIC_APP_URL` to the deployed HTTPS frontend origin when hosting publicly. Public links are disabled on localhost/private addresses so users do not accidentally copy an unusable local link. The API requires MongoDB and will not start with a missing environment file or database connection.

## Security and behavior

- Passwords use bcrypt with a work factor of 12.
- Authentication uses opaque random tokens in HttpOnly cookies. Only SHA-256 token hashes are stored in MongoDB. Sessions expire after 14 days by default; configure `SESSION_DAYS` from 1 to 30.
- The user document reserves a session slot with a single conditional MongoDB update, so simultaneous login attempts cannot exceed three active sessions. Expired rows are pruned on the next login. The user can review and revoke devices or end all sessions in Settings.
- Production cookies use `Secure` and `SameSite=None` for separately hosted frontend/API origins. Set `FRONTEND_ORIGIN` to the exact frontend origin(s), comma-separated when required, and enable HTTPS on both hosts. CORS and mutation-origin checks use that allowlist.
- Registration and login have rate limits, request bodies are capped, and API input is validated. Group APIs always scope reads and writes to the authenticated owner.
- Share links are bearer links: anyone who receives one can import an independent copy until the owner revokes it or its optional expiry passes. Link tokens are random and only their hashes are stored.
- Activity entries have no ordinary update/delete API. They are scoped to the user's own group copy.

## Deployment

### MongoDB Atlas

1. Create an Atlas cluster and database user.
2. Add the backend host's outbound network access as required by your hosting setup.
3. Copy the Atlas connection string and set its username and database name in `MONGODB_URI`. To avoid URI escaping mistakes, omit the password from the URI and place the raw password in `MONGODB_PASSWORD`. Keep both values in backend environment settings; never commit secrets.

### Backend (Render or another Node host)

1. Create a Node web service from this repository with `backend` as the service root.
2. Build command: `npm install`; start command: `npm start`.
3. Add `MONGODB_URI`, `SESSION_SECRET`, `FRONTEND_ORIGIN`, and `NODE_ENV=production`. Set `PORT` only if the host requires it. `SESSION_SECRET` must be a fresh random secret and must never be exposed to the browser.
4. Deploy and note the HTTPS API origin.

### Frontend (Vercel)

1. Import this repository into Vercel and select `frontend` as the project root.
2. Set `NEXT_PUBLIC_API_URL` to the backend HTTPS origin (without a trailing slash) and `NEXT_PUBLIC_APP_URL` to the frontend HTTPS origin.
3. Deploy. Add the resulting HTTPS frontend origin to the backend's `FRONTEND_ORIGIN` value, then redeploy the backend.

For preview deployments, add only the intended preview origin(s) to the backend allowlist. Because the cookie is a browser credential, use HTTPS and exact origins in production. Registration requires no pre-created account; users register before they log in.

# KrikBuzz Live
Real-time cricket match centre (simulated 5-over innings): React + Vite, Express, SQLite, WebSocket, JWT + bcrypt.

## Run (Node 22.13+)
    npm install && npm run build && npm start     # http://localhost:3000
    npm test
Set variables from `.env.example` in your shell (or `node --env-file=.env backend/server.js`). Without an API key, commentary and Ask the Match use a rule-based fallback.

## Architecture
```mermaid
flowchart LR
 UI[React] -- REST + JWT --> API[Express]
 API -- WebSocket --> UI
 Sim[3 s simulator] --> API
 API --> DB[(SQLite)]
 API -. non-blocking .-> AI[AI API or fallback]
```

## API
| Method and path | Access | Body or query |
|---|---|---|
| GET /api/health, /api/match, /api/leaderboard | public | |
| GET /api/balls | public | ?after=seq |
| POST /api/signup, /api/login | public | name, email, password |
| POST /api/predictions | user | total (locks after over 1) |
| GET, POST /api/chat | user | message (422 abusive, 429 too fast) |
| POST /api/ask | user | question |
| POST /api/admin/ball, /api/admin/reset | admin | outcome |
| WS /ws | public | ?after=seq replays missed balls |

Prediction score: max(0, 100 - 5 × |predicted - actual|).

## Deploy
Use the Dockerfile on a host that supports WebSockets. Mount a persistent disk at /data, or data is lost on redeploy. Set JWT_SECRET and admin variables; run one instance.

## Test report
`npm test`: one end-to-end test passes, covering health, signup/login, access control, chat 422/429, scoring and overs, WebSocket replay, prediction lock and score, leaderboard, fallback Ask, admin reset. A browser run also covered signup, prediction, chat, moderation, Ask and admin login (screenshots folder). Not tested: live AI API, production deployment.

## Demo video script
1. Show live score updating. 2. Sign up, predict before over 1 ends. 3. Chat, then send an abusive word. 4. Ask the Match. 5. Turn network off and on to show replay. 6. Log in as admin, bowl and reset. 7. Show leaderboard.

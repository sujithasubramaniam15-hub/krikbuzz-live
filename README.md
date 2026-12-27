# KrikBuzz Live
Real-time cricket match centre: React, Express, SQLite, WebSocket.

- Live: https://krikbuzz-live-pmje.onrender.com (first load can take a minute)
- [Architecture](ARCHITECTURE.md)
- [API docs](krikbuzz-live/README.md)
- [.env.example](krikbuzz-live/.env.example)

## Setup (Node 22.13+)
    cd krikbuzz-live
    npm install
    npm run build
    npm start

## Test login (demo only)
Admin: admin@krikbuzz.demo / KrikDemo#4827
Fan: use Sign up

## Feature status
Working: login, live score, predictions, leaderboard, chat moderation, admin, replay.
Fallback only: AI commentary and Ask the Match (no AI key).
Limitation: data resets when the free server restarts or sleeps.

## AI usage log
Claude (Anthropic) wrote the code, tests and documentation from my requirements.
I uploaded it to GitHub and deployed it on Render.

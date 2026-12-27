# Architecture

React frontend -> REST API (JWT) -> Node/Express -> SQLite
Node/Express -> WebSocket -> live updates to React
Simulator bowls one ball every 3 seconds
AI API (optional) with rule-based fallback

## Data model
users, matches, balls, predictions, chat
users have many predictions and chat messages
matches have many balls and predictions

## Trade-offs
SQLite is simple, but data is lost when the free server sleeps or restarts.
Single server instance. Without an AI key, answers are rule-based.

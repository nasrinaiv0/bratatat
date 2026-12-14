# Online Duel

A single Node process serves the hosted game and matches two browsers on `/duel` over WebSocket. Deploy behind HTTPS with WebSocket upgrades enabled. Keep the queue on one process. The standalone file and Tidebreak are solo experiences.

## Match rules

1. Version 2 clients request a signed session from `/api/transport` and send it with their locally stored rating to the queue. Every half second the server pairs the longest waiting player with the closest available rating. An older cached client must reload before joining.
2. Both players receive the same random flight seed, a 3.5-second countdown and 45 seconds of gameplay. The server starts a monotonic match clock and maintains a separate set of 60 targets for each player.
3. Browsers send timed input coordinates, viewport dimensions and camera offsets, including misses. Only game actions travel over the wire. The server checks bounds, clock, cooldown, capacity and recharge, reconstructs the projected active targets using the shared functions in `duel.js`, then resolves the nearest eligible target once. Each is worth 100 points. It never accepts a client score or a target number as proof of a hit.
4. The local HUD predicts points. Each acknowledgement includes the input timestamp and current server score. The HUD retires the acknowledged predictions and keeps any newer ones. Opponents see the updated total only when it changes. WebSocket provides ordered, reliable delivery.
5. The server permits 20 ms of positive clock drift and up to 800 ms of delivery delay. It waits 800 ms after the round to settle trailing inputs within the original 45-second window. Server totals decide the result. A disconnect before settlement cancels both results. A heartbeat also removes stale connections.

This is a casual, in-memory duel. The server validates game inputs against a bounded screen projection. Viewport and camera movement originate on each client. It does not independently simulate each player's movement history. Local animations are predicted and only scores are reconciled. The time window accommodates moderate latency without estimating individual network round trips. Ratings, XP and currency still live in local browser storage. There are no authenticated accounts, durable match records, ranked service, character replication or shared-world physics.

## Reproduce

Use `node tests/duel-rules.mjs` for deterministic projection, scoring, cooldown, capacity, delayed deliveries and end-of-match checks.

After `npm run build` and `npm start`, run `python tests/duel.py` and then `python tests/duel-network.py` against an otherwise empty queue. Both need Chromium and Python Playwright. The second requires Playwright 1.48+ and honors `PORT` when testing a separate local server.

During the 2026-12-14 local checks, the original two-browser duel ended 400 to 0 and the ratings changed from 1000 to 1020 and 980. The adverse network check scheduled 40–155 ms delays on outgoing messages, 70 ms incoming, and omitted the second of four inputs before transmission. The observed opponent totals were 100, 100, 200 and 300. The predicting client converged to 300. Leaving before settlement kept both ratings at 1000. These are local application-level experiments. No operating-system packet loss or real mobile WAN conditions were measured.

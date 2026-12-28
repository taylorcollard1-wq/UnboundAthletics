# Unbound Athletics

React + Vite prototype for Unbound Athletics.

## Product direction

Built around capability, not appearance. Professional and athletic with a restrained early-2000s alternative-rock influence: dark surfaces, industrial typography, muted neutrals, and a sharp acid accent. Avoid cheesy fitness slogans and body-shaming transformation language.

## Current prototype

- Responsive brand landing page
- The approach, training, and resources sections
- Member login and join entry points (placeholder dialogs only)
- No production authentication, database, billing, or private member data is connected yet

## Run locally

```bash
npm install
npm run dev
```

## Planned platform capabilities

- Account-required free membership and resource access
- Multiple paid subscription tiers
- Two trainers with shared visibility of free-tier prospects
- Prospect contact status, trainer attribution, timestamps, and contact history
- Individual weekly workout plans with exercise-level completion and notes
- Progress tracking: weight, measurements, body-fat percentage, photos, performance, goals, and DEXA uploads
- Recipe videos with written recipes

## Security status

Authentication is not functional in this visual prototype. Before storing member information, integrate a managed authentication provider, enforce server-side authorization and row-level access policies, and keep privileged secrets on the server only. Never store plaintext passwords or put privileged secrets in browser code.

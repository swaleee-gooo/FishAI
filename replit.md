# BitePilot AI

Application mobile de copilote IA pour la pêche aux carnassiers (brochet, perche, sandre) en France.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/mobile run dev` — run the Expo app (port 18115)
- `pnpm run typecheck` — full typecheck across all packages

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + OpenAI (gpt-4o-mini)
- Mobile: Expo 54 + Expo Router (React Native)
- Storage: AsyncStorage (local, no backend DB in MVP)
- Weather: Open-Meteo free API (no key needed, client-side)
- Geocoding: Open-Meteo geocoding API

## Where things live

- `artifacts/mobile/` — Expo React Native app
  - `app/` — Expo Router screens
  - `app/(tabs)/` — 5 main tabs (Accueil, Planifier, Coach, Journal, Profil)
  - `app/onboarding.tsx` — 7-step onboarding wizard
  - `app/catch-modal.tsx` — Log a catch (modal)
  - `app/no-catch-modal.tsx` — Log a no-catch session (modal)
  - `context/ProfileContext.tsx` — User profile (AsyncStorage)
  - `context/JournalContext.tsx` — Catch journal (AsyncStorage)
  - `services/weather.ts` — Open-Meteo weather + geocoding
  - `services/scoring.ts` — Bite score algorithm (deterministic)
  - `services/solunar.ts` — Solunar/moon influence
  - `constants/colors.ts` — Dark navy/teal theme (light + dark)
  - `constants/species.ts` — Species rules (brochet, perche, sandre, truite)
  - `constants/gear.ts` — Gear/lures/modes
- `artifacts/api-server/` — Express 5 API
  - `src/routes/coach.ts` — POST /api/coach (AI chat) + POST /api/coach/trip-plan
- Required env: `OPENAI_API_KEY`

## Architecture decisions

- **No backend DB for MVP**: All data persists via AsyncStorage on-device. The server is stateless.
- **Contract-first**: API spec in `lib/api-spec`, generated hooks via Orval (not used for coach route — direct fetch instead).
- **Weather client-side**: Open-Meteo is fetched directly from the mobile client (no proxy needed, CORS allowed).
- **Bite score is deterministic**: No ML — pure weighted algorithm (weather 28%, species/season 18%, time window 16%, water conditions 14%, solunar 10%, history 10%, safety 4%).
- **French language only**: All UI copy in French, no emojis anywhere.

## Product

- **Accueil**: Daily bite score (0-100) with best time windows, tactical recommendation, weather strip, positive/negative factors, quick log buttons.
- **Planifier**: AI-generated trip plans (3 plans) based on date, duration, species, mode, weather, and user profile.
- **Coach IA**: Chat with GPT-4o-mini pre-prompted as French fishing expert. Context-aware (profile + weather injected as system message).
- **Journal**: Log catches (species, size, lure, color, technique) and no-catch sessions. Local AsyncStorage persistence.
- **Profil**: Edit location (geocoded via Open-Meteo), species, level, gear, modes, privacy settings. Subscription teaser (Pro plan not yet active).

## User preferences

- No emojis anywhere in the app UI
- French language throughout
- Dark fishing theme: background #0D1B2A, primary #2DD4BF (teal), accent #F59E0B (amber)
- ID generation: `Date.now().toString() + Math.random().toString(36).substr(2, 9)` (no uuid package)

## Gotchas

- `EXPO_PUBLIC_DOMAIN` is injected at build time by the Expo dev script; the coach/planner screens use it to call the API server.
- `userInterfaceStyle: "dark"` in app.json applies to iOS/Android only; web preview follows browser system preference.
- Always restart `api-server` workflow after `openai` package changes.
- `pnpm --filter @workspace/api-server add <pkg>` to add server dependencies.
- The coach route is at `/api/coach` (chat) and `/api/coach/trip-plan` (AI planner).

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

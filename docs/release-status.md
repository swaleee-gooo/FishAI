# Release Status

Last updated: 2026-06-02.

This file tracks what has been completed from the release checklist and what still needs real account access, secrets, or manual device/store validation.

## Completed in the repository

- Git branch pushed: `origin/codex/fish-map-engine`.
- Manual PR URL: `https://github.com/swaleee-gooo/FishAI/pull/new/codex/fish-map-engine`.
- Production readiness gate exists: `pnpm run production:check`.
- Strict env gate exists: `pnpm run production:check:env`.
- Root `pnpm lint`, `pnpm test`, `pnpm run typecheck`, and `pnpm run build` are wired.
- CI exists at `.github/workflows/ci.yml`.
- `.env.example`, API `.env.example`, and mobile `.env.example` contain the production keys that must be configured outside Git.
- Mobile production config uses:
  - scheme `bitepilot`
  - iOS bundle id `com.idrisscarta.bitepilotai`
  - Android package `com.idrisscarta.bitepilotai`
  - callback `bitepilot://auth-callback`
  - production offline auth disabled
- Capture photo storage is implemented and falls back cleanly when offline or unauthenticated.

## Completed in Supabase

Supabase project used by the local linked config:

```text
Project ref: sltzuchroudfablmxnvo
Project name: Skin AI
Project URL: https://sltzuchroudfablmxnvo.supabase.co
```

The project already contained Fish AI migrations, so the missing Fish AI release migrations were applied there:

```text
20260602142842 p2_supabase_auth_hardening
20260602142901 capture_photo_storage
```

Edge Functions deployed:

```text
fish-ai-conditions
delete-account
```

The Supabase function dashboard is:

```text
https://supabase.com/dashboard/project/sltzuchroudfablmxnvo/functions
```

Still verify in the dashboard that Auth redirect URLs and provider settings are correct. Secret listing through the CLI was not available because the local shell did not expose `SUPABASE_ACCESS_TOKEN`.

## Completed in EAS

Expo account:

```text
idrisscarta
```

EAS project:

```text
@idrisscarta/bitepilot-ai
b67de485-d1bf-4577-9026-faa2ef77d5e6
```

Production EAS env currently contains:

```text
EXPO_PUBLIC_ALLOW_OFFLINE_AUTH=0
EXPO_PUBLIC_APP_ENV=production
EXPO_PUBLIC_AUTH_CALLBACK_URL=bitepilot://auth-callback
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<configured>
EXPO_PUBLIC_SUPABASE_URL=https://sltzuchroudfablmxnvo.supabase.co
```

Missing EAS production env:

```text
EXPO_PUBLIC_API_BASE_URL=https://your-api-domain.example.com/api
```

Do not set this until the API server is actually deployed to a stable HTTPS domain.

## Still required outside the repository

1. Deploy the API server to a public HTTPS host.
2. Configure API host secrets:

```text
NODE_ENV=production
PORT=8080
OPENAI_API_KEY=sk-...
PUBLIC_API_BASE_URL=https://your-api-domain.example.com
DATABASE_URL=postgresql://...
AUTH_STATE_SECRET=<32+ random characters>
```

3. Add the matching EAS variable:

```text
EXPO_PUBLIC_API_BASE_URL=https://your-api-domain.example.com/api
```

4. Configure Supabase Auth:

```text
Redirect URL: bitepilot://auth-callback
Provider callback: https://sltzuchroudfablmxnvo.supabase.co/auth/v1/callback
```

5. Configure Google OAuth clients:

```text
Web client for Supabase callback
iOS client for com.idrisscarta.bitepilotai
Android client for com.idrisscarta.bitepilotai plus release SHA-1/SHA-256
```

6. Configure Apple Sign-In:

```text
App ID / bundle: com.idrisscarta.bitepilotai
Services ID if required by Supabase
Team ID
Key ID
Private key
```

7. Build and submit:

```powershell
pnpm dlx eas-cli@latest build --platform android --profile production
pnpm dlx eas-cli@latest build --platform ios --profile production
pnpm dlx eas-cli@latest submit --platform android --profile production
pnpm dlx eas-cli@latest submit --platform ios --profile production
```

8. Complete manual QA on real devices before public release.

## Final local commands

Run these after all real production env values are loaded:

```powershell
pnpm run production:check:env
pnpm run typecheck
pnpm lint
pnpm test
pnpm run build
```

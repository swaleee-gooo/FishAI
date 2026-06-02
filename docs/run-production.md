# Run Production

Production uses Supabase directly for auth and user data, plus the API server for AI routes.

## 1. Supabase

Apply migrations and deploy functions from the workspace root:

```powershell
supabase db push
supabase functions deploy fish-ai-conditions
supabase functions deploy delete-account
```

Configure Supabase secrets:

```powershell
supabase secrets set SUPABASE_URL="https://your-project.supabase.co"
supabase secrets set SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
```

In Supabase Auth, configure:

- Site URL and redirect URL for `bitepilot://auth-callback`.
- Google provider credentials and callback `https://your-project.supabase.co/auth/v1/callback`.
- Apple provider credentials and callback `https://your-project.supabase.co/auth/v1/callback`.
- Storage bucket `fish-ai-catch-photos` via migrations.

## 2. API Server

Set production variables on the host:

```powershell
$env:NODE_ENV="production"
$env:PORT="8080"
$env:OPENAI_API_KEY="sk-your-key"
$env:PUBLIC_API_BASE_URL="https://api.example.com"
$env:DATABASE_URL="postgresql://..."
$env:AUTH_STATE_SECRET="32-plus-random-bytes-if-custom-auth-is-enabled"
```

Build and start:

```powershell
pnpm --filter @workspace/api-server run build
pnpm --filter @workspace/api-server run start
```

Health check:

```text
https://your-api-domain.example.com/api/healthz
```

AI routes return `503` when `OPENAI_API_KEY` is missing.

## 3. Mobile

Set EAS variables for production:

```powershell
.\scripts\configure-eas-auth-env.ps1 `
  -SupabaseUrl "https://your-project.supabase.co" `
  -SupabasePublishableKey "sb_publishable_xxx" `
  -AuthCallbackUrl "bitepilot://auth-callback" `
  -ApiOrigin "https://api.example.com"
```

Ensure production disables offline auth:

```powershell
$env:EXPO_PUBLIC_ALLOW_OFFLINE_AUTH="0"
```

Build or update:

```powershell
pnpm --filter @workspace/mobile run eas:update:production
pnpm --filter @workspace/mobile run eas:testflight
```

For full P4 checks, see `docs/production-readiness.md` and run:

```powershell
pnpm run production:check
```

## 4. Workspace Checks

Before release:

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm lint
pnpm test
pnpm run build
```

`pnpm run build` builds the production API and mobile artifacts only. The mockup sandbox is checked separately with:

```powershell
pnpm run build:mockup
```

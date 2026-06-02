# Fish AI Auth Production Configuration

## Decision

Fish AI uses Supabase Auth directly from the mobile app.

The custom API is still used for AI, fish scan, planner, coach, and map endpoints, but not for authentication. Do not add or deploy custom `auth_users` / `auth_sessions` tables for Fish AI auth.

## Required mobile env

```text
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
EXPO_PUBLIC_AUTH_CALLBACK_URL=bitepilot://auth-callback
EXPO_PUBLIC_APP_ENV=production
EXPO_PUBLIC_ALLOW_OFFLINE_AUTH=0
EXPO_PUBLIC_API_BASE_URL=https://your-api-domain.example.com/api
```

`EXPO_PUBLIC_API_BASE_URL` remains required for API-backed AI/map features. Auth must continue to work without `/api/auth/*`.

## Supabase Auth redirects

Add this deep link to the Supabase Auth redirect allow list:

```text
bitepilot://auth-callback
```

Use the Supabase callback URL in Google and Apple provider consoles:

```text
https://your-project.supabase.co/auth/v1/callback
```

## Google Sign-In

Configure Google in Supabase Dashboard > Authentication > Providers > Google:

```text
Enabled: true
Client ID: <Google OAuth web client id>
Client Secret: <Google OAuth web client secret>
Authorized redirect URI in Google Cloud:
https://your-project.supabase.co/auth/v1/callback
```

The app starts Google auth through:

```text
https://your-project.supabase.co/auth/v1/authorize?provider=google&redirect_to=bitepilot://auth-callback
```

## Apple Sign-In

Configure Apple in Supabase Dashboard > Authentication > Providers > Apple:

```text
Enabled: true
Services ID: <Apple Sign in with Apple service id>
Team ID: <Apple team id>
Key ID: <Apple key id>
Private key: <.p8 key contents>
Return URL in Apple Developer:
https://your-project.supabase.co/auth/v1/callback
```

The app starts Apple auth through Supabase, then returns to `bitepilot://auth-callback`.

## Password Reset

The app sends reset emails through Supabase Auth and uses:

```text
bitepilot://auth-callback
```

When Supabase returns a `type=recovery` session, the app routes to `/reset-password` and updates the password with the Supabase user endpoint.

## Account Deletion

Account deletion requires the Supabase Edge Function:

```text
supabase/functions/delete-account
```

Deploy it with `SUPABASE_SERVICE_ROLE_KEY` available only in Supabase function secrets. The mobile app calls:

```text
https://your-project.supabase.co/functions/v1/delete-account
```

The function verifies the caller's user JWT, deletes that user through the Supabase Auth admin API, then the database cascades rows linked to `auth.users`.

## Database Tables

Fish AI user data is isolated in:

```text
public.fish_ai_profiles
public.fish_ai_user_settings
public.fish_ai_catches
public.fish_ai_collection
public.fish_ai_no_catches
public.fish_ai_trip_plans
public.fish_ai_spot_favorites
public.fish_ai_push_tokens
public.fish_ai_subscriptions
```

All user-owned tables reference `auth.users(id)` and have RLS enabled. Authenticated users can only read/write their own rows. `public.fish_ai_species_catalog` is public read-only for `anon` and `authenticated`, and writable only through `service_role`.

## Configure EAS Mobile Env

From the repo root:

```powershell
.\scripts\configure-eas-auth-env.ps1 `
  -SupabaseUrl "https://your-project.supabase.co" `
  -SupabasePublishableKey "sb_publishable_..." `
  -ApiOrigin "https://your-api-domain.example.com" `
  -Environment production
```

Then publish:

```powershell
cd artifacts/mobile
pnpm dlx eas-cli@latest update --channel production --message "Configure production Supabase auth"
```

# Production Readiness

This is the P4 checklist for BitePilot AI. Do not commit real secrets.

## Secrets and Environment

API host:

```powershell
$env:NODE_ENV="production"
$env:PORT="8080"
$env:OPENAI_API_KEY="sk-..."
$env:PUBLIC_API_BASE_URL="https://api.example.com"
$env:DATABASE_URL="postgresql://..."
$env:AUTH_STATE_SECRET="<32+ random bytes if custom API auth is ever re-enabled>"
```

Mobile EAS:

```powershell
.\scripts\configure-eas-auth-env.ps1 `
  -ApiOrigin "https://api.example.com" `
  -SupabaseUrl "https://your-project.supabase.co" `
  -SupabasePublishableKey "sb_publishable_xxx" `
  -AuthCallbackUrl "bitepilot://auth-callback" `
  -Environment production,preview
```

Supabase client key:

- Prefer `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` is supported only as a legacy fallback.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in Expo or browser code.

Run a strict local env check only in a shell where real production values are loaded:

```powershell
pnpm run production:check:env
```

See `docs/release-status.md` for the current done/remaining release state.

## Supabase Auth

Dashboard values:

- Project URL: `https://your-project.supabase.co`.
- Mobile redirect URL: `bitepilot://auth-callback`.
- Provider callback URL for Google/Apple consoles: `https://your-project.supabase.co/auth/v1/callback`.

Supabase currently allows mobile deep link URIs in Auth redirect URLs. Keep production redirect URLs exact; reserve wildcards for local or preview environments.

Google credentials to prepare:

- iOS OAuth client for bundle `com.idrisscarta.bitepilotai`.
- Android OAuth client for package `com.idrisscarta.bitepilotai` and the release SHA fingerprints from EAS credentials.
- Web OAuth client for Supabase provider callback.

Apple credentials to prepare:

- App ID / bundle ID: `com.idrisscarta.bitepilotai`.
- Services ID if using web OAuth handoff through Supabase.
- Team ID, Key ID, and private key configured in the Apple provider.

## EAS

Configured production identifiers:

- iOS bundle identifier: `com.idrisscarta.bitepilotai`.
- Android package: `com.idrisscarta.bitepilotai`.
- Android production build type: `app-bundle`.
- iOS production builds target physical devices, not simulator.

Build commands:

```powershell
pnpm dlx eas-cli@latest credentials --platform android
pnpm dlx eas-cli@latest credentials --platform ios
pnpm dlx eas-cli@latest build --platform android --profile production
pnpm dlx eas-cli@latest build --platform ios --profile production
```

Submit Android to the internal track first, then promote in Play Console:

```powershell
pnpm dlx eas-cli@latest submit --platform android --profile production
pnpm dlx eas-cli@latest submit --platform ios --profile production
```

## Deep Links

App scheme is `bitepilot`; auth callback is `bitepilot://auth-callback`.

Device checks:

```powershell
pnpm --filter @workspace/mobile exec uri-scheme open "bitepilot://auth-callback#access_token=test&refresh_token=test&expires_in=3600" --ios
pnpm --filter @workspace/mobile exec uri-scheme open "bitepilot://auth-callback#access_token=test&refresh_token=test&expires_in=3600" --android
```

## Permissions

Configured permissions:

- Location: iOS `NSLocationWhenInUseUsageDescription`, Android fine/coarse location.
- Camera: iOS camera string, Android `CAMERA`, Expo Camera plugin.
- Gallery: iOS photo library strings, Android `READ_MEDIA_IMAGES` and legacy `READ_EXTERNAL_STORAGE`, Expo Image Picker plugin.

Manual checks:

- Deny location: app should use manual/default location and show clear fallback copy.
- Deny camera: scan screen should show the camera permission state and a close action.
- Deny gallery: import should route to the gallery permission help screen.

## Capture Image Storage

Production capture photos use the private Supabase Storage bucket `fish-ai-catch-photos`.

Path format:

```text
<auth.uid()>/<year>/<month>/<uuid>.<ext>
```

RLS policies restrict select/insert/update/delete to the authenticated owner folder. If upload fails because the user is offline or unauthenticated, the app keeps the local photo URI and still saves the capture locally. Remote sync does not write local `file://` or `content://` URIs into `photo_path`.

Apply migrations:

```powershell
supabase db push
```

## Offline and No Geolocation

Offline behavior:

- Supabase auth is required in production; offline auth is disabled through `EXPO_PUBLIC_ALLOW_OFFLINE_AUTH=0`.
- Journal, collection, cached map data, and saved trip plans persist locally through AsyncStorage.
- AI, Supabase sync, remote species catalog, and map refreshes degrade to local/manual states when network calls fail.

No geolocation behavior:

- Home, weather, planner, and map fall back to manual/default coordinates.
- Score confidence records missing location as a lower-confidence factor.
- Location permission denial should not block onboarding completion or manual search.

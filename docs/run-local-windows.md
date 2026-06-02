# Run Local on Windows

Use PowerShell from the workspace root.

```powershell
cd "C:\Users\idris\OneDrive\Documents\Fish AI V2\Concurrent-Diff"
pnpm install
```

Set the required runtime variables in the terminals that run the apps:

```powershell
$env:PORT="8080"
$env:OPENAI_API_KEY="sk-your-key"
$env:EXPO_PUBLIC_API_BASE_URL="http://127.0.0.1:8080/api"
$env:EXPO_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
$env:EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY="sb_publishable_xxx"
$env:EXPO_PUBLIC_AUTH_CALLBACK_URL="bitepilot://auth-callback"
$env:EXPO_PUBLIC_ALLOW_OFFLINE_AUTH="0"
```

Run quality checks:

```powershell
pnpm run typecheck
pnpm lint
pnpm test
pnpm run build
```

Run the API in one terminal:

```powershell
pnpm --filter @workspace/api-server run dev
```

Run the mobile app in another terminal:

```powershell
pnpm --filter @workspace/mobile run dev
```

Notes:

- `EXPO_PUBLIC_API_BASE_URL` must point to the API `/api` base URL. The mobile app should not call `https://localhost/api`.
- `EXPO_PUBLIC_ALLOW_OFFLINE_AUTH=1` is only acceptable for local emergency testing without Supabase credentials. Keep it `0` for preview and production.
- The dev and build scripts are Node scripts, so they work from PowerShell without Bash-only syntax.
- Replit variables are optional compatibility inputs. Local Windows builds fall back to localhost when they are absent.

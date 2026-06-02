param(
  [string] $ApiOrigin,

  [string] $SupabaseUrl,

  [string] $SupabasePublishableKey,

  [string] $AuthCallbackUrl = "bitepilot://auth-callback",

  [string[]] $Environment = @("production")
)

$ErrorActionPreference = "Stop"

$origin = $null
if ($ApiOrigin) {
  $origin = $ApiOrigin.Trim().TrimEnd("/")
  if ($origin.EndsWith("/api")) {
    $origin = $origin.Substring(0, $origin.Length - 4).TrimEnd("/")
  }

  if (-not ($origin.StartsWith("https://") -or $origin.StartsWith("http://"))) {
    throw "ApiOrigin must include https:// or http://"
  }
}

$supabaseOrigin = $null
if ($SupabaseUrl) {
  $supabaseOrigin = $SupabaseUrl.Trim().TrimEnd("/")
  if (-not $supabaseOrigin.StartsWith("https://")) {
    throw "SupabaseUrl must start with https://"
  }
}

if (-not $supabaseOrigin -or -not $SupabasePublishableKey) {
  throw "Provide SupabaseUrl and SupabasePublishableKey. Auth is Supabase direct; ApiOrigin is optional for AI/map API calls."
}

$apiBaseUrl = if ($origin) { "$origin/api" } else { $null }
$mobileDir = Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\artifacts\mobile")

foreach ($envName in $Environment) {
  Push-Location $mobileDir.Path
  try {
    if ($apiBaseUrl) {
      pnpm dlx eas-cli@latest env:create $envName --name EXPO_PUBLIC_API_BASE_URL --value $apiBaseUrl --visibility plaintext --force --non-interactive
    }
    if ($supabaseOrigin) {
      pnpm dlx eas-cli@latest env:create $envName --name EXPO_PUBLIC_SUPABASE_URL --value $supabaseOrigin --visibility plaintext --force --non-interactive
      pnpm dlx eas-cli@latest env:create $envName --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value $SupabasePublishableKey --visibility plaintext --force --non-interactive
      pnpm dlx eas-cli@latest env:create $envName --name EXPO_PUBLIC_AUTH_CALLBACK_URL --value $AuthCallbackUrl --visibility plaintext --force --non-interactive
    }
    pnpm dlx eas-cli@latest env:create $envName --name EXPO_PUBLIC_APP_ENV --value $envName --visibility plaintext --force --non-interactive
    pnpm dlx eas-cli@latest env:create $envName --name EXPO_PUBLIC_ALLOW_OFFLINE_AUTH --value "0" --visibility plaintext --force --non-interactive
  } finally {
    Pop-Location
  }
}

Write-Host ""
Write-Host "Mobile EAS configured:"
if ($apiBaseUrl) {
  Write-Host "  EXPO_PUBLIC_API_BASE_URL=$apiBaseUrl"
}
if ($supabaseOrigin) {
  Write-Host "  EXPO_PUBLIC_SUPABASE_URL=$supabaseOrigin"
  Write-Host "  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<configured>"
  Write-Host "  EXPO_PUBLIC_AUTH_CALLBACK_URL=$AuthCallbackUrl"
}
Write-Host "  EXPO_PUBLIC_ALLOW_OFFLINE_AUTH=0"
Write-Host "  EXPO_PUBLIC_APP_ENV=<environment name>"
Write-Host ""
if ($origin) {
  Write-Host "Set this on the API server for AI/map endpoints:"
  Write-Host "  PUBLIC_API_BASE_URL=$origin"
}
if ($supabaseOrigin) {
  Write-Host "Supabase provider callback URL:"
  Write-Host "  $supabaseOrigin/auth/v1/callback"
  Write-Host "Supabase mobile redirect URL:"
  Write-Host "  $AuthCallbackUrl"
}

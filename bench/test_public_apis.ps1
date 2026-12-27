param(
    [string]$CoagulaExe = ".\coagula.exe",
    [string]$Collection = "collections/public_apis.coag.toml",
    [switch]$IncludeAuth
)

$ErrorActionPreference = "Continue"

if (-not (Test-Path $CoagulaExe)) {
    Write-Error "Binary not found at $CoagulaExe. Build first with: blood build coagula.main --release -o coagula.exe"
    exit 1
}

# All 32 unauthenticated / DEMO_KEY public APIs (GitLab first, before GitHub)
$unauthRequests = @(
    "gitlab_project_rest",
    "gitlab_public_projects",
    "gitlab_project_graphql",
    "github_blood_repo",
    "github_blood_latest_release",
    "cloudflare_status",
    "vercel_status",
    "salesforce_status_products",
    "salesforce_instances_status",
    "msgraph_openid_config",
    "slack_api_test",
    "slack_status",
    "meraki_status",
    "amplitude_status",
    "pingone_status",
    "lob_status",
    "nasa_neo_browse",
    "random_useless_fact",
    "sunrise_sunset",
    "iss_location_now",
    "datamuse_words",
    "rubygems_rails",
    "deck_of_cards_shuffle",
    "wikipedia_rest_summary",
    "zippopotam_us_90210",
    "picsum_list",
    "commoncrawl_indexes",
    "dailymotion_videos",
    "usda_food_search",
    "datagov_college_scorecard",
    "steam_tf2_news",
    "cloudconvert_operations"
)

$requests = @($unauthRequests)
if ($IncludeAuth) {
    $authByEnv = @(
        @{ Name = "github_graphql_viewer"; Env = @("GITHUB_TOKEN") },
        @{ Name = "cloudflare_verify_token"; Env = @("CLOUDFLARE_API_TOKEN") },
        @{ Name = "vercel_user"; Env = @("VERCEL_TOKEN") },
        @{ Name = "slack_auth_test"; Env = @("SLACK_TOKEN") },
        @{ Name = "stripe_balance"; Env = @("STRIPE_API_KEY") }
    )
    foreach ($entry in $authByEnv) {
        $allSet = $true
        foreach ($v in $entry.Env) {
            if ([string]::IsNullOrEmpty([Environment]::GetEnvironmentVariable($v))) { $allSet = $false; break }
        }
        if ($allSet) { $requests += $entry.Name }
    }
}

$passed = 0
$failed = 0
$failures = @()

Write-Host "========================================================================" -ForegroundColor DarkGray
Write-Host "  COAGULA LIVE PUBLIC API TEST SUITE ($($requests.Count) unauthenticated endpoints)" -ForegroundColor Red
Write-Host "========================================================================" -ForegroundColor DarkGray

foreach ($name in $requests) {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $out = & $CoagulaExe run $Collection $name --env public --shape --max-bytes 240 --no-color --fail 2>&1
    $rc = $LASTEXITCODE
    $sw.Stop()
    $body = ($out | Where-Object { $_ -notmatch '^coagula:' }) -join " "
    $ms = [math]::Round($sw.Elapsed.TotalMilliseconds, 0)
    if ($rc -eq 0 -and $body.Trim().Length -gt 0) {
        $passed++
        Write-Host ("  [PASS] {0,-30} {1,5} ms" -f $name, $ms) -ForegroundColor Green
    } else {
        $failed++
        $errLine = ($out | Select-Object -First 2) -join " "
        $failures += "$name (exit=$rc): $errLine"
        Write-Host ("  [FAIL] {0,-30} {1,5} ms  exit={2}" -f $name, $ms, $rc) -ForegroundColor Red
    }
}

Write-Host "------------------------------------------------------------------------" -ForegroundColor DarkGray
Write-Host ("  Result: {0}/{1} passed, {2} failed" -f $passed, $requests.Count, $failed)
if ($failures.Count -gt 0) {
    Write-Host "  Failures:" -ForegroundColor Red
    foreach ($f in $failures) {
        Write-Host "    - $f" -ForegroundColor Red
    }
    exit 1
}
exit 0

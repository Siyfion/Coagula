param(
    [string]$CoagulaExe = ".\coagula.exe"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $CoagulaExe)) {
    Write-Error "Binary not found at $CoagulaExe. Build first with: blood build coagula.main -o coagula.exe"
    exit 1
}

$exeInfo = Get-Item $CoagulaExe
$sizeMiB = [math]::Round($exeInfo.Length / 1MB, 2)

Write-Host "========================================================================" -ForegroundColor DarkGray
Write-Host "  COAGULA BENCHMARK SUITE (Blood Native Release Binary)" -ForegroundColor Red
Write-Host "========================================================================" -ForegroundColor DarkGray
Write-Host ("  binary size      : {0:N2} MiB ({1:N0} bytes)" -f $sizeMiB, $exeInfo.Length)

# 1. Cold-start / CLI invocation latency (10 runs)
$starts = @()
for ($i = 0; $i -lt 10; $i++) {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $null = & $CoagulaExe --version
    $sw.Stop()
    $starts += $sw.Elapsed.TotalMilliseconds
}
$sortedStarts = $starts | Sort-Object
$medStart = [math]::Round($sortedStarts[5], 2)
$minStart = [math]::Round($sortedStarts[0], 2)
Write-Host ("  cli startup      : {0:N2} ms median ({1:N2} ms min, 10 runs)" -f $medStart, $minStart)

# 2. Generate a real 20 MiB JSON payload and benchmark zero-DOM `coagula shape`
$bigJson = Join-Path $env:TEMP "coagula_bench_20mb.json"
Write-Host "  generating 20 MiB JSON payload..." -ForegroundColor DarkGray
$sb = New-Object System.Text.StringBuilder (22 * 1024 * 1024)
[void]$sb.Append('{"meta":{"service":"coagula","region":"us-east-1","version":23},"records":[')
$row = '{"id":100001,"email":"engineer@coagula.dev","role":"systems","active":true,"latency_ms":1.42,"tags":["blood","native","zero-gc","mcp"]}'
$count = 150000
for ($i = 0; $i -lt $count; $i++) {
    if ($i -gt 0) { [void]$sb.Append(',') }
    [void]$sb.Append($row)
}
[void]$sb.Append(']}')
[System.IO.File]::WriteAllText($bigJson, $sb.ToString(), [System.Text.UTF8Encoding]::new($false))
$jsonBytes = (Get-Item $bigJson).Length
$jsonMiB = [math]::Round($jsonBytes / 1MB, 2)

$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$swShape = [System.Diagnostics.Stopwatch]::StartNew()
$shapeOut = & $CoagulaExe shape $bigJson 2>&1
$swShape.Stop()
$ErrorActionPreference = $prevEap
$shapeMs = [math]::Round($swShape.Elapsed.TotalMilliseconds, 2)
$throughputMBs = [math]::Round(($jsonBytes / 1MB) / ($swShape.Elapsed.TotalSeconds), 1)
Write-Host ("  20 MiB JSON shape: {0:N2} ms wall ({1:N1} MiB/s) on {2:N2} MiB ({3:N0} records)" -f $shapeMs, $throughputMBs, $jsonMiB, $count) -ForegroundColor Red
Write-Host "  output preview:" -ForegroundColor DarkGray
$shapeOut | Select-Object -First 12 | ForEach-Object { Write-Host "    $_" }

Remove-Item $bigJson -Force -ErrorAction SilentlyContinue
Write-Host "========================================================================" -ForegroundColor DarkGray

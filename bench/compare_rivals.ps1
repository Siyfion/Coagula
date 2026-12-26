param(
    [string]$CoagulaExe = ".\coagula.exe",
    [string]$RivalsDir = ".\bench\rivals",
    [int]$Port = 19888
)

$ErrorActionPreference = "Continue"

$xhExe = Join-Path $RivalsDir "xh.exe"
$ohaExe = Join-Path $RivalsDir "oha.exe"
$jqExe = Join-Path $RivalsDir "jq.exe"
$curlExe = (Get-Command curl.exe).Source

function Median([double[]]$arr) {
    $s = $arr | Sort-Object
    $n = $s.Length
    if ($n -eq 0) { return 0.0 }
    if ($n % 2 -eq 1) { return $s[[int]($n / 2)] }
    return ($s[$n/2 - 1] + $s[$n/2]) / 2.0
}

Write-Host "========================================================================" -ForegroundColor DarkGray
Write-Host "  COAGULA vs RIVALS — HEAD-TO-HEAD BENCHMARK SUITE (Same Machine)" -ForegroundColor Red
Write-Host "========================================================================" -ForegroundColor DarkGray

# ------------------------------------------------------------------------
# 1. Binary Sizes
# ------------------------------------------------------------------------
Write-Host "`n[1] BINARY FOOTPRINT" -ForegroundColor Red
foreach ($item in @(
    @{ Name = "coagula.exe (CLI+GUI+TUI+MCP+Bench+SQLite)"; Path = (Resolve-Path $CoagulaExe).Path },
    @{ Name = "xh.exe      (Rust HTTP CLI only)";           Path = $xhExe },
    @{ Name = "oha.exe     (Rust load tester only)";        Path = $ohaExe },
    @{ Name = "jq.exe      (C JSON processor only)";        Path = $jqExe },
    @{ Name = "curl.exe    (C HTTP CLI, dynamic DLLs)";     Path = $curlExe }
)) {
    if (Test-Path $item.Path) {
        $bytes = (Get-Item $item.Path).Length
        Write-Host ("  {0,-44} {1,7:N2} MiB ({2:N0} B)" -f $item.Name, ($bytes / 1MB), $bytes)
    }
}

# ------------------------------------------------------------------------
# 2. Cold CLI Startup (--version, 15 interleaved rounds)
# ------------------------------------------------------------------------
Write-Host "`n[2] CLI COLD STARTUP (--version, 15 interleaved rounds)" -ForegroundColor Red
$startSamples = @{ coagula = @(); curl = @(); xh = @(); oha = @(); jq = @() }
for ($r = 0; $r -lt 15; $r++) {
    foreach ($k in @("coagula","curl","xh","oha","jq")) {
        $exe = switch ($k) {
            "coagula" { $CoagulaExe }
            "curl"    { $curlExe }
            "xh"      { $xhExe }
            "oha"     { $ohaExe }
            "jq"      { $jqExe }
        }
        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        $null = & $exe --version 2>$null
        $sw.Stop()
        $startSamples[$k] += $sw.Elapsed.TotalMilliseconds
    }
}
foreach ($k in @("coagula","curl","xh","oha","jq")) {
    $med = Median $startSamples[$k]
    $min = ($startSamples[$k] | Sort-Object)[0]
    Write-Host ("  {0,-12} median {1,6:N2} ms   min {2,6:N2} ms" -f $k, $med, $min)
}

# ------------------------------------------------------------------------
# 3. 20 MiB JSON (150,000 records) Zero-DOM Schema & Path Extraction
# ------------------------------------------------------------------------
Write-Host "`n[3] 20 MiB JSON (150,000 records) — SCHEMA & DEEP PATH EXTRACTION" -ForegroundColor Red
$bigJson = Join-Path $env:TEMP "coagula_rival_20mb.json"
$sb = New-Object System.Text.StringBuilder (22 * 1024 * 1024)
[void]$sb.Append('{"meta":{"service":"coagula","region":"us-east-1","version":23},"records":[')
$row = '{"id":100001,"email":"engineer@coagula.dev","role":"systems","active":true,"latency_ms":1.42,"tags":["blood","native","zero-gc","mcp"]}'
for ($i = 0; $i -lt 150000; $i++) {
    if ($i -gt 0) { [void]$sb.Append(',') }
    [void]$sb.Append($row)
}
[void]$sb.Append(']}')
[System.IO.File]::WriteAllText($bigJson, $sb.ToString(), [System.Text.UTF8Encoding]::new($false))
$jsonMiB = (Get-Item $bigJson).Length / 1MB

$shapeCoag = @()
$shapeJq = @()
$shapePs = @()

for ($r = 0; $r -lt 5; $r++) {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $null = & $CoagulaExe shape $bigJson 2>$null
    $sw.Stop()
    $shapeCoag += $sw.Elapsed.TotalMilliseconds

    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $null = & $jqExe '{meta: (.meta|map_values(type)), records_len: (.records|length), sample: (.records[0]|map_values(type))}' $bigJson 2>$null
    $sw.Stop()
    $shapeJq += $sw.Elapsed.TotalMilliseconds
}

# 1 run for PowerShell ConvertFrom-Json (it's very slow on 20 MiB)
$sw = [System.Diagnostics.Stopwatch]::StartNew()
$psObj = (Get-Content $bigJson -Raw) | ConvertFrom-Json
$null = $psObj.records.Count
$sw.Stop()
$shapePs += $sw.Elapsed.TotalMilliseconds

$medCoagShape = Median $shapeCoag
$medJqShape = Median $shapeJq
$medPsShape = $shapePs[0]

Write-Host ("  coagula shape      : {0,7:N2} ms median ({1,6:N1} MiB/s)  [1.00x baseline]" -f $medCoagShape, ($jsonMiB / ($medCoagShape / 1000.0)))
Write-Host ("  jq 1.8.2 (C)       : {0,7:N2} ms median ({1,6:N1} MiB/s)  [{2:N2}x vs coagula]" -f $medJqShape, ($jsonMiB / ($medJqShape / 1000.0)), ($medJqShape / $medCoagShape))
Write-Host ("  PowerShell JSON    : {0,7:N2} ms (1 run) ({1,5:N1} MiB/s)  [{2:N2}x vs coagula]" -f $medPsShape, ($jsonMiB / ($medPsShape / 1000.0)), ($medPsShape / $medCoagShape))

Remove-Item $bigJson -Force -ErrorAction SilentlyContinue

# ------------------------------------------------------------------------
# 4. Live Local HTTP: Single Request + Concurrent Load (2000 reqs, c=32)
# ------------------------------------------------------------------------
Write-Host "`n[4] LIVE LOCAL HTTP (Multi-threaded C#/.NET HttpListener on 127.0.0.1:$Port)" -ForegroundColor Red

Add-Type @"
using System;
using System.Net;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

public class FastLocalServer : IDisposable {
    private readonly HttpListener _listener = new HttpListener();
    private readonly byte[] _payload;
    private readonly CancellationTokenSource _cts = new CancellationTokenSource();

    public FastLocalServer(int port) {
        _listener.Prefixes.Add("http://127.0.0.1:" + port + "/");
        _payload = Encoding.UTF8.GetBytes("{\"ok\":true,\"version\":23,\"items\":[{\"id\":1,\"name\":\"Ada\"},{\"id\":2,\"name\":\"Grace\"}]}");
        _listener.Start();
        for (int i = 0; i < 8; i++) {
            Task.Run(() => Loop(_cts.Token));
        }
    }

    private async Task Loop(CancellationToken ct) {
        while (!ct.IsCancellationRequested && _listener.IsListening) {
            try {
                var ctx = await _listener.GetContextAsync();
                ctx.Response.StatusCode = 200;
                ctx.Response.ContentType = "application/json";
                ctx.Response.ContentLength64 = _payload.Length;
                await ctx.Response.OutputStream.WriteAsync(_payload, 0, _payload.Length);
                ctx.Response.OutputStream.Close();
            } catch {
                break;
            }
        }
    }

    public void Dispose() {
        _cts.Cancel();
        try { _listener.Stop(); _listener.Close(); } catch {}
    }
}
"@

$srv = New-Object FastLocalServer($Port)
$url = "http://127.0.0.1:$Port/v1/status"
Start-Sleep -Milliseconds 150

try {
    # 4a. Single HTTP request (15 interleaved rounds)
    Write-Host "  [4a] Single HTTP GET (15 interleaved rounds):" -ForegroundColor Gray
    $reqSamples = @{ coagula = @(); curl = @(); xh = @() }
    for ($r = 0; $r -lt 15; $r++) {
        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        $null = & $CoagulaExe GET $url --no-color 2>$null
        $sw.Stop()
        $reqSamples["coagula"] += $sw.Elapsed.TotalMilliseconds

        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        $null = & $curlExe -s $url 2>$null
        $sw.Stop()
        $reqSamples["curl"] += $sw.Elapsed.TotalMilliseconds

        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        $null = & $xhExe --ignore-stdin --print=b GET $url 2>$null
        $sw.Stop()
        $reqSamples["xh"] += $sw.Elapsed.TotalMilliseconds
    }
    foreach ($k in @("coagula","curl","xh")) {
        $med = Median $reqSamples[$k]
        $min = ($reqSamples[$k] | Sort-Object)[0]
        Write-Host ("    {0,-12} median {1,6:N2} ms   min {2,6:N2} ms" -f $k, $med, $min)
    }

    # 4b. Concurrent load test: 2000 requests, concurrency 32 (3 interleaved rounds)
    Write-Host "`n  [4b] Concurrent HTTP Load (2,000 requests, concurrency 32, 3 interleaved rounds):" -ForegroundColor Gray
    $benchCoag = @()
    $benchOha = @()
    $lastCoagJson = $null
    $lastOhaJson = $null

    for ($r = 0; $r -lt 3; $r++) {
        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        $outC = & $CoagulaExe bench $url -n 2000 -c 32 --json
        $sw.Stop()
        $benchCoag += $sw.Elapsed.TotalMilliseconds
        $lastCoagJson = $outC | ConvertFrom-Json

        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        $outO = & $ohaExe -n 2000 -c 32 --no-tui --output-format json $url
        $sw.Stop()
        $benchOha += $sw.Elapsed.TotalMilliseconds
        $lastOhaJson = $outO | ConvertFrom-Json
    }

    $medCoagBench = Median $benchCoag
    $medOhaBench = Median $benchOha
    $coagRps = [math]::Round($lastCoagJson.req_per_sec_x10 / 10.0, 1)
    $ohaRps = [math]::Round($lastOhaJson.summary.requestsPerSec, 1)
    $coagP50 = [math]::Round($lastCoagJson.p50_ns / 1000000.0, 3)
    $coagP99 = [math]::Round($lastCoagJson.p99_ns / 1000000.0, 3)
    $ohaP50 = [math]::Round($lastOhaJson.latencyPercentiles.p50 * 1000.0, 3)
    $ohaP99 = [math]::Round($lastOhaJson.latencyPercentiles.p99 * 1000.0, 3)

    Write-Host ("    coagula bench : {0,8:N1} req/s  |  wall {1,6:N1} ms  |  p50 {2,5:N3} ms  |  p99 {3,5:N3} ms  |  ok {4}/2000" -f $coagRps, $medCoagBench, $coagP50, $coagP99, $lastCoagJson.succeeded)
    Write-Host ("    oha 1.17 (Rust): {0,7:N1} req/s  |  wall {1,6:N1} ms  |  p50 {2,5:N3} ms  |  p99 {3,5:N3} ms  |  ok {4}/2000" -f $ohaRps, $medOhaBench, $ohaP50, $ohaP99, $lastOhaJson.statusCodeDistribution."200")
} finally {
    $srv.Dispose()
}

Write-Host "========================================================================" -ForegroundColor DarkGray

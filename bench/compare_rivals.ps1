param(
    [string]$CoagulaExe = ".\coagula.exe",
    [string]$RivalsDir = ".\bench\rivals",
    [int]$Port = 19888,
    [int]$Rounds = 31
)

$ErrorActionPreference = "Continue"

$coagPath = (Resolve-Path $CoagulaExe).Path
$xhExe    = (Resolve-Path (Join-Path $RivalsDir "xh.exe")).Path
$ohaExe   = (Resolve-Path (Join-Path $RivalsDir "oha.exe")).Path
$jqExe    = (Resolve-Path (Join-Path $RivalsDir "jq.exe")).Path
$curlExe  = (Get-Command curl.exe).Source
$here     = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = Split-Path -Parent $here

function Median([double[]]$arr) {
    $s = $arr | Sort-Object
    $n = $s.Length
    if ($n -eq 0) { return 0.0 }
    if ($n % 2 -eq 1) { return [double]$s[[int]($n / 2)] }
    return ([double]$s[$n / 2 - 1] + [double]$s[$n / 2]) / 2.0
}

function Interleave-Bench([hashtable]$Cmds, [string[]]$Names, [int]$NumRounds) {
    # 1 untimed warm-up per command
    foreach ($k in $Names) {
        $spec = $Cmds[$k]
        $null = & $spec.Exe @($spec.Args) 2>$null
    }
    $got = @{}
    foreach ($k in $Names) { $got[$k] = New-Object System.Collections.Generic.List[double] }
    for ($r = 0; $r -lt $NumRounds; $r++) {
        $off = $r % $Names.Length
        for ($i = 0; $i -lt $Names.Length; $i++) {
            $k = $Names[($off + $i) % $Names.Length]
            $spec = $Cmds[$k]
            $sw = [System.Diagnostics.Stopwatch]::StartNew()
            $null = & $spec.Exe @($spec.Args) 2>$null
            $sw.Stop()
            if ($LASTEXITCODE -ne 0) {
                throw "Benchmark command failed ($LASTEXITCODE): $k"
            }
            $got[$k].Add($sw.Elapsed.TotalMilliseconds)
        }
    }
    $results = @{}
    foreach ($k in $Names) {
        $arr = $got[$k].ToArray()
        $med = Median $arr
        $min = ($arr | Sort-Object)[0]
        $results[$k] = [pscustomobject]@{ Median = $med; Min = $min }
        Write-Host ("  {0,-10} median {1,8:N2} ms   min {2,8:N2} ms" -f $k, $med, $min)
    }
    return $results
}

Write-Host "========================================================================" -ForegroundColor DarkGray
Write-Host "  COAGULA vs RIVALS — LIKE-FOR-LIKE BENCHMARK (Windows x86-64)" -ForegroundColor Red
Write-Host "========================================================================" -ForegroundColor DarkGray

# ------------------------------------------------------------------------
# 1. Binary Sizes
# ------------------------------------------------------------------------
Write-Host "`n[1] BINARY FOOTPRINT" -ForegroundColor Red
foreach ($item in @(
    @{ Name = "coagula"; Path = $coagPath },
    @{ Name = "xh";      Path = $xhExe },
    @{ Name = "oha";     Path = $ohaExe },
    @{ Name = "jq";      Path = $jqExe },
    @{ Name = "curl";    Path = $curlExe }
)) {
    if (Test-Path $item.Path) {
        $bytes = (Get-Item $item.Path).Length
        Write-Host ("  {0,-10} {1,6:N2} MiB ({2:N0} B)" -f $item.Name, ($bytes / 1MB), $bytes)
    }
}

# ------------------------------------------------------------------------
# 2. CLI Startup (--version, 31 interleaved rounds, rotating order)
# ------------------------------------------------------------------------
Write-Host "`n[2] CLI STARTUP (--version, $Rounds interleaved rounds)" -ForegroundColor Red
$null = Interleave-Bench @{
    coagula = @{ Exe = $coagPath; Args = @("--version") }
    curl    = @{ Exe = $curlExe;  Args = @("--version") }
    xh      = @{ Exe = $xhExe;    Args = @("--version") }
    oha     = @{ Exe = $ohaExe;   Args = @("--version") }
    jq      = @{ Exe = $jqExe;    Args = @("--version") }
} @("coagula", "curl", "xh", "oha", "jq") $Rounds

# ------------------------------------------------------------------------
# 3. 20 MiB JSON Schema (150,000 records, 11 interleaved rounds)
# ------------------------------------------------------------------------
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

Write-Host ("`n[3] {0:N2} MiB JSON SCHEMA (150,000 records, 11 interleaved rounds)" -f $jsonMiB) -ForegroundColor Red
$shapeRes = Interleave-Bench @{
    coagula = @{ Exe = $coagPath; Args = @("shape", $bigJson) }
    jq      = @{ Exe = $jqExe;    Args = @('{meta: (.meta|map_values(type)), records_len: (.records|length), sample: (.records[0]|map_values(type))}', $bigJson) }
} @("coagula", "jq") 11

# 1 run for PowerShell ConvertFrom-Json (reference baseline on Windows)
$swPs = [System.Diagnostics.Stopwatch]::StartNew()
$psObj = (Get-Content $bigJson -Raw) | ConvertFrom-Json
$null = $psObj.records.Count
$swPs.Stop()
$psMs = $swPs.Elapsed.TotalMilliseconds
$coagShapeMs = $shapeRes["coagula"].Median
$jqShapeMs = $shapeRes["jq"].Median
Write-Host ("  powershell {0,8:N2} ms (1 run)" -f $psMs)
Write-Host ("  speedup    coagula {0:N1} MiB/s  |  {1:N2}x vs jq  |  {2:N1}x vs PowerShell" -f ($jsonMiB / ($coagShapeMs / 1000.0)), ($jqShapeMs / $coagShapeMs), ($psMs / $coagShapeMs))

Remove-Item $bigJson -Force -ErrorAction SilentlyContinue

# ------------------------------------------------------------------------
# 4. Compile & start identical C keep-alive HTTP/1.1 fixture (bench/local_server.c)
# ------------------------------------------------------------------------
$targetDir = Join-Path $repoRoot "target"
New-Item -ItemType Directory -Force $targetDir | Out-Null
$srvSrc = Join-Path $here "local_server.c"
$srvExe = Join-Path $targetDir "local_server.exe"

Write-Host "`n[4] Compiling bench/local_server.c -> target/local_server.exe" -ForegroundColor DarkGray
& clang -O2 $srvSrc -lws2_32 -o $srvExe
if ($LASTEXITCODE -ne 0) { throw "Failed to compile local_server.c" }

$srvProc = Start-Process -FilePath $srvExe -ArgumentList "$Port" -PassThru -WindowStyle Hidden
Start-Sleep -Milliseconds 350
$url = "http://127.0.0.1:$Port/v1/status"

try {
    # 4a. Single HTTP GET (31 interleaved rounds)
    Write-Host "`n[4a] SINGLE LOCAL HTTP GET ($Rounds interleaved rounds)" -ForegroundColor Red
    $null = Interleave-Bench @{
        coagula = @{ Exe = $coagPath; Args = @("GET", $url, "--no-color") }
        curl    = @{ Exe = $curlExe;  Args = @("-s", $url) }
        xh      = @{ Exe = $xhExe;    Args = @("--ignore-stdin", "--print=b", "GET", $url) }
    } @("coagula", "curl", "xh") $Rounds

    # 4b. Concurrent HTTP Load: (-n 2000 -c 32, 11 rounds) and (-n 100000 -c 32, 5 rounds)
    foreach ($cfg in @(
        @{ N = 2000;   Rounds = 11 },
        @{ N = 100000; Rounds = 5 }
    )) {
        $n = $cfg.N
        $rnds = $cfg.Rounds
        Write-Host "`n[4b] CONCURRENT LOAD (-n $n -c 32, $rnds interleaved rounds, medians)" -ForegroundColor Red
        $cRps = @(); $cP50 = @(); $cP99 = @(); $cOk = 0
        $oRps = @(); $oP50 = @(); $oP99 = @(); $oOk = 0

        for ($r = 0; $r -lt $rnds; $r++) {
            $order = if ($r % 2 -eq 0) { @("coagula", "oha") } else { @("oha", "coagula") }
            foreach ($k in $order) {
                if ($k -eq "coagula") {
                    $outC = & $coagPath bench $url -n $n -c 32 --json
                    if ($LASTEXITCODE -ne 0) { throw "coagula bench failed ($LASTEXITCODE)" }
                    $d = $outC | ConvertFrom-Json
                    $cRps += [double]($d.req_per_sec_x10 / 10.0)
                    $cP50 += [double]($d.p50_ns / 1000000.0)
                    $cP99 += [double]($d.p99_ns / 1000000.0)
                    $cOk = $d.succeeded
                } else {
                    $outO = & $ohaExe -n $n -c 32 --no-tui --output-format json $url
                    if ($LASTEXITCODE -ne 0) { throw "oha failed ($LASTEXITCODE)" }
                    $d = $outO | ConvertFrom-Json
                    $oRps += [double]$d.summary.requestsPerSec
                    $oP50 += [double]($d.latencyPercentiles.p50 * 1000.0)
                    $oP99 += [double]($d.latencyPercentiles.p99 * 1000.0)
                    $oOk = $d.statusCodeDistribution."200"
                }
            }
        }

        $cmRps = Median $cRps; $cmP50 = Median $cP50; $cmP99 = Median $cP99
        $omRps = Median $oRps; $omP50 = Median $oP50; $omP99 = Median $oP99
        Write-Host ("  coagula    {0,9:N0} req/s (range {1:N0}-{2:N0})  p50 {3:N3} ms  p99 {4:N3} ms  ok {5}/{6}" -f $cmRps, (($cRps | Sort-Object)[0]), (($cRps | Sort-Object)[-1]), $cmP50, $cmP99, $cOk, $n)
        Write-Host ("  oha 1.17   {0,9:N0} req/s (range {1:N0}-{2:N0})  p50 {3:N3} ms  p99 {4:N3} ms  ok {5}/{6}" -f $omRps, (($oRps | Sort-Object)[0]), (($oRps | Sort-Object)[-1]), $omP50, $omP99, $oOk, $n)
        Write-Host ("  ratio      coagula / oha = {0:N2}x" -f ($cmRps / $omRps))
    }
} finally {
    if ($srvProc -and !$srvProc.HasExited) {
        Stop-Process -Id $srvProc.Id -Force -ErrorAction SilentlyContinue
    }
}

Write-Host "========================================================================" -ForegroundColor DarkGray

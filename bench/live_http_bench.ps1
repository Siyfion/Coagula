param(
    [string]$CoagulaExe = ".\coagula.exe",
    [int]$Port = 18787
)

$ErrorActionPreference = "Stop"

# Spin up an in-process background runspace HTTP server on 127.0.0.1:$Port
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
$listener.Start()

$ps = [PowerShell]::Create()
$null = $ps.AddScript({
    param($listener)
    $enc = [System.Text.Encoding]::UTF8
    $usersJson = $enc.GetBytes('{"ok":true,"service":"coagula-demo","users":[{"id":1,"name":"Ada","role":"admin"},{"id":2,"name":"Grace","role":"compiler"},{"id":3,"name":"Linus","role":"kernel"}]}')
    $v1Json = $enc.GetBytes('{"version":1,"status":"ok","region":"us-east-1","features":["http2","zero-gc"]}')
    $v2Json = $enc.GetBytes('{"version":2,"status":"ok","region":"us-east-1","features":["http2","zero-gc","mcp","gpu-ui"]}')
    try {
        while ($listener.IsListening) {
            $ctx = $listener.GetContext()
            $req = $ctx.Request
            $res = $ctx.Response
            $res.ContentType = "application/json"
            $path = $req.Url.AbsolutePath
            $payload = if ($path -eq "/v1/status") {
                $v1Json
            } elseif ($path -eq "/v2/status") {
                $v2Json
            } else {
                $usersJson
            }
            $res.StatusCode = 200
            $res.ContentLength64 = $payload.Length
            $res.OutputStream.Write($payload, 0, $payload.Length)
            $res.OutputStream.Close()
        }
    } catch {} finally {
        $listener.Close()
    }
}).AddArgument($listener)

$handle = $ps.BeginInvoke()
Start-Sleep -Milliseconds 300

try {
    Write-Host "=== 1. LIVE REQUEST (--shape agent mode) ===" -ForegroundColor Red
    & $CoagulaExe GET "http://127.0.0.1:$Port/v1/users" --shape --no-color

    Write-Host "`n=== 2. LIVE EXTRACT (--extract users[1].name) ===" -ForegroundColor Red
    & $CoagulaExe GET "http://127.0.0.1:$Port/v1/users" --extract "users[1].name" --no-color

    Write-Host "`n=== 3. LIVE PARALLEL DIFF (v1 vs v2) ===" -ForegroundColor Red
    & $CoagulaExe diff "http://127.0.0.1:$Port/v1/status" "http://127.0.0.1:$Port/v2/status" --left-label v1 --right-label v2

    Write-Host "`n=== 4. LIVE CONCURRENT BENCH (1000 requests, concurrency 32) ===" -ForegroundColor Red
    & $CoagulaExe bench "http://127.0.0.1:$Port/v1/status" -n 1000 -c 32 --no-color

    Write-Host "`n=== 5. LIVE HISTORY SAVE & QUERY (with SQLite) ===" -ForegroundColor Red
    $histDb = Join-Path $env:TEMP "coagula_live_test.db"
    if (Test-Path $histDb) { Remove-Item $histDb -Force }
    $null = & $CoagulaExe GET "http://127.0.0.1:$Port/v1/users" --save-history --db $histDb --no-color
    & $CoagulaExe history --db $histDb --limit 5
    if (Test-Path $histDb) { Remove-Item $histDb -Force }

    Write-Host "`n=== 6. LIVE CURL IMPORT (--toml) ===" -ForegroundColor Red
    $sampleCurl = 'curl -X POST https://api.example.com/v1/events -H "Authorization: Bearer tok" --json "{\"ok\":true}"'
    & $CoagulaExe import curl $sampleCurl --toml

    Write-Host "`n=== 7. LIVE MCP STDIO ROUND-TRIP ===" -ForegroundColor Red
    $mcpInput = @(
        '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"live-test","version":"1.0"}}}',
        '{"jsonrpc":"2.0","method":"notifications/initialized"}',
        '{"jsonrpc":"2.0","id":2,"method":"tools/list"}',
        ('{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"coagula_request","arguments":{"url":"http://127.0.0.1:' + $Port + '/v1/users","mode":"shape"}}}')
    ) -join "`n"
    $mcpOut = $mcpInput | & $CoagulaExe mcp
    $mcpOut | ForEach-Object {
        if ($_.Length -gt 220) { Write-Host ($_.Substring(0, 220) + "...") } else { Write-Host $_ }
    }
} finally {
    try { $listener.Stop(); $listener.Close() } catch {}
    $ps.Dispose()
}

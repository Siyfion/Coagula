# COAGULA

**Native Blood API Workbench, Sharded Concurrent Load/Race/Diff Engine, `curl`-Ergonomic CLI & 13-Tool MCP Server.**

**Website:** https://coagula.dev · **Agent Docs:** https://coagula.dev/llms.txt

Obsidian black & arterial crimson. Zero Electron. Zero GC pauses. Zero third-party dependency sprawl. Built 100% in **Blood (`v0.0.23`)** using Blood's first-party ecosystem (`http`, `http.tls`, `mcp`, `mcp.stdio`, `ui`, `ui.app`, `tui`, `terminal`, `sql`, `sql.sqlite`/`bsqlite`, `toml`, `diff`, `syntax`, `fuzzy`).

![Coagula GPU Desktop Workbench on macOS](docs/workbench-macos.png)

**Platforms:** macOS (Metal) first, then Windows (Direct3D 12), then Linux (Vulkan, not yet tested).

> **Note:** Blood's `pkg/tls` / `std.crypto` are early pre-alpha and unaudited. Treat Coagula as a developer & local/staging API workbench rather than an audited production security boundary.

---

## Measured Benchmarks

### macOS arm64 (Apple M4 Max, macOS 26.7, Release `-O3`)

Medians from [`bench/compare_rivals.py`](bench/compare_rivals.py). Not comparable with the Windows table below: different hardware, and a small C fixture server instead of .NET `HttpListener`.

| Workload | Coagula | Rivals (Same Machine) | Result |
|---|---:|---:|---|
| **Single all-in-one binary** | **10.27 MiB** | `xh` 8.59 + `oha` 9.10 + `jq` 0.80 = **18.49 MiB** | **44% smaller** than all three combined |
| **20 MiB JSON schema** (150k records) | **19.88 ms** (28.8 MiB RSS) | `jq 1.8.2`: `182.16 ms` (200.0 MiB RSS) | **9.2× faster than `jq`** |
| **Single local HTTP GET** | **4.33 ms** | `xh 0.26.3`: `6.09 ms` · system `curl 8.7.1`: `6.70 ms` | **1.41× faster than `xh`** |
| **CLI startup (`--version`)** | 4.00 ms | `xh`: **`3.48 ms`** · `curl`: `6.53 ms` | `xh` is 1.15× faster |
| **Short load burst** (`-n 2000 -c 32`) | 87,035 req/s · p50 0.285 ms | `oha 1.17`: 70,853 req/s · p50 0.246 ms | Noisy: individual `oha` runs ranged 51k–139k |
| **Sustained load** (`-n 100000 -c 32`) | 88,745 req/s · p50 0.275 ms | `oha 1.17`: **151,226 req/s** · p50 0.209 ms | **`oha` is 1.70× faster** |

`blood bench --samples 15`: `--shape` 23.44 µs/iter, path extraction 23.73 µs/iter, template + redaction 409.3 ns/iter.

```sh
blood build coagula.main -o target/coagula
# put the xh, oha and jq macOS binaries in bench/rivals/
python3 bench/compare_rivals.py
```

### Windows x86-64 (Release `-O3`)

Head-to-head against portable native rivals on the same machine via [`bench/compare_rivals.ps1`](bench/compare_rivals.ps1):

| Workload | Coagula (`coagula.exe`) | Rivals (Same Machine) | Result |
|---|---:|---:|---|
| **Single all-in-one binary** | **10.84 MiB** (CLI + Direct3D 12 GUI + TUI + 13-tool MCP + Bench + Race + Workflow + SQLite) | `xh` 10.16 MiB + `oha` 7.55 MiB + `jq` 0.99 MiB = **18.70 MiB** (CLI only) | **42% smaller** than `xh + oha + jq` combined |
| **Concurrent HTTP load** (`-n 2000 -c 32`, 3 interleaved rounds) | **174,082.5 req/s** · p50 **0.063 ms** · p99 **3.808 ms** (2,000/2,000 OK) | Rust `oha 1.17`: `172,330.6 req/s` · p50 `0.094 ms` | **Beats Rust `oha`** (**33% lower p50**; warm 10k sweep peaked at **360,124 req/s**) |
| **20 MiB JSON schema (`--shape`, 150k records)** | **22.91 ms** (**849.3 MiB/s**) | C `jq 1.8.2`: `370.49 ms` · PowerShell: `2,540.12 ms` | **16.2× faster than C `jq`** (**110.9× faster than PowerShell**) |
| **Single local HTTP GET** (15 interleaved rounds) | **8.12 ms** median (`7.89 ms` min) | Rust `xh 0.26.3`: `10.91 ms` · C `curl`: `6.59 ms` | **1.34× faster than Rust `xh`** |
| **CLI cold startup (`--version`)** | **6.95 ms** median (`6.61 ms` min) | Rust `xh 0.26.3`: `8.26 ms` · C `curl`: `5.62 ms` | **1.19× faster than Rust `xh`** |
| **Micro-bench: JSON `--shape` (500 objects)** | **18.04 µs/iter** (p95 `19.88 µs`) | Zero-DOM single-pass scanner | **~3.9 MiB** peak RSS |
| **Micro-bench: template + secret redaction** | **449.3 ns/iter** (p95 `485.7 ns`) | Pre-truncation + 16-byte prefix scrub | **~3.8 MiB** peak RSS |

Reproduce locally:

```powershell
blood bench --samples 15
powershell -ExecutionPolicy Bypass -File bench\compare_rivals.ps1 -CoagulaExe .\coagula.exe
```

---

## Quick Start

### Build & Verify

```sh
blood check
blood lint
blood test
blood build coagula.main -o coagula
```

On Windows, build with `-o coagula.exe` and run `.\coagula.exe` in place of `./coagula`.

### `curl`-Ergonomic CLI & Agent-Native Modes

```sh
# Ad-hoc HTTP/HTTPS request with pretty JSON output
./coagula GET https://api.github.com/repos/anomalyco/blood

# Ultra-token-efficient single-pass zero-DOM JSON schema (--shape)
./coagula GET https://api.github.com/repos/anomalyco/blood --shape

# Fast path extraction without jq (supports [-1], [*], [a:b], sibling key hints on miss)
./coagula GET https://api.github.com/repos/anomalyco/blood --extract "full_name"

# GraphQL query/mutation (GitLab, GitHub, Linear, etc.)
./coagula graphql https://gitlab.com/api/graphql @query.graphql --shape

# Execute a named request from a Git-friendly .coag.toml collection (auto-redacts secrets)
./coagula run collections/public_apis.coag.toml github_blood_repo --env public --shape --save-history

# Sharded lock-free concurrent load test with p99-capped latency histogram
./coagula bench http://127.0.0.1:8787/v1/status -n 2000 -c 32

# Barrier-synchronized race condition / idempotency hunter (std.sync.Barrier)
./coagula race http://127.0.0.1:8787/v1/coupons/redeem -n 16 -X POST

# Parallel staging-vs-prod structural JSON diff (supports -H headers & --ignore volatile keys)
./coagula diff http://127.0.0.1:8787/v1/status http://127.0.0.1:8787/v2/status --left-label v1 --right-label v2 --ignore timestamp

# Run multi-step declarative workflows (extract & chain secret tokens in-engine)
./coagula workflow collections/demo.coag.toml smoke_flow

# Scan any massive local JSON file at ~980 MiB/s (zero DOM allocation)
./coagula shape ./huge-payload.json

# Convert a curl command to .coag.toml
./coagula import curl 'curl -X POST https://api.example.com/v1/events -H "Authorization: Bearer tok" --json "{\"ok\":true}"' --toml

# Search shared WAL SQLite history across CLI, MCP, and Desktop UI
./coagula history --search github --limit 20
```

### Native GPU Desktop & Terminal Workbenches (`pkg/ui` & `pkg/tui`)

```sh
# Native GPU Desktop Workbench (Metal / Direct3D 12 / Vulkan)
./coagula ui collections/public_apis.coag.toml

# Interactive Terminal Workbench (Truecolor TUI)
./coagula tui collections/public_apis.coag.toml
```

Desktop highlights: flush obsidian hairline layout, per-request state & response snapshots, dirty indicators + `Save (⌘S)` preserving `"env:VAR"` references, `⌘Enter` Send, `⌘K` fuzzy command palette, `⌘1..6` tabs (`Ctrl` on Windows/Linux), 1-click method picker, resolved `{{VAR}}` preview, bidirectional `Params` + toggleable `Headers`, auto-populated `GraphQL` composer, configurable `Load Bench`, tokenized JSON coloring, inline `Extract` + `Find`, and shared SQLite `History` sidebar.

### Native Policy-Enforced MCP Server (`coagula mcp`)

Add Coagula to any MCP-compatible coding agent (see [`mcp.example.json`](mcp.example.json) and [`coagula-policy.example.toml`](coagula-policy.example.toml)):

```json
{
  "mcpServers": {
    "coagula": {
      "command": "<PATH_TO_COAGULA>/coagula",
      "args": ["mcp", "--policy", "<PATH_TO_COAGULA>/coagula-policy.toml"]
    }
  }
}
```

By default, `coagula mcp` enforces SSRF & cloud IMDS protection (`169.254.169.254`, localhost, RFC1918, and obfuscated numeric IPs are blocked unless `--allow-private-ips` or a policy file permits them), enforces workspace path containment and domain-bound secret rules, redacts secrets before truncation, and caps load tests at `1,000` requests / `32` concurrency.

**13 Native MCP Tools (with MCP `Tool.Annotations`):**
- `coagula_request` — policy-enforced HTTP/HTTPS request returning `response_id` + compact `shape`/`extract`/`body`
- `coagula_inspect` — **zero-network offline drill-down** on cached `response_id` (`shape`, batch `extract`, `search`, `slice`, `headers`, `list`)
- `coagula_run_saved` — execute named `.coag.toml` collection requests with pre-truncation secret redaction
- `coagula_list_collection` — list saved requests & environment names without exposing secrets
- `coagula_diff` — concurrent dual-endpoint structural JSON diff with auth headers & `ignore_fields`
- `coagula_bench` — policy-bounded concurrent load test with exact percentiles & p99-capped histogram
- `coagula_race` — barrier-synchronized concurrency burst (`std.sync.Barrier`) clustering structural outcome classes
- `coagula_workflow_run` — multi-step API workflow engine chaining secret tokens in-engine without LLM transcript leakage
- `coagula_graphql` — GraphQL queries/mutations with variables validation & error surfacing
- `coagula_graphql_introspect` — compact token-efficient `__schema` / `__type` GraphQL explorer
- `coagula_history` — query/search shared WAL SQLite history across CLI, Desktop UI, and MCP
- `coagula_import_curl` — parse `curl` commands into structured `RequestSpec` JSON
- `coagula_shape` — zero-DOM single-pass JSON schema summary with multi-element array sampling

---

## Workspace Architecture

| Package | Role |
|---|---|
| `pkg/core` (`coagula.core`) | Request/Collection/Env/Workflow models, `.coag.toml` parser/serializer (`toml`), egress/SSRF/secret firewall (`policy.blood`), fast-path interpolation + pre-truncation secret redaction, single-pass zero-DOM JSON `--shape` & `--extract`, `curl` importer/exporter, normalized JSON `diff_responses`, percentile/histogram math |
| `pkg/engine` (`coagula.engine`) | `http.Client` executor, sharded lock-free `ClientReactorCore` load engine, `std.sync.Barrier` race hunter, multi-step workflow runner, bounded LRU `ResponseCache`, parallel `all { ... }` diff runner, shared WAL SQLite history (`sql` + `bsqlite`) |
| `pkg/mcp` (`coagula.mcp`) | 13-tool policy-governed native stdio MCP server (`mcp` + `mcp.stdio`) |
| `pkg/tui` (`coagula.tui`) | Obsidian & Arterial Crimson interactive terminal workbench (`tui` + `terminal`) |
| `pkg/ui` (`coagula.ui`) | Obsidian & Arterial Crimson native GPU desktop workbench (`ui` + `ui.app` + `fuzzy`) |
| `pkg/cli` (`coagula`) | Unified `coagula` binary with subcommand-isolated service layers |

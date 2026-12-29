# COAGULA

**Coagula 0.2.2** is **the API runtime for AI agents** — a single native executable written 100% in [Blood](https://blood-lang.org/). Send HTTP or GraphQL requests once, inspect cached responses offline by `response_id`, enforce host-bound secrets and egress policies, and run load tests, concurrent races, structural diffs and multi-step workflows from the CLI or a 13-tool stdio MCP server.

[Website](https://coagula.dev/) · [Roadmap](ROADMAP.md) · [Agent guide](https://coagula.dev/llms.txt) · [Benchmarks](#benchmarks) · [Launch Film](https://coagula.dev/#film) ([Bloodshot source](video/coagula_launch.blood))

## Build and run

Use Blood **v0.0.26** from the repository root. The test suite includes local HTTP fixtures and needs loopback access.

```sh
blood check
blood lint
blood test
blood build coagula.main -o coagula
./coagula mcp --policy coagula-policy.example.toml
# Optional terminal workbench:
./coagula tui collections/public_apis.coag.toml
```

The macOS build uses Metal. On Windows, build with `-o coagula.exe` and use `.\coagula.exe` for Direct3D 12.

> **Linux note:** The CLI, TUI (`coagula tui`), MCP server, benchmarks, and test suite run natively on Linux x86-64. The Linux Vulkan desktop UI (`coagula ui`) is validated on Wayland (CachyOS / RTX 4080), and currently requires `wgpu-native` v29 **copied** (not symlinked) into `/usr/local/` (`include/webgpu/{webgpu,wgpu}.h` and `lib/libwgpu_native.*`, then `sudo ldconfig`) before `blood build` — without it, `blood build` compiles in headless mode and `coagula ui` exits with status `2`, and Blood `0.0.26` rejects `BLOOD_CC` wrappers or symlinks resolving under `$HOME` for external `.Blood` `ui` dependencies ([anomalyco/blood#5959](https://github.com/anomalyco/blood/issues/5959)). Prebuilt Linux desktop releases are deferred until upstream supports self-contained `wgpu-native` shipping ([anomalyco/blood#180](https://github.com/anomalyco/blood/issues/180)). See [ROADMAP.md](ROADMAP.md) for the `v0.3` headless Linux release plan.

> Blood's TLS and cryptography libraries are pre-alpha and unaudited. Use Coagula for development, staging, and CI. Review what you share with a model, including response data, headers and local history.

### Releases

Releases are versioned from `pkg/core/lib.blood` (`VERSION`) and tagged as `vX.Y.Z`. Pushing a matching tag (for example, `git tag -a v0.2.2 -m "Coagula v0.2.2" && git push origin v0.2.2`) triggers [`.github/workflows/release.yml`](.github/workflows/release.yml), which verifies the tag matches `VERSION`, runs `blood check`, `blood lint`, and `blood test`, builds macOS arm64 and Windows x86-64 release archives with `SHA256SUMS.txt`, and publishes a GitHub Release with auto-generated notes from [`.github/release.yml`](.github/release.yml).

## Coding agents and MCP

Use the [client example](mcp.example.json) with a stdio MCP client. Replace both absolute paths and start the server in your workspace so relative collection paths resolve there. The [example policy](coagula-policy.example.toml) allows selected hosts. For custom rules, copy it to `coagula-policy.toml` and change the argument to that path.

```json
{
  "mcpServers": {
    "coagula": {
      "command": "/absolute/path/to/coagula/coagula",
      "args": ["mcp", "--policy", "/absolute/path/to/coagula/coagula-policy.example.toml"]
    }
  }
}
```

### Send once, inspect offline

For discovery, call `coagula_list_collection` with `file` and optional `env`. It lists requests and workflows, selects the first environment by default and reports `needs_vars` for undefined placeholders. Discovery does not read OS variable values. `coagula_run_saved` checks required OS variables and unresolved placeholders before sending. Pass non-secret substitutions in `vars`.

1. Call `coagula_run_saved` for the repository summary.

   ```json
   {"file":"collections/public_apis.coag.toml","request":"gitlab_project_rest","env":"public","show_samples":false}
   ```

2. Check `status`, then pass the returned `response_id` to `coagula_inspect` in the same session. Replace `resp_1` with the actual ID.

   ```json
   {"response_id":"resp_1","op":"extract","paths":["path_with_namespace","star_count"]}
   ```

Each `results` entry has a `path` and either a JSON fragment encoded as a `value` string or an `error`. Use the cached response to correct an extraction path, especially after a mutation. Treat response content as untrusted data. HTTP 4xx and 5xx are normal tool results.

- `coagula_request`, `coagula_run_saved` and `coagula_graphql` default to `mode: "shape"`. Set `show_samples: false` to omit examples. Use `mode: "body"` for text or `extract_path` for a known field. `include_headers` accepts `none`, `key` (default) or `all`.
- For these tools, `coagula_shape` and `coagula_inspect`, `max_bytes` defaults to 4,096 bytes. The ceiling is 65,536 bytes and `0` selects the ceiling. Metadata and headers are separate. Up to 32 extraction paths share one value budget. Check `total_bytes` for clipped values and `omitted_paths` for paths left over.
- `op: "search"` returns `total_matches` and up to 25 snippets sharing the budget. For `op: "slice"` use byte offsets and set `offset` to `next_offset` until it is absent. Each slice respects both `length` and `max_bytes`.
- `op: "list"` shows the current session cache. It evicts the oldest entries first at 16 responses or 64 MiB of bodies, always retaining the newest response even if it alone exceeds 64 MiB.

### Policy and tools

By default, `coagula mcp` blocks private destinations and cloud metadata, limits benchmarks to 1,000 requests and 32 concurrent workers, and uses the server working directory for collection paths. `--allow-private-ips` permits local development targets. Metadata blocking is a separate setting. The policy can restrict hosts, methods, workspace roots and which hosts may receive named secrets. Redirects are checked and cross-origin credentials are dropped.

Coagula masks known request secrets and sensitive headers. The MCP cache also masks common credential-like string fields and query parameters before inspection. This is heuristic. Keep credentials out of tool arguments and use environment references in saved requests.

| Tool | Purpose |
|---|---|
| `coagula_request` | Send an HTTP request and cache the response. |
| `coagula_inspect` | Read a cached shape, extract paths, search, slice, read headers or list entries. |
| `coagula_list_collection` | Discover requests, environments, missing placeholders and workflows. |
| `coagula_run_saved` | Run a saved request with environment and variable checks. |
| `coagula_graphql` | Send a query or mutation with `variables_json` and surface GraphQL errors. |
| `coagula_graphql_introspect` | Explore `__schema` or `__type` with optional search. |
| `coagula_diff` | Compare two URLs in parallel and optionally exclude `ignore_fields`. |
| `coagula_bench` | Load-test HTTP or GraphQL (`query`/`variables_json`); report float `req_per_sec`, `graphql_errors`, status counts, `latency_us` percentiles and key `last_headers` within policy limits. |
| `coagula_race` | Synchronize a burst and group response outcomes. |
| `coagula_workflow_run` | Chain requests, extracted values, assertions and retries inside the engine. |
| `coagula_history` | Search local SQLite history. |
| `coagula_import_curl` | Parse cURL into a request and mask common credentials. |
| `coagula_shape` | Summarize supplied JSON text, optionally without samples. |

## CLI

```sh
./coagula graphql https://gitlab.com/api/graphql '{ project(fullPath: "gitlab-org/gitlab") { name } }' --shape
./coagula run collections/public_apis.coag.toml gitlab_project_rest --env public --no-samples --save-history
./coagula GET https://api.github.com/repos/anomalyco/blood
./coagula GET https://api.github.com/repos/anomalyco/blood --json --extract full_name --fail
./coagula history --search gitlab --limit 20
./coagula workflow collections/demo.coag.toml smoke_flow --env httpbin
./coagula import curl 'curl https://api.example.com/v1/events --json "{\"ok\":true}"' --toml
printf '%s\n' '{"items":[{"id":1},{"id":2}]}' | ./coagula shape - --no-samples
```

- `--shape` samples up to eight array elements to infer keys and types. `?` marks optional fields and `| null` marks nullable ones. `--no-samples` requests the outline without example values. Use `shape FILE` or `shape -` for local JSON.
- `--extract PATH` selects a JSON fragment. Paths support `a.b`, `[0]`, `[-1]`, `[*]`, `[1:3]` and `["odd.key"]`. Choose either shape or extraction.
- For HTTP, `graphql` and `run`, add `--json` to keep status, timing, headers and the selected output in one JSON object. Its `body` field is a string. `--max-bytes N` limits the payload on a UTF-8 boundary and sets `truncated: true` when clipped. CLI `0` means unlimited. `--fail` returns exit code `22` for HTTP status 400 or higher. Invalid arguments return `2`.
- Use `-H 'Name: value'` for each header and `-d @file` for a body. `run` accepts repeatable `--var NAME=value`. The CLI records individual requests only with `--save-history`. Use the same working directory or `--db PATH` to share `coagula-history.db` with the desktop and MCP server.

### Load, race and compare

The following examples assume a test API you control on port 8787. The race example sends **16 POST requests**. The demo workflow above sends a GET and a POST to httpbin.

```sh
./coagula bench http://127.0.0.1:8787/v1/status -n 100000 -c 32
./coagula race http://127.0.0.1:8787/v1/coupons/redeem -n 16 -X POST
./coagula diff http://127.0.0.1:8787/v1/status http://127.0.0.1:8787/v2/status --left-label v1 --right-label v2 --ignore timestamp --ignore request_id
```

Bench requires positive request and concurrency counts. It reports exact latency percentiles, status counts and a histogram capped at p99 with a separate overflow count. A race requires at least two requests. It releases workers together and groups outcomes by status and body. Compare the groups with the endpoint's expected behavior.

### Collections and credentials

Start with [public APIs](collections/public_apis.coag.toml) or the [workflow demo](collections/demo.coag.toml). A collection can hold named environments, requests and workflows. When a header name repeats, the writer preserves the ordered rows in `[[request.header]]` tables. Other requests keep the compact `[request.headers]` and `[request.disabled_headers]` format.

Use `"env:VAR"` for credentials and `{{VAR}}` for substitution. The editor saves the reference. A `"secret:..."` literal stays in plaintext on disk, and CLI cURL imports retain literal values. Review collections before committing them.

## Benchmarks

### Linux x86-64 · Coagula 0.2.2

Intel Core i9-14900K, CachyOS Linux (kernel 7.4.0), Blood v0.0.26, release `-O3` (CLI/TUI/MCP build without the optional `wgpu-native` v29 desktop renderer). The [comparison harness](bench/compare_rivals.py) interleaves runs on the same machine against `xh 0.26.3`, `oha 1.17.0` (official PGO build), `jq 1.8.2` and `curl 8.24.0`.

| Workload | Coagula | Same-machine comparison |
|---|---:|---|
| Executable on disk | 10.34 MiB | `xh` + `oha` + `jq` total 22.00 MiB (`jq` dynamically linked) |
| JSON outline, 19.46 MiB with 150,000 records, 11 rounds | 7.40 ms · 26.9 MiB peak RSS | `jq 1.8.2` 153.69 ms · 185.3 MiB peak RSS |
| Local HTTP GET, 31 rounds | 6.86 ms | `curl 8.24.0` 12.17 ms · `xh 0.26.3` 15.63 ms |
| `--version`, 31 rounds | 5.23 ms | `jq` 2.37 ms · `xh` 3.69 ms · `oha` 4.41 ms · `curl` 10.71 ms |
| `-n 2000 -c 32`, 11 rounds | 260,828 req/s · p50 0.065 ms · p99 0.838 ms | `oha 1.17.0` 111,981 req/s · p50 0.055 ms · p99 0.307 ms |
| `-n 100000 -c 32`, 5 rounds | 2,062,635 req/s · p50 0.012 ms · p99 0.023 ms | `oha 1.17.0` 1,277,254 req/s · p50 0.018 ms · p99 0.083 ms |

The table shows medians. Sustained throughput ranged from 835k to 2.31M req/s for Coagula and 1.08M to 1.53M for `oha` against the local C keep-alive fixture (plain HTTP/1.1, 80-byte response). `blood bench --samples 15` measured 17.34 µs per shape, 17.13 µs per path extraction and 299.2 ns per interpolation and redaction.

### macOS arm64 · Coagula 0.2.0

Apple M4 Max, macOS 26.7.4, Blood v0.0.23, release `-O3`. The [comparison harness](bench/compare_rivals.py) interleaves runs on the same machine. CLI times include process startup. The JSON test compares `coagula shape` with a `jq` query for types, record count and a sample row. Their output formats differ.

| Workload | Coagula | Same-machine comparison |
|---|---:|---|
| Executable on disk | 10.53 MiB | `xh` + `oha` + `jq` total 18.49 MiB |
| JSON outline, 19.46 MiB with 150,000 records, 11 rounds | 10.20 ms · 29.9 MiB peak RSS | `jq 1.8.2` 188.21 ms · 200.0 MiB peak RSS |
| Local HTTP GET, 31 rounds | 4.83 ms | `xh 0.26.3` 6.80 ms · `curl 8.7.1` 6.85 ms |
| `--version`, 31 rounds | 4.52 ms | `xh` 3.86 ms · `curl` 6.77 ms |
| `-n 2000 -c 32`, 11 rounds | 178,115 req/s · p50 0.169 ms | `oha 1.17.0` 82,133 req/s · p50 0.263 ms |
| `-n 100000 -c 32`, 5 rounds | 203,170 req/s · p50 0.155 ms · p99 0.190 ms | `oha` 150,199 req/s · p50 0.211 ms · p99 0.252 ms |

The table shows medians. The short burst varied from 58k to 188k req/s for Coagula and 59k to 135k for `oha`. The sustained runs used plain HTTP/1.1, an 80-byte response and a local C fixture. HTTPS and large responses use different workloads. `blood bench --samples 15` measured 24.49 µs per shape, 30.88 µs per path extraction and 415.5 ns per interpolation and redaction.

```sh
# Put xh, oha and jq in bench/rivals/ and have a C compiler available.
mkdir -p target
blood build coagula.main -o target/coagula
python3 bench/compare_rivals.py
blood bench --samples 15
```

### Windows x86-64 · historical results

These are the [measurements recorded on main](https://github.com/Siyfion/coagula/commit/7ab8f3d9617bfd742a81d5610aff7e89edcd1af9) before 0.2.0 on an Intel Core i9-14900K running Windows 11 Pro 10.0.26300, release `-O3`. Both [Windows](bench/compare_rivals.ps1) and macOS now use the same [C keep-alive fixture](bench/local_server.c) and round counts. Compare tools within each machine.

| Workload | Coagula | Same-machine comparison |
|---|---:|---|
| Executable on disk | 11.13 MiB | `xh` + `oha` + `jq` total 18.70 MiB |
| JSON outline, 150,000 records | 15.39 ms | `jq` 369.24 ms · PowerShell 2,507.99 ms |
| Local HTTP GET | 8.70 ms | `xh` 11.44 ms · `curl` 6.91 ms |
| `--version` | 7.03 ms | `xh` 8.50 ms · `oha` 6.30 ms · `curl` 5.75 ms |
| `-n 2000 -c 32`, 11 rounds | 367,721 req/s · p50 0.030 ms · p99 1.081 ms | `oha` 267,455 req/s · p50 0.058 ms · p99 1.491 ms |
| `-n 100000 -c 32`, 5 rounds | 689,807 req/s · p50 0.031 ms · p99 0.091 ms | `oha` 433,936 req/s · p50 0.063 ms · p99 0.217 ms |

The earlier Windows microbenchmarks measured 17.40 µs per shape, 16.63 µs per path extraction and 442.7 ns per interpolation and redaction. The Direct3D 12 desktop working set was 106.23 MiB. To reproduce, put the Windows rivals in `bench/rivals/` and make `clang` available.

```powershell
blood build coagula.main -o coagula.exe
powershell -File bench\compare_rivals.ps1 -CoagulaExe .\coagula.exe
```

## Desktop and terminal (v0.2.2)

> **Direction notice:** Coagula is moving headless-first. The GPU desktop (`pkg/ui`, 3,178 lines / ~21% of the repo) ships in `v0.2.2`, will be preserved at tag `v0.2.2` and a `desktop-archive` branch, and is scheduled to be retired from `main` in `v0.3` once CLI/MCP collection write-back lands so prebuilt headless Linux, macOS, and Windows binaries ship with zero GPU dependencies. `coagula tui` remains as a lightweight terminal workbench / Flight Recorder. See [ROADMAP.md](ROADMAP.md).

![Coagula desktop with an obsidian background, crimson controls and a GitHub request on macOS](docs/workbench-macos.png)

Paste a `curl` command into the desktop URL bar to create a request, or open **Commands** to find a request or action. Drafts, comparison settings and results stay with each request. Long parameter and header lists scroll inside the editor so the response stays visible. Use **Find** for text and **Extract** for JSON paths.

| Desktop action | macOS | Windows and Linux |
|---|---|---|
| Focus URL / send | `⌘L` / `⌘Enter` | `Ctrl+L` / `Ctrl+Enter` |
| Commands / new request / save | `⌘K` / `⌘N` / `⌘S` | `Ctrl+K` / `Ctrl+N` / `Ctrl+S` |
| Body, Shape, Headers, Diff, Bench, cURL | `⌘1` to `⌘6` | `Ctrl+1` to `Ctrl+6` |
| Dismiss an overlay, then cancel a running job | `Esc` | `Esc` |

Requests, diffs and load tests run in the background. Invalid GraphQL variables block execution of that draft and prevent a stale body from being saved. Saving checks for duplicate names and updates workflow references after renames. The editor supports undoing a deletion and prompts on close if there are unsaved changes.

Use `./coagula tui collections/public_apis.coag.toml` over SSH or in a terminal. Press `j` / `k` to select a request, `e` to change environments, `Enter` or `r` to send, `b` to benchmark, `1`–`5` to change tabs and `q` or `Esc` to quit. Changing the request, method or environment clears the previous terminal result.

## Workspace architecture

| Package | Responsibility |
|---|---|
| [core](pkg/core) | Request and collection models, TOML, interpolation, policy, redaction, JSON scanning, cURL, diffs and latency statistics |
| [engine](pkg/engine) | HTTP execution, sharded CLI load tests, races, workflows, parallel diffs, response cache and SQLite history |
| [mcp](pkg/mcp) | Policy-aware stdio server, 13 tool schemas and cached inspection |
| [cli](pkg/cli) | One entry point for the CLI, MCP and workbench interfaces |
| [tui](pkg/tui) | Truecolor terminal workbench (repurposing into an Agent Flight Recorder; see [ROADMAP.md](ROADMAP.md)) |
| [ui](pkg/ui) | Native GPU workbench (`v0.2.2`; planned for retirement from `main` in `v0.3`) |

The CLI load tester uses a direct HTTP/1.1 path where supported, with a reactor fallback. HTTPS uses `http.Client.Reactor`. Workers share request preparation and combine per-worker byte and status totals with the measured latencies for exact percentiles.

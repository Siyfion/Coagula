# COAGULA

**Coagula 0.3.0** is **the headless API runtime for AI agents** — a single native executable written 100% in [Blood](https://blood-lang.org/) with zero GPU dependencies. Prebuilt binaries ship for Linux (`x86_64`, `arm64`), macOS (`arm64`), and Windows (`x86_64`). Send HTTP or GraphQL requests once, inspect cached responses offline by `response_id`, recover from failed extractions with zero duplicate writes, enforce host-bound secrets and egress policies, persist verified requests back to `.coag.toml`, and run load tests, concurrent races, structural diffs, and multi-step workflows from the CLI or a **17-tool stdio MCP server**.

[Website](https://coagula.dev/) · [Roadmap](ROADMAP.md) · [SKILL.md](SKILL.md) · [Agent guide](https://coagula.dev/llms.txt) · [Benchmarks](#benchmarks) · [Launch Film](https://coagula.dev/#film) ([Bloodshot source](video/coagula_launch.blood))

## Build and run

Use Blood **v0.0.26** from the repository root. The test suite includes local HTTP fixtures and needs loopback access. Headless builds require zero GPU or windowing dependencies on Linux, macOS, and Windows.

```sh
blood check
blood lint
blood test
blood build coagula.main --release -o coagula
./coagula mcp --policy coagula-policy.example.toml
# Slim 7-tool context profile (-57.1% tools/list wire size):
./coagula mcp --policy coagula-policy.example.toml --tools core
# Strictly read-only 8-tool profile (policy clamped to read-only):
./coagula mcp --policy coagula-policy.example.toml --read-only
# Optional terminal workbench (SSH-friendly, zero GPU deps):
./coagula tui collections/public_apis.coag.toml
```

> **Security notice:** Blood's TLS and cryptography libraries are pre-alpha and unaudited. Use Coagula for development, staging, CI, and authorized local targets. Review what you share with a model, including response data, headers, and local history.

### Releases

Releases are versioned from `pkg/core/lib.blood` (`VERSION`) and tagged as `vX.Y.Z`. Pushing a matching tag (for example, `git tag -a v0.3.0 -m "Coagula v0.3.0" && git push origin v0.3.0`) triggers [`.github/workflows/release.yml`](.github/workflows/release.yml), which verifies the tag matches `VERSION`, runs `blood check`, `blood lint`, and `blood test`, builds headless release archives for `linux-x86_64`, `linux-arm64`, `macos-arm64`, and `windows-x86_64` with `SHA256SUMS.txt` and headless smoke tests, and publishes a GitHub Release with auto-generated notes from [`.github/release.yml`](.github/release.yml).

## Coding agents and MCP

Use the [client example](mcp.example.json) with a stdio MCP client (or read the compact [`SKILL.md`](SKILL.md) for CLI-first agent harnesses). Replace both absolute paths and start the server in your workspace so relative collection paths resolve there. The [example policy](coagula-policy.example.toml) allows selected hosts. For custom rules, copy it to `coagula-policy.toml` and change the argument to that path.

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

### MCP profiles

| Profile | Flag | Tools | `tools/list` wire size | Notes |
|---|---|---:|---:|---|
| Full runtime | `--tools all` (default) | 17 | 23,112 B | All HTTP, GraphQL, discovery, write-back, bench, race, diff, and workflow tools. |
| Slim core | `--tools core` | 7 | 9,923 B (−57.1%) | Cuts upfront tool-catalog context overhead by more than half. |
| Read-only | `--read-only` | 8 | 7,647 B (−66.9%) | Safe exploration tools only; clamps policy to read-only server-side. |

### Send once, inspect offline

For discovery, call `coagula_list_collection` with `file`, optional `env`, `search`, `limit`, and `cursor`. It returns matching requests and workflows along with `total_requests`, `total_workflows`, `next_cursor`, and `needs_vars` for undefined placeholders. Filtering `collections/public_apis.coag.toml` to `gitlab` shrinks output from **14,675 B** (78 entries) to **657 B** (3 entries, **−95.5%**). Discovery does not read OS variable values. `coagula_run_saved` checks required OS variables and unresolved placeholders before sending. Pass non-secret substitutions in `vars`.

1. Call `coagula_run_saved` for the repository summary.

   ```json
   {"file":"collections/public_apis.coag.toml","request":"gitlab_project_rest","env":"public","show_samples":false}
   ```

2. Check `status`, then pass the returned `response_id` to `coagula_inspect` in the same session. Replace `resp_1` with the actual ID.

   ```json
   {"response_id":"resp_1","op":"extract","paths":["path_with_namespace","star_count"]}
   ```

Each `results` entry has a `path` and either a JSON fragment encoded as a `value` string or an `error`. Use the cached response to correct an extraction path, especially after a mutation. Treat response content as untrusted data. HTTP 4xx and 5xx are normal tool results.

- `coagula_request`, `coagula_get`, `coagula_run_saved`, `coagula_graphql`, and `coagula_graphql_query` default to `mode: "shape"`. Set `show_samples: false` to omit examples. Use `mode: "body"` for text or `extract_path` for a known field. `include_headers` accepts `none`, `key` (default), or `all`.
- Pass `dry_run: true` on any network tool to preview the resolved request (secrets masked) and policy verdict without sending.
- For these tools, `coagula_shape`, and `coagula_inspect`, `max_bytes` defaults to 4,096 bytes. The ceiling is 65,536 bytes and `0` selects the ceiling. Metadata and headers are separate. Up to 32 extraction paths share one value budget. Check `total_bytes` for clipped values and `omitted_paths` for paths left over.
- `op: "search"` returns `total_matches` and up to 25 snippets sharing the budget. For `op: "slice"` use byte offsets and set `offset` to `next_offset` until it is absent. Each slice respects both `length` and `max_bytes`.
- `op: "list"` shows the current session cache. It evicts the oldest entries first at 16 responses or 64 MiB of bodies, always retaining the newest response even if it alone exceeds 64 MiB.

### What's new in `v0.3.0`

- **Safe workflow recovery & GraphQL error separation:** Received responses failing extract/assertion never resend (`retry_request: false`, `next_action: "inspect_cached_response"`). Resume offline with `from_response_id` (evicted IDs fail with `cache_missing` and zero network calls). Uncertain POST transport outcomes require explicit `allow_unsafe_retries`. `assert_no_graphql_errors` and independent `graphql_execution` surfacing catch HTTP 200 responses with top-level GraphQL `errors`.
- **Secrets by reference on every network tool:** Pass `auth: { secret, scheme }` (`bearer`, `basic`, or `header` with optional `header` name) or `file`/`request`/`env`/`vars` on `graphql`, `introspect`, `bench`, `race`, and `diff` (`left_env`/`right_env`, `left_auth`/`right_auth`). Default-deny `[secrets]` host bindings and `same_request_origin` checks apply everywhere.
- **Agent write-back:** `coagula_save_request` (inline or `from_response_id`), `coagula_save_workflow`, and CLI `coagula save request|workflow` persist verified entries atomically to `.coag.toml` when `allow_collection_writes = true` is enabled in policy, with symlink-resolved `workspace_roots` containment and hard rejection of literal secrets.
- **GraphQL introspection & policy:** `coagula_graphql_introspect` traverses 7 `ofType` levels (resolving `[ID!]!`), renders compact SDL signatures with deprecation metadata, and caches schemas per endpoint (`refresh: true` to bypass). `[graphql]` policy adds `allow_mutations`, `allowed_operations`, and `max_depth`.
- **Read-only exploration tools & slim profiles:** `coagula_get` and `coagula_graphql_query` are annotated `read_only=true, destructive=false` so harnesses can auto-approve safe exploration without prompting on writes.

### Policy and tools

By default, `coagula mcp` blocks private destinations and cloud metadata, limits benchmarks to 1,000 requests and 32 concurrent workers, disables collection writes (`allow_collection_writes = false`), and uses the server working directory for collection paths. `--allow-private-ips` permits local development targets. Metadata blocking is a separate setting. The policy can restrict hosts, methods, workspace roots, GraphQL operations (`[graphql]`), and which hosts may receive named secrets (`[secrets]`). Redirects are checked and cross-origin credentials are dropped.

Coagula masks known request secrets and sensitive headers. The MCP cache also masks common credential-like string fields and query parameters before inspection. This is heuristic. Keep credentials out of tool arguments and use environment references in saved requests.

| Tool | Purpose |
|---|---|
| `coagula_request` | Send an HTTP request (`auth`, `dry_run`) and cache the response. |
| `coagula_get` | Read-only `GET`/`HEAD`/`OPTIONS` request (`read_only=true, destructive=false`). |
| `coagula_inspect` | Read a cached shape, extract paths, search, slice, read headers, or list entries. |
| `coagula_list_collection` | Filtered discovery (`search`, `limit`, `cursor`) for requests, workflows, environments, and `needs_vars`. |
| `coagula_run_saved` | Run a saved request with environment and variable checks. |
| `coagula_graphql` | Send a query or mutation (`file`/`request`/`env`/`auth`/`dry_run`) and surface GraphQL errors. |
| `coagula_graphql_query` | Read-only GraphQL query (rejects mutations/subscriptions; `read_only=true, destructive=false`). |
| `coagula_graphql_introspect` | Explore `__schema` or `__type` (7 `ofType` levels, compact SDL, per-endpoint cache, `refresh`). |
| `coagula_diff` | Compare two URLs or saved requests in parallel (`left_env`/`right_env`, `left_auth`/`right_auth`, `ignore_fields`, `dry_run`). |
| `coagula_bench` | Load-test HTTP or GraphQL (`file`/`request`/`env`/`auth`/`dry_run`); report `req_per_sec`, `graphql_errors`, status counts, `latency_us` percentiles, and `last_headers`. |
| `coagula_race` | Synchronize a burst (`file`/`request`/`env`/`auth`/`dry_run`) and group response outcomes. |
| `coagula_workflow_run` | Chain requests, extracted values, assertions, and safe `from_response_id` recovery inside the engine. |
| `coagula_save_request` | Atomically save a verified request to `.coag.toml` (`allow_collection_writes = true`, no literal secrets). |
| `coagula_save_workflow` | Atomically save a verified workflow to `.coag.toml` (`allow_collection_writes = true`, no literal secrets). |
| `coagula_history` | Search local SQLite history. |
| `coagula_import_curl` | Parse cURL into a request and mask common credentials. |
| `coagula_shape` | Summarize supplied JSON text, optionally without samples. |

## CLI

Non-TTY stdout defaults to JSON with no color. See [`SKILL.md`](SKILL.md) for a compact agent-ready reference.

```sh
./coagula list collections/public_apis.coag.toml --search gitlab --limit 10 --json
./coagula introspect https://gitlab.com/api/graphql --type Project --search issues
./coagula graphql https://gitlab.com/api/graphql '{ project(fullPath: "gitlab-org/gitlab") { name } }' --shape
./coagula run collections/public_apis.coag.toml gitlab_project_rest --env public --no-samples --save-history
./coagula save request collections/api.coag.toml get_me --desc "Fetch current user" --url "https://api.example.com/me" -H "Authorization: Bearer {{API_TOKEN}}" --env dev --env-var API_TOKEN=env:API_TOKEN --json
./coagula tools --profile core --json
./coagula GET https://api.github.com/repos/anomalyco/blood
./coagula GET https://api.github.com/repos/anomalyco/blood --json --extract full_name --fail
./coagula history --search gitlab --limit 20
./coagula workflow collections/demo.coag.toml smoke_flow --env httpbin
./coagula import curl 'curl https://api.example.com/v1/events --json "{\"ok\":true}"' --toml
printf '%s\n' '{"items":[{"id":1},{"id":2}]}' | ./coagula shape - --no-samples
```

- `--shape` samples up to eight array elements to infer keys and types. `?` marks optional fields and `| null` marks nullable ones. `--no-samples` requests the outline without example values. Use `shape FILE` or `shape -` for local JSON.
- `--extract PATH` selects a JSON fragment. Paths support `a.b`, `[0]`, `[-1]`, `[*]`, `[1:3]`, and `["odd.key"]`. Choose either shape or extraction.
- For HTTP, `graphql`, and `run`, add `--json` to keep status, timing, headers, and the selected output in one JSON object. Its `body` field is a string. `--max-bytes N` limits the payload on a UTF-8 boundary and sets `truncated: true` when clipped. CLI `0` means unlimited. `--fail` returns exit code `22` for HTTP status 400 or higher. Invalid arguments return `2`.
- Use `-H 'Name: value'` for each header and `-d @file` for a body. `run` accepts repeatable `--var NAME=value`. The CLI records individual requests only with `--save-history`. Use the same working directory or `--db PATH` to share `coagula-history.db` with the MCP server and TUI.

### Load, race, and compare

The following examples assume a test API you control on port 8787. The race example sends **16 POST requests**. The demo workflow above sends a GET and a POST to httpbin.

```sh
./coagula bench http://127.0.0.1:8787/v1/status -n 100000 -c 32
./coagula race http://127.0.0.1:8787/v1/coupons/redeem -n 16 -X POST
./coagula diff http://127.0.0.1:8787/v1/status http://127.0.0.1:8787/v2/status --left-label v1 --right-label v2 --ignore timestamp --ignore request_id
```

Bench requires positive request and concurrency counts. It reports exact latency percentiles, status counts, and a histogram capped at p99 with a separate overflow count. A race requires at least two requests. It releases workers together and groups outcomes by status and body. Compare the groups with the endpoint's expected behavior.

### Collections and credentials

Start with [public APIs](collections/public_apis.coag.toml) or the [workflow demo](collections/demo.coag.toml). A collection can hold named environments, requests, and workflows. When a header name repeats, the writer preserves the ordered rows in `[[request.header]]` tables. Other requests keep the compact `[request.headers]` and `[request.disabled_headers]` format.

Use `"env:VAR"` for credentials and `{{VAR}}` for substitution. `coagula save` and `coagula_save_request`/`coagula_save_workflow` reject literal secrets. CLI cURL imports retain literal values for manual review before saving.

## Benchmarks

### Linux x86-64 · Coagula 0.3.0 (headless)

Intel Core i9-14900K, CachyOS Linux (kernel 6.18.68-1-cachyos-lts), Blood v0.0.26, release `-O3` (headless binary with zero GPU dependencies). Interleaved runs on the same machine against `jq 1.8.2` and `curl 8.24.0` using the [local C keep-alive fixture](bench/local_server.c).

| Workload | Coagula 0.3.0 | Same-machine comparison |
|---|---:|---|
| Executable on disk | **9.36 MiB** (`9,812,032 B`) | down from 10.34 MiB in `v0.2.2` (−9.5%) |
| JSON outline, 19.46 MiB with 150,000 records, 11 rounds | **6.24 ms** · 24.3 MiB peak RSS | `jq 1.8.2` 148.27 ms · 187.1 MiB peak RSS (**23.8× faster**) |
| Local HTTP GET, 31 rounds | **4.17 ms** (min 0.94 ms) | `curl 8.24.0` 12.90 ms (**3.1× faster**) |
| `--version`, 31 rounds | **2.22 ms** (min 0.52 ms) | `jq 1.8.2` 1.62 ms · `curl 8.24.0` 10.25 ms |
| `-n 2000 -c 32`, 11 rounds | **319,611 req/s** · p50 0.054 ms · p99 0.823 ms | range 198k–506k req/s · 2000/2000 ok |
| `-n 100000 -c 32`, 5 rounds | **1,985,581 req/s** · p50 0.012 ms · p99 0.024 ms | range 861k–2.06M req/s · 100k/100k ok |

#### Agent runtime metrics (`v0.3.0` Linux)

| Metric | Value | Notes |
|---|---:|---|
| MCP `tools/list` (`--tools all`, 17 tools) | 23,112 B · 12.27 ms cold-start | Full stdio `initialize` → `tools/list` round trip |
| MCP `tools/list` (`--tools core`, 7 tools) | **9,923 B (−57.1%)** · 13.70 ms cold-start | Slim context profile |
| MCP `tools/list` (`--read-only`, 8 tools) | **7,647 B (−66.9%)** · 12.81 ms cold-start | Safe exploration profile |
| `coagula list public_apis.coag.toml` | 14,675 B (78 reqs) · 1.01 ms | Unfiltered catalog |
| `coagula list ... --search gitlab` | **657 B (3 reqs, −95.5%)** · 2.03 ms | Filtered discovery |

`blood bench --samples 15` (`-O3`): **17.14 µs** per shape, **17.48 µs** per path extraction, **285.1 ns** per interpolation and redaction, **134.0 ns** per literal-secret scan, **498.1 ns** per GraphQL document inspection, and **5.69 µs** per GraphQL `__type` SDL format.

### macOS arm64 · Coagula 0.2.0

Apple M4 Max, macOS 26.7.4, Blood v0.0.23, release `-O3`. The [comparison harness](bench/compare_rivals.py) interleaves runs on the same machine. CLI times include process startup. The JSON test compares `coagula shape` with a `jq` query for types, record count, and a sample row. Their output formats differ.

| Workload | Coagula | Same-machine comparison |
|---|---:|---|
| Executable on disk | 10.53 MiB | `xh` + `oha` + `jq` total 18.49 MiB |
| JSON outline, 19.46 MiB with 150,000 records, 11 rounds | 10.20 ms · 29.9 MiB peak RSS | `jq 1.8.2` 188.21 ms · 200.0 MiB peak RSS |
| Local HTTP GET, 31 rounds | 4.83 ms | `xh 0.26.3` 6.80 ms · `curl 8.7.1` 6.85 ms |
| `--version`, 31 rounds | 4.52 ms | `xh` 3.86 ms · `curl` 6.77 ms |
| `-n 2000 -c 32`, 11 rounds | 178,115 req/s · p50 0.169 ms | `oha 1.17.0` 82,133 req/s · p50 0.263 ms |
| `-n 100000 -c 32`, 5 rounds | 203,170 req/s · p50 0.155 ms · p99 0.190 ms | `oha` 150,199 req/s · p50 0.211 ms · p99 0.252 ms |

The table shows medians. The short burst varied from 58k to 188k req/s for Coagula and 59k to 135k for `oha`. The sustained runs used plain HTTP/1.1, an 80-byte response, and a local C fixture. HTTPS and large responses use different workloads. `blood bench --samples 15` measured 24.49 µs per shape, 30.88 µs per path extraction, and 415.5 ns per interpolation and redaction.

### Windows x86-64 · historical results

These are the [measurements recorded on main](https://github.com/Siyfion/Coagula/commit/7ab8f3d9617bfd742a81d5610aff7e89edcd1af9) before 0.2.0 on an Intel Core i9-14900K running Windows 11 Pro 10.0.26300, release `-O3`. Both [Windows](bench/compare_rivals.ps1) and macOS/Linux use the same [C keep-alive fixture](bench/local_server.c) and round counts. Compare tools within each machine.

| Workload | Coagula | Same-machine comparison |
|---|---:|---|
| Executable on disk | 11.13 MiB | `xh` + `oha` + `jq` total 18.70 MiB |
| JSON outline, 150,000 records | 15.39 ms | `jq` 369.24 ms · PowerShell 2,507.99 ms |
| Local HTTP GET | 8.70 ms | `xh` 11.44 ms · `curl` 6.91 ms |
| `--version` | 7.03 ms | `xh` 8.50 ms · `oha` 6.30 ms · `curl` 5.75 ms |
| `-n 2000 -c 32`, 11 rounds | 367,721 req/s · p50 0.030 ms · p99 1.081 ms | `oha` 267,455 req/s · p50 0.058 ms · p99 1.491 ms |
| `-n 100000 -c 32`, 5 rounds | 689,807 req/s · p50 0.031 ms · p99 0.091 ms | `oha` 433,936 req/s · p50 0.063 ms · p99 0.217 ms |

```sh
# Put xh, oha and jq in bench/rivals/ and have a C compiler available.
mkdir -p target
blood build coagula.main --release -o target/coagula
python3 bench/compare_rivals.py
blood bench --samples 15
```

## Terminal workbench & archived desktop

`coagula tui` remains as a lightweight, zero-GPU terminal workbench for SSH sessions (scheduled to evolve into an Agent Flight Recorder in `v0.5`; see [ROADMAP.md](ROADMAP.md)). Use `./coagula tui collections/public_apis.coag.toml` — press `j`/`k` to select a request, `e` to switch environments, `Enter` or `r` to send, `b` to benchmark, `1`–`5` to switch tabs, and `q` or `Esc` to quit.

The `v0.2.2` native GPU desktop (`pkg/ui`, Metal / Direct3D 12 / Vulkan) has been retired from `main` so Coagula ships headless across Linux, macOS, and Windows with zero GPU dependencies. It is preserved permanently at git tag `v0.2.2` and branch [`desktop-archive`](https://github.com/Siyfion/Coagula/tree/desktop-archive).

![Archived v0.2.2 desktop workbench on macOS](docs/workbench-macos.png)

## Workspace architecture

| Package | Responsibility |
|---|---|
| [core](pkg/core) | Request and collection models, TOML, interpolation, policy, redaction, GraphQL document/SDL helpers, JSON scanning, cURL, diffs, and latency statistics |
| [engine](pkg/engine) | HTTP execution, sharded CLI load tests, races, safe recovery workflows, parallel diffs, response cache, and SQLite history |
| [mcp](pkg/mcp) | Policy-aware stdio server, 17 tool schemas, profile filtering (`all`/`core`/`read-only`), and cached inspection |
| [cli](pkg/cli) | One entry point for the CLI, MCP, and terminal workbench |
| [tui](pkg/tui) | Truecolor terminal workbench (zero GPU deps; evolving into an Agent Flight Recorder) |

The CLI load tester uses a direct HTTP/1.1 path where supported, with a reactor fallback. HTTPS uses `http.Client.Reactor`. Workers share request preparation and combine per-worker byte and status totals with the measured latencies for exact percentiles.

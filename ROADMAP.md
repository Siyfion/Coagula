# Coagula — Agent-First Roadmap

**Positioning:** **Coagula — the API runtime for AI agents.**  
**Status:** Active roadmap, grounded in `v0.3.0` and Blood `0.0.26`. Milestone 1 (`v0.3`) is complete.  
**Thesis:** *Give an agent an unfamiliar API. It should be able to discover the right operation, call it once, recover from mistakes without repeating writes, stay inside your security policy, and leave behind something the next agent can reuse.*

> **Security notice:** Blood's TLS and cryptography libraries are pre-alpha and unaudited. Target development, staging, CI, and authorized local services until an optional audited TLS backend lands. Redaction is heuristic — review history and cached responses before sharing them with a model.

---

## 1. Design Principles

1. **Agents are the primary user; humans govern, audit, and approve.** Where agent efficiency and traditional GUI ergonomics conflict, agent efficiency wins. Never trade away human *control* over credentials, egress rules, or consequential writes.
2. **Secrets never enter model context.** Not in tool arguments, not in tool results, not in transcripts. Host-bound OS environment references only.
3. **Send once; inspect, query, and recover by handle.** Pass a `response_id` instead of dumping megabytes of JSON into context or firing duplicate requests.
4. **Fail before sending, and write every error as a next action.** Errors are instructions to the calling agent.
5. **One capability, two doors.** Every core feature ships through both MCP and the CLI with identical JSON output, plus a thin `SKILL.md` for CLI-first agent harnesses.
6. **Headless wherever agents run.** Linux first, zero GPU/windowing dependencies, single native binary.
7. **Agent, model, and harness agnostic.** No LLM inside Coagula.
8. **Git as shared agent memory.** `.coag.toml` collections and sanitized replay fixtures let tomorrow's agent inherit what today's agent learned.

---

## 2. Surface Strategy

Coagula `v0.2.2` ships ~15,372 lines of Blood across six packages (`core`, `engine`, `mcp`, `cli`, `tui`, `ui`). Going agent-first eliminates dead weight:

| Surface | Code Size | Decision | Role |
| :--- | :--- | :--- | :--- |
| **MCP Server** | `pkg/mcp` (1,909 lines) | **Primary** | Primary agent runtime (compact shapes, `response_id` cache, host-bound secrets, write-back, policy). |
| **CLI** | `pkg/cli` (1,265 lines) | **Primary** | Full parity with MCP, identical JSON output, non-TTY defaults, `SKILL.md` for CLI-first harnesses & CI. |
| **Terminal UI** | `pkg/tui` (658 lines / ~4%) | **Keep & Repurpose (gated)** | Zero GPU deps; works over SSH alongside coding agents. Pivot from manual request editor into an **Agent Flight Recorder** (live traffic, policy denials, `response_id` inspection, replay saved repros). **Gate:** must prove everyday supervision value within two releases, or it gets removed too. |
| **Desktop GPU GUI** | `pkg/ui` (3,178 lines / ~21%) | **Retired in `v0.3.0`** | Preserved at tag `v0.2.2` and the `desktop-archive` branch. Removed from `main` in PR #21 (deps dropped 30 → 21, zero GPU/windowing deps). Unblocks prebuilt Linux `x86_64`/`arm64`, macOS `arm64`, and Windows `x86_64` binaries. |

---

## 3. What `v0.2.2` Already Nails (Protect & Amplify)

- **Send once, inspect offline:** `coagula_request`, `coagula_run_saved`, and `coagula_graphql` return a compact outline + `response_id` backed by a 64 MiB session cache; `coagula_inspect` slices, searches, and extracts without touching the network.
- **Shape inference & byte budgets:** `--shape --no-samples` turns a 19.46 MiB (150,000-object) JSON fixture into a **238-byte** outline in 7.40 ms on Linux i9-14900K (10.20 ms on M4 Max). Default 4 KiB output cap (64 KiB ceiling).
- **Fail-before-sending validation:** Missing OS env vars, unresolved `{{VAR}}` placeholders, and secret-redirect attempts abort before hitting the network.
- **Egress & prompt-injection defense:** `coagula-policy.toml` enforces host/method allowlists, blocks private IPs and cloud metadata (`169.254.169.254`), binds `[secrets]` to specific hostnames, and strips credentials on cross-origin redirects.
- **Native Blood performance:** Single ~10.3–11.1 MiB binary, ~2 ms MCP launch through `tools/list`, 2.06M req/s local HTTP/1.1 load on Linux i9-14900K (203k req/s on M4 Max, 690k req/s on Windows i9-14900K).
- **Shared SQLite history:** `coagula-history.db` already records an `actor` column and is shared across surfaces.

---

## 4. Milestone Roadmap

### Milestone 0 — Immediate Hygiene (Completed)

- [x] **Fix GitLab quickstart fields:** Updated `README.md` and `site/llms.txt` to extract `path_with_namespace` and `star_count` from `gitlab_project_rest` (instead of GitHub's `full_name` and `stargazers_count`), and added an automated regression test in `pkg/mcp/mcp_tests.blood` (`docs quickstart examples in README and llms.txt match public_apis and run offline`).
- [x] **Reframe docs & site:** Updated `README.md`, `site/index.html`, `site/app.js`, `site/llms.txt`, and `site/og-agent-runtime.png` to lead with **"Coagula — the API runtime for AI agents."**

---

### Milestone 1 — `v0.3`: The Headless Agent Runtime (Completed)

> **Exit criterion (met):** A single prebuilt headless binary ships with zero GPU dependencies (`9.36 MiB` Linux x86-64 release binary, 30 → 21 deps); an agent can discover, safely execute, recover from a bad extraction with **zero duplicate writes**, use host-bound secrets on every network tool, and persist verified requests to `.coag.toml`.

- [x] **1.1 Safe Workflow Recovery & GraphQL Error Separation (PR [#16](https://github.com/Siyfion/Coagula/pull/16)):** Separated `send`, `http_status`, `graphql_execution`, `extraction`, and `assertion`; scrubbed responses cached under `response_id` (keeping `secret: true` extracts in memory only); extraction/assertion failures return `retry_request: false` + `next_action: "inspect_cached_response"`; offline `from_response_id` step resume; uncertain POST transport handling (`allow_unsafe_retries` opt-in); `assert_no_graphql_errors` and independent `graphql_errors` surfacing.
- [x] **1.2 Secrets by Reference on Every Network Tool (PR [#17](https://github.com/Siyfion/Coagula/pull/17)):** Added `AuthRef` (`{secret, scheme: "bearer"|"basic"|"header", header?}`) with default-deny `[secrets]` host binding, `file`/`request`/`env`/`vars` on `graphql`, `introspect`, `bench`, `race`, and `diff` (`left_env`/`right_env`, `left_auth`/`right_auth`), and shared `same_request_origin` redirect guards.
- [x] **1.3 Agent Write-Back (PR [#18](https://github.com/Siyfion/Coagula/pull/18)):** Added `coagula_save_request`, `coagula_save_workflow`, and CLI `coagula save request|workflow` gated by `allow_collection_writes` (default `false`), resolved symlink containment in `workspace_roots`, literal-secret rejection (must use `{{VAR}}` + `env:OS_VAR`), in-place upserts, and atomic `.coag.toml` writes.
- [x] **1.4 Filtered Discovery, GraphQL Fixes, Policy & `dry_run` (PR [#19](https://github.com/Siyfion/Coagula/pull/19)):** Added `search`/`limit`/`cursor` pagination to `coagula_list_collection` (**−95.5% wire size** on `public_apis.coag.toml` filtered to `gitlab`), upgraded `TYPE_QUERY` to 7 `ofType` levels with deprecation metadata and compact SDL formatting + per-endpoint schema cache (`refresh: true`), added comment/string-safe `inspect_graphql_document` and `[graphql]` policy (`allow_mutations`, `allowed_operations`, `max_depth`), and added `dry_run: true` across all 6 network tools.
- [x] **1.5 Read-Only Exploration Tools & Slim MCP Profile (PR [#20](https://github.com/Siyfion/Coagula/pull/20)):** Added `coagula_get` (`GET`/`HEAD`/`OPTIONS`) and `coagula_graphql_query` (rejects mutations/subscriptions) annotated `read_only=true, destructive=false`, plus `--tools core` (**7 tools, −57.1% wire `tools/list`**), `--read-only` (**8 tools, −66.9% wire `tools/list`**, policy clamped), and `--tools all` (17 tools).
- [x] **1.6 Headless Cut, Linux Release Binaries & CLI Parity (PR [#21](https://github.com/Siyfion/Coagula/pull/21)):** Archived `v0.2.2` to `desktop-archive`, removed `pkg/ui/` (−3,315 lines), relocked `package.lock` (30 → 21 deps), added CLI `list`/`introspect`/`tools`, retired `coagula ui` with migration message, added [`SKILL.md`](SKILL.md), and updated `.github/workflows/release.yml` for `linux-x86_64`, `linux-arm64`, `macos-arm64`, and `windows-x86_64` with headless container smoke tests.

---

### Milestone 2 — `v0.4`: Durable Memory, Local Queries, OpenAPI & Pagination

1. **Durable Cross-Process Response Store + CLI `inspect`:** Persist redacted bodies content-addressed alongside `coagula-history.db` (moving beyond the 16-entry / 64 MiB in-memory cache in `pkg/engine/cache.blood` and 512-byte preview in `history.blood`). Policy-controlled via `[store]` (`persist`, `max_bytes`, `ttl_hours`, per-host opt-out). Process B and CLI `coagula inspect ID` can read what Process A fetched.
2. **Declarative Local Query Engine + Sampling Disclosure:** Add `op: "query"` to `coagula_inspect` (`from`, `where`, `select`, `order_by`, `group_by`, `limit`, then cross-`response_id` joins). Report `rows_scanned`, `rows_matched`, `sampling_coverage`, and distinguish sampled vs exhaustive profiles so a unique field on row 150,000 is never silently missed.
3. **Token-Budgeted OpenAPI 3 Discovery & Pre-Flight Validation:** `coagula import openapi URL|FILE`, `coagula_spec_search` / `coagula_spec_describe` returning compact operation outlines (never dumping 2 MiB specs into context), and local pre-flight validation (REST vs OpenAPI, GraphQL vs cached SDL).
4. **Budgeted Auto-Pagination & Rate-Limit Awareness:** Follow `Link: rel="next"`, offset/cursor params, and GraphQL `pageInfo.endCursor` within declared page/byte/time caps; check egress policy on every hop; detect repeated cursors; honor `Retry-After` headers (currently surfaced in `server.blood:445-457` but ignored by `workflow_runner.blood:224,258-263`).
5. **Shape-to-Types Codegen:** `coagula shape --emit ts|zod|rust|pydantic` turning inferred optional (`?`) and nullable (`| null`) outlines directly into code artifacts.

---

### Milestone 3 — `v0.5`: Universal Protocol Runtime & TUI Flight Recorder

1. **Coagula as an MCP Client:** Policy-allowlisted upstream MCP targets (stdio commands strictly from policy, never arbitrary agent strings; plus Streamable HTTP). Add `coagula_mcp_list` (including estimated token cost), `coagula_mcp_call` (cached with `response_id`), `coagula_mcp_diff` (schema and description-drift detection), and `bench`/`race` for MCP tools.
2. **Cross-Protocol Contract Diff:** Extend `coagula_diff` to compare existing `response_id`s or independent saved REST, GraphQL, and MCP operations through explicit field mappings, distinguishing real drift from incomplete pagination or differing permissions.
3. **Bounded Streaming & Async:** `coagula_stream` for SSE/NDJSON/WebSockets (`max_events`, `timeout_ms`, `stop_on_regex`, TTFE & inter-chunk latency, aggregated event shape), `poll_until` workflow steps, and a short-lived policy-scoped webhook catcher feeding into the `response_id` cache.
4. **TUI Flight Recorder (Earn-Its-Keep Gate):** Repurpose `pkg/tui` + `coagula watch` into a live human supervision dashboard: streaming tail of `coagula-history.db` (agent/session, tool, latency, policy denials), inline inspection of any `response_id`, and review/replay of agent-saved `.coag.toml` repros. If it does not earn daily use over `coagula history` + `git diff`, retire `pkg/tui` too.

---

### Milestone 4 — `v0.6`: Zero-Code MCP Gateway, Replay & Production Path

1. **`.coag.toml` → Dynamic Typed MCP Tool Compiler:** `coagula mcp --expose-collection api.coag.toml` projects reviewed requests/workflows as first-class MCP tools with strict `inputSchema`, `outputSchema`, `structuredContent`, and strict isolation (unpublished workflows cannot be called through generic tools). Optional live-reload via `notifications/tools/list_changed`.
2. **Sanitized VCR Record/Replay Fixtures:** Opt-in, field-allowlisted fixtures with planted-secret export checks for deterministic offline CI replay.
3. **Full MCP Spec Surface:** Resources (`coagula://collection/...`, `coagula://response/<id>`, `coagula://schema/<host>`), reusable Prompts, structured tool results, progress/cancellation, and an authenticated Streamable HTTP server transport for containerized/remote multi-agent setups.
4. **Engine-Managed Auth & Optional Audited TLS:** Declarative OAuth2 client-credentials / PKCE / refresh, AWS SigV4, and mTLS handled silently in the engine; plus an optional compile-time/FFI audited TLS backend (OS native TLS, `rustls`, or BoringSSL) to lift the dev/staging restriction.

---

## 5. North-Star Evaluation

**Flagship end-to-end scenario:**
> *"Which merge requests are blocked by failing pipelines, and does our MCP tool miss any?"*

1. Discover the relevant GraphQL query, REST operations, and configured MCP tool with filtered search.
2. Fetch merge requests via GraphQL with bounded cursor pagination; fetch failed jobs via REST only where needed.
3. Join locally on explicit project/pipeline keys (full payloads never enter model context).
4. Call the upstream MCP tool with equivalent scope and report real discrepancies vs incomplete coverage.
5. Save the reviewed workflow and a sanitized replay fixture in Git.

**Primary metric:** **Cost per verified task** = (total tokens + turns + retries + failed attempts) / verified successes. A duplicate write, exposed credential, or falsely complete result counts as a failed run. Benchmark `curl`+`jq` vs `v0.2.2` vs each candidate release across both frontier and smaller models.

---

## 6. Day 1 Starter Checklist (Completed)

1. [x] Fix the GitLab quickstart fields in `README.md` and `site/llms.txt` (`path_with_namespace`, `star_count`). (PR #15)
2. [x] Add the duplicate-POST regression test and fix workflow recovery in `pkg/engine/workflow_runner.blood`. (PR #16)
3. [x] Add `search`, `limit`, and `cursor` to `coagula_list_collection` in `pkg/mcp/server.blood`. (PR #19)
4. [x] Tag/branch `desktop-archive` from `v0.2.2`, strip `pkg/ui` from `workspace.blood` and `pkg/cli/package.blood`, and add the headless `linux-x86_64` + `linux-arm64` builds to `.github/workflows/release.yml`. (PR #21)

# Coagula — Agent-First Roadmap

**Positioning:** **Coagula — the API runtime for AI agents.**  
**Status:** Active roadmap, grounded in `v0.2.2` (`bbb46fa`) and Blood `0.0.26`.  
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
| **Desktop GPU GUI** | `pkg/ui` (3,178 lines / ~21%) | **Retire after `v0.2.2`** | Preserved at tag `v0.2.2` and a `desktop-archive` branch. Removed from `main` in `v0.3` once CLI/MCP collection write-back lands. Removes `wgpu-native` baggage (`anomalyco/blood#5959`, `#180`), unblocks prebuilt Linux binaries immediately, and cuts refactoring tax across `workspace.blood`. |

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

### Milestone 1 — `v0.3`: The Headless Agent Runtime (Target: ~2 weeks)

> **Exit criterion:** A single prebuilt headless Linux binary ships with zero GPU dependencies; an agent can discover, safely execute, recover from a bad extraction with **zero duplicate writes**, use host-bound secrets on every network tool, and persist verified requests to `.coag.toml`.

#### 1.1 Safe Workflow Recovery & GraphQL Error Separation (P0)
- **Problem & Evidence:**
  - In `pkg/engine/workflow_runner.blood:260-336`, when `step.max_retries > 0`, a failed `extract` or `assertion_failure` *after* HTTP 200 loops and re-executes `execute_with_env_and_policy`. A typo in a JSON path can create a duplicate `POST`.
  - A workflow asserting only `assert_status = 200` passes even when a GraphQL response carries top-level `errors` and null `data`.
- **Design:**
  - Separate outcomes into distinct fields: `send`, `http_status`, `graphql_execution`, `extraction`, and `assertion`.
  - Cache the scrubbed step response under a `response_id` (keeping `secret: true` extracts solely inside engine memory, never in the agent-visible cache).
  - On extraction/assertion failure after a received response, return structured recovery (`retry_request: false`, `next_action: "inspect_cached_response"`) and let the agent resume from the next step with a corrected path without resending.
  - Mark uncertain transport outcomes as uncertain — never auto-resend non-idempotent writes without an explicit idempotency guarantee.
  - Expose GraphQL `errors` independently of HTTP 200 in workflow assertions.
- **Done when:** A local fixture returning HTTP 200 `{"record_id":15}` with a deliberately wrong extract path and `max_retries = 1` observes **exactly 1 POST**. Correcting the path resumes offline. Cache eviction reports missing evidence rather than resending.

#### 1.2 Secrets by Reference on Every Network Tool (P0)
- **Problem & Evidence:** Only `coagula_run_saved` and `coagula_workflow_run` resolve secrets server-side. `coagula_request` (`pkg/mcp/server.blood:695`), `coagula_graphql` (`:1132`), `coagula_graphql_introspect` (`:1170`), `coagula_bench` (`:1014-1025`), `coagula_race` (`:1065-1069`), and `coagula_diff` (`pkg/engine/executor.blood:357`) run with an empty `Environment.new(...)`, forcing agents to paste literal tokens into tool arguments.
- **Design:**
  - Accept `file`, `request`, `env`, and `vars` on `graphql`, `introspect`, `bench`, `race`, and `diff` (`left_env` / `right_env`, each with its own secrets).
  - Add an ad-hoc `auth: { secret, scheme }` reference (e.g., `bearer`) injected only when `[secrets]` in `coagula-policy.toml` authorizes that secret for the destination host.
  - Reuse the `same_request_origin` guard (`pkg/mcp/server.blood:714-733`) so `vars` can never redirect a secret to a different origin.
- **Done when:** An agent can introspect, query, bench, race, and diff an authenticated endpoint with zero credentials in any tool argument or result, and a secret bound to host A is refused for host B on every tool.

#### 1.3 Agent Write-Back (`coagula_save_request`, `coagula_save_workflow`, CLI `save`) (P0)
- **Problem & Evidence:** No MCP tool or CLI subcommand writes `.coag.toml`. `serialize_collection_toml` (`pkg/core/collection.blood:222`) is only persisted by the desktop UI (`pkg/ui/state.blood:766`). Removing `pkg/ui` requires CLI/MCP write-back first.
- **Design:**
  - Add `coagula_save_request` (from inline spec or `from_response_id`) and `coagula_save_workflow`, plus CLI `coagula save` equivalents.
  - Guardrails: enforce `workspace_roots`, explicit policy opt-in (`allow_collection_writes`), atomic writes, deterministic key ordering for clean Git diffs, required `description`, and hard rejection of literal secrets (must use `env:VAR`).
- **Done when:** Agent A saves a request, Agent B in a fresh session discovers and runs it via `coagula_list_collection` + `coagula_run_saved`, and the Git diff is minimal with zero secret literals.

#### 1.4 Filtered Collection Discovery, GraphQL Fixes & `dry_run` (P0)
- **Problem & Evidence:**
  - `coagula_list_collection` (`pkg/mcp/server.blood:778-808`) dumps every entry unpaginated (78 entries in `public_apis.coag.toml` cost 3,909 tokens vs ~166 tokens filtered — a 95.8% reduction).
  - `TYPE_QUERY` (`pkg/mcp/server.blood:1135`) only fetches 3 `ofType` levels for args/inputFields, truncating `[ID!]!`. `handle_introspect` (`:1156-1207`) always hits the network even when only `search` changes.
  - HTTP `allowed_methods` breaks on GraphQL because both reads and destructive mutations use `POST`.
- **Design:**
  - Add `search`, `limit`, and `cursor` to `coagula_list_collection` (and CLI `list`).
  - Fetch 7+ `ofType` levels, render compact SDL signatures (e.g., `project(fullPath: ID!): Project`), include deprecation metadata, and cache introspected schemas per endpoint (`refresh: true` to bypass).
  - Add GraphQL policy controls: `allow_graphql_mutations = false`, operation allowlists, and query depth caps.
  - Add `dry_run: true` on network tools returning the resolved request (secrets masked) plus the policy verdict without sending.
- **Done when:** Searching `public_apis.coag.toml` for `gitlab` returns only the 3 matching entries offline; `[ID!]!` resolves its inner named type; a second `introspect` call sends zero network requests; mutations are blocked when `allow_graphql_mutations = false`.

#### 1.5 Read-Only Exploration Tools & Slim MCP Profile (P1)
- **Problem & Evidence:** `make_tool` (`pkg/mcp/server.blood:303-320`) registers `coagula_request`, `coagula_run_saved`, and `coagula_graphql` (`:325-405`) with `read_only = false, destructive = true` regardless of method, so harnesses that auto-approve read-only tools still prompt on every GET. The full 13-tool catalog costs ~2,946 tokens upfront.
- **Design:**
  - Add `coagula_get` (`GET`/`HEAD`/`OPTIONS` only) and `coagula_graphql_query` (rejects mutation documents), annotated `read_only = true, destructive = false`.
  - Add `coagula mcp --read-only` (registers read tools only and clamps `allowed_methods`) and `coagula mcp --tools core|all` (slimming upfront catalog cost by ≥50%).
- **Done when:** A harness auto-approving read-only tools explores APIs without prompting, while writes remain gated by both annotations and policy.

#### 1.6 Headless Cut, Linux Release Binaries & CLI Parity (P0)
- **Problem & Evidence:** `.github/workflows/release.yml:70-84` ships only `macos-arm64` and `windows-x86_64`, waiting on Linux Vulkan desktop validation. `pkg/cli/main.blood` lacks `list`, `introspect`, and `tools --json`.
- **Design:**
  - Tag/branch `desktop-archive` at `v0.2.2`, then remove `pkg/ui` from `workspace.blood` and `pkg/cli/package.blood`.
  - Add prebuilt `linux-x86_64` archive + clean container smoke test (`--version` and MCP `tools/list`) to `.github/workflows/release.yml`.
  - Add CLI `list`, `introspect`, `tools --json`, default to JSON + no color when stdout is not a TTY, and ship a compact `SKILL.md` for CLI-first agent harnesses.
- **Done when:** In a fresh Linux container with no toolchain and no GPU libraries, downloading the release binary and running `coagula mcp` succeeds.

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

## 6. Day 1 Starter Checklist

1. Fix the GitLab quickstart fields in `README.md` and `site/llms.txt` (`path_with_namespace`, `star_count`).
2. Add the duplicate-POST regression test and fix workflow recovery in `pkg/engine/workflow_runner.blood`.
3. Add `search`, `limit`, and `cursor` to `coagula_list_collection` in `pkg/mcp/server.blood`.
4. Tag/branch `desktop-archive` from `v0.2.2`, strip `pkg/ui` from `workspace.blood` and `pkg/cli/package.blood`, and add the headless `linux-x86_64` build to `.github/workflows/release.yml`.

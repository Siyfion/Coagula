# Coagula Launch Video — Audio-First Voiceover Script (Google AI Studio · `Algieba`)

Generate the voiceover **first**, download the `.wav`, and then lock every Bloodshot visual cut, laser sweep, badge stamp, and bar race to the actual measured audio timings.

## Google AI Studio Settings
1. Open **Google AI Studio** → left sidebar **Audio** → **Single-speaker audio**.
2. **Voice:** **`Algieba`** (smooth, calm, composed).
3. **Temperature:** `0.4`–`0.6`.
4. **Style instructions** *(paste verbatim)*:
```text
Speak in a calm, dry, understated, matter-of-fact tech-founder tone — like a quiet, confident demo narration with zero hype or salesperson energy. Keep a brisk, crisp conversational pace (~155 words per minute) with a clean, full 1-second pause at every line break. Pronounce "Coagula" as "co-AG-yoo-la", "jq" as "J-Q", "oha" as "OH-ha", "SSRF" as "S-S-R-F", "MCP" as "M-C-P", "TOML" as "TOM-el", and "coagula dot dev" cleanly.
```

## Updated script for macOS M4 Max and Windows i9-14900K
```text
We built an API workbench in Blood.

It's called Coagula. Zero Electron. Zero garbage collector.

We killed Electron. Login walls. First, some numbers.

Electron API clients take three hundred fifty megabytes.

Coagula is about eleven megabytes — around thirty-two times smaller.

Give it twenty megabytes of JSON. It scans the schema in one pass — about eighteen and a half times as fast as C jq on macOS, twenty-four times as fast on Windows.

Its built-in load bench pushes two hundred three thousand requests a second on an M4 Max — and six hundred ninety thousand on Windows. Over one point three to one point six times faster than Rust oha, with zero unsafe code.

Same binary ships a thirteen-tool MCP server that redacts secrets and blocks SSRF, right beside a native GPU workbench.

CLI, GPU UI, terminal UI, MCP, load bench, and Git TOML — one binary.

Coagula. Open source, MIT. Download it at coagula dot dev.
```

## Benchmark references

Both measurements use `bench/local_server.c` for HTTP. The macOS figures are from Coagula 0.2.0. The Windows figures come from the previous build. See the [benchmark notes](../README.md#benchmarks) for setup and scope.

| Metric | macOS arm64 (M4 Max) | Windows x86-64 (i9-14900K) |
| --- | --- | --- |
| Single all-in-one binary | **10.53 MiB** (`43%` < `xh+oha+jq`) | **11.13 MiB** (`40%` < `xh+oha+jq`) |
| 19.46 MiB JSON `--shape` (150k records) | **10.20 ms** (**18.5×** `jq`) | **15.39 ms** (**24.0×** `jq`, **163.0×** PowerShell) |
| Single local HTTP GET (31 rounds) | **4.83 ms** (**1.41×** `xh`) | **8.70 ms** (**1.31×** `xh`) |
| Sustained load (`-n 100k -c 32`, 5 rounds) | **203,170 req/s** (**1.35×** `oha`) | **689,807 req/s** (**1.59×** `oha`, p50 `0.031 ms`) |
| GPU desktop memory | Not measured in this run | **106.23 MiB** working set |

## After Generating the Audio
Download the `.wav` from Google AI Studio and save it to:
`C:\Users\siyfi\Documents\Code\Blood\Coagula\video\vo_raw.wav`
(or pass the downloaded file path). Next pass: auto-slice each line, measure exact millisecond boundaries, align every Bloodshot act/cut/laser/bar to your actual `Algieba` take, duck the 120 BPM soundtrack cleanly under the voice, and render the final synced 1080p60 MP4!

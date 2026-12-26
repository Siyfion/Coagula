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

## Updated Script *(Fresh Verified macOS M4 Max + Windows i9-14900K Numbers)*
```text
We built an API workbench in Blood.

It's called Coagula. Zero Electron. Zero garbage collector.

We killed Electron. Login walls. First, some numbers.

Electron API clients take three hundred fifty megabytes.

Coagula is about eleven megabytes — around thirty-two times smaller.

Give it twenty megabytes of JSON. It scans the schema in one pass — nineteen times faster than C jq on macOS, twenty-four times faster on Windows.

Its built-in load bench pushes two hundred five thousand requests a second on an M4 Max — and six hundred ninety thousand on Windows. Over one point three to one point six times faster than Rust oha, with zero unsafe code.

Same binary ships a thirteen-tool MCP server that redacts secrets and blocks SSRF, right beside a native GPU workbench.

CLI, GPU UI, terminal UI, MCP, load bench, and Git TOML — one binary.

Coagula. Open source, MIT. Download it at coagula dot dev.
```

## Reference Numbers Behind Every Line (Like-for-Like `bench/local_server.c`)

| Metric | macOS arm64 (M4 Max) | Windows x86-64 (i9-14900K) |
| --- | --- | --- |
| Single all-in-one binary | **10.53 MiB** (`43%` < `xh+oha+jq`) | **11.13 MiB** (`40%` < `xh+oha+jq`) |
| 20 MiB JSON `--shape` (150k records) | **9.86 ms** (**19.2×** `jq`) | **15.39 ms** (**24.0×** `jq`, **163.0×** PowerShell) |
| Single local HTTP GET (31 rounds) | **4.60 ms** (**1.41×** `xh`) | **8.70 ms** (**1.31×** `xh`) |
| Sustained load (`-n 100k -c 32`, 5 rounds) | **205,315 req/s** (**1.38×** `oha`) | **689,807 req/s** (**1.59×** `oha`, p50 `0.031 ms`) |
| GPU Desktop UI RSS | **97.9 MiB** | **106.2 MiB** |

## After Generating the Audio
Download the `.wav` from Google AI Studio and save it to:
`C:\Users\siyfi\Documents\Code\Blood\Coagula\video\vo_raw.wav`
(or pass the downloaded file path). Next pass: auto-slice each line, measure exact millisecond boundaries, align every Bloodshot act/cut/laser/bar to your actual `Algieba` take, duck the 120 BPM soundtrack cleanly under the voice, and render the final synced 1080p60 MP4!

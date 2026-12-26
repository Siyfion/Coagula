# Coagula Launch Film — v3 Audio-Locked Director's Cut (Bloodshot)

The 68-second 1080p60 launch announcement film for **Coagula** is authored 100% in Blood using [Bloodshot](https://github.com/anomalyco/bloodshot) — combining Bloodshot's native `InkWater` backdrop, `CausticDrop` ruby-glass shader, volumetric `OpticalBeam` laser scans, `CausticBar` hatched benchmark bars, and `CinemaGrade.crimson_cinema()` 35mm halation/bloom, locked millisecond-for-millisecond to the `Algieba` voiceover + Gothic Cathedral Choir `"COAGULA"` drop.

The film shows the launch build. See the [current benchmarks](../README.md#benchmarks) and [desktop screenshot](../docs/workbench-macos.png) for the latest version.

## Film Structure (68.0 s · 120 BPM · 4,080 Frames @ 1920×1080 60fps)

| Act | Time | Content |
| --- | --- | --- |
| 1A | `00:00.0 – 00:04.0` | Cold open (`"We built an API workbench in Blood. And it's called..."`) + descending ruby `CausticDrop` over dark-wine `InkWater` |
| 1B | `00:04.0 – 00:08.5` | **Gothic Cathedral Choir `"CO-AA-GYOO-LAAAA..."` drop** — volumetric `OpticalBeam` waterline slash erupting glowing Georgia Bold **`COAGULA`** |
| 1C | `00:08.5 – 00:12.2` | Beat 17 120 BPM synth groove kicks in + `ZERO ELECTRON. ZERO GARBAGE COLLECTOR.` |
| 2 | `00:12.2 – 00:16.8` | Phrase-locked kinetic slams: `WE KILLED ELECTRON.` → `LOGIN WALLS.` → `FIRST, SOME NUMBERS.` |
| 3 | `00:16.8 – 00:24.6` | Proportional 32-unit footprint collapse: `350 MB+` (`ELECTRON API CLIENTS`) → **`10.5 MiB macOS · 11.1 MiB Win`** (`~32× SMALLER`) |
| 4 | `00:24.6 – 00:34.1` | Volumetric `OpticalBeam` laser sweeps 20 MiB JSON block + `CausticBar` race → **`19.2×`** (macOS `9.86 ms`) & **`24.0×`** (Windows `15.39 ms`) vs C `jq 1.8.2` (`163×` vs PowerShell) |
| 5 | `00:34.1 – 00:46.8` | Highlighted `$ coagula bench -n 100000 -c 32` + dual-OS sustained counter **`205,315/s`** (M4 Max) → **`689,807/s`** (Windows i9) + 6-row `CausticBar` histogram + **`1.38× – 1.59× FASTER THAN RUST OHA · ZERO UNSAFE CODE`** |
| 6 | `00:46.8 – 00:54.4` | Split-screen `>_ AGENT SESSION` (`REDACTED PRE-TRUNCATE`, `IMDS / SSRF BLOCKED`, `0 network calls · SQLite`) + live **Native GPU Workbench** screenshot (`97.9 MiB RSS`) |
| 7 | `00:54.4 – 01:01.8` | Word-synced glowing circuit bus: **`ONE BINARY. SIX SURFACES.`** (CLI · GPU UI · TUI · 13-tool MCP · 690k Load Bench · Git `.coag.toml`) |
| 8 | `01:01.8 – 01:08.0` | Final **`COAGULA` / `COAGULA.DEV`** lockup (`github.com/Siyfion/coagula · MIT · written 100% in Blood`) |

## Reproduce Locally with Bloodshot

1. Stage the UI screenshot, assembled voiceover master (`target/coagula_vo.wav`), and film source into your Bloodshot repo:
   ```powershell
   Copy-Item path\to\Coagula\docs\workbench-macos.png target\coagula_ui_macos.png
   Copy-Item path\to\Coagula\video\coagula_launch.blood src\examples\flagship\coagula_launch.blood
   ```
2. Verify on CPU (`CLEAN`, 4,080 frames, 0 findings) and render (single pass or 4 parallel `--chunk k/4` workers on multi-core Windows):
   ```powershell
   . .\target\win\env.ps1
   .\scripts\bloodshot.cmd verify coagula_launch
   .\scripts\bloodshot.cmd render coagula_launch target/coagula_launch_v3.mp4 --shutter-samples 1
   ```

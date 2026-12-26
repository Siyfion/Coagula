# Coagula Launch Film — v2 Director's Cut (Bloodshot)

The 32-second 1080p60 launch announcement video for **Coagula** is authored 100% in Blood using [Bloodshot](https://github.com/anomalyco/bloodshot) — combining Bloodshot's native `InkWater` backdrop, `CausticDrop` ruby-glass shader, volumetric `OpticalBeam` laser scans, `CausticBar` hatched benchmark bars, and `CinemaGrade.crimson_cinema()` 35mm halation/bloom.

## Film Structure (120 BPM · 64 Beats · 1,920 Frames @ 1920×1080 60fps · 8× Hann Shutter)

| Act | Time | Beats | Content |
| --- | --- | --- | --- |
| 1 | `00:00 – 00:05` | `0 – 10` | Swirling dark-wine `InkWater` + descending ruby-glass `CausticDrop` → Beat 4 `OpticalBeam` plasma slash revealing glowing Georgia Bold **`COAGULA`** |
| 2 | `00:05 – 00:07` | `10 – 14` | 4 rapid 1-beat kinetic slams: `WE KILLED` → `ELECTRON.` → `LOGIN WALLS.` → `FIRST, SOME NUMBERS.` |
| 3 | `00:07 – 00:11` | `14 – 22` | Proportional 32-unit footprint collapse: `350 MB` (`ELECTRON CLIENT`) → `10.8 MB` (`32.4× SMALLER`) leaving 1 glowing crimson unit with a `CausticDrop` |
| 4 | `00:11 – 00:16` | `22 – 32` | Volumetric crimson `OpticalBeam` sweeps 20 MiB JSON block + `CausticBar` race (`22.9 ms` vs `jq 1.8.2 370.5 ms` vs `PowerShell 2,540.1 ms`) → **`16.2× AS FAST`** |
| 5 | `00:16 – 00:21` | `32 – 42` | Highlighted `$ coagula bench -n 2000 -c 32` + **`174,082 req/s`** (`p50 0.063 ms`, `p99 3.808 ms`) + 6-row glowing `CausticBar` histogram + `COAGULA vs RUST OHA 1.17` banner |
| 6 | `00:21 – 00:26` | `42 – 52` | Split-screen `>_ AGENT SESSION` (`REDACTED PRE-TRUNCATE`, `IMDS / SSRF BLOCKED`, `0 network calls · SQLite`) + live **Native GPU Workbench** screenshot (`98.96 MiB RSS`) |
| 7 | `00:26 – 00:29` | `52 – 58` | Glowing circuit bus network: **`ONE BINARY. SIX SURFACES.`** (CLI · GPU UI · TUI · 13-tool MCP · 174k Load Bench · Git `.coag.toml`) |
| 8 | `00:29 – 00:32` | `58 – 64` | Final **`COAGULA` / `COAGULA.DEV`** lockup (`github.com/Siyfion/coagula · MIT · written 100% in Blood`) |

## Optional Voiceover Auto-Mix

See [voiceover_script.md](voiceover_script.md) for the exact timestamped dry narration script and beat cues. Drop a 48 kHz WAV at `target/coagula_vo.wav` in your Bloodshot checkout before rendering — `coagula_launch.blood` automatically layers it at `0 dB` and ducks the 120 BPM score to `-15.5 dB`.

## Reproduce Locally with Bloodshot

1. Clone and set up [Bloodshot](https://github.com/anomalyco/bloodshot) (`./scripts/bloodshot setup` or `.\scripts\windows-setup.ps1` on Windows).
2. Stage the UI screenshot and film source into the Bloodshot repo:
   ```powershell
   Copy-Item path\to\Coagula\docs\workbench-preview.png target\coagula_ui_plate.png
   Copy-Item path\to\Coagula\video\coagula_launch.blood src\examples\flagship\coagula_launch.blood
   ```
3. Verify on CPU (`CLEAN`, 1,920 frames, 0 findings) and render the 1080p60 MP4:
   ```powershell
   . .\target\win\env.ps1
   .\scripts\bloodshot.cmd verify coagula_launch
   .\scripts\bloodshot.cmd render coagula_launch target/coagula_launch_v2.mp4
   ```

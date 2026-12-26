# Coagula Launch Film (Bloodshot)

The 24-second 1080p60 launch announcement video for **Coagula** is authored 100% in Blood using [Bloodshot](https://github.com/anomalyco/bloodshot) — zero After Effects, zero external stock audio, and deterministic frame-by-frame CPU + GPU verification.

## Film Structure (120 BPM · 48 Beats · 1,440 Frames @ 1920×1080 60fps · 8× Shutter)

| Act | Time | Beats | Content |
| --- | --- | --- | --- |
| 1 | `00:00 – 00:04` | `0 – 8` | Electron API client RAM climb (`380 MB → 1.14 GB`) sliced by an arterial crimson drop on Beat 6 |
| 2 | `00:04 – 00:08` | `8 – 16` | **COAGULA** title slam + staggered stamps (`10.8 MB BINARY`, `ZERO ELECTRON`, `ZERO GC PAUSES`, `100% BLOOD`) |
| 3 | `00:08 – 00:12` | `16 – 24` | Live Native GPU Workbench screenshot (`98.96 MiB RSS · 6.95 ms START`) + feature pills |
| 4 | `00:12 – 00:16` | `24 – 32` | 20 MiB JSON benchmark race: `coagula shape` (`22.9 ms`, `849 MiB/s`) vs `jq 1.8.2` (`370.5 ms`) vs PowerShell (`2,540 ms`) → **16.2× FASTER THAN C JQ** |
| 5 | `00:16 – 00:20` | `32 – 40` | Sharded 8-reactor concurrent load bench (`174,082 req/s`, `p50 0.063 ms`, `p99 3.808 ms`) beating Rust `oha 1.17` + live 6-row crimson latency histogram |
| 6A | `00:20 – 00:22` | `40 – 44` | 13-tool native MCP server + egress firewall (`REDACTED` + `IMDS BLOCKED` stamps) |
| 6B | `00:22 – 00:24` | `44 – 48` | Final hero lockup (`COAGULA.DEV`, `github.com/Siyfion/coagula · MIT · written 100% in Blood`) |

## Reproduce Locally with Bloodshot

1. Clone and set up [Bloodshot](https://github.com/anomalyco/bloodshot) (`./scripts/bloodshot setup` or `.\scripts\windows-setup.ps1` on Windows).
2. Stage the UI screenshot and film source into the Bloodshot repo:
   ```powershell
   Copy-Item path\to\Coagula\docs\workbench-preview.png target\coagula_ui_plate.png
   Copy-Item path\to\Coagula\video\coagula_launch.blood src\examples\flagship\coagula_launch.blood
   ```
3. Verify on CPU (`CLEAN`, 1,440 frames, 0 findings) and render the 1080p60 MP4:
   ```powershell
   . .\target\win\env.ps1
   .\scripts\bloodshot.cmd verify coagula_launch
   .\scripts\bloodshot.cmd render coagula_launch target/coagula_launch.mp4
   ```

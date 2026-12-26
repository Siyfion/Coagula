# Coagula Launch Video — Voiceover Script (`32.0 s` · `120 BPM` · `64 Beats`)

Styled after the dry, understated narration in the **Blood** and **Bloodshot** launch films — calm, factual, zero hype. Drop a 48 kHz WAV recording at `target/coagula_vo.wav` inside your Bloodshot checkout and re-run the render: `coagula_launch.blood` automatically detects it, places it at `t = 0`, and **ducks the music bed from `-10.0 dB` down to `-15.5 dB`**.

## Recording / ElevenLabs Direction
- **Tone:** Dry, composed, conversational, slightly deadpan (think Kit Langton's Blood launch video — calm authority, slight smile on the punchlines).
- **Pace:** ~135–145 WPM with clean silence on impact beats (Beat 4, Beat 13, Beat 19, Beat 27, Beat 35, Beat 58).
- **Format:** Mono or stereo **48,000 Hz, 16-bit PCM WAV** (`target/coagula_vo.wav`), peak-normalized around `-3 dBFS`, trimmed to **32.0 s** (or shorter — tail stays silent).

---

## Beat-Synced Script

| Timestamp | Beats | Act | On-Screen Visual | Spoken Line |
| --- | --- | --- | --- | --- |
| `00:00.3 – 00:01.8` | `0.6 – 3.6` | Act 1 | Ruby `CausticDrop` descending over dark-wine `InkWater` | *"We built an API workbench in Blood."* |
| `00:02.0 – 00:02.3` | `4.0` | Act 1 | *(Hit! Laser slash + glowing Georgia Bold `COAGULA`)* | *(pause — let the drop land)* |
| `00:02.6 – 00:04.7` | `5.2 – 9.4` | Act 1 | `COAGULA` + subtitle | *"It's called Coagula. Zero Electron, zero garbage collector."* |
| `00:05.0 – 00:06.8` | `10 – 13.6` | Act 2 | `WE KILLED` → `ELECTRON.` → `LOGIN WALLS.` → `FIRST, SOME NUMBERS.` | *"We killed Electron. Login walls. First, some numbers."* |
| `00:07.0 – 00:08.4` | `14 – 16.8` | Act 3 | `350 MB` (`ELECTRON CLIENT`) + 32-unit grid | *"A typical Electron client? Three hundred fifty megabytes."* |
| `00:08.5 – 00:10.7` | `17 – 21.4` | Act 3 | Hard cut → `10.8 MB` (`32.4x SMALLER`), 1 glowing unit | *"Coagula is ten point eight. Thirty-two times smaller."* |
| `00:11.2 – 00:13.3` | `22.4 – 26.6` | Act 4 | Laser sweeps 20 MiB JSON block + `CausticBar` race | *"Give it twenty megabytes of JSON. Watch the schema scan."* |
| `00:13.6 – 00:15.7` | `27.2 – 31.4` | Act 4 | `16.2x AS FAST` (`22.9 ms` vs `370.5 ms` `jq`) | *"Sixteen times faster than C jq. Over a hundred times faster than PowerShell."* |
| `00:16.2 – 00:18.2` | `32.4 – 36.4` | Act 5 | `$ coagula bench -n 2000 -c 32` + `174,082` req/s | *"Point its built-in load bench at a service — one hundred seventy-four thousand requests a second."* |
| `00:18.5 – 00:20.6` | `37.0 – 41.2` | Act 5 | `COAGULA vs RUST OHA 1.17` banner | *"Faster than Rust's oha, with zero unsafe code."* |
| `00:21.2 – 00:23.4` | `42.4 – 46.8` | Act 6 | Split `>_ AGENT SESSION` + live GPU Workbench UI | *"Same binary runs a thirteen-tool MCP server — redacting secrets before they ever reach your model."* |
| `00:23.7 – 00:25.7` | `47.4 – 51.4` | Act 6 | `IMDS / SSRF BLOCKED` + `NATIVE GPU WORKBENCH` | *"And blocking SSRF at the door, right next to the native GPU workbench."* |
| `00:26.2 – 00:28.7` | `52.4 – 57.4` | Act 7 | `ONE BINARY. SIX SURFACES.` glowing circuit bus | *"CLI, GPU UI, terminal UI, MCP, load bench, and Git-native TOML — one SQLite bus."* |
| `00:29.2 – 00:31.2` | `58.4 – 62.4` | Act 8 | Hero `COAGULA` + `COAGULA.DEV` end card | *"Coagula. Open source, MIT. Download it at coagula dot dev."* |

---

## Drop-In Auto-Mix Instructions

1. Save your voiceover recording as `target/coagula_vo.wav` inside your Bloodshot checkout (48 kHz WAV).
   *(If you exported MP3/M4A from ElevenLabs, convert it with FFmpeg first:)*
   ```powershell
   ffmpeg -y -i my_vo.mp3 -ar 48000 -ac 2 -c:a pcm_s16le target\coagula_vo.wav
   ```
2. Verify and re-render — `coagula_launch.blood` automatically mixes the VO at `0 dB` and ducks the 120 BPM score to `-15.5 dB`:
   ```powershell
   . .\target\win\env.ps1
   .\scripts\bloodshot.cmd verify coagula_launch
   .\scripts\bloodshot.cmd render coagula_launch target/coagula_launch_v2_vo.mp4
   ```

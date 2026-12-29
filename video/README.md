# Coagula v0.3.0 Launch Film — Blood-Trailer Edition (Bloodshot)

The 49-second 1080p30 launch film for **Coagula v0.3.0** is authored 100% in Blood using [Bloodshot](https://github.com/anomalyco/bloodshot) (`video/coagula_v03.blood`). Modeled on Blood's release film aesthetic: pure `#000000` pitch-black void, burning scarlet halation (`CinemaGrade` low-ambient crimson bloom), dark rippling `InkWater`, volumetric `OpticalBeam` lasers, twin hydraulic compression presses, inverted full-bleed crimson slam cards, glowing `CausticBar`s, and a 120 BPM D-minor groove locked to `Algieba` voiceover narration.

The original v0.2 launch film remains archived at [`video/coagula_launch.blood`](coagula_launch.blood).

## Film Structure (49.0 s · 120 BPM · 1,470 Frames @ 1920×1080 30fps)

| Shot | Time | Visual & VO Beat |
| --- | --- | --- |
| 1 | `00:00.0 – 00:04.5` | Burning scarlet **`COAGULA`** rising above dark shimmering crimson waterline (`InkWater`) |
| 2 | `00:04.5 – 00:11.6` | **`WE RETIRED / DESKTOP GUI`** slashed by `OpticalBeam` → pitch-black razor-thin scarlet frame: `HEADLESS` / **`9.36 MiB`** |
| 3 | `00:11.6 – 00:19.9` | Twin **hydraulic compression press** crushing `20 MiB JSON` → **`238 B`** beside **`23.8× AS FAST`** vs sluggish `jq 1.8.2` |
| 4 | `00:19.9 – 00:25.0` | Stark two-line code (`coagula_inspect("resp_1", ...)` + `http_requests { [1] }`) wired into a glowing crimson **`resp_1`** cache dial |
| 5 | `00:25.0 – 00:27.4` | Full-bleed blazing crimson slam: **`ZERO / DUPLICATES.`** |
| 6 | `00:27.4 – 00:37.3` | **`AGENT`** `{ [17→7 chips] }` **`RUNTIME`**, crimson `Authorization: Bearer` redaction seal, and `coagula_save_request -> .coag.toml` |
| 7 | `00:37.3 – 00:41.3` | **`100,000 REQUESTS`** / **`1.99M/s`** / **`COAGULA`** + twin glowing `CausticBar`s + **`WRITTEN IN BLOOD`** |
| 8 | `00:41.3 – 00:49.0` | Calm stationary ruby `CausticDrop` fading in place above **`COAGULA`** · `v0.3.0 · MIT` · **`coagula.dev`** |

## Reproduce Locally with Bloodshot (Linux)

1. Stage the film source (and optional 48 kHz stereo voiceover WAV) into your Bloodshot checkout:
   ```sh
   cp video/coagula_v03.blood ~/Code/bloodshot/src/examples/flagship/coagula_v03.blood
   # Optional: place vo_v03_48k.wav at ~/Code/bloodshot/target/vo_v03_48k.wav
   ```
2. Verify and render (`--preset social-x`, 1080p30):
   ```sh
   cd ~/Code/bloodshot
   ./scripts/bloodshot verify coagula_v03 --json
   ./scripts/bloodshot render coagula_v03 target/Coagula-v03-Blood.mp4 --fps 30 --preset social-x --shutter-samples 1
   ```
   *(Without `target/vo_v03_48k.wav`, the film falls back cleanly to the synthesized 120 BPM score + foley.)*

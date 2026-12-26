(() => {
  'use strict';

  // --- Subtle Web Audio tactile tick (off by default, mirrors blood-lang.org polish) ---
  let soundOn = false;
  let audioCtx = null;
  const soundBtn = document.getElementById('sound-toggle');

  function tick(freq = 520, dur = 0.022, gainVal = 0.028) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, audioCtx.currentTime);
      o.frequency.exponentialRampToValueAtTime(freq * 0.45, audioCtx.currentTime + dur);
      g.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + dur);
    } catch (_) {}
  }

  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.textContent = soundOn ? 'sound: on' : 'sound: off';
    if (soundOn) tick(680, 0.035, 0.035);
  });

  // --- Interactive Hero Ink-Field Canvas ---
  const canvas = document.getElementById('ink-canvas');
  if (canvas && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0;
    const drops = [];
    const mouse = { x: -999, y: -999, active: false };

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < 28; i++) {
      drops.push({
        x: Math.random() * 1400,
        y: Math.random() * 900,
        vx: (Math.random() - 0.5) * 0.28,
        vy: 0.12 + Math.random() * 0.24,
        r: 36 + Math.random() * 110,
        a: 0.025 + Math.random() * 0.045,
      });
    }

    window.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active = mouse.y >= 0 && mouse.y <= rect.height;
    });

    function frame() {
      ctx.clearRect(0, 0, w, h);
      for (const d of drops) {
        if (mouse.active) {
          const dx = d.x - mouse.x;
          const dy = d.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 220 && dist > 1) {
            d.vx += (dx / dist) * 0.035;
            d.vy += (dy / dist) * 0.035;
          }
        }
        d.vx *= 0.992;
        d.vy = Math.min(0.6, d.vy * 0.995 + 0.002);
        d.x += d.vx;
        d.y += d.vy;
        if (d.y - d.r > h) { d.y = -d.r; d.x = Math.random() * w; }
        if (d.x < -d.r) d.x = w + d.r;
        if (d.x > w + d.r) d.x = -d.r;

        const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
        g.addColorStop(0, `rgba(220, 31, 58, ${d.a})`);
        g.addColorStop(0.55, `rgba(155, 16, 38, ${d.a * 0.45})`);
        g.addColorStop(1, 'rgba(9, 9, 9, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // --- Copy helper ---
  function wireCopy(btn, getText) {
    btn.addEventListener('click', async () => {
      tick(720, 0.025);
      try {
        await navigator.clipboard.writeText(getText());
        const prev = btn.textContent;
        btn.textContent = 'copied!';
        setTimeout(() => { btn.textContent = prev; }, 1300);
      } catch (_) {}
    });
  }

  // --- Hero Quickstart Tabs ---
  const qsSnippets = {
    human: {
      raw: `coagula GET https://api.github.com/repos/anomalyco/blood --shape\ncoagula bench http://127.0.0.1:8787/v1/status -n 2000 -c 32\ncoagula ui collections/public_apis.coag.toml`,
      html: `<span class="prompt">$</span> coagula GET https://api.github.com/repos/anomalyco/blood --shape  <span class="comment"># zero-DOM schema</span>\n<span class="prompt">$</span> coagula bench http://127.0.0.1:8787/v1/status -n 2000 -c 32       <span class="comment"># sharded load test</span>\n<span class="prompt">$</span> coagula ui collections/public_apis.coag.toml                      <span class="comment"># launch native GPU UI</span>`
    },
    agent: {
      raw: `{\n  "mcpServers": {\n    "coagula": {\n      "command": "coagula",\n      "args": ["mcp", "--policy", "coagula-policy.toml"]\n    }\n  }\n}`,
      html: `<span class="comment">// Add to Claude Desktop, Cursor, Antigravity, or any MCP client (13 tools + SSRF firewall)</span>\n{\n  <span class="tk-k">"mcpServers"</span>: {\n    <span class="tk-k">"coagula"</span>: { <span class="tk-k">"command"</span>: <span class="tk-s">"coagula"</span>, <span class="tk-k">"args"</span>: [<span class="tk-s">"mcp"</span>, <span class="tk-s">"--policy"</span>, <span class="tk-s">"coagula-policy.toml"</span>] }\n  }\n}`
    }
  };
  let activeQs = 'human';
  const qsCode = document.getElementById('qs-code');
  function renderQs() { qsCode.innerHTML = qsSnippets[activeQs].html; }
  renderQs();

  document.querySelectorAll('[data-qs]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(560);
      activeQs = btn.dataset.qs;
      document.querySelectorAll('[data-qs]').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      renderQs();
    });
  });
  wireCopy(document.getElementById('qs-copy'), () => qsSnippets[activeQs].raw);
  wireCopy(document.getElementById('install-copy'), () =>
    'git clone https://github.com/Siyfion/coagula.git\ncd coagula\nblood check && blood lint && blood test\nblood build coagula.main -o coagula\n./coagula ui collections/public_apis.coag.toml'
  );

  // --- BAND 1: Interactive Benchmark Stage ---
  const macosBench = {
    json: {
      title: '20 MiB JSON (150,000 records) — typed schema extraction',
      sub: 'lower is faster · end-to-end incl. process startup & file read',
      note: 'Coagula walks raw [u8] bytes in a single pass (1.9 GiB/s), splits long arrays across cores, and peaks at 29.9 MiB RSS vs 200 MiB for jq.',
      badge: '19× jq',
      rows: [
        { name: 'coagula shape', meta: 'Blood v0.0.23 · zero-DOM', pct: 5, val: '9.86 ms', sub: '1.9 GiB/s · 1.00×', winner: true },
        { name: 'jq 1.8.2', meta: 'C · DOM parse + walk', pct: 100, val: '189.70 ms', sub: '19.2× slower' },
      ]
    },
    load: {
      title: 'Sustained HTTP load (100,000 requests · concurrency 32)',
      sub: 'higher req/s is better · median of 5 interleaved rounds · same local server',
      note: '1.38× faster than oha on plain HTTP/1.1 with small responses. The Coagula bench ships in the same binary as everything else.',
      badge: '205k/s',
      rows: [
        { name: 'coagula bench', meta: 'Blood · 8 sharded event loops', pct: 100, val: '205,315 req/s', sub: 'p50 0.153 ms · 100k/100k ok', winner: true },
        { name: 'oha 1.17.0', meta: 'Rust · Tokio / Hyper', pct: 73, val: '149,210 req/s', sub: 'p50 0.212 ms · 100k/100k ok' },
      ]
    },
    get: {
      title: 'Single live local HTTP GET (31 interleaved rounds)',
      sub: 'lower is faster · full process spawn + connect + response',
      note: 'Routed through lightweight http.ClientFetch (no thread pool or reactor spin-up). 1.41× faster than Rust xh.',
      badge: '4.60 ms',
      rows: [
        { name: 'coagula GET', meta: 'Blood · all-in-one binary', pct: 68, val: '4.60 ms', sub: 'min 4.23 ms · 1.41× vs xh', winner: true },
        { name: 'xh 0.26.3', meta: 'Rust · HTTP CLI only', pct: 96, val: '6.47 ms', sub: 'min 5.60 ms' },
        { name: 'curl 8.7.1', meta: 'C · macOS system build', pct: 100, val: '6.77 ms', sub: 'min 5.81 ms' },
      ]
    },
    size: {
      title: 'All-in-one binary footprint vs separate tools',
      sub: 'smaller is better · release -O3 binaries on disk',
      note: 'CLI + Metal GPU UI + TUI + 13-tool MCP + Bench + Race + Workflow + SQLite in 10.53 MiB (43% smaller than xh+oha+jq alone).',
      badge: '10.5 MiB',
      rows: [
        { name: 'coagula', meta: 'GUI + TUI + CLI + MCP + Bench + SQLite', pct: 57, val: '10.53 MiB', sub: '43% smaller than CLI stack', winner: true },
        { name: 'xh + oha + jq', meta: '3 separate Rust/C CLI tools (no GUI/MCP)', pct: 100, val: '18.49 MiB', sub: '1.76× larger · still no UI' },
      ]
    }
  };

  const windowsBench = {
    json: {
      title: '20 MiB JSON (150,000 records) — typed schema extraction',
      sub: 'lower is faster · end-to-end incl. process startup & file read',
      note: 'Coagula walks raw [u8] bytes in a single pass with zero DOM allocation (849.3 MiB/s).',
      badge: '16.2× jq',
      rows: [
        { name: 'coagula shape', meta: 'Blood v0.0.23 · zero-DOM', pct: 6, val: '22.91 ms', sub: '849.3 MiB/s · 1.00×', winner: true },
        { name: 'jq 1.8.2', meta: 'C · DOM parse + walk', pct: 46, val: '370.49 ms', sub: '16.2× slower' },
        { name: 'PowerShell JSON', meta: '.NET ConvertFrom-Json', pct: 100, val: '2,540.12 ms', sub: '110.9× slower' },
      ]
    },
    load: {
      title: 'Concurrent HTTP load (2,000 requests · concurrency 32)',
      sub: 'higher req/s is better · 3 interleaved rounds · same local server',
      note: '8 lock-free sharded ClientReactorCore workers: 33% lower p50 than Rust oha (63 µs vs 94 µs), level on throughput in this short burst. Warm 10k sweep: 360,124 req/s.',
      badge: '174k/s',
      rows: [
        { name: 'coagula bench', meta: 'Blood · 8 sharded reactors', pct: 100, val: '174,082 req/s', sub: 'p50 0.063 ms · 2000/2000 ok', winner: true },
        { name: 'oha 1.17.0', meta: 'Rust · Tokio / Hyper', pct: 99, val: '172,331 req/s', sub: 'p50 0.094 ms · 2000/2000 ok' },
        { name: 'coagula (pre-opt)', meta: 'Single reactor baseline', pct: 18, val: '30,983 req/s', sub: 'p50 0.881 ms (5.6× gain!)' },
      ]
    },
    get: {
      title: 'Single live local HTTP GET (15 interleaved rounds)',
      sub: 'lower is faster · full process spawn + connect + response',
      note: 'Routed through lightweight http.ClientFetch (no thread pool or reactor spin-up). 1.34× faster than Rust xh.',
      badge: '8.12 ms',
      rows: [
        { name: 'curl 8.23.0', meta: 'C · dynamic OS DLLs', pct: 60, val: '6.59 ms', sub: 'min 6.32 ms' },
        { name: 'coagula GET', meta: 'Blood · all-in-one binary', pct: 74, val: '8.12 ms', sub: 'min 7.89 ms · 1.34× vs xh', winner: true },
        { name: 'xh 0.26.3', meta: 'Rust · HTTP CLI only', pct: 100, val: '10.91 ms', sub: 'min 10.42 ms' },
      ]
    },
    size: {
      title: 'All-in-one binary footprint vs separate tools',
      sub: 'smaller is better · release -O3 binaries on disk',
      note: 'Coagula packs CLI + Direct3D 12 GPU UI + TUI + 13-tool MCP + Bench + Race + Workflow + SQLite into 10.84 MiB (42% smaller than xh+oha+jq alone).',
      badge: '10.8 MiB',
      rows: [
        { name: 'coagula.exe', meta: 'GUI + TUI + CLI + MCP + Bench + SQLite', pct: 28, val: '10.84 MiB', sub: '42% smaller than CLI stack', winner: true },
        { name: 'xh + oha + jq', meta: '3 separate Rust/C CLI tools (no GUI/MCP)', pct: 48, val: '18.70 MiB', sub: '1.73× larger · still no UI' },
        { name: 'Electron API clients', meta: 'Postman / Insomnia (typical ref.)', pct: 100, val: '~350+ MiB', sub: '~32× larger install' },
      ]
    }
  };

  const benchByOs = {
    macos: { data: macosBench, repro: 'python3 bench/compare_rivals.py' },
    windows: { data: windowsBench, repro: 'powershell -File bench\\compare_rivals.ps1' }
  };
  let benchOs = 'macos';
  let benchKey = 'json';

  function renderBench(key) {
    benchKey = key;
    const { data, repro } = benchByOs[benchOs];
    const d = data[key];
    document.getElementById('bench-repro').textContent = repro;
    document.querySelectorAll('[data-badge]').forEach((el) => { el.textContent = data[el.dataset.badge].badge; });
    document.getElementById('bench-title').textContent = d.title;
    document.getElementById('bench-sub').textContent = d.sub;
    document.getElementById('bench-note').textContent = d.note;
    const list = document.getElementById('bench-list');
    list.innerHTML = d.rows.map((r) => `
      <div class="bench-row">
        <div class="bench-name ${r.winner ? 'winner' : ''}">
          <span>${r.name}</span>
          <small>${r.meta}</small>
        </div>
        <div class="bench-track">
          <div class="bench-fill ${r.winner ? 'coagula' : ''}" data-pct="${r.pct}"></div>
        </div>
        <div class="bench-val ${r.winner ? 'winner' : ''}">
          <strong>${r.val}</strong>
          <span>${r.sub}</span>
        </div>
      </div>
    `).join('');
    requestAnimationFrame(() => {
      list.querySelectorAll('.bench-fill').forEach((el) => {
        el.style.width = el.dataset.pct + '%';
      });
    });
  }
  renderBench('json');

  document.querySelectorAll('[data-bench]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(540);
      document.querySelectorAll('[data-bench]').forEach((b) => b.classList.toggle('active', b === btn));
      renderBench(btn.dataset.bench);
    });
  });

  document.querySelectorAll('[data-bench-os]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(540);
      benchOs = btn.dataset.benchOs;
      document.querySelectorAll('[data-bench-os]').forEach((b) => b.classList.toggle('active', b === btn));
      renderBench(benchKey);
    });
  });

  // --- BAND 2: Zero-DOM JSON Stage ---
  const shapeViews = {
    shape: {
      title: 'coagula shape payload-20mb.json',
      sub: '312 bytes · scanned 19.46 MiB in 9.86 ms (1.9 GiB/s)',
      html: [
        `<span class="source-row"><span class="tk-m">{</span><span class="source-note">single-pass byte scanner · 0 DOM allocations</span></span>`,
        `<span class="source-row">  <span class="tk-k">"service"</span>: <span class="tk-s">str ("coagula-bench")</span></span>`,
        `<span class="source-row">  <span class="tk-k">"count"</span>: <span class="tk-n">int (150000)</span></span>`,
        `<span class="source-row">  <span class="tk-k">"records"</span>: <span class="tk-m">[{</span><span class="source-note">samples 8 array items for sparse schemas</span></span>`,
        `<span class="source-row">    <span class="tk-k">"id"</span>: <span class="tk-n">int (1)</span></span>`,
        `<span class="source-row">    <span class="tk-k">"region"</span>: <span class="tk-s">str ("eu-west-1")</span></span>`,
        `<span class="source-row">    <span class="tk-k">"latency_ms"</span>: <span class="tk-n">float (1.42)</span></span>`,
        `<span class="source-row">    <span class="tk-k">"error"</span>?: <span class="tk-s">str ("timeout")</span> | <span class="tk-b">null</span><span class="source-note warn">auto-detected optional &amp; nullable!</span></span>`,
        `<span class="source-row">  <span class="tk-m">}; len=150000]</span><span class="source-note">99.998% fewer bytes sent to LLM context</span></span>`,
        `<span class="source-row"><span class="tk-m">}</span></span>`,
      ].join('')
    },
    inspect: {
      title: 'coagula_inspect { response_id: "resp_1", op: "extract", paths: [...] }',
      sub: '0 network calls · served from bounded 64 MiB LRU cache',
      html: [
        `<span class="source-row"><span class="tk-m">// Agent drills into cached 20 MiB response without re-hitting the API:</span></span>`,
        `<span class="source-row"><span class="tk-k">"paths"</span>: [<span class="tk-s">"records[0:3].region"</span>, <span class="tk-s">"records[-1].id"</span>]<span class="source-note">single-pass slice &amp; negative index</span></span>`,
        `<span class="source-row"> </span>`,
        `<span class="source-row"><span class="tk-m">{</span></span>`,
        `<span class="source-row">  <span class="tk-k">"response_id"</span>: <span class="tk-s">"resp_1"</span>,</span>`,
        `<span class="source-row">  <span class="tk-k">"batch"</span>: [</span>`,
        `<span class="source-row">    { <span class="tk-k">"path"</span>: <span class="tk-s">"records[0:3].region"</span>, <span class="tk-k">"ok"</span>: <span class="tk-b">true</span>, <span class="tk-k">"value"</span>: <span class="tk-s">"[\"eu-west-1\",\"us-east-1\",\"ap-south-1\"]"</span> },</span>`,
        `<span class="source-row">    { <span class="tk-k">"path"</span>: <span class="tk-s">"records[-1].id"</span>,      <span class="tk-k">"ok"</span>: <span class="tk-b">true</span>, <span class="tk-k">"value"</span>: <span class="tk-n">"150000"</span> }</span>`,
        `<span class="source-row">  ]</span>`,
        `<span class="source-row"><span class="tk-m">}</span><span class="source-note">typo? returns sibling available_keys automatically</span></span>`,
      ].join('')
    },
    raw: {
      title: 'raw JSON dump (what curl / Postman / naive MCP servers return)',
      sub: '19.46 MiB · ~5,100,000 LLM tokens · stalls Electron renderers',
      html: [
        `<span class="source-row"><span class="tk-m">{"service":"coagula-bench","count":150000,"records":[{"id":1,"region":"eu-west-1",</span></span>`,
        `<span class="source-row"><span class="tk-m">"latency_ms":1.42,"error":null},{"id":2,"region":"us-east-1","latency_ms":0.91,</span></span>`,
        `<span class="source-row"><span class="tk-m">"error":"timeout"},{"id":3,"region":"ap-south-1","latency_ms":2.18,"error":null},</span></span>`,
        `<span class="source-row"><span class="tk-m">... 149,997 MORE OBJECTS (19,461,420 BYTES) ...</span><span class="source-note warn">context limit exceeded · $$ wasted</span></span>`,
      ].join('')
    }
  };

  function renderShape(k) {
    const v = shapeViews[k];
    document.getElementById('shape-title').textContent = v.title;
    document.getElementById('shape-sub').textContent = v.sub;
    document.getElementById('shape-code').innerHTML = v.html;
  }
  renderShape('shape');
  document.querySelectorAll('[data-shape]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(580);
      document.querySelectorAll('[data-shape]').forEach((b) => b.classList.toggle('active', b === btn));
      renderShape(btn.dataset.shape);
    });
  });

  // --- BAND 3: OS Frame Switcher ---
  const uiWin = document.getElementById('ui-window');
  const uiChromeTitle = document.getElementById('ui-chrome-title');
  const osTitles = {
    macos: 'COAGULA — Blood API Workbench (Metal)',
    windows: 'COAGULA — Blood API Workbench (Direct3D 12)',
    linux: 'COAGULA — Blood API Workbench (Vulkan)'
  };
  const windowsShot = { src: './workbench-preview.png', rss: '98.96 MiB RSS', note: 'live capture of the previous version' };
  const osShots = {
    macos: { src: './workbench-macos.png', rss: '97.9 MiB RSS', note: 'rendered by the app · macOS 26 · Apple M4 Max' },
    windows: windowsShot,
    linux: { ...windowsShot, note: 'previous Windows version shown · Linux capture pending' }
  };
  document.querySelectorAll('[data-os]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(500);
      const os = btn.dataset.os;
      document.querySelectorAll('[data-os]').forEach((b) => b.classList.toggle('active', b === btn));
      uiWin.dataset.os = os;
      uiChromeTitle.textContent = osTitles[os];
      document.getElementById('ui-shot').src = osShots[os].src;
      document.getElementById('ui-rss').textContent = osShots[os].rss;
      document.getElementById('ui-capture-note').textContent = osShots[os].note;
      document.querySelectorAll('[data-mod]').forEach((el) => { el.textContent = os === 'macos' ? '⌘' : 'Ctrl+'; });
    });
  });

  // --- BAND 4: Bench / Race / Diff Visualizer ---
  const concStage = document.getElementById('conc-stage');

  function renderConc(mode) {
    if (mode === 'bench') {
      // One real macOS (M4 Max) run.
      const buckets = [
        { lbl: '<= 129 µs', pct: 3, n: 979 },
        { lbl: '<= 140 µs', pct: 40, n: 12133 },
        { lbl: '<= 150 µs', pct: 100, n: 30304 },
        { lbl: '<= 161 µs', pct: 94, n: 28480 },
        { lbl: '<= 171 µs', pct: 55, n: 16808 },
        { lbl: '<= 182 µs', pct: 21, n: 6416 },
        { lbl: '<= 192 µs', pct: 9, n: 2724 },
        { lbl: '<= 203 µs', pct: 4, n: 1157 },
        { lbl: '>  203 µs', pct: 3, n: 999, tail: true },
      ];
      concStage.innerHTML = `
        <div class="stage-head">
          <span class="stage-title">coagula bench http://127.0.0.1:19888/v1/status -n 100000 -c 32</span>
          <button type="button" class="action-btn" id="rerun-bench">re-run animation</button>
        </div>
        <div class="kpi-strip">
          <div class="kpi-box"><small>throughput</small><strong class="red">206,256 req/s</strong></div>
          <div class="kpi-box"><small>p50 median</small><strong>0.152 ms</strong></div>
          <div class="kpi-box"><small>p99 tail</small><strong class="red">0.203 ms</strong></div>
          <div class="kpi-box"><small>2xx / total</small><strong class="ok">100k / 100k</strong></div>
        </div>
        <div class="stage-sub" style="margin-bottom:10px">p99-capped latency histogram (8 sharded event loops)</div>
        ${buckets.map((b) => `
          <div class="hist-row">
            <span style="color:${b.tail ? 'var(--bs-warn)' : 'var(--bs-muted)'}">${b.lbl}</span>
            <div class="hist-track"><div class="hist-fill ${b.tail ? 'tail' : ''}" data-pct="${b.pct}" style="width:0"></div></div>
            <span style="text-align:right;color:${b.tail ? 'var(--bs-warn)' : 'var(--bs-body)'}">${b.n}${b.tail ? ' tail' : ''}</span>
          </div>
        `).join('')}
      `;
      const anim = () => {
        concStage.querySelectorAll('.hist-fill').forEach((el) => { el.style.width = '0%'; });
        setTimeout(() => {
          concStage.querySelectorAll('.hist-fill').forEach((el) => { el.style.width = el.dataset.pct + '%'; });
        }, 40);
      };
      anim();
      document.getElementById('rerun-bench').addEventListener('click', () => { tick(660, 0.03); anim(); });
    } else if (mode === 'race') {
      const lanes = [
        { id: 'worker #1', status: '200 OK', cls: 'ok', pct: 94 },
        { id: 'worker #2', status: '200 OK', cls: 'ok', pct: 97 },
        { id: 'worker #3', status: '200 OK', cls: 'ok', pct: 95 },
        { id: 'worker #4', status: '409 LOCK', cls: 'conflict', pct: 86 },
        { id: 'worker #5', status: '409 LOCK', cls: 'conflict', pct: 89 },
        { id: 'worker #6', status: '409 LOCK', cls: 'conflict', pct: 84 },
      ];
      concStage.innerHTML = `
        <div class="stage-head">
          <span class="stage-title">coagula race https://staging.api/coupons/redeem -n 16 -X POST</span>
          <button type="button" class="action-btn" id="fire-race">fire barrier burst</button>
        </div>
        <div class="stage-sub">vertical crimson line = <code>std.sync.Barrier.wait()</code> simultaneous microsecond release</div>
        <div class="race-lanes">
          ${lanes.map((l) => `
            <div class="race-lane">
              <span style="color:var(--bs-muted)">${l.id}</span>
              <div class="race-rail"><div class="race-pulse ${l.cls}" data-pct="${l.pct}"></div></div>
              <span style="text-align:right;color:${l.cls === 'ok' ? 'var(--bs-ok)' : 'var(--bs-warn)'}">${l.status}</span>
            </div>
          `).join('')}
        </div>
        <div class="source-box">
          <span class="source-row"><mark class="ink-stamp">WARNING</mark>  <span class="tk-k">3/16 concurrent POST mutations returned 200 OK</span><span class="source-note warn">double-spend window detected!</span></span>
          <span class="source-row">  [200] x3   (1.4 ms..1.8 ms)  {"redeemed":true,"discount":50}</span>
          <span class="source-row">  [409] x13  (1.5 ms..2.3 ms)  {"error":"coupon already redeemed"}</span>
        </div>
      `;
      const fire = () => {
        concStage.querySelectorAll('.race-pulse').forEach((el) => { el.style.width = '38%'; });
        setTimeout(() => {
          tick(780, 0.04, 0.035);
          concStage.querySelectorAll('.race-pulse').forEach((el) => { el.style.width = el.dataset.pct + '%'; });
        }, 280);
      };
      fire();
      document.getElementById('fire-race').addEventListener('click', () => { tick(420); fire(); });
    } else {
      concStage.innerHTML = `
        <div class="stage-head">
          <span class="stage-title">coagula diff https://staging.api/v1/plan https://prod.api/v1/plan --ignore request_id,ts</span>
          <span class="stage-sub">fired concurrently via Blood <code>all { }</code></span>
        </div>
        <div class="source-box">
          <span class="source-row"><span class="tk-k">COAGULA DIFF</span>  staging (200, 14.2 ms)  vs  prod (200, 18.7 ms)  <span class="tk-s">+2</span> / <span class="tk-k">-2</span> lines</span>
          <span class="source-row"><span class="tk-n">@@ -4,7 +4,7 @@</span><span class="source-note">volatile keys (request_id, ts) stripped structurally</span></span>
          <span class="source-row">   "plan": "pro",</span>
          <span class="source-row"><span class="tk-k">-  "rate_limit": 1000,</span></span>
          <span class="source-row"><span class="tk-s">+  "rate_limit": 5000,</span><span class="source-note">normalized pretty JSON before Myers diff</span></span>
          <span class="source-row"><span class="tk-k">-  "region_failover": false</span></span>
          <span class="source-row"><span class="tk-s">+  "region_failover": true</span></span>
        </div>
      `;
    }
  }
  renderConc('bench');
  document.querySelectorAll('[data-conc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(560);
      document.querySelectorAll('[data-conc]').forEach((b) => b.classList.toggle('active', b === btn));
      renderConc(btn.dataset.conc);
    });
  });

  // --- BAND 5: MCP Security & Workflow Simulator ---
  const mcpDemos = {
    redact: {
      title: 'Pre-Truncation Secret & Header Redaction',
      sub: 'scrub_response() runs before --shape, --extract, truncation, UI, or SQLite',
      html: [
        `<span class="source-row"><span class="tk-m">// Even if an echo endpoint reflects your Bearer token or sets cookies:</span></span>`,
        `<span class="source-row"><span class="tk-k">"headers"</span>: [</span>`,
        `<span class="source-row">  { <span class="tk-k">"name"</span>: <span class="tk-s">"Set-Cookie"</span>,    <span class="tk-k">"value"</span>: <mark class="ink-stamp">[REDACTED]</mark> }<span class="source-note">stripped automatically</span></span>`,
        `<span class="source-row">  { <span class="tk-k">"name"</span>: <span class="tk-s">"Content-Type"</span>,  <span class="tk-k">"value"</span>: <span class="tk-s">"application/json"</span> }</span>`,
        `<span class="source-row">],</span>`,
        `<span class="source-row"><span class="tk-k">"output"</span>: <span class="tk-s">"{\"echo\":\"</span><mark class="ink-stamp v2">[REDACTED]</mark><span class="tk-s">\",\"prefix\":\"</span><mark class="ink-stamp v3">[REDACTED]</mark><span class="tk-s">\"}"</span></span>`,
        `<span class="source-row"><span class="source-note" style="padding-left:0">// 16-byte prefix redaction closes truncation bypasses</span></span>`,
      ].join('')
    },
    ssrf: {
      title: 'Default SSRF, Cloud IMDS & Secret Exfiltration Firewall',
      sub: 'coagula mcp --policy coagula-policy.toml',
      html: [
        `<span class="source-row"><span class="tk-m">// Prompt-injected agent tries AWS IMDS metadata endpoint:</span></span>`,
        `<span class="source-row"><span class="tk-k">tools/call</span> coagula_request { <span class="tk-k">"url"</span>: <span class="tk-s">"http://169.254.169.254/latest/meta-data/"</span> }</span>`,
        `<span class="source-row"> </span>`,
        `<span class="source-row"><mark class="ink-stamp">POLICY DENIED</mark>  <span class="tk-k">isError: true</span><span class="source-note warn">0 network packets sent</span></span>`,
        `<span class="source-row">  PolicyError.CloudMetadataBlocked { host: "169.254.169.254" }</span>`,
        `<span class="source-row"><span class="tk-m">// Also enforces [secrets] host binding: GITHUB_TOKEN → api.github.com only</span></span>`,
      ].join('')
    },
    workflow: {
      title: 'In-Engine Secret Token Chaining (1 Turn, 0 Secret Leakage)',
      sub: 'coagula_workflow_run — login → extract secret → authorized GET → assert',
      html: [
        `<span class="source-row"><span class="tk-k">step 1</span>  POST /auth/login → <span class="tk-s">200 OK</span>  extract <mark class="ink-stamp">TOK (secret)</mark>, UID=42</span>`,
        `<span class="source-row"><span class="tk-k">step 2</span>  GET  /users/42   → <span class="tk-s">200 OK</span>  Header: Authorization: Bearer <mark class="ink-stamp v2">[REDACTED]</mark></span>`,
        `<span class="source-row">        assert_path <span class="tk-s">"name"</span> contains <span class="tk-s">"Ada"</span> → <span class="tk-s">PASS</span></span>`,
        `<span class="source-row"> </span>`,
        `<span class="source-row">{ <span class="tk-k">"passed"</span>: <span class="tk-b">true</span>, <span class="tk-k">"completed_steps"</span>: <span class="tk-n">2</span>, <span class="tk-k">"wall_ns"</span>: <span class="tk-n">41200000</span> }<span class="source-note">token never entered LLM context</span></span>`,
      ].join('')
    }
  };

  function renderMcpDemo(k) {
    const d = mcpDemos[k];
    document.getElementById('mcp-demo-title').textContent = d.title;
    document.getElementById('mcp-demo-sub').textContent = d.sub;
    document.getElementById('mcp-demo-code').innerHTML = d.html;
  }
  renderMcpDemo('redact');
  document.querySelectorAll('[data-mcp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(600);
      document.querySelectorAll('[data-mcp]').forEach((b) => b.classList.toggle('active', b === btn));
      renderMcpDemo(btn.dataset.mcp);
    });
  });

  // --- BAND 6: Live curl -> .coag.toml Converter ---
  const presets = {
    github: `curl -X GET 'https://api.github.com/repos/anomalyco/blood' \\\n  -H 'Accept: application/vnd.github+json' \\\n  -H 'X-GitHub-Api-Version: 2022-11-28'`,
    gitlab: `curl -X POST 'https://gitlab.com/api/graphql' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Authorization: Bearer {{GITLAB_TOKEN}}' \\\n  -d '{"query":"{ project(fullPath: \\"gitlab-org/gitlab\\") { id name starCount } }"}'`,
    cloudflare: `curl -X GET 'https://api.cloudflare.com/client/v4/user/tokens/verify' \\\n  -H 'Authorization: Bearer {{CLOUDFLARE_API_TOKEN}}'`,
    vercel: `curl -X GET 'https://api.vercel.com/v2/user' \\\n  -H 'Authorization: Bearer {{VERCEL_TOKEN}}'`
  };

  const curlIn = document.getElementById('curl-in');
  const tomlOut = document.getElementById('toml-out');

  function parseCurlToToml(src) {
    const cleaned = src.replace(/\\\r?\n/g, ' ').trim();
    const tokens = [];
    let cur = '', quote = null, esc = false;
    for (let i = 0; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (esc) { cur += ch; esc = false; continue; }
      if (ch === '\\' && quote !== "'") { esc = true; continue; }
      if (quote) {
        if (ch === quote) quote = null;
        else cur += ch;
      } else if (ch === "'" || ch === '"') {
        quote = ch;
      } else if (/\s/.test(ch)) {
        if (cur) { tokens.push(cur); cur = ''; }
      } else {
        cur += ch;
      }
    }
    if (cur) tokens.push(cur);

    let method = '', url = '', body = '';
    const headers = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t === 'curl') continue;
      if ((t === '-X' || t === '--request') && tokens[i + 1]) { method = tokens[++i].toUpperCase(); }
      else if ((t === '-H' || t === '--header') && tokens[i + 1]) {
        const raw = tokens[++i];
        const idx = raw.indexOf(':');
        if (idx > 0) headers.push([raw.slice(0, idx).trim(), raw.slice(idx + 1).trim()]);
      } else if ((t === '-d' || t === '--data' || t === '--data-raw') && tokens[i + 1]) {
        body = tokens[++i];
      } else if (/^https?:\/\//i.test(t) || (!t.startsWith('-') && !url)) {
        url = t;
      }
    }
    if (!method) method = body ? 'POST' : 'GET';
    const escStr = (s) => JSON.stringify(s);

    const lines = [
      `name = "imported"`,
      ``,
      `[[request]]`,
      `name = "imported_request"`,
      `method = ${escStr(method)}`,
      `url = ${escStr(url || 'https://api.example.com')}`,
    ];
    if (body) lines.push(`body = ${escStr(body)}`);
    if (headers.length) {
      lines.push(`[request.headers]`);
      for (const [k, v] of headers) {
        lines.push(`${JSON.stringify(k)} = ${escStr(v)}`);
      }
    }
    return lines.join('\n');
  }

  function updateConverter() {
    tomlOut.textContent = parseCurlToToml(curlIn.value);
  }
  curlIn.value = presets.github;
  updateConverter();
  curlIn.addEventListener('input', updateConverter);

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(520);
      document.querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('active', b === btn));
      curlIn.value = presets[btn.dataset.preset];
      updateConverter();
    });
  });

  wireCopy(document.getElementById('toml-copy'), () => tomlOut.textContent);
})();

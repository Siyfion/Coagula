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

  function selectButton(selector, current) {
    document.querySelectorAll(selector).forEach((button) => {
      const selected = button === current;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }
  document.querySelectorAll('.tab-btn, .rail-pill').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.classList.contains('active')));
  });

  // --- Hero Quickstart Tabs ---
  const humanCommands = [
    './coagula GET https://api.github.com/repos/anomalyco/blood --no-samples',
    './coagula run collections/public_apis.coag.toml github_blood_repo --json --extract full_name',
    './coagula mcp --policy coagula-policy.example.toml',
  ];
  const mcpConfig = `{
  "mcpServers": {
    "coagula": {
      "command": "/absolute/path/to/coagula/coagula",
      "args": ["mcp", "--policy", "/absolute/path/to/coagula/coagula-policy.example.toml"]
    }
  }
}`;
  const qsSnippets = {
    human: {
      raw: humanCommands.join('\n'),
      html: humanCommands.map(cmd => `<span class="prompt">$</span> ${cmd}`).join('\n')
    },
    agent: {
      raw: mcpConfig,
      html: `<span class="comment">// Replace both paths. Start the server in your workspace.</span>\n${mcpConfig}`
    }
  };
  let activeQs = 'agent';
  const qsCode = document.getElementById('qs-code');
  function renderQs() { qsCode.innerHTML = qsSnippets[activeQs].html; }
  renderQs();

  document.querySelectorAll('[data-qs]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(560);
      activeQs = btn.dataset.qs;
      selectButton('[data-qs]', btn);
      renderQs();
    });
  });
  wireCopy(document.getElementById('qs-copy'), () => qsSnippets[activeQs].raw);
  wireCopy(document.getElementById('install-copy'), () =>
    'git clone https://github.com/Siyfion/Coagula.git\ncd Coagula\nblood check && blood lint && blood test\nblood build coagula.main --release -o coagula\n./coagula mcp --policy coagula-policy.example.toml --tools core'
  );

  // --- BAND 1: Interactive Benchmark Stage ---
  const macosBench = {
    json: {
      title: '19.46 MiB JSON · 150,000 records · 11 rounds',
      sub: 'lower is faster · includes startup and file read',
      note: 'Coagula summarizes the structure without a DOM. The jq query reports types, record count and a sample row. Peak RSS was 29.9 MiB for Coagula and 200 MiB for jq.',
      badge: '18.5× jq',
      rows: [
        { name: 'coagula shape', meta: 'Blood · zero-DOM', pct: 5.4, val: '10.20 ms', sub: '1.86 GiB/s', winner: true },
        { name: 'jq 1.8.2', meta: 'C · DOM parse + walk', pct: 100, val: '188.21 ms', sub: '18.5× the elapsed time' },
      ]
    },
    load: {
      title: 'Sustained HTTP load (100,000 requests · concurrency 32)',
      sub: 'higher req/s is better · median of 5 interleaved rounds · same local server',
      note: '1.35× the throughput of oha on local HTTP/1.1 with 80-byte responses. HTTPS uses a different transport.',
      badge: '203k/s',
      rows: [
        { name: 'coagula bench', meta: 'Blood · sharded event loops', pct: 100, val: '203,170 req/s', sub: 'p50 0.155 ms · p99 0.190 ms', winner: true },
        { name: 'oha 1.17.0', meta: 'Rust · Tokio / Hyper', pct: 74, val: '150,199 req/s', sub: 'p50 0.211 ms · p99 0.252 ms' },
      ]
    },
    get: {
      title: 'Single local HTTP GET (31 interleaved rounds)',
      sub: 'lower is faster · full process spawn + connect + response',
      note: 'Each process fetched the same small response from the local C fixture.',
      badge: '4.83 ms',
      rows: [
        { name: 'coagula GET', meta: 'Blood · all-in-one binary', pct: 70.5, val: '4.83 ms', sub: 'min 4.32 ms · 1.41× vs xh', winner: true },
        { name: 'xh 0.26.3', meta: 'Rust · HTTP CLI', pct: 99.3, val: '6.80 ms', sub: 'min 5.97 ms' },
        { name: 'curl 8.7.1', meta: 'C · macOS system build', pct: 100, val: '6.85 ms', sub: 'min 5.88 ms' },
      ]
    },
    size: {
      title: 'All-in-one binary footprint vs separate tools',
      sub: 'smaller is better · release -O3 binaries on disk',
      note: 'Coagula includes a Metal desktop, terminal, CLI, MCP, load tests, races, workflows and SQLite.',
      badge: '10.5 MiB',
      rows: [
        { name: 'coagula', meta: 'Blood · macOS arm64', pct: 57, val: '10.53 MiB', sub: '43% smaller than CLI stack', winner: true },
        { name: 'xh + oha + jq', meta: '3 Rust/C CLI tools', pct: 100, val: '18.49 MiB', sub: 'combined executable size' },
      ]
    }
  };

  const windowsBench = {
    json: {
      title: '19.46 MiB JSON · 150,000 records · Intel Core i9-14900K',
      sub: 'lower is faster · 11 interleaved rounds · end-to-end incl. startup & file read',
      note: 'Single-pass byte scanner splits long arrays across cores (1,264.3 MiB/s) — 24.0× faster than C jq 1.8.2 on i9-14900K.',
      badge: '24.0× jq',
      rows: [
        { name: 'coagula shape', meta: 'Blood · zero-DOM', pct: 0.61, val: '15.39 ms', sub: '1,264.3 MiB/s · 1.00×', winner: true },
        { name: 'jq 1.8.2', meta: 'C · DOM parse + walk', pct: 14.72, val: '369.24 ms', sub: '24.0× slower' },
        { name: 'PowerShell JSON', meta: '.NET ConvertFrom-Json', pct: 100, val: '2,507.99 ms', sub: '163.0× slower' },
      ]
    },
    load: {
      title: 'Sustained HTTP load (100,000 requests · concurrency 32)',
      sub: 'higher req/s is better · median of 5 interleaved rounds · same local_server.c fixture',
      note: 'Sustained 1.59× the throughput of oha on local HTTP/1.1 with 80-byte responses.',
      badge: '690k/s',
      rows: [
        { name: 'coagula bench', meta: 'Blood · 8 sharded event loops', pct: 100, val: '689,807 req/s', sub: 'p50 0.031 ms · p99 0.091 ms', winner: true },
        { name: 'oha 1.17.0', meta: 'Rust · Tokio / Hyper', pct: 63, val: '433,936 req/s', sub: 'p50 0.063 ms · p99 0.217 ms' },
      ]
    },
    get: {
      title: 'Single live local HTTP GET (31 interleaved rounds)',
      sub: 'lower is faster · full process spawn + connect + response',
      note: 'Each process fetched the same small response from the local C fixture; curl had the lowest median time on Windows.',
      badge: '8.70 ms',
      rows: [
        { name: 'curl', meta: 'C · dynamic OS DLLs', pct: 60, val: '6.91 ms', sub: 'min 6.56 ms', winner: true },
        { name: 'coagula GET', meta: 'Blood · all-in-one binary', pct: 76, val: '8.70 ms', sub: 'min 8.29 ms · 1.31× vs xh' },
        { name: 'xh 0.26.3', meta: 'Rust · HTTP CLI only', pct: 100, val: '11.44 ms', sub: 'min 11.00 ms' },
      ]
    },
    size: {
      title: 'All-in-one binary footprint vs separate tools',
      sub: 'smaller is better · release -O3 binaries on disk',
      note: 'Coagula packs CLI + Direct3D 12 GPU UI + TUI + 13-tool MCP + Bench + Race + Workflow + SQLite into 11.13 MiB (40% smaller than xh+oha+jq alone).',
      badge: '11.1 MiB',
      rows: [
        { name: 'coagula.exe', meta: 'GUI + TUI + CLI + MCP + Bench + SQLite', pct: 60, val: '11.13 MiB', sub: '40% smaller than CLI stack', winner: true },
        { name: 'xh + oha + jq', meta: '3 separate Rust/C CLI tools (no GUI/MCP)', pct: 100, val: '18.70 MiB', sub: 'combined executable size' },
      ]
    }
  };

  const linuxBench = {
    json: {
      title: '19.46 MiB JSON · 150,000 records · Coagula v0.3.0 (Linux i9-14900K)',
      sub: 'lower is faster · 11 interleaved rounds · includes startup and file read',
      note: 'Zero-DOM scanner runs in 6.24 ms (23.8× jq 1.8.2). Peak RSS was 24.3 MiB for Coagula vs 187.1 MiB for jq.',
      badge: '23.8× jq',
      rows: [
        { name: 'coagula shape', meta: 'Blood · zero-DOM', pct: 4.2, val: '6.24 ms', sub: 'min 5.84 ms · 24.3 MiB RSS', winner: true },
        { name: 'jq 1.8.2', meta: 'C · DOM parse + walk', pct: 100, val: '148.27 ms', sub: '23.8× the elapsed time · 187.1 MiB RSS' },
      ]
    },
    load: {
      title: 'Sustained HTTP load (100,000 requests · concurrency 32)',
      sub: 'higher req/s is better · median of 5 rounds · local C keep-alive fixture',
      note: 'Coagula v0.3.0 headless binary (range 861k–2.06M req/s, 100k/100k ok). oha 1.17.0 reference from v0.2.2 same-machine run.',
      badge: '1.99M/s',
      rows: [
        { name: 'coagula v0.3.0', meta: 'Blood · sharded event loops', pct: 100, val: '1,985,581 req/s', sub: 'p50 0.012 ms · p99 0.024 ms', winner: true },
        { name: 'oha 1.17.0 (v0.2.2 ref)', meta: 'Rust · Tokio / Hyper (PGO)', pct: 64.3, val: '1,277,254 req/s', sub: 'p50 0.018 ms · p99 0.083 ms' },
      ]
    },
    get: {
      title: 'Single local HTTP GET (31 interleaved rounds)',
      sub: 'lower is faster · full process spawn + connect + response',
      note: 'Coagula v0.3.0 headless binary vs curl 8.24.0 against the same local C fixture on CachyOS kernel 6.18.68-lts.',
      badge: '4.17 ms',
      rows: [
        { name: 'coagula GET', meta: 'Blood · headless binary', pct: 32.3, val: '4.17 ms', sub: 'min 0.94 ms · 3.1× vs curl', winner: true },
        { name: 'curl 8.24.0', meta: 'C · Arch/CachyOS system build', pct: 100, val: '12.90 ms', sub: 'min 7.46 ms' },
      ]
    },
    size: {
      title: 'Headless binary footprint (v0.3.0 vs v0.2.2)',
      sub: 'smaller is better · release -O3 binary on disk',
      note: 'Retiring pkg/ui cut the Linux x86-64 release binary by 0.98 MiB (−9.5%) and dropped deps from 30 → 21 with zero GPU libraries.',
      badge: '9.36 MiB',
      rows: [
        { name: 'coagula v0.3.0', meta: 'Linux x86-64 · headless', pct: 90.5, val: '9.36 MiB', sub: '9,812,032 B · −9.5% vs v0.2.2', winner: true },
        { name: 'coagula v0.2.2', meta: 'Linux x86-64 · prior build', pct: 100, val: '10.34 MiB', sub: 'pre-headless cut' },
      ]
    }
  };

  const benchByOs = {
    macos: { data: macosBench, repro: 'python3 bench/compare_rivals.py' },
    linux: { data: linuxBench, repro: 'python3 bench/compare_rivals.py' },
    windows: { data: windowsBench, repro: 'powershell -File bench\\compare_rivals.ps1' }
  };
  let benchOs = 'linux';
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
      selectButton('[data-bench]', btn);
      renderBench(btn.dataset.bench);
    });
  });

  document.querySelectorAll('[data-bench-os]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(540);
      benchOs = btn.dataset.benchOs;
      selectButton('[data-bench-os]', btn);
      renderBench(benchKey);
    });
  });

  // --- BAND 2: Zero-DOM JSON Stage ---
  const shapeViews = {
    shape: {
      title: 'coagula shape payload-20mb.json --no-samples',
      sub: '238 bytes including the final newline · 19.46 MiB input',
      html: [
        '<span class="tk-m">{</span>',
        '  <span class="tk-k">"meta"</span>: {',
        '    <span class="tk-k">"service"</span>: <span class="tk-s">str</span>',
        '    <span class="tk-k">"region"</span>: <span class="tk-s">str</span>',
        '    <span class="tk-k">"version"</span>: <span class="tk-n">int</span>',
        '  }',
        '  <span class="tk-k">"records"</span>: [{',
        '      <span class="tk-k">"id"</span>: <span class="tk-n">int</span>',
        '      <span class="tk-k">"email"</span>: <span class="tk-s">str</span>',
        '      <span class="tk-k">"role"</span>: <span class="tk-s">str</span>',
        '      <span class="tk-k">"active"</span>: <span class="tk-b">bool</span>',
        '      <span class="tk-k">"latency_ms"</span>: <span class="tk-n">float</span>',
        '      <span class="tk-k">"tags"</span>: [<span class="tk-s">str</span>; len=4]',
        '    }; len=<span class="tk-n">150000</span>]',
        '<span class="tk-m">}</span>',
      ].map(line => `<span class="source-row">${line}</span>`).join('')
    },
    inspect: {
      title: 'coagula_inspect · extract from a cached HTTP response',
      sub: '0 network calls · FIFO cache · 16 entries or 64 MiB, newest always kept',
      html: [
        '<span class="source-row"><span class="tk-m">// Arguments</span></span>',
        '<span class="source-row">{"response_id":"resp_3","op":"extract",</span>',
        '<span class="source-row"> "paths":["records[0:3].id","records[-1].id"]}</span>',
        '<span class="source-row"> </span>',
        '<span class="source-row"><span class="tk-m">// Result</span></span>',
        '<span class="source-row">{</span>',
        '<span class="source-row">  <span class="tk-k">"response_id"</span>: <span class="tk-s">"resp_3"</span>,</span>',
        '<span class="source-row">  <span class="tk-k">"results"</span>: [</span>',
        '<span class="source-row">    { "path": "records[0:3].id", "value": <span class="tk-s">"[100001,100001,100001]"</span> },</span>',
        '<span class="source-row">    { "path": "records[-1].id", "value": <span class="tk-s">"100001"</span> }</span>',
        '<span class="source-row">  ]</span>',
        '<span class="source-row">}</span>',
      ].join('')
    },
    raw: {
      title: 'JSON benchmark fixture · excerpt',
      sub: '20,400,076 bytes · 150,000 records',
      html: [
        '<span class="source-row">{"meta":{"service":"coagula","region":"us-east-1","version":23},"records":[</span>',
        '<span class="source-row">  {"id":100001,"email":"engineer@coagula.dev","role":"systems","active":true,</span>',
        '<span class="source-row">   "latency_ms":1.42,"tags":["blood","native","zero-gc","mcp"]},</span>',
        '<span class="source-row"><span class="source-note">… 149,999 more records …</span></span>',
        '<span class="source-row">]}</span>',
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
      selectButton('[data-shape]', btn);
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
  const windowsShot = { src: './workbench-preview.png', version: 'Windows', note: 'rendered by the app · Windows 11 · 106.23 MiB working set' };
  const osShots = {
    macos: { src: './workbench-macos.png', version: 'macOS', note: 'rendered by the app · macOS 26 · Apple M4 Max' },
    windows: windowsShot,
    linux: { src: './workbench-linux.png', version: 'Linux', note: 'rendered by the app · CachyOS Linux (Wayland / Vulkan) · RTX 4080' }
  };
  document.querySelectorAll('button[data-os]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(500);
      const os = btn.dataset.os;
      selectButton('button[data-os]', btn);
      uiWin.dataset.os = os;
      uiChromeTitle.textContent = osTitles[os];
      const shot = document.getElementById('ui-shot');
      shot.src = osShots[os].src;
      shot.alt = os === 'macos'
        ? 'Coagula workbench on macOS'
        : (os === 'linux' ? 'Coagula workbench on Linux (Vulkan)' : 'Coagula workbench on Windows');
      document.getElementById('ui-version').textContent = osShots[os].version;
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
        { lbl: '≤ 133 µs', pct: 3.9, n: 2641 },
        { lbl: '≤ 165 µs', pct: 100.0, n: 68054 },
        { lbl: '≤ 198 µs', pct: 35.3, n: 24040 },
        { lbl: '≤ 230 µs', pct: 3.6, n: 2430 },
        { lbl: '≤ 262 µs', pct: 1.6, n: 1094 },
        { lbl: '≤ 295 µs', pct: 0.4, n: 291 },
        { lbl: '≤ 327 µs', pct: 0.2, n: 139 },
        { lbl: '≤ 359 µs', pct: 0.5, n: 311 },
        { lbl: '> 359 µs', pct: 1.5, n: 1000, tail: true },
      ];
      concStage.innerHTML = `
        <div class="stage-head">
          <span class="stage-title">coagula bench http://127.0.0.1:19888/v1/status -n 100000 -c 32</span>
          <button type="button" class="action-btn" id="rerun-bench">re-run animation</button>
        </div>
        <div class="kpi-strip">
          <div class="kpi-box"><small>throughput</small><strong class="red">194,232 req/s</strong></div>
          <div class="kpi-box"><small>p50 median</small><strong>0.157 ms</strong></div>
          <div class="kpi-box"><small>p99 tail</small><strong class="red">0.359 ms</strong></div>
          <div class="kpi-box"><small>2xx / total</small><strong class="ok">100k / 100k</strong></div>
        </div>
        <div class="stage-sub" style="margin-bottom:10px">p99-capped latency histogram · one separate run on the M4 Max · rounded to µs</div>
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
        { id: 'worker #4', status: '409 Conflict', cls: 'conflict', pct: 86 },
        { id: 'worker #5', status: '409 Conflict', cls: 'conflict', pct: 89 },
        { id: 'worker #6', status: '409 Conflict', cls: 'conflict', pct: 84 },
      ];
      concStage.innerHTML = `
        <div class="stage-head">
          <span class="stage-title">coagula race https://staging.api/coupons/redeem -n 16 -X POST</span>
          <button type="button" class="action-btn" id="fire-race">fire barrier burst</button>
        </div>
        <div class="stage-sub">Illustration of 6 of 16 workers released by <code>std.sync.Barrier</code></div>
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
          <span class="source-row"><mark class="ink-stamp">WARNING</mark>  <span class="tk-k">3/16 concurrent POST mutations returned 200 OK</span><span class="source-note warn">check whether repeated successes are expected</span></span>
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
          <span class="stage-title">coagula diff https://staging.api/v1/plan https://prod.api/v1/plan --ignore request_id --ignore ts</span>
          <span class="stage-sub">Example · compared concurrently via Blood <code>all { }</code></span>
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
      selectButton('[data-conc]', btn);
      renderConc(btn.dataset.conc);
    });
  });

  // --- BAND 5: MCP Security & Workflow Simulator ---
  const mcpDemos = {
    redact: {
      title: 'MCP response excerpt · credential masking',
      sub: 'mode = body · include_headers = all · common credentials masked before caching',
      html: [
        '<span class="source-row"><span class="tk-k">"headers"</span>: {</span>',
        '<span class="source-row">  "set-cookie": "<mark class="ink-stamp">[REDACTED]</mark>",</span>',
        '<span class="source-row">  "content-type": <span class="tk-s">"application/json"</span></span>',
        '<span class="source-row">},</span>',
        '<span class="source-row"><span class="tk-k">"output"</span>: "{\\"access_token\\":\\"<mark class="ink-stamp v2">[REDACTED]</mark>\\",\\"user_id\\":42}"</span>',
        '<span class="source-row"><span class="source-note">Review sensitive data before sharing. Field matching is heuristic.</span></span>',
      ].join('')
    },
    ssrf: {
      title: 'Default metadata block and example host policy',
      sub: 'coagula mcp --policy coagula-policy.example.toml',
      html: [
        `<span class="source-row"><span class="tk-m">// Example request to a cloud metadata endpoint</span></span>`,
        `<span class="source-row"><span class="tk-k">tools/call</span> coagula_request { <span class="tk-k">"url"</span>: <span class="tk-s">"http://169.254.169.254/latest/meta-data/"</span> }</span>`,
        `<span class="source-row"> </span>`,
        `<span class="source-row"><mark class="ink-stamp">POLICY DENIED</mark>  <span class="tk-k">isError: true</span><span class="source-note warn">request stopped before sending</span></span>`,
        `<span class="source-row">  Blocked: 169.254.169.254 is a cloud metadata address.</span>`,
        `<span class="source-row"><span class="tk-m">// Example [secrets] rule for GITHUB_TOKEN → api.github.com, *.github.com</span></span>`,
      ].join('')
    },
    workflow: {
      title: 'Chain a secret inside one workflow',
      sub: 'coagula_workflow_run — login → extract secret → authorized GET → assert',
      html: [
        `<span class="source-row"><span class="tk-k">step 1</span>  POST /auth/login → <span class="tk-s">200 OK</span>  extract <mark class="ink-stamp">TOK (secret)</mark>, UID=42</span>`,
        `<span class="source-row"><span class="tk-k">step 2</span>  GET  /users/42   → <span class="tk-s">200 OK</span>  Header: Authorization: Bearer <mark class="ink-stamp v2">[REDACTED]</mark></span>`,
        `<span class="source-row">        assert_path <span class="tk-s">"name"</span> contains <span class="tk-s">"Ada"</span> → <span class="tk-s">PASS</span></span>`,
        `<span class="source-row"> </span>`,
        `<span class="source-row">{ <span class="tk-k">"passed"</span>: <span class="tk-b">true</span>, <span class="tk-k">"completed_steps"</span>: <span class="tk-n">2</span>, <span class="tk-k">"wall_ns"</span>: <span class="tk-n">41200000</span> }<span class="source-note">example report excerpt</span></span>`,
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
      selectButton('[data-mcp]', btn);
      renderMcpDemo(btn.dataset.mcp);
    });
  });

  // --- BAND 6: Live curl -> .coag.toml Converter ---
  const presets = {
    gitlab: `curl -X POST 'https://gitlab.com/api/graphql' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Authorization: Bearer {{GITLAB_TOKEN}}' \\\n  -d '{"query":"{ project(fullPath: \\"gitlab-org/gitlab\\") { id name starCount } }"}'`,
    github: `curl -X GET 'https://api.github.com/repos/anomalyco/blood' \\\n  -H 'Accept: application/vnd.github+json' \\\n  -H 'X-GitHub-Api-Version: 2022-11-28'`,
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
      } else if (['-d', '--data', '--data-raw', '--data-binary', '--json'].includes(t) && tokens[i + 1]) {
        if (body && t !== '--json') body += '&';
        body += tokens[++i];
        if (t === '--json') {
          for (const key of ['Content-Type', 'Accept']) {
            if (!headers.some(([k]) => k.toLowerCase() === key.toLowerCase())) {
              headers.push([key, 'application/json']);
            }
          }
        }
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
    if (new Set(headers.map(([name]) => name)).size < headers.length) {
      for (const [name, value] of headers) {
        lines.push('[[request.header]]', `name = ${escStr(name)}`, `value = ${escStr(value)}`);
      }
    } else if (headers.length) {
      lines.push('[request.headers]');
      for (const [k, v] of headers) {
        lines.push(`${JSON.stringify(k)} = ${escStr(v)}`);
      }
    }
    return lines.join('\n');
  }

  function updateConverter() {
    tomlOut.textContent = parseCurlToToml(curlIn.value);
  }
  curlIn.value = presets.gitlab;
  updateConverter();
  curlIn.addEventListener('input', updateConverter);

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tick(520);
      selectButton('[data-preset]', btn);
      curlIn.value = presets[btn.dataset.preset];
      updateConverter();
    });
  });

  wireCopy(document.getElementById('toml-copy'), () => tomlOut.textContent);
})();

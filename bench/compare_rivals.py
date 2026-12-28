#!/usr/bin/env python3
"""macOS/Linux port of compare_rivals.ps1: same workloads, rounds interleaved.

Usage: python3 bench/compare_rivals.py [--coagula target/coagula] [--rivals bench/rivals]
Needs xh, oha and jq in the rivals directory, plus a C compiler for local_server.c.
"""
import argparse
import json
import os
import platform
import statistics
import subprocess
import tempfile
import time

here = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument("--coagula", default="target/coagula")
ap.add_argument("--rivals", default=os.path.join(here, "rivals"))
ap.add_argument("--port", type=int, default=19888)
ap.add_argument("--rounds", type=int, default=31)
args = ap.parse_args()

COAG = os.path.abspath(args.coagula)
XH, OHA, JQ = (os.path.join(os.path.abspath(args.rivals), n) for n in ("xh", "oha", "jq"))
CURL = "/usr/bin/curl"
MIB = 1024 * 1024


def timed(argv):
    """Wall ms and peak RSS (MiB) of one process, stdout discarded."""
    null = [(os.POSIX_SPAWN_OPEN, fd, os.devnull, os.O_RDWR, 0) for fd in (0, 1, 2)]
    t = time.perf_counter()
    pid = os.posix_spawn(argv[0], argv, os.environ, file_actions=null)
    _, status, usage = os.wait4(pid, 0)
    ms = (time.perf_counter() - t) * 1000
    if status:
        raise SystemExit(f"failed ({status}): {argv}")
    return ms, usage.ru_maxrss / (MIB if platform.system() == "Darwin" else 1024)


def interleave(cmds, rounds):
    for argv in cmds.values():  # one untimed warm-up each
        timed(argv)
    got = {k: [] for k in cmds}
    names = list(cmds)
    for r in range(rounds):
        for k in names[r % len(names):] + names[:r % len(names)]:
            got[k].append(timed(cmds[k]))
    for k, v in got.items():
        ms = [x[0] for x in v]
        print(f"  {k:<10} median {statistics.median(ms):8.2f} ms   min {min(ms):8.2f} ms   "
              f"peak RSS {statistics.median(x[1] for x in v):7.1f} MiB")


print(f"[1] BINARY FOOTPRINT ({platform.platform()})")
for p in (COAG, XH, OHA, JQ):
    print(f"  {os.path.basename(p):<10} {os.path.getsize(p) / MIB:6.2f} MiB ({os.path.getsize(p):,} B)")

print(f"\n[2] CLI STARTUP (--version, {args.rounds} interleaved rounds)")
interleave({"coagula": [COAG, "--version"], "curl": [CURL, "--version"], "xh": [XH, "--version"],
            "oha": [OHA, "--version"], "jq": [JQ, "--version"]}, args.rounds)

with tempfile.TemporaryDirectory() as tmp:
    big = os.path.join(tmp, "big.json")
    row = ('{"id":100001,"email":"engineer@coagula.dev","role":"systems","active":true,'
           '"latency_ms":1.42,"tags":["blood","native","zero-gc","mcp"]}')
    with open(big, "w") as f:
        f.write('{"meta":{"service":"coagula","region":"us-east-1","version":23},"records":[')
        chunk = ",".join([row] * 1000)
        for i in range(150):
            if i:
                f.write(",")
            f.write(chunk)
        f.write("]}")
    print(f"\n[3] {os.path.getsize(big) / MIB:.2f} MiB JSON SCHEMA (150,000 records, 11 interleaved rounds)")
    interleave({"coagula": [COAG, "shape", big],
                "jq": [JQ, "{meta: (.meta|map_values(type)), records_len: (.records|length), "
                           "sample: (.records[0]|map_values(type))}", big]}, 11)

    server = os.path.join(tmp, "local_server")
    subprocess.run(["cc", "-O2", "-o", server, os.path.join(here, "local_server.c"), "-lpthread"], check=True)
    srv = subprocess.Popen([server, str(args.port)])
    try:
        time.sleep(0.5)
        url = f"http://127.0.0.1:{args.port}/v1/status"
        print(f"\n[4a] SINGLE LOCAL HTTP GET ({args.rounds} interleaved rounds)")
        interleave({"coagula": [COAG, "GET", url, "--no-color"], "curl": [CURL, "-s", url],
                    "xh": [XH, "--ignore-stdin", "--print=b", "GET", url]}, args.rounds)

        for n, rounds in ((2000, 11), (100000, 5)):
            print(f"\n[4b] CONCURRENT LOAD (-n {n} -c 32, {rounds} interleaved rounds, medians)")
            got = {"coagula": [], "oha": []}
            for r in range(rounds):
                for k in ("coagula", "oha") if r % 2 == 0 else ("oha", "coagula"):
                    if k == "coagula":
                        d = json.loads(subprocess.check_output([COAG, "bench", url, "-n", str(n), "-c", "32", "--json"]))
                        got[k].append((d["req_per_sec_x10"] / 10, d["p50_ns"] / 1e6, d["p99_ns"] / 1e6, d["succeeded"]))
                    else:
                        d = json.loads(subprocess.check_output(
                            [OHA, "-n", str(n), "-c", "32", "--no-tui", "--output-format", "json", url]))
                        p = d["latencyPercentiles"]
                        got[k].append((d["summary"]["requestsPerSec"], p["p50"] * 1000, p["p99"] * 1000,
                                       d["statusCodeDistribution"].get("200", 0)))
            for k, v in got.items():
                rps, p50, p99, _ = (statistics.median(c) for c in zip(*v))
                print(f"  {k:<10} {rps:10,.1f} req/s (range {min(x[0] for x in v):,.0f}-{max(x[0] for x in v):,.0f})"
                      f"   p50 {p50:.3f} ms   p99 {p99:.3f} ms   min ok {min(x[3] for x in v)}/{n}")
    finally:
        srv.terminate()
        srv.wait()

"""Run one public example with the recorded Node permission contract."""
import argparse
import os
from pathlib import Path
import subprocess
import sys

parser = argparse.ArgumentParser()
parser.add_argument("case", choices=("rank", "test"))
parser.add_argument("--node", required=True, type=Path)
parser.add_argument("--matrix")
args = parser.parse_args()
if args.case == "rank" and (args.matrix is None or len(args.matrix) > 128):
    parser.error("rank requires a bounded 2 by 2 JSON matrix.")
if args.case == "test" and args.matrix is not None:
    parser.error("--matrix is valid only with rank.")
root = Path(__file__).resolve().parent
if not sys.flags.isolated or not sys.dont_write_bytecode or Path.cwd() != root:
    sys.exit("Run python3 -I -B from the example root.")
if not args.node.is_absolute():
    sys.exit("Supply the absolute path to an independent Node executable.")
node = args.node.resolve(strict=True)
if root in node.parents or "node_modules" in node.parts or not node.is_file():
    sys.exit("Independent Node prerequisite unavailable.")

rank = "conventional/core/rank-routes.mjs"
fairness = "source/server/src/routing/fairness.ts"
test = "tests/examples.mjs"
entry = rank if args.case == "rank" else test
names = ["package.json", rank, fairness]
if args.case == "test":
    names += [
        test, "excerpts/continuity.ts",
        "source/src/features/locationHistory/locationHistoryDeliveryDeadline.ts",
        "source/src/services/location/placeSearchRequestAuthority.ts",
    ]
paths = []
for name in names:
    path = root / name
    if path != path.resolve(strict=True) or not path.is_file() or path.stat().st_nlink != 1:
        sys.exit("Unexpected example input.")
    paths.append(str(path))
env = {"PATH": os.defpath, "LC_ALL": "C", "TZ": "UTC", "NODE_DISABLE_COMPILE_CACHE": "1"}
for key, name in (("HOME","home"), ("TMPDIR","tmp"), ("XDG_CACHE_HOME","cache")):
    directory = root / ".offline-sandbox" / name
    if not directory.is_dir() or directory != directory.resolve():
        sys.exit("Missing isolated runtime directory.")
    env[key] = str(directory)
base = [str(node), "--permission", "--no-addons", "--disable-proto=throw"] + ["--allow-fs-read=" + p for p in paths]
version = subprocess.run([str(node), "--version"], env=env, text=True, capture_output=True, check=True, timeout=5).stdout.strip()
if version != "v25.2.0":
    sys.exit("This launch contract was verified on Node 25.2.0. No demo was started.")
guard = """
const a = require('node:assert/strict');
for (const p of ['net','child','worker','addons','ffi','wasi','fs.write']) a.equal(process.permission.has(p), false);
a.equal(process.permission.has('fs.read', process.argv[1]), false);
a.equal(process.permission.has('fs.read', process.argv[2]), true);
"""
# Actual denials are exercised only on neutral local targets. An unexpected
# permission fails the guard before attempting the operation.
guard += """
const fs = require('node:fs');
const cp = require('node:child_process');
const net = require('node:net');
const denied = {code:'ERR_ACCESS_DENIED'};
a.throws(() => fs.readFileSync(process.argv[1]), denied);
a.throws(() => fs.openSync(process.argv[2], 'r+'), denied);
a.throws(() => cp.spawnSync(process.execPath, ['--version']), denied);
let networkDenied = false;
process.on('exit', () => a.equal(networkDenied, true));
const socket = net.connect({host:'127.0.0.1', port:0});
socket.once('connect', () => { socket.destroy(); a.fail('unexpected connection'); });
socket.once('error', error => { a.equal(error.code, denied.code); networkDenied = true; });
"""
denied_target = root / "README.md"
if denied_target != denied_target.resolve(strict=True) or not denied_target.is_file() or str(denied_target) in paths:
    sys.exit("Invalid negative control.")
subprocess.run(base + ["-e", guard, str(denied_target), str(root / entry)],
               cwd=root, env=env, check=True, timeout=5)
if args.case == "rank":
    command = base + [entry, args.matrix]
else:
    command = base + ["--experimental-transform-types", "--test-reporter=tap", entry]
sys.exit(subprocess.run(command, cwd=root, env=env, timeout=30).returncode)

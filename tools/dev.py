#!/usr/bin/env python3
"""The one entry point of this monorepo: check, install, run, test and stop every part of it.

  ./dev doctor                    is every tool each unit needs installed (and the ports free)?
  ./dev setup [unit...] [--ci]    install dependencies (root pnpm install, then each unit's setup)
  ./dev up [unit...] [-d] [--clients N] [--no-client] [--open]
                                  start local dependencies (docker compose), then the services
                                  (waiting until each is ready), then the game client(s)
  ./dev down [--volumes]          stop what `up` started (and the compose stack; --volumes wipes data)
  ./dev status                    what is running, on which ports
  ./dev logs <unit> [-n 40] [-f]  the log of a unit started by `up`
  ./dev gate [unit...] [--fast] [--no-stack] [--ci]
                                  the gate: lint, unit tests, build, smoke of every unit, the
                                  asset registry, then the stack tests against a private stack
  ./dev run <unit> <command> [--id X] [--at 1,1.5,2] [--autopilot] [-- args...]
                                  run one of a unit's commands (workspace.json) from its folder
  ./dev env [--json]              this checkout's ports, URLs and compose project
  ./dev assets <add|check|sync|remove> ...
                                  the asset licence registry (tools/assets/registry.py; --help)

  ./dev completion <bash|zsh|fish|powershell>
                                  a shell completion script (subcommands, units, unit commands)

In a terminal, `./dev` alone opens the interactive home (tools/devcli: actions, pickers, a live
process dashboard for `up`, live gate / setup / doctor views); every subcommand above is drawn
richly there too. Anywhere else (agents, CI, pipes) and with `--plain` or DEV_PLAIN=1 the output
is the plain text below, line for line, so scripts and agents can rely on it.

Windows: `dev up` in cmd, `.\\dev up` in PowerShell (dev.cmd), or `python tools/dev.py up`.

Units, their commands, ports and local dependencies are declared in workspace.json at the root.
Ports come from PORT_BASE, derived from this checkout's path, so parallel checkouts (worktrees,
agents) never share a server or a database; `.env` (from `.env.example`) overrides any of them.
`gate` runs its stack on PORT_BASE + 10 under its own compose project, so it never touches the
stack you are developing against. Logs: out/dev/logs/<unit>.log (up), a private temp dir (gate).
Commands run through `sh -c` (Windows: Git for Windows' sh). Zero dependencies (Python 3.8+).
"""
import argparse
import json
import os
import re
import shlex
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
import webbrowser
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIN = os.name == 'nt'
OUT = os.path.join(ROOT, 'out', 'dev')
LOGS = os.path.join(OUT, 'logs')
STATE = os.path.join(OUT, 'state.json')
HISTORY = os.path.join(OUT, 'history.json')
STEPS = ('lint', 'test', 'build', 'smoke')
# errors that do not fail a command still fail the gate (engines log script errors and carry on)
ERROR_RE = re.compile(r'SCRIPT ERROR|SHADER ERROR|Unhandled exception|Uncaught|NullReferenceException')
VAR_RE = re.compile(r'\$\{(\w+)\}')
COLORS = ['36', '35', '33', '32', '34', '96', '95', '93']

try:
    sys.stdout.reconfigure(errors='replace')
    sys.stderr.reconfigure(errors='replace')
except AttributeError:
    pass
if WIN:
    os.system('')   # (turns on ANSI colours in the classic Windows console)


# -- workspace and environment -------------------------------------------------------------

def load_ws():
    p = os.path.join(ROOT, 'workspace.json')
    if not os.path.isfile(p):
        sys.exit('dev: no workspace.json at %s' % ROOT)
    with open(p, encoding='utf-8') as f:
        ws = json.load(f)
    for u in ws.get('units', []):
        u.setdefault('kind', 'tool')
        u.setdefault('commands', {})
        u.setdefault('path', '.')
    return ws


def unit_map(ws):
    return {u['id']: u for u in ws['units']}


def read_dotenv():
    vals = {}
    p = os.path.join(ROOT, '.env')
    if os.path.isfile(p):
        with open(p, encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    k, v = line.split('=', 1)
                    vals[k.strip()] = v.strip().strip('"\'')
    return vals


def expand(s, env):
    for _ in range(4):   # (derived values may refer to each other)
        s2 = VAR_RE.sub(lambda m: env.get(m.group(1), m.group(0)), s)
        if s2 == s:
            break
        s = s2
    return s


def make_env(ws, profile='dev'):
    """The environment every command runs with: ports, derived URLs, the compose project.
    profile 'dev' honours .env and the shell's variables; 'gate' is always computed (isolated)."""
    dot = read_dotenv() if profile == 'dev' else {}
    env = dict(os.environ)
    over = dict(dot)   # (only .env pins ports: a port exported in one shell must not leak into another checkout)
    h = zlib.crc32(os.path.normcase(ROOT).encode('utf-8'))
    base = int(over.get('PORT_BASE') or os.environ.get('PORT_BASE') or 21000 + (h % 500) * 20)
    if profile == 'gate':
        base += 10
    env.update({'PORT_BASE': str(base), 'REPO_ROOT': ROOT, 'DEV_PROFILE': profile})
    # commands call "$PYTHON" -m ..., never a bare python (a Store stub on Windows, absent on macOS)
    env.setdefault('PYTHON', sys.executable.replace('\\', '/'))
    for name, off in ws.get('ports', {}).items():
        env[name] = over.get(name) or str(base + int(off))
    env['COMPOSE_PROJECT_NAME'] = '%s-%04x%s' % (ws.get('slug', 'game'), h & 0xffff, '-gate' if profile == 'gate' else '')
    for k, v in ws.get('env', {}).items():
        env[k] = over.get(k) or v
    for k in ws.get('env', {}):
        env[k] = expand(env[k], env)
    for k, v in dot.items():
        env.setdefault(k, v)
    return env


def find_sh():
    sh = shutil.which('sh')
    if sh and not (WIN and 'system32' in sh.lower()):
        return sh
    if WIN:
        cands = []
        git = shutil.which('git')
        if git:
            g = os.path.dirname(os.path.dirname(git))
            cands += [os.path.join(g, 'bin', 'sh.exe'), os.path.join(g, 'usr', 'bin', 'sh.exe')]
        cands += [r'C:\Program Files\Git\bin\sh.exe', r'C:\Program Files (x86)\Git\bin\sh.exe']
        for c in cands:
            if os.path.isfile(c):
                return c
    return None


SH = find_sh()


def need_sh():
    if not SH:
        sys.exit('dev: no `sh` found (Windows: install Git for Windows, https://git-scm.com/download/win)')
    return SH


def unit_cmd(u, key, ci=False):
    if ci and key in u.get('ci', {}):
        return u['ci'][key]
    return u['commands'].get(key)


def is_na(cmd):
    return not cmd or cmd.strip().startswith('(n/a')


def unit_dir(u):
    return os.path.normpath(os.path.join(ROOT, u['path']))


def select(ws, names, with_needs=True):
    um = unit_map(ws)
    for n in names:
        if n not in um:
            sys.exit('dev: unknown unit %r; units: %s' % (n, ', '.join(um)))
    picked = set(names) if names else set(um)
    if with_needs:
        todo = list(picked)
        while todo:
            for n in um[todo.pop()].get('needs', []):
                if n not in picked:
                    picked.add(n)
                    todo.append(n)
    return [u for u in ws['units'] if u['id'] in picked]


# -- processes ---------------------------------------------------------------------------

def spawn(cmd, cwd, env, out):
    kw = {'creationflags': subprocess.CREATE_NEW_PROCESS_GROUP} if WIN else {'start_new_session': True}
    return subprocess.Popen([need_sh(), '-c', cmd], cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                            stdout=out, stderr=subprocess.STDOUT, **kw)


def alive(pid):
    if WIN:
        try:   # (a direct query: tasklist takes ~0.1 s and a process per call)
            import ctypes
            k = ctypes.windll.kernel32
            h = k.OpenProcess(0x1000, False, int(pid))   # PROCESS_QUERY_LIMITED_INFORMATION
            if not h:
                return False
            code = ctypes.c_ulong()
            ok = k.GetExitCodeProcess(h, ctypes.byref(code))
            k.CloseHandle(h)
            return bool(ok) and code.value == 259   # STILL_ACTIVE
        except Exception:
            r = subprocess.run(['tasklist', '/FI', 'PID eq %d' % pid, '/NH'], capture_output=True, text=True)
            return str(pid) in r.stdout
    try:   # our own child that exited is a zombie until reaped: reap it, or it looks alive forever
        if os.waitpid(pid, os.WNOHANG)[0] == pid:
            return False
    except (ChildProcessError, OSError):
        pass
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def kill_tree(pid):
    if WIN:
        subprocess.run(['taskkill', '/PID', str(pid), '/T', '/F'], capture_output=True)
        return
    try:
        os.killpg(pid, signal.SIGTERM)
    except OSError:
        return
    for _ in range(50):
        if not alive(pid):
            return
        time.sleep(0.1)
    try:
        os.killpg(pid, signal.SIGKILL)
    except OSError:
        pass


def run_fg(cmd, cwd, env, log=None):
    """Run a command to completion, streaming its output (and copying it into `log`)."""
    p = spawn(cmd, cwd, env, subprocess.PIPE)
    f = open(log, 'ab') if log else None
    try:
        for line in iter(p.stdout.readline, b''):
            sys.stdout.write(line.decode('utf-8', 'replace'))
            sys.stdout.flush()
            if f:
                f.write(line)
        return p.wait()
    except KeyboardInterrupt:
        kill_tree(p.pid)
        raise
    finally:
        if f:
            f.close()


def port_free(port):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.bind(('127.0.0.1', int(port)))
        return True
    except OSError:
        return False
    finally:
        s.close()


def tail(path, n=20):
    try:
        with open(path, 'rb') as f:
            return b''.join(f.readlines()[-n:]).decode('utf-8', 'replace')
    except OSError:
        return ''


def wait_ready(u, proc, env, log, timeout):
    r = u.get('ready') or {}
    deadline = time.time() + float(u.get('ready_timeout', timeout))
    if not r:
        time.sleep(1.0)
        return proc.poll() is None
    while time.time() < deadline:
        if proc.poll() is not None:
            return False
        try:
            if 'tcp' in r:
                socket.create_connection(('127.0.0.1', int(expand(str(r['tcp']), env))), 0.5).close()
                return True
            if 'http' in r:
                with urllib.request.urlopen(expand(r['http'], env), timeout=1) as resp:
                    if resp.status < 500:
                        return True
            if 'log' in r and re.search(r['log'], tail(log, 400)):
                return True
        except (OSError, ValueError):
            pass
        time.sleep(0.25)
    return False


class Pump(threading.Thread):
    """Copies a process's output to its log file and (foreground) to the terminal, prefixed."""

    def __init__(self, label, proc, log, color, echo):
        super().__init__(daemon=True)
        self.label, self.proc, self.log, self.color, self.echo = label, proc, log, color, echo

    def run(self):
        tty = sys.stdout.isatty()
        prefix = ('\033[%sm%-10s|\033[0m ' % (self.color, self.label)) if tty else '%-10s| ' % self.label
        with open(self.log, 'ab') as f:
            for line in iter(self.proc.stdout.readline, b''):
                f.write(line)
                f.flush()
                if self.echo:
                    sys.stdout.write(prefix + line.decode('utf-8', 'replace'))
                    sys.stdout.flush()


# -- compose -----------------------------------------------------------------------------

def compose_file(ws):
    c = ws.get('compose')
    return os.path.join(ROOT, c['file']) if c and c.get('file') else None


def compose(ws, env, *args, quiet=False):
    f = compose_file(ws)
    cmd = ['docker', 'compose', '-f', f, '-p', env['COMPOSE_PROJECT_NAME']] + list(args)
    if quiet:
        return subprocess.run(cmd, env=env, capture_output=True, text=True).returncode
    return subprocess.run(cmd, env=env).returncode


def deps_of(units):
    out = []
    for u in units:
        for d in u.get('deps', []):
            if d not in out:
                out.append(d)
    return out


def docker_ok():
    if not shutil.which('docker'):
        return 'docker is not installed (https://docs.docker.com/get-docker/)'
    r = subprocess.run(['docker', 'info'], capture_output=True, text=True)
    if r.returncode != 0:
        return 'the docker daemon is not running (start Docker Desktop / dockerd)'
    return None


# -- state -------------------------------------------------------------------------------

def read_state(path=STATE):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def write_state(st, path=STATE):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(st, f, indent=2)


def read_history():
    h = read_state(HISTORY) or {}
    h.setdefault('durations', {})
    h.setdefault('recent', [])
    return h


def write_history(h):
    try:
        write_state(h, HISTORY)
    except OSError:
        pass


def record_gate(results, fail, total, logdir, scope):
    """Remember each step's duration (the next run's ETA) and the outcome (the home screen).
    scope: 'full', 'fast' (lint + tests) or 'partial' (some units or steps)."""
    h = read_history()
    for name, ok, secs in results:
        if ok and secs is not None:
            old = h['durations'].get(name)
            h['durations'][name] = round(secs if old is None else 0.6 * secs + 0.4 * old, 2)
    h['last_gate'] = {'when': time.time(), 'fail': fail, 'steps': len(results), 'secs': round(total, 1),
                      'logs': logdir, 'failed': [n for n, ok, _ in results if not ok], 'scope': scope}
    write_history(h)


# -- up / down ---------------------------------------------------------------------------

def start_stack(ws, env, units, logdir, detach, clients=1, no_client=False, open_browser=False, echo=True, quiet=False,
                say=print, on_proc=None):
    """Start compose deps, then services in order (each until ready), then clients.
    Returns (procs, error); procs = [{label, unit, pid, log, proc}]. `say` gets each progress line;
    `on_proc(event, proc_dict)` ('start' / 'ready') lets an interface follow along."""
    os.makedirs(logdir, exist_ok=True)
    runnable = [u for u in units if not is_na(u['commands'].get('run')) and not (no_client and u['kind'] == 'client')]
    for u in runnable:
        for pv in u.get('ports', []):
            if not port_free(env[pv]):
                return [], '%s needs port %s=%s, which is in use (another stack? `./dev status`; or set PORT_BASE in .env)' % (u['id'], pv, env[pv])
    deps = deps_of(units)
    if deps:
        err = docker_ok()
        if err:
            return [], err
        say('dev: starting %s (docker compose, project %s)' % (', '.join(deps), env['COMPOSE_PROJECT_NAME']))
        if compose(ws, env, 'up', '-d', '--wait', '--wait-timeout', '180', *deps, quiet=quiet) != 0:
            return [], 'docker compose up failed (`docker compose -p %s logs`)' % env['COMPOSE_PROJECT_NAME']
    procs = []
    order = [u for u in runnable if u['kind'] != 'client'] + [u for u in runnable if u['kind'] == 'client']
    for i, u in enumerate(order):
        count = clients if (u['kind'] == 'client' and u.get('multi') == 'process') else 1
        for k in range(count):
            label = u['id'] if count == 1 else '%s#%d' % (u['id'], k + 1)
            log = os.path.join(logdir, label.replace('#', '-') + '.log')
            open(log, 'wb').close()
            e = dict(env, CLIENT_INDEX=str(k), UNIT=u['id'])
            cmd = expand(u['commands']['run'], e)
            say('dev: start %-10s %s   (in %s)' % (label, cmd, u['path']))
            if detach:
                with open(log, 'ab') as f:
                    p = spawn(cmd, unit_dir(u), e, f)
            else:
                p = spawn(cmd, unit_dir(u), e, subprocess.PIPE)
                Pump(label, p, log, COLORS[(i + k) % len(COLORS)], echo).start()
            procs.append({'label': label, 'unit': u['id'], 'pid': p.pid, 'log': log, 'proc': p,
                          'cmd': cmd, 'cwd': unit_dir(u), 'kind': u['kind'], 'url': expand(u.get('url', ''), e)})
            if on_proc:
                on_proc('start', procs[-1])
            if not wait_ready(u, p, e, log, 120):
                code = p.poll()
                why = 'exited with code %s' % code if code is not None else 'not ready in time (%s)' % (u.get('ready') or 'alive')
                return procs, '%s %s; last lines of %s:\n%s' % (label, why, log, tail(log))
            say('dev: ready %-10s %s' % (label, expand(u.get('url', ''), e)))
            if on_proc:
                on_proc('ready', procs[-1])
        if u['kind'] == 'client' and u.get('multi') == 'url' and u.get('url'):
            url = expand(u['url'], env)
            for _ in range(clients if open_browser else 0):
                webbrowser.open(url)
    return procs, None


STATE_KEYS = ('label', 'unit', 'pid', 'log', 'cmd', 'cwd', 'kind', 'url')


def stop_procs(procs):
    for p in reversed(procs):
        kill_tree(p['pid'])


def cmd_up(a):
    ws = load_ws()
    env = make_env(ws)
    st = read_state()
    if st and any(alive(p['pid']) for p in st.get('procs', [])):
        sys.exit('dev: already up (./dev status; ./dev down first)')
    units = select(ws, a.units)
    procs, err = start_stack(ws, env, units, LOGS, a.detach, a.clients, a.no_client, a.open)
    state = {'procs': [{k: v for k, v in p.items() if k in STATE_KEYS} for p in procs],
             'compose': bool(deps_of(units)), 'project': env['COMPOSE_PROJECT_NAME'], 'started': time.time()}
    write_state(state)
    if err:
        print('dev: ' + err, file=sys.stderr)
        stop_procs(procs)
        os.remove(STATE)
        return 1
    print_env(ws, env, short=True)
    if a.detach:
        print('dev: up in the background; logs: ./dev logs <unit>; stop: ./dev down')
        return 0
    print('dev: up; Ctrl+C stops the processes (`./dev down` also stops the compose stack)')
    code = 0
    try:
        while True:
            for p in procs:
                c = p['proc'].poll()
                if c is not None:
                    print('dev: %s exited (code %s); stopping the rest' % (p['label'], c))
                    raise StopIteration(c)
            time.sleep(0.3)
    except KeyboardInterrupt:
        print('\ndev: stopping')
    except StopIteration as s:
        code = s.value or 0
    stop_procs(procs)
    try:
        os.remove(STATE)
    except OSError:
        pass
    if state['compose']:
        print('dev: the compose stack keeps running (fast restarts); `./dev down` stops it')
    return code


def cmd_down(a):
    ws = load_ws()
    env = make_env(ws)
    st = read_state() or {}
    for p in st.get('procs', []):
        if alive(p['pid']):
            print('dev: stop %s (pid %d)' % (p['label'], p['pid']))
            kill_tree(p['pid'])
    try:
        os.remove(STATE)
    except OSError:
        pass
    if compose_file(ws) and shutil.which('docker') and not docker_ok():
        args = ['down', '--remove-orphans'] + (['--volumes'] if a.volumes else [])
        compose(ws, env, *args)
    return 0


def cmd_status(a):
    ws = load_ws()
    env = make_env(ws)
    st = read_state() or {}
    procs = st.get('procs', [])
    if not procs:
        print('dev: nothing started by ./dev up')
    for p in procs:
        print('%-10s pid %-7d %-8s log %s' % (p['label'], p['pid'], 'running' if alive(p['pid']) else 'EXITED',
                                             os.path.relpath(p['log'], ROOT)))
    for name in ws.get('ports', {}):
        print('%-16s %-6s %s' % (name, env[name], 'free' if port_free(env[name]) else 'listening'))
    if compose_file(ws) and not docker_ok():
        compose(ws, env, 'ps')
    return 0


def cmd_logs(a):
    log = os.path.join(LOGS, a.unit.replace('#', '-') + '.log')
    if not os.path.isfile(log):
        sys.exit('dev: no log for %s (units are logged by ./dev up)' % a.unit)
    sys.stdout.write(tail(log, a.n))
    if a.follow:
        with open(log, 'rb') as f:
            f.seek(0, 2)
            try:
                while True:
                    line = f.readline()
                    if line:
                        sys.stdout.write(line.decode('utf-8', 'replace'))
                        sys.stdout.flush()
                    else:
                        time.sleep(0.2)
            except KeyboardInterrupt:
                pass
    return 0


# -- setup / doctor / run / env ----------------------------------------------------------

def sync_env_files(say=print):
    """.env from .env.example on the first setup; later, carry over keys added since."""
    os.makedirs(OUT, exist_ok=True)
    dot, example = os.path.join(ROOT, '.env'), os.path.join(ROOT, '.env.example')
    if not os.path.isfile(dot) and os.path.isfile(example):
        shutil.copyfile(example, dot)
        say('dev: wrote .env from .env.example (local overrides; never committed)')
    elif os.path.isfile(example):
        # a unit added since: carry its keys over (commented ones too), never touching existing lines
        with open(dot, encoding='utf-8') as f:
            have = f.read()
        key_re = re.compile(r'^#?\s*([A-Z][A-Z0-9_]*)=')
        new = []
        with open(example, encoding='utf-8') as f:
            for line in f:
                m = key_re.match(line)
                if m and not re.search(r'^#?\s*%s=' % m.group(1), have, re.M):
                    new.append(line.rstrip('\n'))
        if new:
            with open(dot, 'a', encoding='utf-8') as f:
                f.write(('' if have.endswith('\n') or not have else '\n') + '\n'.join(new) + '\n')
            say('dev: added %d new key(s) from .env.example to .env' % len(new))


def setup_plan(ws, env, units, ci=False):
    """[{name, cmd, cwd, label}]: the root pnpm install, then each unit's setup."""
    plan = []
    if os.path.isfile(os.path.join(ROOT, 'pnpm-workspace.yaml')):
        frozen = ci and os.path.isfile(os.path.join(ROOT, 'pnpm-lock.yaml'))
        plan.append({'name': 'pnpm', 'label': 'dev: pnpm install (workspace root)', 'cwd': ROOT,
                     'cmd': 'pnpm install' + (' --frozen-lockfile' if frozen else '')})
    for u in select(ws, units, with_needs=False):
        cmd = unit_cmd(u, 'setup', ci)
        if is_na(cmd):
            continue
        plan.append({'name': u['id'], 'label': 'dev: setup %s: %s' % (u['id'], cmd), 'cwd': unit_dir(u),
                     'cmd': expand(cmd, env)})
    return plan


def cmd_setup(a):
    ws = load_ws()
    env = make_env(ws)
    sync_env_files()
    for st in setup_plan(ws, env, a.units, a.ci):
        print(st['label'])
        if run_fg(st['cmd'], st['cwd'], env) != 0:
            if st['name'] != 'pnpm':
                print('dev: setup of %s failed' % st['name'], file=sys.stderr)
            return 1
    return 0


def version_tuple(s):
    m = re.search(r'(\d+(?:\.\d+)+|\d+)', s or '')
    return tuple(int(x) for x in m.group(1).split('.')) if m else None


def doctor_rows(ws, env):
    """Yield one check at a time (name, have, status, hint, ok): the interface animates them."""
    yield ('python', '%d.%d.%d' % sys.version_info[:3], 'ok' if sys.version_info >= (3, 8) else 'needs 3.8+', '',
           sys.version_info >= (3, 8))
    yield ('sh', SH or '-', 'ok' if SH else 'MISSING', 'Git for Windows provides it' if WIN else '', bool(SH))
    seen = set()
    for u in ws['units']:
        for r in u.get('requires', []):
            if r['name'] in seen:
                continue
            seen.add(r['name'])
            out = ''
            if SH:
                p = subprocess.run([SH, '-c', r['cmd']], cwd=unit_dir(u), env=env, capture_output=True, text=True)
                lines = [l.strip() for l in (p.stdout + p.stderr).strip().splitlines() if l.strip()]
                # the first line with a version in it (`scons --version` starts with a banner line)
                out = next((l for l in lines if re.search(r'\d+\.\d+', l)), lines[0] if lines else '') \
                    if p.returncode == 0 else ''
            have, need = version_tuple(out), version_tuple(r.get('min', ''))
            ok = bool(out) and (not need or (have and have >= need))
            yield (r['name'], out[:40] or '-', 'ok' if ok else ('OLD (needs %s)' % r['min'] if out else 'MISSING'),
                   '' if ok else r.get('hint', ''), ok)
    if compose_file(ws):
        err = docker_ok()
        yield ('docker', 'compose' if not err else '-', 'ok' if not err else 'MISSING', err or '', not err)
    st = read_state()
    running = st and any(alive(p['pid']) for p in st.get('procs', []))
    for name in ws.get('ports', {}):
        free = port_free(env[name])
        yield (name, env[name], 'free' if free else ('in use (your stack)' if running else 'IN USE'), '',
               bool(free or running))


def cmd_doctor(a):
    ws = load_ws()
    env = make_env(ws)
    bad = 0
    for r in doctor_rows(ws, env):
        print('%-18s %-42s %-20s %s' % r[:4])
        bad += 0 if r[4] else 1
    print('doctor: %s' % ('all good' if not bad else '%d problem(s)' % bad))
    return 1 if bad else 0


def section_id(value):
    if not re.fullmatch(r'[\w][\w.-]*', value):
        raise argparse.ArgumentTypeError('use a section id such as act1.meadow')
    return value


def shot_times(value):
    """The native profiles name PNGs with up to three decimals. Avoid duplicate filenames
    and backward seeks (web advanceTo only steps forward)."""
    times = value.split(',')
    if (not all(re.fullmatch(r'[0-9]+(?:\.[0-9]{1,3})?', t) for t in times)
            or any(float(t) == float('inf') for t in times)
            or any(float(a) >= float(b) for a, b in zip(times, times[1:]))):
        raise argparse.ArgumentTypeError('use increasing seconds with up to three decimals, e.g. 1,1.25,2')
    return ','.join(('%.3f' % float(t)).rstrip('0').rstrip('.') for t in times)


def frame_stamp(path):
    """A missing or truncated frame cannot prove a capture succeeded."""
    try:
        with open(path, 'rb') as f:
            if f.read(8) != b'\x89PNG\r\n\x1a\n':
                return None
            f.seek(-12, os.SEEK_END)
            if f.read() != b'\0\0\0\0IEND\xaeB\x60\x82':
                return None
            st = os.fstat(f.fileno())
            return st.st_mtime_ns, st.st_size, st.st_ino
    except OSError:
        return None


def run_with_capture(u, command, cmd, sid, at, autopilot, execute):
    """Use one capture schedule for agents, the terminal and every engine."""
    flag = re.search(r'(?<!\S)--(?:capture-)?at=(\S+)', cmd)
    if (at is not None or autopilot) and (command != 'capture' or not flag):
        print('dev: --at and --autopilot require a capture command with a time flag')
        return 2
    if command != 'capture' or not flag:
        return execute(cmd)
    if at is not None:
        cmd = cmd[:flag.start(1)] + at + cmd[flag.end(1):]
    if autopilot:
        cmd += ' --autopilot'
    # Profiles share an output convention. Leave custom commands and destinations alone.
    if not sid or not ('--out=out/shots' in cmd.split() or '--capture=out/shots/%s.png' % sid in cmd.split()):
        return execute(cmd)
    try:
        times = at or shot_times(flag.group(1))
    except argparse.ArgumentTypeError as error:
        print('dev: invalid capture times in workspace.json: %s' % error)
        return 2
    # The web driver accepts a custom output directory and names inspection views
    # after their camera preset. The last option wins, as in capture.mjs.
    options = dict(part[2:].split('=', 1) for part in shlex.split(cmd)
                   if part.startswith('--') and '=' in part)
    if 'capture' in options:
        return execute(cmd)
    folder = os.path.join(unit_dir(u), options.get('out', 'out/shots'))
    views = options.get('view', sid).split(',')
    expected = [os.path.join(folder, '%s_%s.png' % (view, t))
                for t in times.split(',') for view in views]
    before = {p: frame_stamp(p) for p in expected}
    code = execute(cmd)
    if code:
        return code
    for path in expected:
        stamp = frame_stamp(path)
        if stamp is None or stamp == before[path]:
            print('dev: missing, incomplete or stale capture: ' + path)
            code = 1
    return code


def cmd_run(a):
    ws = load_ws()
    u = unit_map(ws).get(a.unit) or sys.exit('dev: unknown unit %r' % a.unit)
    cmd = u['commands'].get(a.command)
    if is_na(cmd):
        sys.exit('dev: %s has no %r command; it has: %s' % (a.unit, a.command, ', '.join(u['commands'])))
    if '<id>' in cmd:
        if not a.id:
            sys.exit('dev: this command takes a section id: --id <id>')
        cmd = cmd.replace('<id>', a.id)
    extra = [x for x in a.args if x != '--']
    if extra:
        cmd += ' ' + shlex.join(extra)
    env = make_env(ws)
    return run_with_capture(u, a.command, cmd, a.id, a.at, a.autopilot,
                            lambda line: run_fg(expand(line, env), unit_dir(u), env))


def print_env(ws, env, short=False, as_json=False):
    keys = ['PORT_BASE'] + list(ws.get('ports', {})) + list(ws.get('env', {})) + ['COMPOSE_PROJECT_NAME']
    if as_json:
        print(json.dumps({k: env[k] for k in keys}, indent=2))
        return
    for k in keys:
        if short and k == 'PORT_BASE':
            continue
        print('  %-22s %s' % (k, env[k]))
    for u in ws['units']:
        if u.get('url') and not short:
            print('  %-22s %s' % (u['id'] + ' url', expand(u['url'], env)))


def cmd_env(a):
    ws = load_ws()
    print_env(ws, make_env(ws, 'gate' if a.gate else 'dev'), as_json=a.json)
    return 0


# -- gate --------------------------------------------------------------------------------

class GateReport:
    """The gate's plain output. The interactive front end subclasses it (tools/devcli)."""

    def begin(self, plan, logdir):
        pass

    def skip(self, name, why):
        print('skip %-22s %s' % (name, why))

    def start(self, name, log):
        pass

    def done(self, name, ok, secs, code, log, errs):
        print('%s %-22s %5.1fs' % ('PASS' if ok else 'FAIL', name, secs))
        if code != 0:
            print('     exit %d, log %s:\n%s' % (code, log, '\n'.join('     ' + l for l in tail(log, 15).splitlines())))
        if errs:
            print('     errors in the log:\n' + '\n'.join('     ' + l for l in errs[:5]))

    def note(self, text):
        print(text)

    def stack_failed(self, err):
        print('FAIL stack:start\n     ' + err.replace('\n', '\n     '))

    def service_logs(self, bad):
        print('%s %-22s' % ('FAIL' if bad else 'PASS', 'stack:service-logs'))
        if bad:
            print('     errors in the service logs:')
            for line in bad[:5]:
                print('     ' + line)

    def end(self, results, fail, logdir):
        print('gate: %d step(s), %d failed (logs: %s)' % (len(results), fail, logdir))


def gate_plan(ws, a, env, units):
    """The gate's steps in order: [(name, cmd, cwd, skip_reason)], then the stack phase's names."""
    out = []
    for key in (STEPS[:2] if a.fast else STEPS):
        for u in units:
            cmd = unit_cmd(u, key, a.ci)
            if cmd is None:
                continue
            name = '%s:%s' % (u['id'], key)
            out.append((name, None, None, cmd) if is_na(cmd) else (name, expand(cmd, env), unit_dir(u), None))
        if key == 'test':
            reg = os.path.join(ROOT, 'tools', 'assets', 'registry.py')
            if os.path.isfile(reg) and not a.units:
                out.append(('assets', '"%s" "%s" check' % (sys.executable.replace('\\', '/'), reg.replace('\\', '/')),
                            ROOT, None))
    stack_units = [u for u in units if not is_na(unit_cmd(u, 'stack', a.ci))]
    stack = []
    if stack_units and not a.fast and not a.no_stack:
        stack = ['stack:start'] + ['%s:stack' % u['id'] for u in stack_units] + ['stack:service-logs']
    return out, stack_units if stack else [], stack


def run_gate(a, rep=None):
    rep = rep or GateReport()
    ws = load_ws()
    env = make_env(ws, 'gate')
    logdir = os.environ.get('GATE_LOGS') or tempfile.mkdtemp(prefix='gate.')
    os.makedirs(logdir, exist_ok=True)
    units = select(ws, a.units, with_needs=False)
    only = set(x for x in (getattr(a, 'steps', None) or '').split(',') if x)
    plan, stack_units, stack_names = gate_plan(ws, a, env, units)
    if only:
        plan = [p for p in plan if p[0] in only]
        if not only & set(stack_names):
            stack_units, stack_names = [], []
    rep.begin([p[0] for p in plan if not p[3]] + stack_names, logdir)
    fail = 0
    results = []
    t_all = time.time()

    def step(name, cmd, cwd):
        nonlocal fail
        log = os.path.join(logdir, name.replace(':', '-') + '.log')
        rep.start(name, log)
        t0 = time.time()
        with open(log, 'wb') as f:
            p = spawn(cmd, cwd, env, f)
            try:
                code = p.wait()
            except KeyboardInterrupt:   # (Ctrl+C: the step's whole process tree goes too)
                kill_tree(p.pid)
                raise
        text = tail(log, 100000)
        errs = [l for l in text.splitlines() if ERROR_RE.search(l)]
        ok = code == 0 and not errs
        secs = time.time() - t0
        rep.done(name, ok, secs, code, log, errs)
        results.append((name, ok, secs))
        fail += 0 if ok else 1

    for name, cmd, cwd, why in plan:
        if why:
            rep.skip(name, why)
        else:
            step(name, cmd, cwd)
    if stack_units:
        everything = select(ws, [u['id'] for u in stack_units])
        what = [u['id'] for u in everything if not is_na(u['commands'].get('run')) and u['kind'] != 'client']
        what += deps_of(everything)
        rep.note('stack: starting %s on PORT_BASE %s (project %s)' % (
            ', '.join(what) or 'nothing to start', env['PORT_BASE'], env['COMPOSE_PROJECT_NAME']))
        gate_state = os.path.join(logdir, 'stack-state.json')
        rep.start('stack:start', None)
        t0 = time.time()
        procs, err = start_stack(ws, env, everything, os.path.join(logdir, 'stack'), detach=True, no_client=True,
                                 echo=False, quiet=True, say=lambda _m: None)
        write_state({'procs': [{k: v for k, v in p.items() if k in STATE_KEYS} for p in procs]}, gate_state)
        try:
            if err:
                rep.stack_failed(err)
                fail += 1
                results.append(('stack:start', False, time.time() - t0))
            else:
                results.append(('stack:start', True, time.time() - t0))
                for u in stack_units:
                    step('%s:stack' % u['id'], expand(unit_cmd(u, 'stack', a.ci), env), unit_dir(u))
                # the services' own logs: a server that logged a script error fails the gate too
                bad = []
                for p in procs:
                    bad += ['%s: %s' % (p['label'], l) for l in tail(p['log'], 100000).splitlines() if ERROR_RE.search(l)]
                rep.service_logs(bad)
                results.append(('stack:service-logs', not bad, None))
                fail += 1 if bad else 0
        finally:
            stop_procs(procs)
            if deps_of(everything) and not docker_ok():
                compose(ws, env, 'down', '--volumes', '--remove-orphans', quiet=True)
    # (plain output counts the stack:start step only when it failed, as it always did)
    counted = [r for r in results if not (r[0] == 'stack:start' and r[1])]
    rep.end(counted, fail, logdir)
    record_gate(results, fail, time.time() - t_all, logdir,
                'partial' if only or a.units else 'fast' if a.fast else 'full')
    return fail


def cmd_gate(a):
    if getattr(a, 'watch', False):
        print('dev: --watch needs a terminal; running the gate once')
    return run_gate(a)


# -- main --------------------------------------------------------------------------------

def interactive(argv):
    """The rich front end only for a person at a terminal: never for agents, CI or pipes."""
    if '--plain' in argv or os.environ.get('DEV_PLAIN') or os.environ.get('CI') or os.environ.get('TERM') == 'dumb':
        return False
    try:
        return sys.stdin.isatty() and sys.stdout.isatty()
    except (AttributeError, ValueError):
        return False


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    if argv[:1] in (['completion'], ['__complete']):
        from devcli import completion   # (also the live words the completion scripts ask for)
        return completion.main(argv if argv[0] == '__complete' else argv[1:])
    if interactive(argv):
        try:
            from devcli import app
        except ImportError:
            app = None   # (an older checkout without tools/devcli: the plain commands still work)
        if app is not None:
            return app.main(argv)
    argv = [x for x in argv if x != '--plain']
    if not argv:
        argv = ['--help']
    if argv[:1] == ['assets']:
        # the registry has its own arguments: pass them through untouched, with this Python
        return subprocess.call([sys.executable, os.path.join(ROOT, 'tools', 'assets', 'registry.py')] + argv[1:])
    ap = build_parser()
    a = ap.parse_args(argv)
    try:
        return a.fn(a)
    except KeyboardInterrupt:
        return 130


def build_parser():
    """The command line (the interactive front end parses with it too, so the flags are the same)."""
    ap = argparse.ArgumentParser(prog='dev', description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('doctor', help='check the toolchain and ports')
    p.set_defaults(fn=cmd_doctor)
    p = sub.add_parser('setup', help='install dependencies')
    p.add_argument('units', nargs='*')
    p.add_argument('--ci', action='store_true', help='CI variants of the setup commands (frozen lockfile, browser deps)')
    p.set_defaults(fn=cmd_setup)
    p = sub.add_parser('up', help='start deps, services and clients')
    p.add_argument('units', nargs='*', help='only these units (and the units they need)')
    p.add_argument('-d', '--detach', action='store_true', help='return once everything is ready; logs to out/dev/logs/')
    p.add_argument('--clients', type=int, default=1, help='game clients to start (multiplayer testing)')
    p.add_argument('--no-client', action='store_true', help='services and deps only')
    p.add_argument('--open', action='store_true', help='open the web client in the browser (once per client)')
    p.set_defaults(fn=cmd_up)
    p = sub.add_parser('down', help='stop everything up started')
    p.add_argument('--volumes', action='store_true', help='also delete the compose volumes (local databases)')
    p.set_defaults(fn=cmd_down)
    p = sub.add_parser('status', help='what is running')
    p.set_defaults(fn=cmd_status)
    p = sub.add_parser('logs', help='a unit\'s log')
    p.add_argument('unit')
    p.add_argument('-n', type=int, default=40)
    p.add_argument('-f', '--follow', action='store_true')
    p.set_defaults(fn=cmd_logs)
    p = sub.add_parser('gate', help='lint, test, build, smoke, assets, stack tests')
    p.add_argument('units', nargs='*', help='only these units (the asset check runs only without units)')
    p.add_argument('--fast', action='store_true', help='lint and unit tests only')
    p.add_argument('--no-stack', action='store_true', help='skip the stack tests')
    p.add_argument('--ci', action='store_true', help='the CI variants of the commands (workspace.json "ci")')
    p.add_argument('--steps', help='only these steps (comma-separated names, e.g. game:lint,assets)')
    p.add_argument('--watch', action='store_true', help='rerun whenever a tracked file changes (in a terminal)')
    p.set_defaults(fn=cmd_gate)
    p = sub.add_parser('run', help='run one of a unit\'s commands')
    p.add_argument('unit')
    p.add_argument('command')
    p.add_argument('--id', type=section_id, help='the section id for commands that take <id>')
    p.add_argument('--at', type=shot_times, help='capture at these game times in seconds, e.g. 1,1.25,2')
    p.add_argument('--autopilot', action='store_true', help='play the section during capture')
    p.add_argument('args', nargs='*', help='extra arguments, after --')
    p.set_defaults(fn=cmd_run)
    p = sub.add_parser('env', help='ports, URLs, compose project of this checkout')
    p.add_argument('--json', action='store_true')
    p.add_argument('--gate', action='store_true', help='the values the gate\'s private stack uses')
    p.set_defaults(fn=cmd_env)
    sub.add_parser('assets', help='the asset licence registry: add, check, sync, remove (assets --help)')
    sub.add_parser('completion', help='print a shell completion script: completion bash|zsh|fish|powershell')
    return ap


if __name__ == '__main__':
    sys.exit(main())

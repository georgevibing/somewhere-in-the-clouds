#!/usr/bin/env python3
"""Find (or install) the game engine this repository pins, so `./dev up` works on any machine
without anyone setting a variable first.

  engines.py locate godot --version 4.7.2 [--install]   print the binary's path (exit 1: not found)
  engines.py locate unity --version 6000.3.4f1           print the editor's path
  engines.py locate unreal --version 5.8                 print the engine root (the folder with Engine/)
  engines.py install godot --version 4.7.2               download the official build (checksum-verified)
  engines.py list godot                                  every install found, with its version

Where it looks, in order:
1. the override variable ($GODOT, $UNITY_EDITOR, $UE_ROOT; also from .env through ./dev);
2. its cache of earlier finds (re-validated every time);
3. the engines this tool installed (a per-user folder shared by every project: $GAME_ENGINES_DIR,
   else %LOCALAPPDATA%/game-engines, ~/Library/Caches/game-engines or ~/.cache/game-engines);
4. what the engine's own installer records: Unity Hub's editor lists and install path, the Epic
   launcher's LauncherInstalled.dat, the Windows registry (Unreal);
5. PATH, then the usual install places: Program Files, every drive's Programs / Tools / Apps /
   Games / dev folders, Downloads, Desktop, scoop, winget, Steam, /Applications, ~/Applications,
   /opt, ~/.local, descending only into folders named after the engine.
The exact version wins; for Godot the console build on Windows (the only one whose output and
exit code reach a shell). Another patch of the same minor version is used with a warning when the
exact one is missing. `--install` downloads Godot when nothing fits; Unity and Unreal are too big
and licensed, so their absence prints the exact install step instead.
Zero dependencies (Python 3.8+). Messages go to stderr; stdout is only the path.
"""
import argparse
import hashlib
import json
import os
import platform
import re
import shutil
import stat
import string
import subprocess
import sys
import tempfile
import urllib.request
import zipfile

WIN = os.name == 'nt'
MAC = sys.platform == 'darwin'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV = {'godot': 'GODOT', 'unity': 'UNITY_EDITOR', 'unreal': 'UE_ROOT'}
GODOT_RELEASES = 'https://github.com/godotengine/godot-builds/releases/download/%s-stable/'


def say(msg):
    sys.stderr.write('engines: %s\n' % msg)


def home(*p):
    return os.path.join(os.path.expanduser('~'), *p)


def engines_dir():
    if os.environ.get('GAME_ENGINES_DIR'):
        return os.environ['GAME_ENGINES_DIR']
    if WIN:
        return os.path.join(os.environ.get('LOCALAPPDATA') or home('AppData', 'Local'), 'game-engines')
    if MAC:
        return home('Library', 'Caches', 'game-engines')
    return os.path.join(os.environ.get('XDG_CACHE_HOME') or home('.cache'), 'game-engines')


def norm(p):
    return os.path.abspath(p).replace('\\', '/')


# ---------------------------------------------------------------------------- cache

def cache_path():
    return os.path.join(engines_dir(), 'found.json')


def cache_get(key):
    try:
        with open(cache_path(), encoding='utf-8') as f:
            p = json.load(f).get(key)
        return p if p and os.path.exists(p) else None
    except (OSError, ValueError):
        return None


def cache_put(key, path):
    try:
        os.makedirs(engines_dir(), exist_ok=True)
        try:
            with open(cache_path(), encoding='utf-8') as f:
                data = json.load(f)
        except (OSError, ValueError):
            data = {}
        data[key] = path
        with open(cache_path(), 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2)
    except OSError:
        pass


# ---------------------------------------------------------------------------- searching

SKIP = {'windows', '$recycle.bin', 'system volume information', 'node_modules', '.git', 'appdata', 'programdata',
        'recovery', 'perflogs', 'msocache', 'config.msi', 'library', 'temp', 'tmp', 'intermediate', 'saved'}


def fixed_drives():
    """Windows: the fixed (local hard) drives only; never removable, network or optical ones, where
    anyone could leave a file named like an engine."""
    out = []
    try:
        import ctypes
        k = ctypes.windll.kernel32
        for d in string.ascii_uppercase:
            root = '%s:\\' % d
            if k.GetDriveTypeW(root) == 3:   # DRIVE_FIXED
                out.append(root)
    except Exception:
        out = ['C:\\']
    return out


def search_roots():
    """[(folder, trust)] where people keep engines, existing ones only. trust 2: system and package
    manager folders (admin-owned or the package manager's); 3: folders a person made or downloads
    into. A found file is never run to learn its version (see godot_version_of)."""
    r = []
    if WIN:
        for d in fixed_drives():
            r += [(os.path.join(d, sub), 2) for sub in ('Program Files', 'Program Files (x86)',
                                                         'Program Files (x86)\\Steam\\steamapps\\common')]
            r.append((d, 3))
            r += [(os.path.join(d, sub), 3) for sub in ('Programs', 'Program', 'Tools', 'Apps', 'Applications', 'Games',
                                                         'Dev', 'Development', 'SDK', 'SDKs', 'Engines', 'Epic Games',
                                                         'opt', 'SteamLibrary\\steamapps\\common')]
        la = os.environ.get('LOCALAPPDATA', '')
        r += [(os.path.join(la, 'Programs'), 2), (os.path.join(la, 'Microsoft', 'WinGet', 'Packages'), 2),
              (home('scoop', 'apps'), 2)]
        r += [(home(x), 3) for x in ('Downloads', 'Desktop', 'Documents', 'Apps', 'Tools')]
    elif MAC:
        r += [('/Applications', 2), ('/opt/homebrew/bin', 2), ('/usr/local/bin', 2), ('/opt', 2),
              (home('Library', 'Application Support', 'Steam', 'steamapps', 'common'), 2),
              (home('Applications'), 3), (home('Downloads'), 3), (home('Desktop'), 3)]
    else:
        r += [('/opt', 2), ('/usr/local/bin', 2), ('/usr/bin', 2), ('/snap/bin', 2),
              (home('.steam', 'steam', 'steamapps', 'common'), 2), (home('.local', 'bin'), 3),
              (home('.local', 'share'), 3), (home('bin'), 3), (home('Applications'), 3), (home('Downloads'), 3),
              (home('Desktop'), 3)]
    seen, out = set(), []
    for p, trust in r:
        k = os.path.normcase(os.path.abspath(p))
        if k not in seen and os.path.isdir(p):
            seen.add(k)
            out.append((p, trust))
    return out


def walk_named(roots, word, max_depth=4, files_at_root=True):
    """Yield files under roots, descending only into folders whose name contains `word`
    (an engine install), so scanning every drive stays fast."""
    for root in roots:
        stack = [(root, 0)]
        while stack:
            d, depth = stack.pop()
            try:
                entries = list(os.scandir(d))
            except OSError:
                continue
            for e in entries:
                try:
                    if e.is_dir(follow_symlinks=False):
                        name = e.name.lower()
                        if depth < max_depth and name not in SKIP and word in name and not name.endswith('.app'):
                            stack.append((e.path, depth + 1))
                    elif depth > 0 or files_at_root:
                        yield e.path
                except OSError:
                    continue


def run_version(exe, args=('--version',), timeout=15):
    try:
        r = subprocess.run([exe] + list(args), stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                           stderr=subprocess.DEVNULL, timeout=timeout)
        return r.stdout.decode('utf-8', 'replace').strip().splitlines()[0] if r.stdout.strip() else ''
    except (OSError, subprocess.SubprocessError):
        return ''


def pick(cands, want, label):
    """cands: [(version, path, rank)] (rank: lower is better). Exact version, else the same minor."""
    cands = [c for c in cands if c[0]]
    exact = sorted([c for c in cands if c[0] == want], key=lambda c: c[2])
    if exact:
        return exact[0][1]
    minor = '.'.join(want.split('.')[:2])
    near = sorted([c for c in cands if c[0].startswith(minor + '.') or c[0] == minor],
                  key=lambda c: (c[2], [-int(x) for x in re.findall(r'\d+', c[0])]))
    if near:
        say('%s %s not found; using %s (%s): same minor version' % (label, want, near[0][0], near[0][1]))
        return near[0][1]
    return None


# ---------------------------------------------------------------------------- Godot

GODOT_FILE = re.compile(r'^godot_v(\d+\.\d+(?:\.\d+)?)-(stable|rc\d*|beta\d*|dev\d*)_(mono_)?'
                        r'(win64|win32|windows_arm64|linux[._]x86_64|linux[._]arm64|macos\.universal)'
                        r'(_console)?(\.exe|\.x86_64|\.arm64)?$', re.I)


def godot_version_of(path, may_run=False):
    """(version, rank) from the official file name (Godot_v4.7.2-stable_win64_console.exe) or the
    app bundle's Info.plist; only a binary the person put on PATH or in $GODOT is asked with
    --version (may_run). A file found by searching is never run to find out what it is.
    rank prefers console, non-mono, stable."""
    base = os.path.basename(path)
    m = GODOT_FILE.match(base)
    if m:
        rank = (0 if m.group(5) or not WIN else 2) + (1 if m.group(3) else 0) + (0 if m.group(2).lower() == 'stable' else 3)
        return m.group(1), rank
    if MAC and path.endswith('/Contents/MacOS/Godot'):
        plist = os.path.join(os.path.dirname(os.path.dirname(path)), 'Info.plist')
        try:
            v = re.search(r'CFBundleShortVersionString</key>\s*<string>([\d.]+)', open(plist, encoding='utf-8').read())
            return (v.group(1) if v else ''), 1
        except OSError:
            return '', 9
    if not may_run:
        return '', 9
    v = run_version(path)
    m = re.match(r'(\d+\.\d+(?:\.\d+)?)\.(stable|rc|beta|dev)', v)
    console_ok = not WIN or 'console' in base.lower()
    return (m.group(1) if m else ''), (1 if console_ok else 3)


def is_godot_binary(path):
    base = os.path.basename(path).lower()
    if WIN:
        return base.endswith('.exe') and 'godot' in base and 'uninst' not in base
    if MAC:
        return path.endswith('.app/Contents/MacOS/Godot')
    return 'godot' in base and os.access(path, os.X_OK) and not base.endswith(('.so', '.zip', '.txt', '.desktop'))


def godot_candidates():
    """[(version, path, rank)]: the lower the rank the better. Trust leads the rank: this tool's own
    checksum-verified install (0), then PATH (1), then system / package-manager folders (2), then
    folders a person made or downloads into (3)."""
    paths = []   # (path, trust)
    for name in ('godot', 'godot4', 'Godot'):
        p = shutil.which(name)
        if p:
            paths.append((p, 1))
    inst = os.path.join(engines_dir(), 'godot')
    roots = ([(inst, 0)] if os.path.isdir(inst) else []) + search_roots()
    for root, trust in roots:
        for p in walk_named([root], 'godot'):
            if MAC and p.endswith('.app'):
                continue
            if is_godot_binary(p):
                paths.append((p, trust))
    if MAC:   # Godot.app bundles, at a root or one folder down (e.g. /Applications/Godot 4.7/Godot.app)
        for root, trust in roots:
            for d in [root] + [e.path for e in os.scandir(root) if e.is_dir() and 'godot' in e.name.lower()
                               and not e.name.endswith('.app')] if os.path.isdir(root) else []:
                try:
                    for e in os.scandir(d):
                        if 'godot' in e.name.lower() and e.name.endswith('.app'):
                            paths.append((os.path.join(e.path, 'Contents', 'MacOS', 'Godot'), trust))
                except OSError:
                    pass
    seen, out = set(), []
    for p, trust in paths:
        k = os.path.normcase(os.path.realpath(p))
        if k in seen or not os.path.isfile(p):
            continue
        seen.add(k)
        v, rank = godot_version_of(p, may_run=trust == 1)
        if WIN and 'console' not in os.path.basename(p).lower():
            con = re.sub(r'(?i)\.exe$', '_console.exe', p)
            if os.path.isfile(con):
                continue   # its console sibling is a candidate of its own
        out.append((v, norm(p), trust * 10 + rank))
    return out


def godot_asset(version):
    machine = platform.machine().lower()
    if WIN:
        return 'Godot_v%s-stable_win64.exe.zip' % version
    if MAC:
        return 'Godot_v%s-stable_macos.universal.zip' % version
    return 'Godot_v%s-stable_linux.%s.zip' % (version, 'arm64' if machine in ('aarch64', 'arm64') else 'x86_64')


def fetch(url, dst):
    req = urllib.request.Request(url, headers={'User-Agent': 'engines.py'})
    with urllib.request.urlopen(req, timeout=60) as r, open(dst, 'wb') as f:
        total = int(r.headers.get('Content-Length') or 0)
        done, last = 0, -1
        while True:
            chunk = r.read(1 << 20)
            if not chunk:
                break
            f.write(chunk)
            done += len(chunk)
            pct = done * 100 // total if total else -1
            step = 10 if sys.stderr.isatty() else 50   # (a log gets three lines, a terminal one live line)
            if pct >= 0 and pct // step != last:
                last = pct // step
                sys.stderr.write(('\r' if sys.stderr.isatty() else '') + 'engines: downloading %s ... %d%%%s'
                                 % (os.path.basename(dst), pct, '' if sys.stderr.isatty() else '\n'))
        if sys.stderr.isatty():
            sys.stderr.write('\n')


def install_godot(version):
    asset = godot_asset(version)
    base = GODOT_RELEASES % version
    dest = os.path.join(engines_dir(), 'godot', version)
    say('installing Godot %s (the official build from github.com/godotengine/godot-builds) into %s' % (version, dest))
    tmp = tempfile.mkdtemp(prefix='godot-')
    try:
        sums = os.path.join(tmp, 'SHA512-SUMS.txt')
        fetch(base + 'SHA512-SUMS.txt', sums)
        want = None
        for line in open(sums, encoding='utf-8'):
            parts = line.split()
            if len(parts) == 2 and parts[1] == asset:
                want = parts[0].lower()
        if not want:
            say('no checksum for %s in the release: refusing to install' % asset)
            return None
        z = os.path.join(tmp, asset)
        fetch(base + asset, z)
        h = hashlib.sha512()
        with open(z, 'rb') as f:
            for chunk in iter(lambda: f.read(1 << 20), b''):
                h.update(chunk)
        if h.hexdigest() != want:
            say('checksum mismatch for %s: refusing to install' % asset)
            return None
        os.makedirs(dest, exist_ok=True)
        if MAC:   # keep the symlinks inside the .app bundle
            subprocess.run(['ditto', '-x', '-k', z, dest], check=True)
        else:
            with zipfile.ZipFile(z) as zf:
                zf.extractall(dest)
        for d, _, files in os.walk(dest):
            for n in files:
                p = os.path.join(d, n)
                if not WIN:
                    os.chmod(p, os.stat(p).st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    except (OSError, subprocess.SubprocessError) as e:
        say('install failed: %s' % e)
        return None
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    found = [c for c in godot_candidates() if c[1].startswith(norm(dest))]
    return pick(found, version, 'Godot')


# ---------------------------------------------------------------------------- Unity

def unity_hub_dir():
    if WIN:
        return os.path.join(os.environ.get('APPDATA') or home('AppData', 'Roaming'), 'UnityHub')
    if MAC:
        return home('Library', 'Application Support', 'UnityHub')
    return home('.config', 'UnityHub')


def unity_exe(editor_dir):
    """The Unity binary under a version folder (Hub layout) or an Editor folder."""
    for rel in ('Editor/Unity.exe', 'Unity.exe', 'Unity.app/Contents/MacOS/Unity', 'Editor/Unity', 'Unity'):
        p = os.path.join(editor_dir, rel)
        if os.path.isfile(p):
            return p
    return None


def unity_candidates():
    dirs = []
    hub = unity_hub_dir()
    for name in ('editors-v2.json', 'editors.json'):   # editors the Hub knows, wherever they live
        try:
            data = json.load(open(os.path.join(hub, name), encoding='utf-8'))
        except (OSError, ValueError):
            continue
        items = data.get('data', data) if isinstance(data, dict) else data
        items = items.values() if isinstance(items, dict) else items
        for it in items:
            if isinstance(it, dict):
                locs = it.get('location') or it.get('path') or []
                for loc in (locs if isinstance(locs, list) else [locs]):
                    dirs.append(os.path.dirname(os.path.dirname(loc)) if loc.endswith(('.exe', 'Unity')) else loc)
    roots = []
    try:
        sec = json.load(open(os.path.join(hub, 'secondaryInstallPath.json'), encoding='utf-8'))
        if sec:
            roots.append(sec)
    except (OSError, ValueError):
        pass
    if WIN:
        roots += [os.path.join(d, sub) for d in ('%s:\\' % x for x in string.ascii_uppercase if os.path.isdir('%s:\\' % x))
                  for sub in ('Program Files\\Unity\\Hub\\Editor', 'Unity\\Hub\\Editor', 'Unity', 'Programs\\Unity',
                              'Program Files\\Unity')]
    elif MAC:
        roots += ['/Applications/Unity/Hub/Editor', '/Applications/Unity']
    else:
        roots += [home('Unity', 'Hub', 'Editor'), '/opt/unity', '/opt/Unity']
    for r in roots:
        if os.path.isdir(r):
            dirs.append(r)
            try:
                dirs += [e.path for e in os.scandir(r) if e.is_dir()]
            except OSError:
                pass
    out, seen = [], set()
    for d in dirs:
        exe = unity_exe(d)
        if not exe or os.path.normcase(exe) in seen:
            continue
        seen.add(os.path.normcase(exe))
        m = re.search(r'(\d{4}\.\d+\.\d+[abfp]\d+)', d.replace('\\', '/'))
        out.append((m.group(1) if m else '', norm(exe), 0))
    return out


def unity_hub_exe():
    for p in (r'C:\Program Files\Unity Hub\Unity Hub.exe', '/Applications/Unity Hub.app/Contents/MacOS/Unity Hub',
              home('Applications', 'Unity Hub.AppImage'), '/usr/bin/unityhub'):
        if os.path.isfile(p):
            return p
    return None


# ---------------------------------------------------------------------------- Unreal

def unreal_version_of(root):
    try:
        b = json.load(open(os.path.join(root, 'Engine', 'Build', 'Build.version'), encoding='utf-8'))
        return '%s.%s' % (b['MajorVersion'], b['MinorVersion'])
    except (OSError, ValueError, KeyError):
        m = re.search(r'UE_(\d+\.\d+)', root)
        return m.group(1) if m else ''


def unreal_candidates():
    roots = []
    dat = [r'C:\ProgramData\Epic\UnrealEngineLauncher\LauncherInstalled.dat',
           home('Library', 'Application Support', 'Epic', 'UnrealEngineLauncher', 'LauncherInstalled.dat'),
           home('.config', 'Epic', 'UnrealEngineLauncher', 'LauncherInstalled.dat')]
    for p in dat:
        try:
            for it in json.load(open(p, encoding='utf-8')).get('InstallationList', []):
                if str(it.get('AppName', '')).startswith('UE_'):
                    roots.append(it['InstallLocation'])
        except (OSError, ValueError):
            pass
    if WIN:   # the launcher's registry keys, and source builds registered by their setup
        for key in (r'HKLM\SOFTWARE\EpicGames\Unreal Engine', r'HKCU\Software\Epic Games\Unreal Engine\Builds'):
            try:
                out = subprocess.run(['reg', 'query', key, '/s'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                     timeout=10).stdout.decode('utf-8', 'replace')
                roots += re.findall(r'(?:InstalledDirectory|\{[0-9A-F-]+\})\s+REG_SZ\s+(.+)', out)
            except (OSError, subprocess.SubprocessError):
                pass
        for d in ('%s:\\' % x for x in string.ascii_uppercase if os.path.isdir('%s:\\' % x)):
            for sub in ('Program Files\\Epic Games', 'Epic Games', 'Epic', 'UnrealEngine', 'Programs\\Epic Games', ''):
                base = os.path.join(d, sub)
                try:
                    roots += [e.path for e in os.scandir(base) if e.is_dir() and (e.name.startswith('UE_')
                                                                               or e.name.lower() == 'unrealengine')]
                except OSError:
                    pass
    else:
        for base in ('/Users/Shared/Epic Games', home('UnrealEngine'), '/opt', home()):
            if os.path.isdir(os.path.join(base, 'Engine')):
                roots.append(base)
            try:
                roots += [e.path for e in os.scandir(base) if e.is_dir() and (e.name.startswith('UE_')
                                                                           or e.name.lower() == 'unrealengine')]
            except OSError:
                pass
    out, seen = [], set()
    for r in roots:
        r = r.strip()
        if os.path.isdir(os.path.join(r, 'Engine')) and os.path.normcase(r) not in seen:
            seen.add(os.path.normcase(r))
            out.append((unreal_version_of(r), norm(r), 0))
    return out


# ---------------------------------------------------------------------------- commands

CANDS = {'godot': godot_candidates, 'unity': unity_candidates, 'unreal': unreal_candidates}
LABEL = {'godot': 'Godot', 'unity': 'Unity', 'unreal': 'Unreal Engine'}


def hint(engine, version):
    if engine == 'godot':
        return ('install it with `./dev setup` (downloads the official build), or set GODOT to it '
                '(Windows: Godot_v%s-stable_win64_console.exe)' % version)
    if engine == 'unity':
        hub = unity_hub_exe()
        cmd = ('"%s" -- --headless install --version %s' % (hub, version)) if hub else 'Unity Hub (unity.com/download)'
        return 'install it with %s, or set UNITY_EDITOR to its Unity executable' % cmd
    return ('install it from the Epic Games launcher (Unreal Engine tab, %s) or build it from source, '
            'or set UE_ROOT to the folder that contains Engine/' % version)


def locate(engine, version, install=False, quiet=False):
    var = ENV[engine]
    if os.environ.get(var):
        p = os.environ[var]
        if os.path.exists(p) or shutil.which(p):
            return p
        say('%s=%s does not exist; looking elsewhere' % (var, p))
    key = '%s@%s' % (engine, version)
    p = cache_get(key)
    if p:
        return p
    cands = CANDS[engine]()
    p = pick(cands, version, LABEL[engine])
    if p and engine == 'godot' and WIN and 'console' not in os.path.basename(p).lower() and install:
        say('only the windowed Godot build was found (%s): its output never reaches the shell; '
            'installing the official build, which has the console one' % p)
        p = install_godot(version) or p
    if not p and install and engine == 'godot':
        p = install_godot(version)
    if p:
        if not quiet:
            say('using %s %s at %s (remembered in %s)' % (LABEL[engine], version, p, cache_path()))
        cache_put(key, p)
        return p
    other = sorted({c[0] for c in cands if c[0]})
    say('%s %s not found%s; %s' % (LABEL[engine], version, (' (found: %s)' % ', '.join(other)) if other else '',
                                   hint(engine, version)))
    return None


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    for name in ('locate', 'install', 'list'):
        p = sub.add_parser(name)
        p.add_argument('engine', choices=sorted(CANDS))
        if name != 'list':
            p.add_argument('--version', required=True)
        if name == 'locate':
            p.add_argument('--install', action='store_true', help='install it when missing (Godot)')
            p.add_argument('--quiet', action='store_true')
    a = ap.parse_args(argv)
    if a.cmd == 'list':
        for v, p, _ in sorted(CANDS[a.engine]()):
            print('%-14s %s' % (v or '?', p))
        return 0
    if a.cmd == 'install':
        if a.engine != 'godot':
            say(hint(a.engine, a.version))
            return 1
        p = install_godot(a.version)
    else:
        p = locate(a.engine, a.version, a.install, a.quiet)
    if not p:
        return 1
    print(p)
    return 0


if __name__ == '__main__':
    sys.exit(main())

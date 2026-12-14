"""Facts about the project and the machine the views show: git, sections, captures (with image
previews), ports, notifications, the clipboard, opening things, and the recent-actions history."""
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import webbrowser
import zlib

import dev   # tools/dev.py: the engine

from .term import CAPS, WIN

MAC = sys.platform == 'darwin'
NO_WINDOW = 0x08000000 if WIN else 0


def rel(p):
    """A path relative to the repository when it is inside it (and on the same drive), else as is."""
    try:
        r = os.path.relpath(p, dev.ROOT)
    except ValueError:
        return p
    return p if r.startswith('..') else r


def file_url(p):
    return 'file:///' + os.path.abspath(p).replace(os.sep, '/').lstrip('/')


def run(cmd, cwd=None, timeout=4, text=True):
    try:
        r = subprocess.run(cmd, cwd=cwd or dev.ROOT, capture_output=True, text=text, timeout=timeout,
                           creationflags=NO_WINDOW)
        return r.returncode, r.stdout
    except (OSError, subprocess.SubprocessError):
        return 1, ''


# ---------------------------------------------------------------------------- project

def engine_label(ws):
    """'Godot 4.7.2' from the game unit's description (else the engine id)."""
    names = {'godot': 'Godot', 'unity': 'Unity', 'unreal': 'Unreal Engine', 'threejs': 'three.js',
             'phaser': 'Phaser', 'pixi': 'PixiJS'}
    e = ws.get('engine', '')
    for u in ws.get('units', []):
        about = u.get('about', '')
        m = re.match(r'([A-Za-z.\s]+?\s+v?\d[\w.]*)', about)
        if u.get('kind') == 'client' and m:
            return m.group(1).strip()
    return names.get(e, e or 'game')


def git_info():
    """{'branch', 'dirty', 'ahead', 'behind'} or None outside git."""
    code, out = run(['git', 'status', '--porcelain=v2', '--branch'], timeout=3)
    if code != 0:
        return None
    info = {'branch': '?', 'dirty': 0, 'ahead': 0, 'behind': 0}
    for line in out.splitlines():
        if line.startswith('# branch.head '):
            info['branch'] = line.split(' ', 2)[2]
        elif line.startswith('# branch.ab '):
            m = re.match(r'# branch.ab \+(\d+) -(\d+)', line)
            if m:
                info['ahead'], info['behind'] = int(m.group(1)), int(m.group(2))
        elif line and not line.startswith('#'):
            info['dirty'] += 1
    return info


# ---------------------------------------------------------------------------- sections

SECTION_SKIP = {'node_modules', '.godot', 'Library', 'Temp', 'Intermediate', 'Saved', 'Binaries', 'build', 'dist',
                'out', '.git', 'DerivedDataCache', 'obj', 'test-results', 'playwright-report', 'addons'}
ID_RE = re.compile(r'''\b[Ii]d\b["']?\s*[:=]\s*["']([a-z][\w-]*\.[\w.-]+)["']''')
FIELD_RE = r'''\b%s\b["']?\s*[:=]\s*["']([^"'\n]*)["']'''
_sections_cache = {}


def section_files(unit):
    base = dev.unit_dir(unit)
    found = []
    for d, dirs, files in os.walk(base):
        dirs[:] = [x for x in dirs if x not in SECTION_SKIP and not x.startswith('.')]
        for f in files:
            low = f.lower()
            if 'section' in low and low.rsplit('.', 1)[-1] in ('gd', 'json', 'ts', 'cs', 'ini', 'js'):
                if 'test' not in low and 'director' not in low:
                    found.append(os.path.join(d, f))
        if d.count(os.sep) - base.count(os.sep) > 5:
            dirs[:] = []
    return found


def sections(ws):
    """Every registered section of the game units, in registry order:
    [{'id', 'title', 'about', 'part', 'unit'}]. Reads the registries as text (any engine)."""
    out = []
    seen = set()
    for u in ws.get('units', []):
        if u.get('kind') != 'client':
            continue
        for path in section_files(u):
            try:
                mt = os.path.getmtime(path)
            except OSError:
                continue
            key = (path, mt)
            if key not in _sections_cache:
                try:
                    text = open(path, encoding='utf-8', errors='replace').read()
                except OSError:
                    continue
                items = []
                ms = list(ID_RE.finditer(text))
                for i, m in enumerate(ms):
                    chunk = text[m.end():ms[i + 1].start() if i + 1 < len(ms) else m.end() + 800]
                    item = {'id': m.group(1)}
                    for f in ('title', 'about', 'part'):
                        fm = re.search(FIELD_RE % f, chunk, re.I)
                        item[f] = fm.group(1) if fm else ''
                    items.append(item)
                _sections_cache[key] = items
            for item in _sections_cache[key]:
                if item['id'] not in seen:
                    seen.add(item['id'])
                    out.append(dict(item, unit=u['id']))
    return out


def with_section(cmd, sid, engine):
    """A unit command aimed at a section: fill <id>, retarget --warp=, or append the option."""
    if '<id>' in cmd:
        return cmd.replace('<id>', sid)
    if re.search(r'--warp=\S+', cmd):
        cmd = re.sub(r'--warp=\S+', '--warp=' + sid, cmd)
        return re.sub(r'(out/shots/)\w+(\.png)', r'\g<1>%s\2' % sid.replace('.', '_'), cmd)
    if engine == 'godot' and ' -- ' not in cmd + ' ':
        return cmd + ' -- --warp=' + sid
    return cmd + ' --warp=' + sid


def section_url(url, sid):
    return url + ('&' if '?' in url else '?') + 'warp=' + sid


# ---------------------------------------------------------------------------- captures

def captures(ws, limit=12, since=None):
    """The newest PNGs the units wrote under their out/ folders (captures, autopilot, maps)."""
    roots = [os.path.join(dev.unit_dir(u), 'out') for u in ws.get('units', [])] + [os.path.join(dev.ROOT, 'out')]
    found = []
    for r in roots:
        if not os.path.isdir(r):
            continue
        for d, dirs, files in os.walk(r):
            dirs[:] = [x for x in dirs if x not in ('dev', 'logs', 'thumbs')]
            for f in files:
                if f.lower().endswith('.png'):
                    p = os.path.join(d, f)
                    try:
                        mt = os.path.getmtime(p)
                    except OSError:
                        continue
                    if since is None or mt >= since:
                        # frames of the game (captures, autopilot, maps, reviews) before other exports
                        frame = bool(re.search(r'shot|captur|autopilot|map|review|frame', p.replace('\\', '/').lower()))
                        found.append((frame, mt, p))
    found.sort(reverse=True)
    return [p for _, _, p in found[:limit]]


def read_png(path):
    """Decode an 8-bit, non-interlaced PNG (what engines and browsers write): (w, h, channels,
    rows) with rows a list of bytearrays, or None for anything else. Pure Python."""
    try:
        data = open(path, 'rb').read()
    except OSError:
        return None
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        return None
    pos = 8
    idat = []
    w = h = depth = ctype = interlace = None
    palette = None
    while pos + 8 <= len(data):
        ln = int.from_bytes(data[pos:pos + 4], 'big')
        typ = data[pos + 4:pos + 8]
        chunk = data[pos + 8:pos + 8 + ln]
        pos += 12 + ln
        if typ == b'IHDR':
            w, h = int.from_bytes(chunk[0:4], 'big'), int.from_bytes(chunk[4:8], 'big')
            depth, ctype, interlace = chunk[8], chunk[9], chunk[12]
        elif typ == b'PLTE':
            palette = chunk
        elif typ == b'IDAT':
            idat.append(chunk)
        elif typ == b'IEND':
            break
    if not w or depth != 8 or interlace or ctype not in (0, 2, 3, 4, 6):
        return None
    ch = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ctype]
    try:
        raw = zlib.decompress(b''.join(idat))
    except zlib.error:
        return None
    stride = w * ch
    rows = []
    prev = bytearray(stride)
    p = 0
    for _ in range(h):
        f = raw[p]
        row = bytearray(raw[p + 1:p + 1 + stride])
        p += 1 + stride
        if f == 1:
            for i in range(ch, stride):
                row[i] = (row[i] + row[i - ch]) & 255
        elif f == 2:
            row = bytearray((a + b) & 255 for a, b in zip(row, prev))
        elif f == 3:
            for i in range(stride):
                left = row[i - ch] if i >= ch else 0
                row[i] = (row[i] + ((left + prev[i]) >> 1)) & 255
        elif f == 4:
            for i in range(stride):
                a = row[i - ch] if i >= ch else 0
                b = prev[i]
                c = prev[i - ch] if i >= ch else 0
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                row[i] = (row[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(row)
        prev = row
    if ctype == 3 and palette:
        rows = [bytearray(b''.join(palette[v * 3:v * 3 + 3] for v in r)) for r in rows]
        ch = 3
    return w, h, ch, rows


_thumbs = {}


def thumbnail(path, cols, rows):
    """A cols x (2*rows) grid of '#rrggbb' (half blocks: two pixels per cell), cached on disk."""
    try:
        mt = os.path.getmtime(path)
    except OSError:
        return None
    key = '%s|%s|%d|%d' % (path, mt, cols, rows)
    if key in _thumbs:
        return _thumbs[key]
    cache_dir = os.path.join(dev.OUT, 'thumbs')
    cache = os.path.join(cache_dir, hashlib.sha1(key.encode('utf-8')).hexdigest()[:20] + '.json')
    try:
        with open(cache, encoding='utf-8') as f:
            _thumbs[key] = json.load(f)
            return _thumbs[key]
    except (OSError, ValueError):
        pass
    img = read_png(path)
    if not img:
        return None
    w, h, ch, data = img
    # keep the aspect: a cell is about twice as tall as wide, two pixels per cell vertically
    py = rows * 2
    aspect = (w / float(h)) if h else 1.0
    if py * aspect > cols:   # wide image: fewer rows, so it keeps its shape
        py = max(2, int(cols / aspect) // 2 * 2)
    cols = min(cols, max(4, int(round(py * aspect))))
    grid = []
    n = 4   # 4 x 4 samples per output pixel, averaged: smooth, not speckled
    for y in range(py):
        ys = [min(h - 1, int((y + (k + 0.5) / n) * h / py)) for k in range(n)]
        line = []
        for x in range(cols):
            xs = [min(w - 1, int((x + (k + 0.5) / n) * w / cols)) * ch for k in range(n)]
            r = g = b = 0
            for yy in ys:
                row = data[yy]
                for xx in xs:
                    if ch >= 3:
                        r += row[xx]
                        g += row[xx + 1]
                        b += row[xx + 2]
                    else:
                        r += row[xx]
                        g += row[xx]
                        b += row[xx]
            m = n * n
            line.append('#%02x%02x%02x' % (r // m, g // m, b // m))
        grid.append(line)
    _thumbs[key] = grid
    try:
        os.makedirs(cache_dir, exist_ok=True)
        with open(cache, 'w', encoding='utf-8') as f:
            json.dump(grid, f)
    except OSError:
        pass
    return grid


def thumb_spans(grid):
    """Half-block rows from a thumbnail grid: each cell shows two pixels (top fg, bottom bg)."""
    from .style import G, S, blocks_ok
    lines = []
    for y in range(0, len(grid) - 1, 2):
        top, bot = grid[y], grid[y + 1]
        lines.append([(G.half_up if blocks_ok() else ' ', S(t, bg=b)) for t, b in zip(top, bot)])
    return lines


def inline_image(path, cols):
    """An escape sequence that shows the PNG itself (kitty / iTerm2 protocols), else None."""
    if not CAPS.images:
        return None
    try:
        data = open(path, 'rb').read()
    except OSError:
        return None
    b64 = base64.b64encode(data).decode('ascii')
    if CAPS.images == 'iterm':
        return '\x1b]1337;File=inline=1;width=%d;preserveAspectRatio=1:%s\x07' % (cols, b64)
    out = []
    for i in range(0, len(b64), 4096):
        part = b64[i:i + 4096]
        more = 1 if i + 4096 < len(b64) else 0
        head = 'a=T,f=100,c=%d,' % cols if i == 0 else ''
        out.append('\x1b_G%sm=%d;%s\x1b\\' % (head, more, part))
    return ''.join(out)


# ---------------------------------------------------------------------------- the machine

def open_target(target):
    """Open a URL in the browser or a file / folder with the system's default app."""
    if re.match(r'https?://', target):
        threading.Thread(target=webbrowser.open, args=(target,), daemon=True).start()
        return True
    try:
        if WIN:
            os.startfile(target)   # noqa: S606  (a path the user picked from the interface)
        elif MAC:
            subprocess.Popen(['open', target])
        else:
            subprocess.Popen(['xdg-open', target], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return True
    except OSError:
        return False


def copy(text):
    """Copy to the clipboard: OSC 52 (the terminal's own, works over SSH) plus the OS tool."""
    from . import term
    term.write('\x1b]52;c;%s\x07' % base64.b64encode(text.encode('utf-8')).decode('ascii'))
    term.flush()
    try:
        if WIN:
            subprocess.run(['clip'], input=text.encode('utf-16-le'), creationflags=NO_WINDOW, timeout=3)
        elif MAC:
            subprocess.run(['pbcopy'], input=text.encode('utf-8'), timeout=3)
        elif shutil.which('wl-copy'):
            subprocess.run(['wl-copy'], input=text.encode('utf-8'), timeout=3)
        elif shutil.which('xclip'):
            subprocess.run(['xclip', '-selection', 'clipboard'], input=text.encode('utf-8'), timeout=3)
    except (OSError, subprocess.SubprocessError):
        pass


def notify(title, message):
    """A desktop notification (best effort, never blocks)."""
    try:
        if MAC:
            subprocess.Popen(['osascript', '-e', 'display notification %s with title %s' % (
                json.dumps(message), json.dumps(title))], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        elif WIN:
            ps = ("$ErrorActionPreference='SilentlyContinue';"
                  "[Windows.UI.Notifications.ToastNotificationManager,Windows.UI.Notifications,ContentType=WindowsRuntime]>$null;"
                  "$t=[Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent("
                  "[Windows.UI.Notifications.ToastTemplateType]::ToastText02);"
                  "$x=$t.GetElementsByTagName('text');$x.Item(0).AppendChild($t.CreateTextNode($env:DEV_T))>$null;"
                  "$x.Item(1).AppendChild($t.CreateTextNode($env:DEV_M))>$null;"
                  "[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier("
                  "'{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe').Show("
                  "[Windows.UI.Notifications.ToastNotification]::new($t))")
            env = dict(os.environ, DEV_T=title, DEV_M=message)
            subprocess.Popen(['powershell', '-NoProfile', '-NonInteractive', '-Command', ps], env=env,
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=NO_WINDOW)
        elif shutil.which('notify-send'):
            subprocess.Popen(['notify-send', title, message], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if os.environ.get('TERM_PROGRAM') == 'iTerm.app':
            from . import term
            term.write('\x1b]9;%s: %s\x07' % (title, message))
    except OSError:
        pass


def port_owner(port):
    """'name (pid N)' of the process listening on a port, or ''."""
    port = int(port)
    if WIN:
        code, out = run(['netstat', '-ano', '-p', 'tcp'], timeout=5)
        for line in out.splitlines():
            parts = line.split()
            if len(parts) >= 5 and parts[3].upper() == 'LISTENING' and parts[1].endswith(':%d' % port):
                pid = parts[4]
                _, t = run(['tasklist', '/FI', 'PID eq %s' % pid, '/FO', 'CSV', '/NH'], timeout=5)
                m = re.match(r'"([^"]+)"', t.strip())
                return '%s (pid %s)' % (m.group(1) if m else '?', pid)
        return ''
    if shutil.which('lsof'):
        code, out = run(['lsof', '-nP', '-iTCP:%d' % port, '-sTCP:LISTEN', '-Fpc'], timeout=5)
        pid = re.search(r'^p(\d+)', out, re.M)
        name = re.search(r'^c(.+)$', out, re.M)
        if pid:
            return '%s (pid %s)' % (name.group(1) if name else '?', pid.group(1))
    return ''


def compose_services(ws, env):
    """[(service, state, health)] of this checkout's compose project (empty when docker is off)."""
    if not dev.compose_file(ws) or not shutil.which('docker'):
        return []
    code, out = run(['docker', 'compose', '-f', dev.compose_file(ws), '-p', env['COMPOSE_PROJECT_NAME'], 'ps',
                     '--all', '--format', 'json'], timeout=8)
    if code != 0:
        return []
    items = []
    out = out.strip()
    try:
        data = json.loads(out) if out.startswith('[') else [json.loads(l) for l in out.splitlines() if l.strip()]
    except ValueError:
        return []
    for d in data:
        items.append((d.get('Service', '?'), d.get('State', '?'), d.get('Health', '')))
    return items


# ---------------------------------------------------------------------------- history

def remember(action_id, title, hint='', run=None):
    h = dev.read_history()
    rec = [r for r in h['recent'] if r.get('id') != action_id]
    rec.insert(0, {'id': action_id, 'title': title, 'hint': hint, 'run': list(run) if run else None,
                   'when': time.time()})
    h['recent'] = rec[:8]
    dev.write_history(h)


def recent():
    return dev.read_history().get('recent', [])

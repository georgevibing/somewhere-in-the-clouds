"""The terminal: what it can do, raw input as events, and a guaranteed restore on exit."""
import atexit
import codecs
import os
import re
import shutil
import signal
import sys
import time

WIN = os.name == 'nt'

ESC = '\x1b'
CSI = ESC + '['
ALT_ON, ALT_OFF = CSI + '?1049h', CSI + '?1049l'
CURSOR_HIDE, CURSOR_SHOW = CSI + '?25l', CSI + '?25h'
WRAP_OFF, WRAP_ON = CSI + '?7l', CSI + '?7h'
MOUSE_ON = CSI + '?1000h' + CSI + '?1002h' + CSI + '?1006h'
MOUSE_OFF = CSI + '?1006l' + CSI + '?1002l' + CSI + '?1000l'
PASTE_ON, PASTE_OFF = CSI + '?2004h', CSI + '?2004l'
SYNC_ON, SYNC_OFF = CSI + '?2026h', CSI + '?2026l'
CLEAR = CSI + '2J' + CSI + 'H'


class Caps:
    """What this terminal supports, from the environment (no queries, so it is instant)."""

    def __init__(self):
        env = os.environ
        term = env.get('TERM', '').lower()
        prog = env.get('TERM_PROGRAM', '')
        self.windows_terminal = bool(env.get('WT_SESSION'))
        self.vscode = prog == 'vscode'
        self.conemu = env.get('ConEmuANSI') == 'ON'
        modern_win = self.windows_terminal or self.vscode or self.conemu or 'xterm' in term
        # the classic Windows console: VT works (Windows 10+), but its default fonts lack braille,
        # rounded corners and check marks, so it gets the plain glyph set
        self.legacy_console = WIN and not modern_win
        if env.get('NO_COLOR'):
            self.color = 'none'
        elif (env.get('COLORTERM', '').lower() in ('truecolor', '24bit') or WIN
              or prog in ('iTerm.app', 'WezTerm', 'vscode', 'ghostty', 'Hyper', 'tabby')
              or 'kitty' in term or 'alacritty' in term or 'ghostty' in term or env.get('KITTY_WINDOW_ID')):
            self.color = 'truecolor'   # (the Windows console renders 24-bit colour since Windows 10 1703)
        elif '256' in term or prog == 'Apple_Terminal':
            self.color = '256'
        elif term and term != 'dumb':
            self.color = '16'
        else:
            self.color = '256'
        self.unicode = not self.legacy_console and (WIN or 'utf' in (env.get('LC_ALL', '') + env.get('LC_CTYPE', '')
                                                                       + env.get('LANG', '') + 'utf').lower())
        self.hyperlinks = not self.legacy_console and prog != 'Apple_Terminal' and term != 'linux'
        self.images = None
        if env.get('KITTY_WINDOW_ID') or 'kitty' in term or prog == 'ghostty':
            self.images = 'kitty'
        elif prog in ('iTerm.app', 'WezTerm') or env.get('LC_TERMINAL') == 'iTerm2':
            self.images = 'iterm'
        self.osc_progress = self.windows_terminal or self.conemu or prog in ('ghostty', 'WezTerm', 'iTerm.app')
        self.motion = not env.get('DEV_NO_ANIM')
        self.light = None   # set by query_background() when the terminal answers

    def describe(self):
        return 'color=%s unicode=%s links=%s images=%s legacy=%s light=%s' % (
            self.color, self.unicode, self.hyperlinks, self.images, self.legacy_console, self.light)


CAPS = Caps()


def size():
    s = shutil.get_terminal_size((100, 30))
    return max(20, s.columns), max(8, s.lines)


# ---------------------------------------------------------------------------- output

_out = sys.stdout


def enable_vt():
    """Turn on escape-sequence processing in the Windows console (no-op elsewhere)."""
    if not WIN:
        return True
    try:
        import ctypes
        k = ctypes.windll.kernel32
        h = k.GetStdHandle(-11)
        mode = ctypes.c_uint32()
        if k.GetConsoleMode(h, ctypes.byref(mode)):
            k.SetConsoleMode(h, mode.value | 0x0004 | 0x0001)   # VT processing, processed output
        return True
    except Exception:
        os.system('')   # (a constant empty command: the documented way to turn VT on in the console)
        return True


def write(s):
    try:
        _out.write(s)
    except UnicodeEncodeError:
        _out.write(s.encode(_out.encoding or 'utf-8', 'replace').decode(_out.encoding or 'utf-8', 'replace'))


def flush():
    try:
        _out.flush()
    except OSError:
        pass


def title(text):
    write(ESC + ']0;' + text + '\x07')


def progress(state, pct=0):
    """Taskbar / tab progress (OSC 9;4): state 0 clear, 1 normal, 2 error, 3 indeterminate."""
    if CAPS.osc_progress:
        write(ESC + ']9;4;%d;%d\x07' % (state, max(0, min(100, int(pct)))))


def bell():
    write('\x07')


# ---------------------------------------------------------------------------- restore on exit

_restore = []


def _run_restore():
    while _restore:
        fn = _restore.pop()
        try:
            fn()
        except Exception:
            pass
    flush()


atexit.register(_run_restore)


def _on_signal(signum, frame):
    _run_restore()
    signal.signal(signum, signal.SIG_DFL)
    os.kill(os.getpid(), signum)


for _sig in ('SIGTERM', 'SIGHUP', 'SIGQUIT'):
    if hasattr(signal, _sig):
        try:
            signal.signal(getattr(signal, _sig), _on_signal)
        except (ValueError, OSError):
            pass


# ---------------------------------------------------------------------------- events

class Key:
    __slots__ = ('name', 'ch', 'ctrl', 'alt', 'shift')

    def __init__(self, name, ch='', ctrl=False, alt=False, shift=False):
        self.name, self.ch, self.ctrl, self.alt, self.shift = name, ch, ctrl, alt, shift

    def __repr__(self):
        return 'Key(%s%s%s%s)' % ('C-' if self.ctrl else '', 'M-' if self.alt else '', 'S-' if self.shift else '',
                                   self.name if self.name != 'char' else repr(self.ch))

    def is_(self, *names):
        """Match 'up', 'enter', a character ('q'), or 'ctrl+c'."""
        for n in names:
            if n.startswith('ctrl+'):
                if self.ctrl and (self.ch.lower() == n[5:] or self.name == n[5:]):
                    return True
            elif len(n) == 1:
                if self.name == 'char' and self.ch == n and not self.ctrl and not self.alt:
                    return True
            elif self.name == n and not self.ctrl:
                return True
        return False


class Mouse:
    __slots__ = ('kind', 'x', 'y', 'button')

    def __init__(self, kind, x, y, button=0):
        self.kind, self.x, self.y, self.button = kind, x, y, button   # kind: down up drag wheel_up wheel_down

    def __repr__(self):
        return 'Mouse(%s %d,%d)' % (self.kind, self.x, self.y)


class Paste:
    __slots__ = ('text',)

    def __init__(self, text):
        self.text = text


class Resize:
    pass


class Reply:
    """A terminal's answer to a query (OSC 11 background colour)."""
    __slots__ = ('text',)

    def __init__(self, text):
        self.text = text


class CursorPos:
    """The answer to a cursor position query (0-based row and column)."""
    __slots__ = ('row', 'col')

    def __init__(self, row, col):
        self.row, self.col = row, col


CSI_KEYS = {'A': 'up', 'B': 'down', 'C': 'right', 'D': 'left', 'H': 'home', 'F': 'end', 'P': 'f1', 'Q': 'f2',
            'R': 'f3', 'S': 'f4', 'Z': 'backtab'}
TILDE_KEYS = {'1': 'home', '2': 'insert', '3': 'delete', '4': 'end', '5': 'pageup', '6': 'pagedown', '7': 'home',
              '8': 'end', '11': 'f1', '12': 'f2', '13': 'f3', '14': 'f4', '15': 'f5', '17': 'f6', '18': 'f7',
              '19': 'f8', '20': 'f9', '21': 'f10', '23': 'f11', '24': 'f12'}
CSI_RE = re.compile(r'\x1b\[([<?]?)([\d;]*)([A-Za-z~])')
SS3_RE = re.compile(r'\x1bO([A-Za-z])')
OSC_RE = re.compile(r'\x1b\](.*?)(?:\x07|\x1b\\)', re.S)


def _mods(params):
    parts = params.split(';')
    m = int(parts[1]) - 1 if len(parts) > 1 and parts[1].isdigit() else 0
    return bool(m & 4), bool(m & 2), bool(m & 1)   # ctrl, alt, shift


def parse(buf, cpr=False):
    """Parse as many events as possible from buf; returns (events, rest). `rest` is an incomplete
    escape sequence to complete with the next read (or to flush as a lone Esc after a pause).
    cpr: a cursor position report is expected (CSI row;col R, which otherwise reads as F3)."""
    ev = []
    i = 0
    n = len(buf)
    while i < n:
        c = buf[i]
        if c == ESC:
            if i + 1 >= n:
                return ev, buf[i:]
            nxt = buf[i + 1]
            if nxt == '[':
                if buf.startswith('\x1b[200~', i):   # bracketed paste
                    j = buf.find('\x1b[201~', i + 6)
                    if j < 0:
                        return ev, buf[i:]
                    ev.append(Paste(buf[i + 6:j]))
                    i = j + 6
                    continue
                m = CSI_RE.match(buf, i)
                if not m:
                    if re.match(r'\x1b\[[<?]?[\d;]*$', buf[i:]):
                        return ev, buf[i:]
                    ev.append(Key('escape'))
                    i += 1
                    continue
                pre, params, final = m.groups()
                i = m.end()
                if pre == '<' and final in 'Mm':   # SGR mouse
                    try:
                        b, x, y = (int(v) for v in params.split(';'))
                    except ValueError:
                        continue
                    if b & 64:
                        ev.append(Mouse('wheel_up' if b & 1 == 0 else 'wheel_down', x - 1, y - 1))
                    elif b & 32:
                        ev.append(Mouse('drag', x - 1, y - 1, b & 3))
                    else:
                        ev.append(Mouse('down' if final == 'M' else 'up', x - 1, y - 1, b & 3))
                    continue
                if final in ('I', 'O') and not params:   # focus in / out
                    continue
                if final == 'R' and cpr and ';' in params:
                    r, _, c = params.partition(';')
                    if r.isdigit() and c.isdigit():
                        ev.append(CursorPos(int(r) - 1, int(c) - 1))
                        continue
                ctrl, alt, shift = _mods(params)
                if final == '~':
                    name = TILDE_KEYS.get(params.split(';')[0])
                    if name:
                        ev.append(Key(name, ctrl=ctrl, alt=alt, shift=shift))
                elif final in CSI_KEYS:
                    ev.append(Key(CSI_KEYS[final], ctrl=ctrl, alt=alt, shift=shift or final == 'Z'))
                continue
            if nxt == 'O':
                if i + 2 >= n:
                    return ev, buf[i:]
                m = SS3_RE.match(buf, i)
                if m:
                    ev.append(Key(CSI_KEYS.get(m.group(1), 'unknown')))
                    i = m.end()
                    continue
            if nxt == ']':
                m = OSC_RE.match(buf, i)
                if not m:
                    return ev, buf[i:]
                ev.append(Reply(m.group(1)))
                i = m.end()
                continue
            if nxt == ESC:
                ev.append(Key('escape'))
                i += 1
                continue
            k = _key_for(nxt)   # Alt + key
            k.alt = True
            ev.append(k)
            i += 2
            continue
        ev.append(_key_for(c))
        i += 1
    return ev, ''


def _key_for(c):
    if c in ('\r', '\n'):
        return Key('enter')
    if c == '\t':
        return Key('tab')
    if c in ('\x7f', '\x08'):
        return Key('backspace')
    if c == ' ':
        return Key('char', ' ')
    o = ord(c)
    if o < 32:
        return Key('char', chr(o + 96), ctrl=True)
    return Key('char', c)


# Windows console scan codes after a \x00 / \xe0 prefix (when VT input is unavailable)
WIN_SCAN = {'H': 'up', 'P': 'down', 'K': 'left', 'M': 'right', 'G': 'home', 'O': 'end', 'I': 'pageup',
            'Q': 'pagedown', 'S': 'delete', 'R': 'insert', ';': 'f1', '<': 'f2', '=': 'f3', '>': 'f4'}


class Input:
    """Raw keyboard (and mouse) input; a context manager that always restores the terminal."""

    def __init__(self, mouse=False, paste=True):
        self.mouse, self.paste = mouse, paste
        self.buf = ''
        self.pending_since = None
        self.active = False
        self._size = size()
        self.pending = []    # events read while waiting for a query's answer
        self.cpr = False

    def __enter__(self):
        self.active = True
        if WIN:
            import ctypes
            self._k = ctypes.windll.kernel32
            self._hin = self._k.GetStdHandle(-10)
            mode = ctypes.c_uint32()
            self._k.GetConsoleMode(self._hin, ctypes.byref(mode))
            self._old_mode = mode.value
            # no line input / echo / Ctrl+C signal / quick edit; mouse input; VT input (keys and mouse
            # as sequences)
            new = (mode.value & ~(0x0001 | 0x0002 | 0x0004 | 0x0040)) | 0x0080 | 0x0200 | (0x0010 if self.mouse else 0)
            if not self._k.SetConsoleMode(self._hin, new):
                self._k.SetConsoleMode(self._hin, (mode.value & ~(0x0001 | 0x0002 | 0x0004)))
            _restore.append(self._restore_win)
        else:
            import termios
            self._fd = sys.stdin.fileno()
            self._old = termios.tcgetattr(self._fd)
            new = termios.tcgetattr(self._fd)
            new[0] &= ~(termios.IXON | termios.ICRNL | termios.INLCR | termios.IGNCR)
            new[3] &= ~(termios.ICANON | termios.ECHO | termios.ISIG | termios.IEXTEN)
            new[6][termios.VMIN] = 0
            new[6][termios.VTIME] = 0
            termios.tcsetattr(self._fd, termios.TCSANOW, new)
            self._dec = codecs.getincrementaldecoder('utf-8')('replace')
            _restore.append(self._restore_unix)
            self._resized = False
            if hasattr(signal, 'SIGWINCH'):
                self._old_winch = signal.signal(signal.SIGWINCH, self._winch)
        if self.mouse:
            write(MOUSE_ON)
        if self.paste:
            write(PASTE_ON)
        flush()
        return self

    def _winch(self, *a):
        self._resized = True

    def _restore_unix(self):
        import termios
        if self.mouse:
            write(MOUSE_OFF)
        if self.paste:
            write(PASTE_OFF)
        flush()
        termios.tcsetattr(self._fd, termios.TCSANOW, self._old)
        if hasattr(signal, 'SIGWINCH'):
            signal.signal(signal.SIGWINCH, self._old_winch or signal.SIG_DFL)

    def _restore_win(self):
        if self.mouse:
            write(MOUSE_OFF)
        if self.paste:
            write(PASTE_OFF)
        flush()
        self._k.SetConsoleMode(self._hin, self._old_mode)

    def __exit__(self, *exc):
        if not self.active:
            return
        self.active = False
        fn = self._restore_win if WIN else self._restore_unix
        if fn in _restore:
            _restore.remove(fn)
        fn()

    # -- reading

    def _read_raw(self, timeout):
        """Characters available within `timeout` seconds ('' when none)."""
        if WIN:
            import msvcrt
            end = time.time() + timeout
            out = []
            while True:
                while msvcrt.kbhit():
                    c = msvcrt.getwch()
                    if c in ('\x00', '\xe0'):   # a non-VT special key: its scan code follows
                        sc = msvcrt.getwch()
                        name = WIN_SCAN.get(sc)
                        if name:
                            out.append({'up': '\x1b[A', 'down': '\x1b[B', 'right': '\x1b[C', 'left': '\x1b[D',
                                        'home': '\x1b[H', 'end': '\x1b[F', 'pageup': '\x1b[5~', 'pagedown': '\x1b[6~',
                                        'delete': '\x1b[3~', 'insert': '\x1b[2~', 'f1': '\x1bOP', 'f2': '\x1bOQ',
                                        'f3': '\x1bOR', 'f4': '\x1bOS'}[name])
                        continue
                    out.append(c)
                if out or time.time() >= end:
                    return ''.join(out)
                time.sleep(0.008)
        import select
        r, _, _ = select.select([self._fd], [], [], max(0.0, timeout))
        if not r:
            return ''
        try:
            data = os.read(self._fd, 4096)
        except OSError:
            return ''
        return self._dec.decode(data)

    def read(self, timeout=0.05):
        """Events that arrived within `timeout` seconds (a list, maybe empty)."""
        if self.pending:
            ev, self.pending = self.pending, []
            return ev
        ev = []
        if WIN or getattr(self, '_resized', False):
            s = size()
            if s != self._size or getattr(self, '_resized', False):
                self._size = s
                self._resized = False
                ev.append(Resize())
        data = self._read_raw(0 if self.buf else timeout)
        if data:
            self.buf += data
            # an escape sequence split across reads: give it a moment to complete
            if self.buf.endswith(ESC) or re.search(r'\x1b(\[[<?]?[\d;]*|O|\][^\x07]*)$', self.buf):
                more = self._read_raw(0.03)
                self.buf += more
        if not self.buf:
            return ev
        got, rest = parse(self.buf, self.cpr)
        ev += got
        if rest:
            if self.pending_since is None:
                self.pending_since = time.time()
            elif time.time() - self.pending_since > 0.06:   # a lone Esc (the rest, if any, is junk)
                ev.append(Key('escape'))
                got2, _ = parse(rest[1:])
                ev += got2
                rest = ''
        if not rest:
            self.pending_since = None
        self.buf = rest
        return ev

    def drain(self):
        """Discard anything typed so far (keys pressed while a command was running)."""
        while self.read(0):
            pass

    def cursor_pos(self, timeout=0.35):
        """Where the cursor is (0-based row, col), asked of the terminal; None if it does not say.
        Other events that arrive meanwhile are kept for the next read()."""
        self.cpr = True
        write(CSI + '6n')
        flush()
        end = time.time() + timeout
        keep = []
        try:
            while time.time() < end:
                for e in self.read(0.03):
                    if isinstance(e, CursorPos):
                        self.pending = keep + self.pending
                        return e.row, e.col
                    keep.append(e)
        finally:
            self.cpr = False
        self.pending = keep + self.pending
        return None


def query_background(inp, timeout=0.15):
    """Ask the terminal for its background colour (OSC 11) and set CAPS.light. Most modern
    terminals answer; silence leaves the dark theme."""
    if CAPS.light is not None:
        return CAPS.light
    write(ESC + ']11;?\x07')
    flush()
    end = time.time() + timeout
    while time.time() < end:
        for e in inp.read(0.03):
            if isinstance(e, Reply) and e.text.startswith('11;'):
                m = re.search(r'rgb:([0-9a-fA-F]+)/([0-9a-fA-F]+)/([0-9a-fA-F]+)', e.text)
                if m:
                    vals = [int(x, 16) / float(16 ** len(x) - 1) for x in m.groups()]
                    lum = 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2]
                    CAPS.light = lum > 0.55
                    return CAPS.light
    CAPS.light = False
    return False


class Screen:
    """Full-screen mode: the alternate screen, no cursor, no autowrap; always restored."""

    def __init__(self, mouse=True):
        self.mouse = mouse
        self.inp = None

    def __enter__(self):
        enable_vt()
        write(ALT_ON + CURSOR_HIDE + WRAP_OFF + CLEAR)
        _restore.append(self._leave)
        self.inp = Input(mouse=self.mouse).__enter__()
        return self

    def _leave(self):
        write(SYNC_OFF + CSI + '0m' + WRAP_ON + CURSOR_SHOW + ALT_OFF)
        flush()

    def __exit__(self, *exc):
        if self.inp:
            self.inp.__exit__()
            self.inp = None
        if self._leave in _restore:
            _restore.remove(self._leave)
        self._leave()

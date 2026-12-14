"""Logs, full screen: a pane that tails files as they grow (one or several merged), follows the
end, scrolls (keys, mouse wheel), wraps, searches and jumps between errors. The dashboard reuses
the pane; `./dev logs` is the viewer."""
import collections
import os
import re

import dev

from . import term
from .canvas import run_fullscreen
from .style import ACCENT, BOLD, G, S, strip_ansi, width
from .widgets import TextInput, fit_hints

LABEL_COLORS = ['accent2', 'accent3', 'warn', 'info', 'ok', 'accent']


def line_style(text):
    low = text.lower()
    if dev.ERROR_RE.search(text) or re.search(r'\b(error|exception|traceback|fatal|failed)\b', low):
        return 'err'
    if re.search(r'\b(warn|warning|deprecated)\b', low):
        return 'warn'
    if re.search(r'\b(ready|listening|started|passed|success)\b', low) or text.startswith('['):
        return 'info'
    return None


class Tail:
    """Reads what was appended to a file since the last call (survives truncation / rotation)."""

    def __init__(self, path, label, color):
        self.path, self.label, self.color = path, label, color
        self.pos = 0
        self.partial = b''

    def read(self):
        try:
            size = os.path.getsize(self.path)
        except OSError:
            return []
        if size < self.pos:
            self.pos, self.partial = 0, b''
        if size == self.pos:
            return []
        with open(self.path, 'rb') as f:
            f.seek(self.pos)
            data = f.read(min(size - self.pos, 4 << 20))
            self.pos += len(data)
        data = self.partial + data
        parts = data.split(b'\n')
        self.partial = parts.pop()
        return [strip_ansi(p.decode('utf-8', 'replace').split('\r')[-1]).expandtabs(4) for p in parts]


class LogPane:
    def __init__(self, sources, max_lines=20000):
        """sources: [(label, path)]; several are merged with a coloured label per line."""
        self.lines = collections.deque(maxlen=max_lines)
        self.tails = []
        self.set_sources(sources)
        self.scroll = 0          # lines up from the end; 0 follows
        self.wrap = True
        self.search = None       # a query: matches are highlighted, n / N jump
        self.status = ''

    def set_sources(self, sources, keep=False):
        if not keep:
            self.lines.clear()
            self.scroll = 0
        self.tails = [Tail(p, label, LABEL_COLORS[i % len(LABEL_COLORS)]) for i, (label, p) in enumerate(sources)]
        self.multi = len(sources) > 1
        self.labelw = max([width(l) for l, _ in sources] + [4])

    def poll(self):
        new = 0
        for t in self.tails:
            for l in t.read():
                self.lines.append((t, l, line_style(l)))
                new += 1
        if new and self.scroll:
            self.scroll += new   # (keep the view still while reading back)
        return new

    def add_note(self, text, style='muted'):
        self.lines.append((None, text, style))

    def _rows(self, w):
        """(line_index, segment) rows after wrapping."""
        rows = []
        avail = w - (self.labelw + 3 if self.multi else 0)
        for i, (t, l, st) in enumerate(self.lines):
            if not self.wrap or len(l) <= avail:
                rows.append((i, l))
            else:
                for k in range(0, len(l), max(10, avail)):
                    rows.append((i, l[k:k + avail] if k == 0 else l[k:k + avail]))
        return rows

    def draw(self, cv, x, y, w, h):
        rows = self._rows(w)
        total = len(rows)
        self.scroll = max(0, min(self.scroll, max(0, total - h)))
        start = max(0, total - h - self.scroll)
        visible = rows[start:start + h]
        q = (self.search or '').lower()
        prev_i = prev_t = None
        for k, (i, seg) in enumerate(visible):
            t, l, st = self.lines[i]
            xx = x
            if self.multi:
                # the label only where the source changes; the separator runs down unbroken
                if t is not None and i != prev_i and (t is not prev_t or k == 0):
                    cv.put(xx, y + k, t.label.ljust(self.labelw)[:self.labelw], S(t.color, bold=True))
                xx = cv.put(xx + self.labelw, y + k, ' %s ' % G.bar, S(t.color if t else 'faint', dim=True)
                            if t else S('faint'))
            prev_t = t
            style = S(st) if st and st != 'muted' else (S('muted') if st == 'muted' else S('text'))
            if q and q in seg.lower():
                j = 0
                low = seg.lower()
                while True:
                    m = low.find(q, j)
                    if m < 0:
                        xx = cv.put(xx, y + k, seg[j:], style, maxw=x + w - xx)
                        break
                    xx = cv.put(xx, y + k, seg[j:m], style, maxw=x + w - xx)
                    xx = cv.put(xx, y + k, seg[m:m + len(q)], S('panel_bg', bg='warn', bold=True), maxw=x + w - xx)
                    j = m + len(q)
            else:
                cv.put(xx, y + k, seg, style, maxw=x + w - xx)
            prev_i = i
        if not self.lines:
            cv.put(x + 2, y + 1, 'no output yet', S('faint'))
        # a scrollbar (click or drag it) when the log is longer than the pane
        self._geom = (y, h, total)
        if total > h:
            pos = 1.0 - self.scroll / float(max(1, total - h))
            knob = y + int(pos * (h - 1))
            for yy in range(y, y + h):
                cv.put(x + w - 1, yy, G.lines[1] if yy != knob else G.full, S('faint') if yy != knob else S('accent'))
            cv.hit(x + w - 2, y, x + w - 1, y + h - 1, ('scrollbar', id(self)))
        return total

    def click(self, payload, ev):
        """A click or drag on this pane's scrollbar scrolls to that point; True when handled."""
        if payload != ('scrollbar', id(self)) or not hasattr(self, '_geom'):
            return False
        y, h, total = self._geom
        frac = min(1.0, max(0.0, (ev.y - y) / float(max(1, h - 1))))
        self.scroll = int(round((1.0 - frac) * max(0, total - h)))
        return True

    def jump(self, pattern_fn, direction, h, w):
        """Scroll to the next line (up: direction -1) for which pattern_fn(text, style) is true."""
        rows = self._rows(w)
        total = len(rows)
        top = max(0, total - h - self.scroll)
        rng = range(top - 1, -1, -1) if direction < 0 else range(top + 1, total)
        for r in rng:
            i, seg = rows[r]
            t, l, st = self.lines[i]
            if pattern_fn(l, st):
                self.scroll = max(0, total - h - r + h // 3)
                return True
        return False

    def find(self, query, h, w):
        """Start a search: highlight every match, report how many, and bring the latest into view
        when none is on screen."""
        self.search = query or None
        if not self.search:
            self.status = ''
            return
        q = self.search.lower()
        hits = sum(1 for _, l, _ in self.lines if q in l.lower())
        if not hits:
            self.status = 'no match'
            return
        self.status = '%d match%s  n / N to step' % (hits, '' if hits == 1 else 'es')
        rows = self._rows(w)
        top = max(0, len(rows) - h - self.scroll)
        if not any(q in self.lines[i][1].lower() for i, _ in rows[top:top + h]):
            self.scroll = 0
            self.jump(lambda l, st: q in l.lower(), -1, h, w)

    def key(self, ev, h, w):
        """Navigation keys; returns True when handled."""
        if isinstance(ev, term.Mouse):
            if ev.kind == 'wheel_up':
                self.scroll += 3
                return True
            if ev.kind == 'wheel_down':
                self.scroll = max(0, self.scroll - 3)
                return True
            return False
        if not isinstance(ev, term.Key):
            return False
        if ev.name == 'up' or ev.is_('k'):
            self.scroll += 1
        elif ev.name == 'down' or ev.is_('j'):
            self.scroll = max(0, self.scroll - 1)
        elif ev.name == 'pageup' or ev.is_('ctrl+b') or ev.is_('ctrl+u'):
            self.scroll += max(1, h - 2)
        elif ev.name == 'pagedown' or ev.is_('ctrl+f') or ev.is_('ctrl+d') or ev.is_(' '):
            self.scroll = max(0, self.scroll - max(1, h - 2))
        elif ev.name == 'home' or ev.is_('g'):
            self.scroll = 10 ** 9
        elif ev.name == 'end' or ev.is_('G') or ev.is_('f'):
            self.scroll = 0
        elif ev.is_('w'):
            self.wrap = not self.wrap
        elif ev.is_('e'):
            if not self.jump(lambda l, st: st == 'err', -1, h, w):
                self.status = 'no earlier error'
        elif ev.is_('E'):
            if not self.jump(lambda l, st: st == 'err', 1, h, w):
                self.status = 'no later error'
        elif ev.is_('n') and self.search:
            if not self.jump(lambda l, st: self.search.lower() in l.lower(), -1, h, w):
                self.status = 'no earlier match'
        elif ev.is_('N') and self.search:
            if not self.jump(lambda l, st: self.search.lower() in l.lower(), 1, h, w):
                self.status = 'no later match'
        else:
            return False
        return True


class LogViewer:
    """`./dev logs`: one tab per log (or all merged), live."""

    def __init__(self, files, title='logs', tab=None):
        self.files = files
        self.title = title
        self.tab = tab if tab is not None else 0 if len(files) == 1 else len(files)   # the last tab merges all
        self.pane = LogPane(self._sources())
        self.searching = None
        self.dirty = True
        self.h = 20
        self.w = 80

    def _sources(self):
        if self.tab >= len(self.files):
            return self.files
        return [self.files[self.tab]]

    def fps(self):
        return 8.0

    def draw(self, cv, now):
        self.pane.poll()
        w, h = cv.w, cv.h
        # tabs
        x = 1
        cv.put(x, 0, G.diamond + ' ', ACCENT)
        x = cv.put(x + 2, 0, self.title, BOLD) + 2
        tabs = [l for l, _ in self.files] + (['all'] if len(self.files) > 1 else [])
        for i, name in enumerate(tabs):
            on = i == self.tab
            x0 = x
            x = cv.put(x, 0, ' %s ' % name, S('sel_fg', bg='accent', bold=True) if on else S('muted', bg='chip_bg'))
            cv.hit(x0, 0, x - 1, 0, ('tab', i))
            x += 1
        state = 'following' if self.pane.scroll == 0 else '%d lines up' % self.pane.scroll
        cv.put(w - len(state) - 2, 0, state, S('ok') if self.pane.scroll == 0 else S('warn'))
        cv.put(0, 1, G.lines[0] * w, S('line'))
        self.h, self.w = h - 4, w - 1
        self.pane.draw(cv, 1, 2, w - 2, h - 4)
        cv.put(0, h - 2, G.lines[0] * w, S('line'))
        if self.searching is not None:
            cv.spans(1, h - 1, [(' / ', S('panel_bg', bg='accent', bold=True)), (' ', None)]
                     + self.searching.spans(w=w - 10))
        else:
            hints = [(G.updown, 'scroll'), ('/', 'search'), ('e', 'prev error'), ('w', 'wrap'), ('f', 'follow')]
            if len(tabs) > 1:
                hints.append(('tab', 'next log'))
            hints.append(('q', 'back'))
            cv.spans(1, h - 1, fit_hints(hints, w - 24, keep=('q', '/')))
            if self.pane.status:
                cv.put(w - len(self.pane.status) - 2, h - 1, self.pane.status, S('warn'))

    def on_click(self, payload, ev):
        if payload[0] == 'tab' and ev.kind == 'down':
            self.tab = payload[1]
            self.pane.set_sources(self._sources())
        else:
            self.pane.click(payload, ev)
        return None

    def on_event(self, ev):
        if self.searching is not None:
            if isinstance(ev, term.Key) and ev.name == 'enter':
                self.pane.find(self.searching.value, self.h, self.w)
                self.searching = None
                return None
            if isinstance(ev, term.Key) and ev.name == 'escape':
                self.searching = None
                return None
            self.searching.handle(ev)
            return None
        self.pane.status = ''
        if isinstance(ev, term.Key):
            if ev.is_('q', 'ctrl+c') or ev.name == 'escape':
                if self.pane.search and ev.name == 'escape':
                    self.pane.search = None
                    return None
                return 'back'
            if ev.is_('/'):
                self.searching = TextInput(self.pane.search or '', 'search')
                return None
            if ev.name in ('tab', 'backtab') or ev.name in ('right', 'left'):
                n = len(self.files) + (1 if len(self.files) > 1 else 0)
                step = -1 if ev.name in ('backtab', 'left') else 1
                self.tab = (self.tab + step) % n
                self.pane.set_sources(self._sources())
                return None
        self.pane.key(ev, self.h, self.w)
        return None


def view_files(files, title='logs', tab=None):
    return run_fullscreen(LogViewer(files, title, tab))


def unit_logs(ws, unit=None):
    """The logs ./dev up writes (out/dev/logs), one tab each; `unit` picks the first tab."""
    files = []
    if os.path.isdir(dev.LOGS):
        for f in sorted(os.listdir(dev.LOGS)):
            if f.endswith('.log'):
                files.append((f[:-4], os.path.join(dev.LOGS, f)))
    if not files:
        return None
    if unit:
        files.sort(key=lambda x: 0 if x[0] == unit or x[0].startswith(unit + '-') else 1)
    return view_files(files, 'logs', 0 if unit else None)

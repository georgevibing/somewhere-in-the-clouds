"""Drawing: a cell grid that repaints only the rows that changed (full screen, flicker-free with
synchronized output), and a live region that redraws in place under the scrollback (inline)."""
import threading

from . import term
from .style import PLAIN, CAPS, S, char_width, fit_spans, is_url, render_spans, width


class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.ch = [[' '] * w for _ in range(h)]
        self.st = [[PLAIN] * w for _ in range(h)]
        self.hits = []   # click areas: (x0, y0, x1, y1, payload), the last drawn on top

    def hit(self, x0, y0, x1, y1, payload):
        """A clickable rectangle (inclusive); clicking it hands `payload` to view.on_click."""
        self.hits.append((x0, y0, x1, y1, payload))

    def target(self, x, y):
        """What a click at (x, y) means: a key chip's marker under it, else the topmost area."""
        if 0 <= y < self.h and 0 <= x < self.w:
            link = self.st[y][x].link
            if link and not is_url(link):
                return link
        for x0, y0, x1, y1, payload in reversed(self.hits):
            if x0 <= x <= x1 and y0 <= y <= y1:
                return payload
        return None

    def put(self, x, y, text, style=PLAIN, maxw=None):
        """Write text at (x, y), clipped to maxw cells and the canvas; returns the x after it."""
        if y < 0 or y >= self.h:
            return x
        end = self.w if maxw is None else min(self.w, x + maxw)
        row_c, row_s = self.ch[y], self.st[y]
        for c in text:
            cw = char_width(c)
            if cw == 0:
                continue
            if x + cw > end:
                break
            if x >= 0:
                row_c[x] = c
                row_s[x] = style
                if cw == 2:
                    if x + 1 < self.w:
                        row_c[x + 1] = ''
                        row_s[x + 1] = style
            x += cw
        return x

    def spans(self, x, y, spans):
        for t, st in spans:
            x = self.put(x, y, t, st or PLAIN)
        return x

    def spans_clip(self, x, y, spans, maxw):
        x0 = x
        for t, st in fit_spans(spans, maxw):
            x = self.put(x, y, t, st or PLAIN, maxw - (x - x0))
        return x

    def fill(self, x, y, w, h, style=PLAIN, ch=' '):
        for yy in range(max(0, y), min(self.h, y + h)):
            for xx in range(max(0, x), min(self.w, x + w)):
                self.ch[yy][xx] = ch
                self.st[yy][xx] = style

    def tint(self, x, y, w, h, bg):
        """Give a region a background colour, keeping its text."""
        for yy in range(max(0, y), min(self.h, y + h)):
            for xx in range(max(0, x), min(self.w, x + w)):
                self.st[yy][xx] = self.st[yy][xx].but(bg=bg)

    def box(self, x, y, w, h, style=None, title=None, title_style=None, rounded=True):
        from .style import G
        st = style or S('line')
        tl, tr, bl, br = G.corners if rounded or not CAPS.unicode else ('┌', '┐', '└', '┘')
        hz, vt = G.lines
        if w < 2 or h < 2:
            return
        self.put(x, y, tl + hz * (w - 2) + tr, st)
        for yy in range(y + 1, y + h - 1):
            self.put(x, yy, vt, st)
            self.put(x + w - 1, yy, vt, st)
        self.put(x, y + h - 1, bl + hz * (w - 2) + br, st)
        if title:
            self.put(x + 2, y, ' ' + title + ' ', title_style or S('accent', bold=True), maxw=w - 4)

    def row_string(self, y):
        """Row y as escape-coded text (style changes only where needed; OSC 8 links)."""
        out = []
        cur = None
        cur_link = None
        row_c, row_s = self.ch[y], self.st[y]
        for x in range(self.w):
            c = row_c[x]
            if c == '':
                continue
            st = row_s[x]
            if st is not cur:
                url = st.link if is_url(st.link) else None   # (other links are click markers)
                if CAPS.hyperlinks and url != cur_link:
                    out.append('\x1b]8;;%s\x1b\\' % (url or ''))
                    cur_link = url
                out.append(st.sgr())
                cur = st
            out.append(c)
        if cur_link:
            out.append('\x1b]8;;\x1b\\')
        out.append('\x1b[0m')
        return ''.join(out)


class Painter:
    """Paints canvases to the full screen, rewriting only changed rows."""

    def __init__(self):
        self.prev = []
        self.size = None

    def invalidate(self):
        self.prev = []

    def paint(self, cv):
        if self.size != (cv.w, cv.h):
            self.size = (cv.w, cv.h)
            self.prev = []
            term.write('\x1b[0m\x1b[2J')
        out = [term.SYNC_ON]
        rows = []
        for y in range(cv.h):
            s = cv.row_string(y)
            rows.append(s)
            if y >= len(self.prev) or self.prev[y] != s:
                out.append('\x1b[%d;1H' % (y + 1))
                out.append(s)
        out.append(term.SYNC_OFF)
        self.prev = rows
        term.write(''.join(out))
        term.flush()


class Live:
    """An inline region at the bottom of the scrollback that redraws in place: finished lines are
    committed above it and stay in the terminal's history."""

    def __init__(self):
        self.height = 0
        self.lock = threading.RLock()
        self.lines = []
        self.offset = 0   # lines cut from the top when the region is taller than the screen
        term.enable_vt()

    def click(self, inp, ev, payloads=None):
        """Turn a mouse event over the region into what it means: a payload for the clicked line
        (`payloads` maps line index -> payload), a key for a clicked hint chip, wheel -> up / down.
        Returns a Key, ('pay', payload) or None. Asks the terminal where the region is (CPR)."""
        if ev.kind == 'wheel_up':
            return term.Key('up')
        if ev.kind == 'wheel_down':
            return term.Key('down')
        if ev.kind != 'down' or ev.button != 0 or not self.height:
            return None
        pos = inp.cursor_pos()
        if not pos:
            return None
        top = pos[0] - (self.height - 1)   # the cursor sits on the region's last line
        i = ev.y - top
        if not 0 <= i < len(self.lines):
            return None
        idx = i + self.offset
        if payloads and idx in payloads:
            return ('pay', payloads[idx])
        from .widgets import click_target, key_event
        mark = click_target(self.lines[i], ev.x)
        if mark and mark.startswith('key:'):
            return key_event(mark[4:])
        if mark:
            return ('pay', mark)
        return None

    def _clear(self):
        """Back to the region's first line (the cursor sits at the end of its last) and erase down."""
        if self.height:
            term.write('\r' + '\x1b[1A' * (self.height - 1) + '\x1b[J')
        self.height = 0

    def _draw(self, lines):
        w = term.size()[0] - 1   # (never touch the last column: a wrap would break the redraw)
        out = []
        for i, spans in enumerate(lines):
            out.append(render_spans(fit_spans(spans, w)))
            if i < len(lines) - 1:
                out.append('\n')
        term.write(''.join(out))
        self.height = len(lines)

    def update(self, lines):
        """Replace the live region with `lines` (each a list of spans)."""
        with self.lock:
            h = term.size()[1]
            keep = max(1, h - 2)
            self.offset = max(0, len(lines) - keep)
            lines = lines[-keep:]
            term.write(term.SYNC_ON)
            self._clear()
            self._draw(lines)
            self.lines = lines
            term.write(term.SYNC_OFF)
            term.flush()

    def commit(self, lines):
        """Print lines permanently above the live region (which is redrawn under them)."""
        with self.lock:
            term.write(term.SYNC_ON)
            self._clear()
            w = term.size()[0] - 1
            for spans in lines:
                term.write(render_spans(fit_spans(spans, w)) + '\n')
            if self.lines:
                self._draw(self.lines)
            term.write(term.SYNC_OFF)
            term.flush()

    def done(self, lines=None):
        """Finish: commit the final lines and leave the cursor on a fresh line."""
        with self.lock:
            term.write(term.SYNC_ON)
            self._clear()
            self.lines = []
            w = term.size()[0] - 1
            for spans in (lines or []):
                term.write(render_spans(fit_spans(spans, w)) + '\n')
            term.write(term.SYNC_OFF)
            term.flush()


def run_fullscreen(view, mouse=True):
    """Drive a full-screen view: view.draw(canvas, now), view.on_event(ev) -> a result to return
    (anything not None ends the loop), view.fps() -> frames per second while it animates."""
    import time
    with term.Screen(mouse=mouse) as scr:
        term.query_background(scr.inp, 0.12)
        painter = Painter()
        last = 0.0
        drag = None   # what the mouse button went down on (a scrollbar keeps following the drag)
        cv = Canvas(1, 1)
        while True:
            now = time.time()
            w, h = term.size()
            fps = max(1.0, view.fps())
            if now - last >= 1.0 / fps or getattr(view, 'dirty', False):
                cv = Canvas(w, h)
                view.draw(cv, now)
                painter.paint(cv)
                view.dirty = False
                last = now
            for ev in scr.inp.read(min(0.05, 1.0 / fps)):
                if isinstance(ev, term.Resize):
                    painter.invalidate()
                    view.dirty = True
                    continue
                res = None
                if isinstance(ev, term.Mouse) and ev.kind in ('down', 'drag') and ev.button == 0:
                    # a click: a key chip presses its key, an area goes to view.on_click
                    target = cv.target(ev.x, ev.y) if ev.kind == 'down' else drag
                    drag = target if ev.kind == 'down' else drag
                    if isinstance(target, str) and target.startswith('key:'):
                        from .widgets import key_event
                        k = key_event(target[4:])
                        res = view.on_event(k) if k is not None else None
                    elif target is not None and hasattr(view, 'on_click'):
                        res = view.on_click(target, ev)
                    elif ev.kind == 'down':
                        res = view.on_event(ev)
                else:
                    if isinstance(ev, term.Mouse) and ev.kind == 'up':
                        drag = None
                    res = view.on_event(ev)
                view.dirty = True
                if res is not None:
                    return res


def println(spans=()):
    """Print one line of spans (inline, permanent)."""
    w = term.size()[0] - 1
    term.write(render_spans(fit_spans(list(spans), w)) + '\n')
    term.flush()


def spans_len(spans):
    return sum(width(t) for t, _ in spans)

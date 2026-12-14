"""Small pieces every view uses: spinners, progress bars, the banner font, fuzzy matching, a text
input, key hints and time formatting."""
import time

from .style import (CAPS, G, MUTED, FAINT, S, aurora, blocks_ok, gradient, width)


def spinner(t=None, frames=None, fps=12.0):
    frames = frames or G.spinner
    t = time.time() if t is None else t
    return frames[int(t * fps) % len(frames)]


def bar(w, frac, t=0.0, fill_stops=None, empty=None, shimmer=True):
    """A smooth progress bar (eighth blocks) w cells wide, gradient filled; returns spans."""
    frac = max(0.0, min(1.0, frac))
    stops = fill_stops or [aurora()[0], aurora()[1]]
    cells = frac * w
    full = int(cells)
    part = int((cells - full) * 8)
    out = []
    for i in range(w):
        pos = i / max(1.0, w - 1.0)
        col = gradient(stops + [stops[0]], (pos * 0.5 + (t * 0.25 if shimmer and CAPS.motion else 0)) % 1.0) \
            if len(stops) > 1 else stops[0]
        if i < full:
            out.append((G.full, S(col)))
        elif i == full and part and blocks_ok():
            out.append((G.blocks[part], S(col, bg=empty or 'bar_bg')))
        else:
            out.append((' ' if blocks_ok() else G.shade, S('faint', bg=empty or 'bar_bg') if blocks_ok() else FAINT))
    return out


# ---------------------------------------------------------------------------- the banner font

_FONT = {
    'A': ['.##.', '#..#', '####', '#..#', '#..#'], 'B': ['###.', '#..#', '###.', '#..#', '###.'],
    'C': ['.###', '#...', '#...', '#...', '.###'], 'D': ['###.', '#..#', '#..#', '#..#', '###.'],
    'E': ['####', '#...', '###.', '#...', '####'], 'F': ['####', '#...', '###.', '#...', '#...'],
    'G': ['.###', '#...', '#.##', '#..#', '.###'], 'H': ['#..#', '#..#', '####', '#..#', '#..#'],
    'I': ['###', '.#.', '.#.', '.#.', '###'], 'J': ['..##', '...#', '...#', '#..#', '.##.'],
    'K': ['#..#', '#.#.', '##..', '#.#.', '#..#'], 'L': ['#...', '#...', '#...', '#...', '####'],
    'M': ['#...#', '##.##', '#.#.#', '#...#', '#...#'], 'N': ['#..#', '##.#', '#.##', '#..#', '#..#'],
    'O': ['.##.', '#..#', '#..#', '#..#', '.##.'], 'P': ['###.', '#..#', '###.', '#...', '#...'],
    'Q': ['.##.', '#..#', '#..#', '#.##', '.###'], 'R': ['###.', '#..#', '###.', '#.#.', '#..#'],
    'S': ['.###', '#...', '.##.', '...#', '###.'], 'T': ['#####', '..#..', '..#..', '..#..', '..#..'],
    'U': ['#..#', '#..#', '#..#', '#..#', '.##.'], 'V': ['#...#', '#...#', '#...#', '.#.#.', '..#..'],
    'W': ['#...#', '#...#', '#.#.#', '##.##', '#...#'], 'X': ['#..#', '#..#', '.##.', '#..#', '#..#'],
    'Y': ['#...#', '.#.#.', '..#..', '..#..', '..#..'], 'Z': ['####', '...#', '.##.', '#...', '####'],
    '0': ['.##.', '#.##', '##.#', '#..#', '.##.'], '1': ['.#.', '##.', '.#.', '.#.', '###'],
    '2': ['###.', '...#', '.##.', '#...', '####'], '3': ['###.', '...#', '.##.', '...#', '###.'],
    '4': ['#..#', '#..#', '####', '...#', '...#'], '5': ['####', '#...', '###.', '...#', '###.'],
    '6': ['.##.', '#...', '###.', '#..#', '.##.'], '7': ['####', '...#', '..#.', '.#..', '.#..'],
    '8': ['.##.', '#..#', '.##.', '#..#', '.##.'], '9': ['.##.', '#..#', '.###', '...#', '.##.'],
    ' ': ['..', '..', '..', '..', '..'], '-': ['...', '...', '###', '...', '...'],
    '.': ['.', '.', '.', '.', '#'], ':': ['.', '#', '.', '#', '.'], '!': ['#', '#', '#', '.', '#'],
    "'": ['#', '#', '.', '.', '.'], '&': ['.#..', '#.#.', '.#.#', '#.#.', '.#.#'],
    '?': ['###.', '...#', '.##.', '....', '.#..'], '/': ['...#', '..#.', '.#..', '#...', '#...'],
    '+': ['...', '.#.', '###', '.#.', '...'], '_': ['....', '....', '....', '....', '####'],
}


def banner_rows(text):
    """The text in a 5-pixel block font, as 3 rows of half-block characters (or None if unknown
    glyphs dominate). Returns [row0, row1, row2] strings of equal width."""
    cols = []
    for ch in text.upper():
        g = _FONT.get(ch) or _FONT['?']
        for x in range(len(g[0])):
            cols.append([g[y][x] == '#' for y in range(5)] + [False])
        cols.append([False] * 6)
    if cols:
        cols.pop()
    rows = []
    for r in range(3):
        line = []
        for c in cols:
            top, bot = c[2 * r], c[2 * r + 1]
            line.append(G.full if top and bot else G.half_up if top else G.half_down if bot else ' ')
        rows.append(''.join(line))
    return rows


def banner_width(text):
    return len(banner_rows(text)[0])


def banner_spans(text, phase=0.0, reveal=1.0):
    """The banner's 3 rows as spans: an aurora gradient across, shifted by phase (the shimmer);
    `reveal` (0..1) uncovers it left to right for the intro."""
    rows = banner_rows(text)
    n = max(1, len(rows[0]) - 1)
    stops = aurora()
    out = []
    shown = int(reveal * (n + 8))
    for r, row in enumerate(rows):
        spans = []
        for i, c in enumerate(row):
            if i > shown:
                spans.append((' ', None))
                continue
            col = gradient(stops, phase + i / n * 0.45 + r * 0.02)
            if shown - i < 4 and reveal < 1.0:   # the reveal's leading edge glows
                col = '#ffffff' if not CAPS.light else '#000000'
            spans.append((c, S(col, bold=True)))
        out.append(spans)
    return out


# ---------------------------------------------------------------------------- fuzzy matching

_BOUNDARY = set(' -_./:\\›>|()[]')


def fuzzy(query, text):
    """fzf-style subsequence match: (score, positions) or None. Rewards consecutive runs, word
    starts and early matches; an exact substring wins outright."""
    if not query:
        return 0, []
    q = query.lower()
    t = text.lower()
    sub = t.find(q)
    if sub >= 0:
        bonus = 40 if sub == 0 or t[sub - 1] in _BOUNDARY else 25
        return 100 + bonus - sub * 0.5 - len(t) * 0.05, list(range(sub, sub + len(q)))
    pos = []
    score = 0.0
    ti = 0
    prev = -2
    for qc in q:
        if qc == ' ':
            continue
        found = t.find(qc, ti)
        if found < 0:
            return None
        # prefer a later occurrence at a word start, if there is one before the next query char
        ws = found
        k = found
        while k >= 0:
            if k == 0 or t[k - 1] in _BOUNDARY or (text[k].isupper() and k > 0 and text[k - 1].islower()):
                ws = k
                break
            k = t.find(qc, k + 1)
            if k < 0 or k - found > 12:
                break
        found = ws
        if found == prev + 1:
            score += 15
        elif found == 0 or t[found - 1] in _BOUNDARY:
            score += 10
        else:
            score -= min(6, found - ti) * 0.8
        pos.append(found)
        prev = found
        ti = found + 1
    return score - len(t) * 0.05, pos


def highlight(text, positions, base, hi):
    """Spans of text with the matched positions in `hi`."""
    if not positions:
        return [(text, base)]
    ps = set(positions)
    out = []
    cur, cur_hi = [], None
    for i, c in enumerate(text):
        h = i in ps
        if cur and h != cur_hi:
            out.append((''.join(cur), hi if cur_hi else base))
            cur = []
        cur.append(c)
        cur_hi = h
    if cur:
        out.append((''.join(cur), hi if cur_hi else base))
    return out


# ---------------------------------------------------------------------------- text input

class TextInput:
    def __init__(self, value='', placeholder=''):
        self.value = value
        self.pos = len(value)
        self.placeholder = placeholder

    def handle(self, ev):
        """Returns True if the event edited the text (or moved the cursor)."""
        from .term import Key, Paste
        if isinstance(ev, Paste):
            txt = ev.text.replace('\r', ' ').replace('\n', ' ')
            self.value = self.value[:self.pos] + txt + self.value[self.pos:]
            self.pos += len(txt)
            return True
        if not isinstance(ev, Key):
            return False
        v, p = self.value, self.pos
        if ev.name == 'char' and not ev.ctrl and not ev.alt and ev.ch:
            self.value = v[:p] + ev.ch + v[p:]
            self.pos += 1
        elif ev.name == 'backspace' and (ev.alt or ev.ctrl):
            j = p
            while j > 0 and v[j - 1] == ' ':
                j -= 1
            while j > 0 and v[j - 1] != ' ':
                j -= 1
            self.value, self.pos = v[:j] + v[p:], j
        elif ev.name == 'backspace':
            if p:
                self.value, self.pos = v[:p - 1] + v[p:], p - 1
        elif ev.name == 'delete':
            self.value = v[:p] + v[p + 1:]
        elif ev.name == 'left':
            self.pos = max(0, p - 1)
        elif ev.name == 'right':
            self.pos = min(len(v), p + 1)
        elif ev.name == 'home' or ev.is_('ctrl+a'):
            self.pos = 0
        elif ev.name == 'end' or ev.is_('ctrl+e'):
            self.pos = len(v)
        elif ev.is_('ctrl+u'):
            self.value, self.pos = v[p:], 0
        elif ev.is_('ctrl+w'):
            return self.handle(Key('backspace', alt=True))
        else:
            return False
        return True

    def spans(self, style=None, cursor=True, w=None):
        st = style or S('text')
        if not self.value:
            out = []
            if cursor:
                out.append((self.placeholder[:1] or ' ', S('muted', bg='accent' if not CAPS.light else 'accent')))
                out.append((self.placeholder[1:], MUTED))
            else:
                out.append((self.placeholder, MUTED))
            return out
        v, p = self.value, self.pos
        if w and width(v) >= w:   # keep the cursor in view
            start = max(0, p - w + 2)
            v = v[start:]
            p -= start
        out = [(v[:p], st)]
        if cursor:
            out.append((v[p] if p < len(v) else ' ', S('panel_bg' if not CAPS.light else '#ffffff', bg='accent')))
            out.append((v[p + 1:], st))
        else:
            out.append((v[p:], st))
        return out


# ---------------------------------------------------------------------------- hints and formatting

def key_event(name):
    """The key a hint chip stands for (clicking the chip presses it), or None for chips that only
    describe (arrows, 'type', '1-9', a command line)."""
    from .term import Key
    named = {'enter': 'enter', 'esc': 'escape', 'tab': 'tab', 'space': None, 'pgup': 'pageup', 'pgdn': 'pagedown'}
    if name == 'space':
        return Key('char', ' ')
    if name in named:
        return Key(named[name])
    if name.startswith('ctrl+') and len(name) == 6:
        return Key('char', name[5], ctrl=True)
    if len(name) == 1:
        return Key('char', name)
    return None


def key_hints(pairs, sep=True):
    """[(key, label)] -> spans like  ↵ open  ·  q quit. A chip that stands for a key carries a
    'key:' marker, so clicking it (chip or label) presses that key."""
    out = []
    for i, (k, label) in enumerate(pairs):
        if i and sep:
            out.append(('  ', None))
        mark = ('key:' + k) if key_event(k) is not None else None
        out.append((' %s ' % k, S('text', bg='key_bg', bold=True, link=mark)))
        out.append((' ' + label, S('muted', link=mark)))
    return out


def fit_hints(pairs, w, keep=()):
    """key_hints that fit in w cells: hints whose key is not in `keep` are dropped from the right
    until the bar fits, so the essential ones (quit, help) never fall off a narrow terminal."""
    from .style import spans_width
    pairs = list(pairs)
    while spans_width(key_hints(pairs)) > w:
        drop = [i for i, (k, _) in enumerate(pairs) if k not in keep]
        if not drop:
            break
        pairs.pop(drop[-1])
    return key_hints(pairs)


def click_target(spans, x):
    """The click marker of the span under column x of a line of spans (or None)."""
    from .style import width as _w
    pos = 0
    for t, st in spans:
        w = _w(t)
        if pos <= x < pos + w:
            return st.link if st is not None and st.link and '://' not in st.link else None
        pos += w
    return None


def fmt_secs(s):
    if s is None:
        return ''
    if s < 10:
        return '%.1fs' % s
    if s < 60:
        return '%ds' % round(s)
    m, sec = divmod(int(round(s)), 60)
    if m < 60:
        return '%dm %02ds' % (m, sec)
    h, m = divmod(m, 60)
    return '%dh %02dm' % (h, m)


def ago(ts):
    if not ts:
        return ''
    d = time.time() - ts
    if d < 45:
        return 'just now'
    if d < 3600:
        return '%dm ago' % max(1, round(d / 60))
    if d < 86400:
        return '%dh ago' % round(d / 3600)
    return '%dd ago' % round(d / 86400)


def delta(now, before):
    """A faster / slower badge comparing a duration with the last run's."""
    if before is None or now is None or before < 0.5:
        return []
    d = now - before
    if abs(d) < max(0.3, before * 0.15):
        return []
    if d < 0:
        return [(' %s%s' % (G.faster, fmt_secs(-d)), S('ok'))]
    return [(' %s%s' % (G.slower, fmt_secs(d)), S('warn'))]


def plural(n, word, many=None):
    return '%d %s' % (n, word if n == 1 else (many or word + 's'))


def faint_rule(w):
    return [(G.h * w, FAINT)]

"""Colours, the theme, text width and gradients. Styles name theme colours ('accent') or hex
('#7c5cff'); they resolve when drawn, so the light / dark choice can change at runtime."""
import functools
import re
import unicodedata

from .term import CAPS

# Two themes with the same names. Dark: violet to cyan aurora on deep slate; light: the same
# hues, deeper, for white backgrounds. Normal text uses the terminal's own colour.
DARK = {
    'accent': '#8b7bff', 'accent2': '#3fd0ff', 'accent3': '#ff7ad9',
    'ok': '#3ddc97', 'warn': '#ffc14d', 'err': '#ff5c7a', 'info': '#6cb6ff',
    'text': '#e8eaf2', 'muted': '#8e93ad', 'faint': '#565b75', 'line': '#3a3f58',
    'sel_bg': '#262a40', 'sel_fg': '#ffffff', 'panel_bg': '#161827', 'chip_bg': '#2c3150',
    'bar_bg': '#2a2e45', 'key_bg': '#30355a',
}
LIGHT = {
    'accent': '#5b3fe0', 'accent2': '#0085c7', 'accent3': '#c4249b',
    'ok': '#14935e', 'warn': '#b06f00', 'err': '#d4204a', 'info': '#2368c4',
    'text': '#1d2033', 'muted': '#5d6380', 'faint': '#9aa0b8', 'line': '#c9cde0',
    'sel_bg': '#e6e3ff', 'sel_fg': '#1d1440', 'panel_bg': '#f4f5fb', 'chip_bg': '#e9ebf6',
    'bar_bg': '#e1e4f0', 'key_bg': '#dcdff0',
}
# The banner and progress gradients (theme-independent hues, adjusted for light backgrounds)
AURORA = ['#7c5cff', '#3fd0ff', '#3ddc97', '#ffc14d', '#ff7ad9', '#7c5cff']
AURORA_LIGHT = ['#5b3fe0', '#0085c7', '#14935e', '#b06f00', '#c4249b', '#5b3fe0']


def theme():
    return LIGHT if CAPS.light else DARK


def aurora():
    return AURORA_LIGHT if CAPS.light else AURORA


def hex_rgb(h):
    if h in DARK:
        h = theme()[h]
    h = h.lstrip('#')
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def rgb_hex(r, g, b):
    return '#%02x%02x%02x' % (max(0, min(255, int(r))), max(0, min(255, int(g))), max(0, min(255, int(b))))


def mix(a, b, t):
    ra, ga, ba = hex_rgb(a)
    rb, gb, bb = hex_rgb(b)
    return rgb_hex(ra + (rb - ra) * t, ga + (gb - ga) * t, ba + (bb - ba) * t)


def gradient(stops, t):
    """A colour along a multi-stop gradient, t in [0, 1] (wraps)."""
    t = t % 1.0
    n = len(stops) - 1
    i = min(int(t * n), n - 1)
    return mix(stops[i], stops[i + 1], t * n - i)


# ---------------------------------------------------------------------------- SGR

_ANSI16 = [(0, 0, 0), (205, 49, 49), (13, 188, 121), (229, 229, 16), (36, 114, 200), (188, 63, 188),
           (17, 168, 205), (229, 229, 229), (102, 102, 102), (241, 76, 76), (35, 209, 139), (245, 245, 67),
           (59, 142, 234), (214, 112, 214), (41, 184, 219), (255, 255, 255)]


def _to256(r, g, b):
    if abs(r - g) < 10 and abs(g - b) < 10:   # greys: the 24-step ramp
        if r < 8:
            return 16
        if r > 238:
            return 231
        return 232 + int((r - 8) / 247.0 * 24)
    q = lambda v: 0 if v < 48 else 1 if v < 115 else int((v - 35) / 40)
    return 16 + 36 * q(r) + 6 * q(g) + q(b)


def _to16(r, g, b):
    best, bi = None, 0
    for i, (cr, cg, cb) in enumerate(_ANSI16):
        d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2
        if best is None or d < best:
            best, bi = d, i
    return bi


def color_code(h, bg=False):
    r, g, b = hex_rgb(h)
    if CAPS.color == 'truecolor':
        return '%d;2;%d;%d;%d' % (48 if bg else 38, r, g, b)
    if CAPS.color == '256':
        return '%d;5;%d' % (48 if bg else 38, _to256(r, g, b))
    i = _to16(r, g, b)
    return str((40 if bg else 30) + i if i < 8 else (100 if bg else 90) + i - 8)


class Style:
    __slots__ = ('fg', 'bg', 'bold', 'dim', 'italic', 'underline', 'link', '_cache')

    def __init__(self, fg=None, bg=None, bold=False, dim=False, italic=False, underline=False, link=None):
        self.fg, self.bg, self.bold, self.dim = fg, bg, bold, dim
        self.italic, self.underline, self.link = italic, underline, link
        self._cache = {}

    def key(self):
        return (self.fg, self.bg, self.bold, self.dim, self.italic, self.underline, self.link)

    def sgr(self):
        k = (CAPS.color, CAPS.light)
        s = self._cache.get(k)
        if s is None:
            codes = ['0']
            if self.bold:
                codes.append('1')
            if self.dim:
                codes.append('2')
            if self.italic:
                codes.append('3')
            if self.underline:
                codes.append('4')
            if CAPS.color != 'none':
                if self.fg:
                    codes.append(color_code(self.fg))
                if self.bg:
                    codes.append(color_code(self.bg, True))
            elif self.bg:
                codes.append('7')   # (no colour: show highlights as reverse video)
            s = '\x1b[' + ';'.join(codes) + 'm'
            self._cache[k] = s
        return s

    def __call__(self, text):
        """(text, style): a span."""
        return (text, self)

    def but(self, **kw):
        d = dict(fg=self.fg, bg=self.bg, bold=self.bold, dim=self.dim, italic=self.italic,
                 underline=self.underline, link=self.link)
        d.update(kw)
        return S(**d)


_styles = {}


def S(fg=None, bg=None, bold=False, dim=False, italic=False, underline=False, link=None):
    k = (fg, bg, bold, dim, italic, underline, link)
    s = _styles.get(k)
    if s is None:
        s = _styles[k] = Style(fg, bg, bold, dim, italic, underline, link)
    return s


PLAIN = S()
BOLD = S(bold=True)
ACCENT = S('accent', bold=True)
ACCENT2 = S('accent2')
OK = S('ok', bold=True)
WARN = S('warn', bold=True)
ERR = S('err', bold=True)
INFO = S('info')
MUTED = S('muted')
FAINT = S('faint')
TEXT = S('text')


def link(text, url, style=None):
    """A clickable span (OSC 8) where the terminal supports it."""
    st = style or S('info', underline=True)
    if CAPS.hyperlinks and url:
        return (text, st.but(link=url))
    return (text, st)


# ---------------------------------------------------------------------------- glyphs

class G:
    """Glyphs in three tiers: full Unicode (modern terminals); WGL4 for the classic Windows console
    (its Consolas / Lucida Console fonts have blocks, single-line boxes, arrows, but no braille,
    rounded corners or check marks); plain ASCII for terminals without UTF-8."""
    pass


# name: (unicode, wgl4, ascii)
_TABLE = {
    'ok': ('\u2714', '\u221a', 'v'), 'err': ('\u2718', '\u00d7', 'x'), 'warn': ('\u25b2', '\u25b2', '!'),
    'skip': ('\u21b7', '\u00bb', '-'), 'dot': ('\u25cf', '\u2022', '*'), 'ring': ('\u25cb', '\u25cb', 'o'),
    'diamond': ('\u25c6', '\u2666', '*'), 'diamond_o': ('\u25c7', '\u25cb', 'o'), 'arrow': ('\u203a', '\u203a', '>'),
    'play': ('\u25b6', '\u25ba', '>'), 'bar': ('\u2502', '\u2502', '|'), 'top': ('\u250c', '\u250c', '+'),
    'bottom': ('\u2514', '\u2514', '+'), 'tee': ('\u251c', '\u251c', '+'), 'h': ('\u2500', '\u2500', '-'),
    'sel': ('\u258d', '\u258c', '>'), 'ell': ('\u2026', '\u2026', '...'), 'up': ('\u25b2', '\u25b2', '^'),
    'down': ('\u25bc', '\u25bc', 'v'), 'faster': ('\u2193', '\u2193', '-'), 'slower': ('\u2191', '\u2191', '+'),
    'check_box': ('\u25c9', '\u25a0', '[x]'), 'empty_box': ('\u25cb', '\u25a1', '[ ]'),
    'spark': ('\u2726', '\u263c', '*'), 'updown': ('\u2191\u2193', '\u2191\u2193', 'Up/Down'),
    'full': ('\u2588', '\u2588', '#'), 'shade': ('\u2591', '\u2591', '.'), 'half_up': ('\u2580', '\u2580', '"'),
    'half_down': ('\u2584', '\u2584', ','),
}


def _glyphs():
    tier = 0 if CAPS.unicode else 1 if CAPS.legacy_console else 2
    for k, v in _TABLE.items():
        setattr(G, k, v[tier])
    G.search = '/'
    G.branch = 'on'
    G.enter = 'enter'
    G.corners = (('\u256d', '\u256e', '\u2570', '\u256f'), ('\u250c', '\u2510', '\u2514', '\u2518'),
                 ('+', '+', '+', '+'))[tier]
    G.lines = (('\u2500', '\u2502'), ('\u2500', '\u2502'), ('-', '|'))[tier]
    G.spinner = (['\u280b', '\u2819', '\u2839', '\u2838', '\u283c', '\u2834', '\u2826', '\u2827', '\u2807',
                  '\u280f'], ['\u2591', '\u2592', '\u2593', '\u2588', '\u2593', '\u2592'],
                 ['|', '/', '-', '\\'])[tier]
    # partial cells of a progress bar: eighths, else shades, else nothing
    G.blocks = (' \u258f\u258e\u258d\u258c\u258b\u258a\u2589\u2588', ' \u2591\u2591\u2592\u2592\u2593\u2593\u2588\u2588',
                ' ########')[tier]


_glyphs()


def blocks_ok():
    """Block and box characters render (everything but a plain-ASCII terminal)."""
    return CAPS.unicode or CAPS.legacy_console


def refresh_glyphs():
    _glyphs()


# ---------------------------------------------------------------------------- width

ANSI_RE = re.compile(r'\x1b(\[[\d;?<>]*[ -/]*[@-~]|\][^\x07\x1b]*(\x07|\x1b\\)|[@-Z\\-_])')


def strip_ansi(s):
    return ANSI_RE.sub('', s)


@functools.lru_cache(maxsize=4096)
def char_width(c):
    o = ord(c)
    if o < 32 or 0x7f <= o < 0xa0:
        return 0
    if o in (0x200b, 0x200c, 0x200d, 0xfe0e, 0xfe0f) or unicodedata.combining(c):
        return 0
    if unicodedata.east_asian_width(c) in ('W', 'F'):
        return 2
    if 0x1f300 <= o <= 0x1faff:   # emoji pictographs render wide
        return 2
    return 1


def width(s):
    if s.isascii():
        return len(s)
    return sum(char_width(c) for c in s)


def truncate(s, w, ell=None):
    """Cut s to at most w cells, ending with an ellipsis when cut."""
    if w <= 0:
        return ''
    if width(s) <= w:
        return s
    ell = G.ell if ell is None else ell
    ew = width(ell)
    out, used = [], 0
    for c in s:
        cw = char_width(c)
        if used + cw > w - ew:
            break
        out.append(c)
        used += cw
    return ''.join(out) + ell


def pad(s, w, align='left'):
    s = truncate(s, w)
    gap = w - width(s)
    if align == 'right':
        return ' ' * gap + s
    if align == 'center':
        return ' ' * (gap // 2) + s + ' ' * (gap - gap // 2)
    return s + ' ' * gap


def spans_width(spans):
    return sum(width(t) for t, _ in spans)


def fit_spans(spans, w):
    """Truncate a list of spans to w cells."""
    out, used = [], 0
    for i, (t, st) in enumerate(spans):
        tw = width(t)
        if used + tw <= w:
            out.append((t, st))
            used += tw
            continue
        rest_w = sum(width(x) for x, _ in spans[i:])
        if used + rest_w <= w:
            out.append((t, st))
            used += tw
            continue
        out.append((truncate(t, w - used), st))
        break
    return out


def is_url(link):
    """A style's link is a hyperlink (scheme://...) or a click marker ('key:enter', 'opt:3')."""
    return bool(link) and '://' in link


def render_spans(spans):
    """Spans -> an escaped string for inline printing (with OSC 8 links)."""
    out = []
    for t, st in spans:
        if not t:
            continue
        st = st or PLAIN
        if is_url(st.link) and CAPS.hyperlinks:
            out.append('\x1b]8;;%s\x1b\\%s%s\x1b]8;;\x1b\\' % (st.link, st.sgr(), t))
        else:
            out.append(st.sgr() + t)
    out.append('\x1b[0m')
    return ''.join(out)


def gradient_spans(text, stops=None, phase=0.0, spread=1.0, bold=True):
    """Text with a horizontal gradient (phase shifts it: the shimmer)."""
    stops = stops or aurora()
    n = max(1, len(text) - 1)
    return [(c, S(gradient(stops, phase + spread * i / n / 2.0), bold=bold)) for i, c in enumerate(text)]

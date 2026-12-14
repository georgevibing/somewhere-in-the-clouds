"""Inline prompts drawn in the scrollback: select (type to filter), multi-select, confirm, text.
Each collapses into a one-line summary when answered, so the transcript reads like a log.
Everything is clickable: options, checkboxes, Yes / No and every key chip; the wheel moves."""
from . import term
from .canvas import Live
from .style import ACCENT, BOLD, FAINT, G, MUTED, S, width
from .widgets import TextInput, fuzzy, highlight, key_hints

RAIL = S('line')


def _rail(spans=()):
    return [('%s  ' % G.bar, RAIL)] + list(spans)


def _title(title, active=True):
    return [((G.diamond if active else G.diamond_o) + '  ', ACCENT if active else S('ok')), (title, BOLD)]


def _summary(title, answer):
    return [(G.diamond_o + '  ', S('ok')), (title, MUTED), ('  ' + answer, S('text'))]


def _cancelled(title):
    return [(G.err + '  ', S('err')), (title, MUTED), ('  cancelled', S('err'))]


def _events(inp, live, payloads=None, timeout=0.25):
    """Input events with mouse clicks resolved against the live region: a click on a line with a
    payload gives ('pay', payload), on a key chip that key, the wheel up / down."""
    out = []
    for ev in inp.read(timeout):
        if isinstance(ev, term.Mouse):
            r = live.click(inp, ev, payloads)
            if r is not None:
                out.append(r)
        else:
            out.append(ev)
    return out


class Option:
    def __init__(self, label, value=None, hint='', search=None, group=None, disabled=False):
        self.label, self.value, self.hint = label, label if value is None else value, hint
        self.search = search or (label + ' ' + hint)
        self.group, self.disabled = group, disabled


def _options(options):
    return [o if isinstance(o, Option) else Option(*o) if isinstance(o, tuple) else Option(str(o)) for o in options]


def select(title, options, default=0, filter_=None, hints=None):
    """Pick one option; returns its value, or None when cancelled (Esc / Ctrl+C)."""
    options = _options(options)
    if not options:
        return None
    filter_ = len(options) > 4 if filter_ is None else filter_
    q = TextInput(placeholder='type to filter')
    sel = max(0, min(default, len(options) - 1))
    top = 0
    live = Live()
    term.write(term.CURSOR_HIDE)

    def choose(o):
        live.done([_summary(title, o.label)])
        return o.value

    try:
        with term.Input(mouse=True) as inp:
            while True:
                shown = options
                pos = {}
                if filter_ and q.value:
                    scored = []
                    for o in options:
                        m = fuzzy(q.value, o.search)
                        if m:
                            scored.append((m[0], o))
                            lm = fuzzy(q.value, o.label)
                            pos[id(o)] = lm[1] if lm else []
                    scored.sort(key=lambda x: -x[0])
                    shown = [o for _, o in scored]
                sel = max(0, min(sel, len(shown) - 1))
                rows = max(3, min(10, term.size()[1] - 7))
                if sel < top:
                    top = sel
                if sel >= top + rows:
                    top = sel - rows + 1
                top = max(0, min(top, max(0, len(shown) - rows)))
                lines = [_title(title)]
                pay = {}
                if filter_:
                    lines.append(_rail([(G.search + ' ', MUTED)] + q.spans(w=40)))
                labw = min(36, max([width(o.label) for o in options] + [8]))
                for i, o in enumerate(shown[top:top + rows]):
                    k = top + i
                    on = k == sel
                    mark = (G.sel + ' ', ACCENT) if on else ('  ', None)
                    lab = highlight(o.label, pos.get(id(o), []), S('text', bold=on) if not o.disabled else FAINT,
                                    S('accent2', bold=True, underline=True))
                    pad = ' ' * max(1, labw - width(o.label) + 2)
                    pay[len(lines)] = ('opt', k)
                    lines.append(_rail([mark] + lab + [(pad, None), (o.hint, S('muted') if not on else S('text'))]))
                if not shown:
                    lines.append(_rail([('no match', S('warn'))]))
                more = len(shown) - top - rows
                foot = key_hints(hints or [(G.updown, 'move'), (G.enter, 'choose'), ('esc', 'cancel')])
                if top > 0 or more > 0:
                    foot = [('%s%s  ' % ((G.up + str(top) + ' ') if top else '', (G.down + str(more)) if more > 0 else ''),
                             FAINT)] + foot
                lines.append(_rail(foot))
                lines.append([(G.bottom, RAIL)])
                live.update(lines)
                for ev in _events(inp, live, pay):
                    if isinstance(ev, tuple):   # a click on an option: choose it
                        k = ev[1][1]
                        if k < len(shown) and not shown[k].disabled:
                            return choose(shown[k])
                    elif isinstance(ev, term.Key):
                        if ev.is_('ctrl+c') or ev.name == 'escape':
                            live.done([_cancelled(title)])
                            return None
                        if ev.name == 'enter':
                            if shown and not shown[sel].disabled:
                                return choose(shown[sel])
                        elif ev.name in ('up',) or (ev.is_('k') and not filter_) or ev.is_('ctrl+p'):
                            sel = (sel - 1) % max(1, len(shown))
                        elif ev.name in ('down', 'tab') or (ev.is_('j') and not filter_) or ev.is_('ctrl+n'):
                            sel = (sel + 1) % max(1, len(shown))
                        elif ev.name == 'pageup':
                            sel = max(0, sel - rows)
                        elif ev.name == 'pagedown':
                            sel = min(len(shown) - 1, sel + rows)
                        elif filter_ and q.handle(ev):
                            sel, top = 0, 0
                        elif not filter_ and ev.name == 'char' and ev.ch.isdigit() and ev.ch != '0':
                            i = int(ev.ch) - 1
                            if i < len(shown) and not shown[i].disabled:
                                return choose(shown[i])
                    elif isinstance(ev, term.Paste) and filter_:
                        q.handle(ev)
    finally:
        term.write(term.CURSOR_SHOW)
        term.flush()


def multiselect(title, options, preselect=(), min_count=1):
    """Pick several (space or a click toggles, a = all); returns a list of values, or None."""
    options = _options(options)
    on = set(i for i, o in enumerate(options) if o.value in preselect)
    sel, top = 0, 0
    live = Live()
    term.write(term.CURSOR_HIDE)
    warn = ''
    try:
        with term.Input(mouse=True) as inp:
            while True:
                rows = max(3, min(12, term.size()[1] - 7))
                if sel < top:
                    top = sel
                if sel >= top + rows:
                    top = sel - rows + 1
                lines = [_title(title + '  ') + [('%d of %d selected' % (len(on), len(options)), MUTED)]]
                pay = {}
                for i, o in enumerate(options[top:top + rows]):
                    k = top + i
                    box = (G.check_box if k in on else G.empty_box) + ' '
                    pay[len(lines)] = ('opt', k)
                    lines.append(_rail([(G.sel + ' ' if k == sel else '  ', ACCENT),
                                        (box, S('ok') if k in on else MUTED),
                                        (o.label, S('text', bold=k == sel)), ('  ' + o.hint, MUTED)]))
                if warn:
                    lines.append(_rail([(warn, S('warn'))]))
                lines.append(_rail(key_hints([('space', 'toggle'), ('a', 'all'), (G.enter, 'confirm'),
                                              ('esc', 'cancel')])))
                lines.append([(G.bottom, RAIL)])
                live.update(lines)
                for ev in _events(inp, live, pay):
                    if isinstance(ev, tuple):   # a click on a row: toggle it
                        sel = ev[1][1]
                        on.symmetric_difference_update({sel})
                        warn = ''
                        continue
                    if not isinstance(ev, term.Key):
                        continue
                    if ev.is_('ctrl+c') or ev.name == 'escape':
                        live.done([_cancelled(title)])
                        return None
                    if ev.name == 'enter':
                        if len(on) < min_count:
                            warn = 'pick at least %d' % min_count
                            continue
                        vals = [options[i].value for i in sorted(on)]
                        live.done([_summary(title, ', '.join(options[i].label for i in sorted(on))[:80])])
                        return vals
                    if ev.name == 'up' or ev.is_('k'):
                        sel = (sel - 1) % len(options)
                    elif ev.name == 'down' or ev.is_('j'):
                        sel = (sel + 1) % len(options)
                    elif ev.is_(' '):
                        on.symmetric_difference_update({sel})
                        warn = ''
                    elif ev.is_('a'):
                        on = set() if len(on) == len(options) else set(range(len(options)))
    finally:
        term.write(term.CURSOR_SHOW)
        term.flush()


def confirm(title, default=True):
    """Yes / No; the chips are buttons. Returns True / False, or None when cancelled."""
    live = Live()
    term.write(term.CURSOR_HIDE)
    yes = default
    try:
        with term.Input(mouse=True) as inp:
            while True:
                def chip(label, key, on):
                    st = S('panel_bg' if not term.CAPS.light else '#ffffff', bg='accent', bold=True, link='key:' + key) \
                        if on else S('muted', bg='chip_bg', link='key:' + key)
                    return (' %s ' % label, st)
                live.update([_title(title), _rail([chip('Yes', 'y', yes), ('  ', None), chip('No', 'n', not yes),
                                                   ('   y / n', FAINT)]), [(G.bottom, RAIL)]])
                for ev in _events(inp, live):
                    if not isinstance(ev, term.Key):
                        continue
                    if ev.is_('ctrl+c') or ev.name == 'escape':
                        live.done([_cancelled(title)])
                        return None
                    if ev.name in ('left', 'right', 'tab', 'up', 'down') or ev.is_('h') or ev.is_('l'):
                        yes = not yes
                    elif ev.is_('y'):
                        yes = True
                        ev = term.Key('enter')
                    elif ev.is_('n'):
                        yes = False
                        ev = term.Key('enter')
                    if ev.name == 'enter':
                        live.done([_summary(title, 'yes' if yes else 'no')])
                        return yes
    finally:
        term.write(term.CURSOR_SHOW)
        term.flush()


def text(title, placeholder='', default='', validate=None, hint=None):
    """Free text; `validate(value)` returns an error message or None. None when cancelled."""
    inp_box = TextInput(default, placeholder)
    live = Live()
    err = ''
    term.write(term.CURSOR_HIDE)
    try:
        with term.Input(mouse=True) as inp:
            while True:
                lines = [_title(title)]
                if hint:
                    lines.append(_rail([(hint, FAINT)]))
                lines.append(_rail(inp_box.spans(w=max(20, term.size()[0] - 8))))
                if err:
                    lines.append(_rail([(G.warn + ' ' + err, S('warn'))]))
                lines.append(_rail(key_hints([(G.enter, 'confirm'), ('esc', 'cancel')])))
                lines.append([(G.bottom, RAIL)])
                live.update(lines)
                for ev in _events(inp, live):
                    if isinstance(ev, term.Key) and ev.name in ('up', 'down'):
                        continue   # (the wheel over a text field means nothing)
                    if isinstance(ev, term.Key) and (ev.is_('ctrl+c') or ev.name == 'escape'):
                        live.done([_cancelled(title)])
                        return None
                    if isinstance(ev, term.Key) and ev.name == 'enter':
                        v = inp_box.value.strip()
                        e = validate(v) if validate else None
                        if e:
                            err = e
                            continue
                        live.done([_summary(title, v if v else '(empty)')])
                        return v
                    if inp_box.handle(ev):
                        err = ''
    finally:
        term.write(term.CURSOR_SHOW)
        term.flush()


def wait_key(prompt_spans, keys):
    """Show a hint line and wait for one of `keys` (names or characters, its chips clickable);
    returns the key."""
    live = Live()
    term.write(term.CURSOR_HIDE)
    try:
        with term.Input(mouse=True) as inp:
            inp.drain()
            live.update([prompt_spans])
            while True:
                for ev in _events(inp, live, timeout=0.3):
                    if isinstance(ev, term.Key):
                        if ev.is_('ctrl+c'):
                            live.done([])
                            return 'quit'
                        for k in keys:
                            if ev.is_(k):
                                live.done([])
                                return k
    finally:
        term.write(term.CURSOR_SHOW)
        term.flush()

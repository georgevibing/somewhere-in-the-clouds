"""`./dev` alone: the home screen. A shimmering title, what this checkout is (engine, branch,
ports, what runs), every action grouped and searchable as you type, pickers for sections and
unit commands, and side panels: processes, the last gate, the latest capture."""
import os
import threading
import time

import dev

from . import data, term
from .canvas import run_fullscreen
from .style import truncate, CAPS, FAINT, G, MUTED, S, gradient_spans, width
from .widgets import (TextInput, ago, banner_spans, banner_width, fmt_secs, fuzzy, highlight, key_hints, plural)

_intro_done = [False]


class Action:
    def __init__(self, aid, title, hint='', group='', run=None, sub=None, icon=None):
        self.id, self.title, self.hint, self.group = aid, title, hint, group
        self.run = run      # ('kind', args...) handed back to app.py, which runs it outside full screen
        self.sub = sub      # a callable returning (title, [Action]) for a picker
        self.icon = icon


def build_actions(ws):
    acts = []
    clients = [u for u in ws['units'] if u['kind'] == 'client']
    runnable = [u for u in ws['units'] if not dev.is_na(u['commands'].get('run'))]
    # two clients only make sense with something to join: a server unit (or a game backend)
    online = any(u['kind'] == 'service' and not dev.is_na(u['commands'].get('run')) for u in ws['units'])
    multi = online and any(u.get('multi') in ('process', 'url') for u in clients)
    st = dev.read_state() or {}
    running = [p for p in st.get('procs', []) if dev.alive(p['pid'])] if st.get('procs') else []
    if running:
        acts.append(Action('up', 'Open the dashboard', '%s running' % plural(len(running), 'process', 'processes'),
                           'Play', ('up', []), icon=G.play))
    elif runnable:
        what = 'the game' if len(runnable) == 1 else 'servers, databases and the game'
        acts.append(Action('up', 'Start everything', what + ', live dashboard', 'Play', ('up', []), icon=G.play))
    if multi and not running:
        acts.append(Action('up2', 'Start with two clients', 'multiplayer testing', 'Play', ('up', ['--clients', '2']),
                           icon=G.play))
    secs = data.sections(ws)
    if secs and clients:
        acts.append(Action('play', 'Play from a section', '%s, as if the rest was played' % plural(len(secs), 'section'),
                           'Play', sub=lambda: section_picker(ws, 'play'), icon=G.play))
    if running:
        acts.append(Action('down', 'Stop everything', 'processes and containers', 'Play', ('down', []), icon=G.err))
    acts += [
        Action('gate', 'Gate', 'lint, tests, build, smoke, assets%s' % (', stack' if any(
            not dev.is_na(u['commands'].get('stack')) for u in ws['units']) else ''), 'Check', ('gate', []), icon=G.ok),
        Action('gate-fast', 'Quick gate', 'lint and unit tests only', 'Check', ('gate', ['--fast']), icon=G.ok),
        Action('gate-watch', 'Gate on every save', 'reruns the quick gate when a file changes', 'Check',
               ('gate', ['--fast', '--watch']), icon=G.ok),
        Action('doctor', 'Doctor', 'tools, versions, ports', 'Check', ('doctor', []), icon=G.ok),
    ]
    if os.path.isfile(os.path.join(dev.ROOT, 'tools', 'assets', 'registry.py')):
        acts.append(Action('assets', 'Assets and licences', 'what is unregistered; register it in a few questions',
                           'Check', ('assets', []), icon=G.ok))
    skip = {'setup', 'run'}
    for u in ws['units']:
        for name, cmd in u['commands'].items():
            if name in skip or dev.is_na(cmd):
                continue
            takes_section = '<id>' in cmd or '--warp=' in cmd
            title = '%s %s %s' % (u['id'], G.arrow, name)
            if takes_section and secs:
                acts.append(Action('cmd:%s:%s' % (u['id'], name), title, 'pick a section', 'Commands',
                                   sub=lambda u=u, name=name: section_picker(ws, 'cmd', u['id'], name), icon=G.arrow))
            else:
                acts.append(Action('cmd:%s:%s' % (u['id'], name), title, cmd[:60], 'Commands',
                                   ('run', [u['id'], name]), icon=G.arrow))
    acts += [
        Action('logs', 'Logs', 'full screen: follow, search, jump to errors', 'Project', ('logs', []), icon=G.diamond_o),
        Action('status', 'Status', 'processes, containers, ports', 'Project', ('status', []), icon=G.diamond_o),
        Action('env', 'Ports and URLs', 'this checkout\'s', 'Project', ('env', []), icon=G.diamond_o),
        Action('setup', 'Setup', 'install everything', 'Project', ('setup', []), icon=G.diamond_o),
        Action('open', 'Open', 'the game, the project folder, a doc', 'Project', sub=lambda: open_picker(ws),
               icon=G.diamond_o),
        Action('completion', 'Tab completion', 'for bash, zsh, fish or PowerShell', 'Project', ('completion', []),
               icon=G.diamond_o),
        Action('help', 'Help', 'every command and flag', 'Project', ('help', []), icon=G.diamond_o),
    ]
    by_id = {a.id: a for a in acts}
    recent = []
    for r in data.recent()[:4]:
        a = by_id.get(r.get('id'))
        if a is None and r.get('run'):   # a pick from a picker (a section, a command with its section)
            a = Action(r['id'], r.get('title', r['id']), r.get('hint', ''), 'Recent', tuple(r['run']), icon=G.play)
        if a and a not in recent and len(recent) < 3:
            recent.append(a)
    return acts, recent


def section_picker(ws, mode, unit=None, command=None):
    secs = data.sections(ws)
    items = []
    for s in secs:
        hint = s.get('title') or ''
        if s.get('part'):
            hint += '  %s %s' % (G.arrow, s['part'])
        if mode == 'play':
            run = ('play', [s['unit'], s['id']])
        else:
            run = ('run', [unit, command, '--id', s['id']])
        items.append(Action('%s:%s' % (mode, s['id']), s['id'], hint, s.get('part') or 'Sections', run, icon=G.play))
    for a in items:
        a.title_full = ('Play %s' % a.title) if mode == 'play' else '%s %s %s  %s' % (unit, G.arrow, command, a.title)
    title = 'Play from a section' if mode == 'play' else '%s %s %s' % (unit, G.arrow, command)
    return title, items


def open_picker(ws):
    env = dev.make_env(ws)
    items = []
    for u in ws['units']:
        if u.get('url'):
            url = dev.expand(u['url'], env)
            items.append(Action('open:' + url, '%s in the browser' % u['id'], url, 'Open', ('open', [url])))
    items.append(Action('open:root', 'The project folder', dev.ROOT, 'Open', ('open', [dev.ROOT])))
    for name in ('AGENTS.md', 'docs/design/GAME_PLOT.md', 'docs/design/GAME_ART_DIRECTION.md', 'docs/architecture.md'):
        p = os.path.join(dev.ROOT, name)
        if os.path.isfile(p):
            items.append(Action('open:' + name, name, 'in your editor', 'Open', ('open', [p])))
    shots = data.captures(ws, limit=1)
    if shots:
        items.append(Action('open:shot', 'The latest capture', data.rel(shots[0]), 'Open',
                            ('open', [shots[0]])))
    if ws.get('engine') == 'godot':
        g = [u for u in ws['units'] if u['kind'] == 'client']
        if g:
            items.append(Action('open:editor', 'The Godot editor', 'this project', 'Open',
                                ('editor', [g[0]['id']])))
    return 'Open', items


class Home:
    def __init__(self, ws):
        self.ws = ws
        self.actions, self.recent = build_actions(ws)
        self.stack = []          # pickers: [(title, items)]
        self.q = TextInput(placeholder='type to search')
        self.sel = 0
        self.top = 0
        self.t_open = time.time()
        self.intro = CAPS.motion and not _intro_done[0]
        _intro_done[0] = True
        self.info = {'git': None, 'services': [], 'thumb': None, 'shot': None, 'procs': []}
        self.env = dev.make_env(ws)
        self.engine = data.engine_label(ws)
        self.hist = dev.read_history()
        self.dirty = True
        threading.Thread(target=self._gather, daemon=True).start()

    def _gather(self):
        self._procs()
        self.info['git'] = data.git_info()
        self.dirty = True
        shots = data.captures(self.ws, limit=1)
        if shots:
            self.info['shot'] = shots[0]
            self.info['thumb'] = data.thumbnail(shots[0], 34, 8)
            self.dirty = True
        while True:
            self.info['services'] = data.compose_services(self.ws, self.env)
            self._procs()
            self.dirty = True
            time.sleep(3)

    def _procs(self):
        st = dev.read_state() or {}
        self.info['procs'] = [(p['label'], dev.alive(p['pid'])) for p in st.get('procs', [])]

    # -- the list

    def items(self):
        """(entries, flat) where entries are ('header', text) / ('item', Action, positions)."""
        if self.stack:
            title, pool = self.stack[-1]
            groups = True
        else:
            pool = self.actions
            groups = True
        out = []
        if self.q.value:
            scored = []
            q = self.q.value.lower()
            for a in pool:
                # the title matches fuzzily; the group and the hint only as plain substrings
                tm = fuzzy(self.q.value, a.title)
                if tm:
                    scored.append((tm[0] + 20, a, tm[1]))
                elif len(q) >= 3 and (q in a.hint.lower() or q in a.group.lower()):
                    scored.append((10.0, a, []))
            scored.sort(key=lambda x: -x[0])
            return [('item', a, pos) for _, a, pos in scored]
        if not self.stack and self.recent:
            out.append(('header', 'Recent'))
            out += [('item', a, []) for a in self.recent]
        last = None
        for a in pool:
            if groups and a.group != last:
                out.append(('header', a.group))
                last = a.group
            out.append(('item', a, []))
        return out

    def selectable(self, entries):
        return [i for i, e in enumerate(entries) if e[0] == 'item']

    # -- drawing

    def fps(self):
        if self.intro and time.time() - self.t_open < 0.9:
            return 30.0
        return 12.0 if CAPS.motion else 2.0

    def draw(self, cv, now):
        w, h = cv.w, cv.h
        name = self.ws.get('name', 'game')
        y = 1
        reveal = min(1.0, (now - self.t_open) / 0.7) if self.intro else 1.0
        phase = now * 0.06 if CAPS.motion else 0.0
        if banner_width(name) + 4 <= w and h >= 22:
            for r, spans in enumerate(banner_spans(name, phase, reveal)):
                cv.spans(2, y + r, spans)
            y += 4
        else:
            cv.spans(2, y, gradient_spans(name, phase=phase, spread=0.7))
            y += 2
        # the facts line
        facts = [(self.engine, S('accent2', bold=True))]
        g = self.info['git']
        if g:
            facts += [('   %s ' % G.branch, FAINT), (g['branch'], S('text'))]
            if g['dirty']:
                facts.append(('  %s%d' % (G.dot, g['dirty']), S('warn')))
            if g['ahead']:
                facts.append(('  %s%d' % (G.up, g['ahead']), S('info')))
            if g['behind']:
                facts.append(('  %s%d' % (G.down, g['behind']), S('warn')))
        if self.ws.get('ports'):
            facts += [('   ports ', FAINT), ('%s+' % self.env['PORT_BASE'], S('text'))]
        facts += [('   ' + plural(len(self.ws['units']), 'unit'), FAINT)]
        cv.spans(2, y, facts)
        y += 2
        side = w >= 100 and h >= 20
        lw = w - 4 - (40 if side else 0)
        ph = h - y - 3
        self._draw_list(cv, 2, y, lw, ph, now)
        if side:
            self._draw_side(cv, w - 40, y, 38, ph, now)
        # hints
        if self.q.value or self.stack:
            hints = [(G.updown, 'move'), (G.enter, 'run'), ('esc', 'back' if self.stack and not self.q.value
                                                             else 'clear')]
        else:
            hints = [(G.updown, 'move'), (G.enter, 'run'), ('type', 'search'), ('1-9', 'jump'), ('esc', 'quit')]
        cv.spans(2, h - 2, key_hints(hints))
        ver = 'Python %d.%d' % tuple(__import__('sys').version_info[:2])
        cv.put(w - width(ver) - 2, h - 2, ver, FAINT)

    def _draw_list(self, cv, x, y, w, h, now):
        title = ('%s  %s' % ('\u2039' if CAPS.unicode else '<', self.stack[-1][0])) if self.stack else 'Actions'
        cv.box(x, y, w, h, S('line'), title, S('accent', bold=True))
        if self.stack:   # the picker's title goes back
            cv.hit(x + 2, y, x + 4 + width(title), y, ('back',))
        # the search field
        cv.put(x + 2, y + 1, G.search + ' ', S('accent2') if self.q.value else FAINT)
        cv.spans(x + 4, y + 1, self.q.spans(cursor=True, w=w - 8))
        entries = self.items()
        sel_idx = self.selectable(entries)
        if sel_idx:
            self.sel = max(0, min(self.sel, len(sel_idx) - 1))
        inner = h - 4
        cur = sel_idx[self.sel] if sel_idx else -1
        if cur < self.top:
            self.top = max(0, cur - 1)
        if cur >= self.top + inner:
            self.top = cur - inner + 1
        self.top = max(0, min(self.top, max(0, len(entries) - inner)))
        yy = y + 3
        num = 0
        for i in range(self.top, min(len(entries), self.top + inner)):
            e = entries[i]
            if e[0] == 'header':
                cv.put(x + 3, yy, e[1].upper(), S('faint', bold=True))
                yy += 1
                continue
            a, pos = e[1], e[2]
            on = i == cur
            k = sel_idx.index(i)
            if on:
                cv.fill(x + 1, yy, w - 2, 1, S(bg='sel_bg'))
                cv.put(x + 1, yy, G.sel, S('accent', bg='sel_bg'))
            bg = 'sel_bg' if on else None
            icon_st = S('accent2' if on else 'faint', bg=bg)
            cv.put(x + 3, yy, a.icon or ' ', icon_st)
            tx = x + 5
            for t, st in highlight(a.title, pos, S('text', bg=bg, bold=on), S('accent2', bg=bg, bold=True,
                                                                                underline=True)):
                tx = cv.put(tx, yy, t, st, maxw=x + w - 2 - tx)
            if a.sub:
                tx = cv.put(tx, yy, ' ' + G.arrow, S('faint', bg=bg))
            hint_x = max(tx + 2, x + 5 + 30)
            if hint_x < x + w - 8:
                cv.put(hint_x, yy, truncate(a.hint, x + w - 7 - hint_x), S('muted' if on else 'faint', bg=bg))
            if not self.q.value and not self.stack and k < 9:
                cv.put(x + w - 4, yy, str(k + 1), S('faint', bg=bg))
            cv.hit(x + 1, yy, x + w - 2, yy, ('item', k))
            num += 1
            yy += 1
        if not sel_idx:
            cv.put(x + 3, y + 3, 'nothing matches "%s"' % self.q.value, S('warn'))
        more = len(entries) - (self.top + inner)
        if more > 0:
            cv.put(x + w - 10, y + h - 1, ' %s%d ' % (G.down, more), S('faint'))
        if self.top > 0:
            cv.put(x + w - 10, y + 2, ' %s%d ' % (G.up, self.top), S('faint'))

    def _draw_side(self, cv, x, y, w, h, now):
        # processes
        procs = self.info['procs']
        n = max(3, min(len(procs) + len(self.info['services']) + 2, 8))
        cv.box(x, y, w, n, S('line'), 'Running', S('accent', bold=True))
        cv.hit(x, y, x + w - 1, y + n - 1, ('run', ('up', [])))
        yy = y + 1
        if not procs and not self.info['services']:
            cv.put(x + 2, yy, G.ring + ' nothing yet', FAINT)
        for label, up in procs[:n - 2]:
            cv.put(x + 2, yy, G.dot if up else G.err, S('ok' if up else 'err', bold=True))
            cv.put(x + 4, yy, label, S('text'), maxw=14)
            cv.put(x + 19, yy, 'running' if up else 'exited', MUTED)
            yy += 1
        for svc, state, health in self.info['services'][:max(0, n - 2 - len(procs))]:
            good = state == 'running'
            cv.put(x + 2, yy, G.dot if good else G.ring, S('ok' if good else 'faint', bold=True))
            cv.put(x + 4, yy, svc, S('text'), maxw=14)
            cv.put(x + 19, yy, health or state, MUTED, maxw=w - 21)
            yy += 1
        y += n + 1
        # the last gate
        lg = self.hist.get('last_gate')
        cv.box(x, y, w, 4, S('line'), 'Last gate', S('accent', bold=True))
        cv.hit(x, y, x + w - 1, y + 3, ('run', ('gate', [])))
        if lg:
            ok = not lg.get('fail')
            cv.put(x + 2, y + 1, (G.ok + ' passed') if ok else (G.err + ' %d failed' % lg['fail']),
                   S('ok' if ok else 'err', bold=True))
            cv.put(x + 14, y + 1, '%s  %s' % (plural(lg.get('steps', 0), 'step'), fmt_secs(lg.get('secs'))), MUTED)
            scope = {'fast': 'quick', 'partial': 'partial'}.get(lg.get('scope'), 'full')
            cv.put(x + 2, y + 2, '%s, %s' % (scope, ago(lg.get('when'))), FAINT)
            if not ok and lg.get('failed'):
                cv.put(x + 14, y + 2, ', '.join(lg['failed']), S('err'), maxw=w - 16)
        else:
            cv.put(x + 2, y + 1, 'not run yet', FAINT)
            cv.put(x + 2, y + 2, 'Gate runs it', FAINT)
        y += 5
        # the latest capture
        grid = self.info['thumb']
        if grid and y + 4 < cv.h - 3:
            rows = data.thumb_spans(grid)
            hh = min(len(rows), cv.h - 3 - y - 2)
            cv.box(x, y, w, hh + 2, S('line'), 'Latest capture', S('accent', bold=True))
            if self.info['shot']:
                cv.hit(x, y, x + w - 1, y + hh + 1, ('open', self.info['shot']))
            for r in range(hh):
                cv.spans(x + 1 + max(0, (w - 2 - len(rows[r])) // 2), y + 1 + r, rows[r][:w - 2])
            shot = self.info['shot']
            if shot:
                label = '%s  %s' % (os.path.basename(shot), ago(os.path.getmtime(shot)) if os.path.exists(shot) else '')
                cv.put(x + 2, y + hh + 1, ' %s ' % label, FAINT, maxw=w - 4)

    # -- input

    def on_event(self, ev):
        entries = self.items()
        sel_idx = self.selectable(entries)
        if isinstance(ev, term.Mouse):
            if ev.kind == 'wheel_up':
                self.sel = max(0, self.sel - 1)
            elif ev.kind == 'wheel_down':
                self.sel = min(len(sel_idx) - 1, self.sel + 1)
            return None
        if isinstance(ev, term.Paste):
            self.q.handle(ev)
            self.sel = 0
            return None
        if not isinstance(ev, term.Key):
            return None
        if ev.is_('ctrl+c'):
            return ('quit',)
        if ev.name == 'escape':
            if self.q.value:
                self.q = TextInput(placeholder='type to search')
                self.sel = 0
            elif self.stack:
                self.stack.pop()
                self.sel = 0
            else:
                return ('quit',)
            return None
        if ev.name == 'enter':
            if sel_idx:
                return self._activate(entries[sel_idx[self.sel]][1])
            return None
        if ev.name == 'up' or ev.is_('ctrl+p'):
            self.sel = (self.sel - 1) % max(1, len(sel_idx))
            return None
        if ev.name in ('down', 'tab') or ev.is_('ctrl+n'):
            self.sel = (self.sel + 1) % max(1, len(sel_idx))
            return None
        if ev.name == 'pageup':
            self.sel = max(0, self.sel - 8)
            return None
        if ev.name == 'pagedown':
            self.sel = min(len(sel_idx) - 1, self.sel + 8)
            return None
        if ev.name == 'backspace' and not self.q.value and self.stack:
            self.stack.pop()
            self.sel = 0
            return None
        if not self.q.value and ev.name == 'char' and not ev.ctrl and not ev.alt:
            # (every letter types into the search, q included: Esc or Ctrl+C quits)
            if ev.ch.isdigit() and ev.ch != '0':
                k = int(ev.ch) - 1
                if k < len(sel_idx):
                    return self._activate(entries[sel_idx[k]][1])
                return None
            if ev.ch == '?':
                return ('help', [])
        if self.q.handle(ev):
            self.sel = 0
        return None

    def on_click(self, payload, ev):
        """A click on a row runs it; on the picker title goes back; on a side panel opens it."""
        if ev.kind != 'down':
            return None
        if payload[0] == 'item':
            entries = self.items()
            sel_idx = self.selectable(entries)
            if payload[1] < len(sel_idx):
                self.sel = payload[1]
                return self._activate(entries[sel_idx[payload[1]]][1])
        elif payload[0] == 'back' and self.stack:
            self.stack.pop()
            self.sel = 0
        elif payload[0] == 'run':
            return payload[1]
        elif payload[0] == 'open':
            data.open_target(payload[1])
        return None

    def _activate(self, a):
        if a.sub:
            self.stack.append(a.sub())
            self.q = TextInput(placeholder='type to search')
            self.sel = 0
            self.top = 0
            return None
        data.remember(a.id, getattr(a, 'title_full', a.title), a.hint, a.run)
        return a.run


def run(ws):
    return run_fullscreen(Home(ws))

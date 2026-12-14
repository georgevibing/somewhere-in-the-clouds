"""`./dev up`, live: every process and container with its state, the selected one's log (or all
of them merged), and the keys to restart, stop, add a client, open, search, detach or quit.
When the stack is already up (another terminal, `up -d`), it attaches instead of failing."""
import os
import threading
import time

import dev

from . import data, term
from .canvas import run_fullscreen
from .logview import LogPane
from .style import BOLD, CAPS, FAINT, G, MUTED, S, gradient_spans, width
from .widgets import TextInput, fit_hints, fmt_secs, key_hints, spinner


class Proc:
    def __init__(self, label, unit, kind, url='', status='waiting'):
        self.label, self.unit, self.kind, self.url = label, unit, kind, url
        self.status = status   # waiting starting ready exited stopped failed
        self.pid = None
        self.popen = None
        self.log = os.path.join(dev.LOGS, label.replace('#', '-') + '.log')
        self.cmd = self.cwd = None
        self.started = None
        self.code = None
        self.env = None

    def alive(self):
        if self.popen is not None:
            return self.popen.poll() is None
        return bool(self.pid) and dev.alive(self.pid)


class Dashboard:
    def __init__(self, ws, a):
        self.ws = ws
        self.a = a
        self.env = dev.make_env(ws)
        self.units = dev.select(ws, a.units)
        self.um = dev.unit_map(ws)
        self.procs = []
        self.services = []      # [(name, state, health)]
        self.sel = 0
        self.pane = LogPane([])
        self.merged = False
        self.t0 = time.time()
        self.toasts = []
        self.modal = None       # ('quit',) or ('help',)
        self.searching = None
        self.error = None
        self.phase = 'starting'
        self.dirty = True
        self.lock = threading.RLock()
        self.deps = dev.deps_of(self.units)
        self.h = self.w = 0
        self.left_w = 30
        self._attach_or_start()
        threading.Thread(target=self._watch, daemon=True).start()

    # -- starting and attaching

    def _plan(self):
        no_client = self.a.no_client
        runnable = [u for u in self.units if not dev.is_na(u['commands'].get('run'))
                    and not (no_client and u['kind'] == 'client')]
        order = [u for u in runnable if u['kind'] != 'client'] + [u for u in runnable if u['kind'] == 'client']
        out = []
        for u in order:
            count = self.a.clients if (u['kind'] == 'client' and u.get('multi') == 'process') else 1
            for k in range(count):
                label = u['id'] if count == 1 else '%s#%d' % (u['id'], k + 1)
                out.append(Proc(label, u['id'], u['kind'], dev.expand(u.get('url', ''), self.env)))
        return out

    def _attach_or_start(self):
        st = dev.read_state()
        live = [p for p in (st or {}).get('procs', []) if dev.alive(p['pid'])]
        if live:
            self.phase = 'attached'
            for p in st['procs']:
                pr = Proc(p['label'], p['unit'], p.get('kind', 'service'), p.get('url', ''))
                pr.pid, pr.cmd, pr.cwd, pr.log = p['pid'], p.get('cmd'), p.get('cwd'), p['log']
                pr.status = 'ready' if dev.alive(p['pid']) else 'exited'
                pr.started = st.get('started')
                self.procs.append(pr)
            self.toast('attached to the running stack (q stops it, d leaves it running)', 'info')
            self._select(0)
            return
        self.procs = self._plan()
        self._select(0)
        threading.Thread(target=self._start, daemon=True).start()

    def _start(self):
        def say(msg):
            with self.lock:
                self.pane.add_note(msg.replace('dev: ', '%s ' % G.diamond_o), 'muted')
                self.dirty = True

        def on_proc(event, d):
            with self.lock:
                pr = self._find(d['label'])
                if not pr:
                    return
                pr.pid, pr.popen, pr.cmd, pr.cwd = d['pid'], d['proc'], d['cmd'], d['cwd']
                pr.log = d['log']
                pr.env = dict(self.env, CLIENT_INDEX=d['label'].split('#')[-1] if '#' in d['label'] else '0',
                              UNIT=d['unit'])
                if event == 'start':
                    pr.status, pr.started = 'starting', time.time()
                    if self.procs.index(pr) == self.sel:
                        self._select(self.sel)
                else:
                    pr.status = 'ready'
                    self.toast('%s is ready%s' % (pr.label, ('  ' + pr.url) if pr.url else ''), 'ok')
                self.dirty = True

        procs, err = dev.start_stack(self.ws, self.env, self.units, dev.LOGS, detach=True, clients=self.a.clients,
                                     no_client=self.a.no_client, open_browser=self.a.open, echo=False, quiet=True,
                                     say=say, on_proc=on_proc)
        with self.lock:
            if err:
                self.error = err
                self.phase = 'failed'
                for pr in self.procs:
                    if pr.status in ('starting', 'ready'):
                        dev.kill_tree(pr.pid)
                        pr.status = 'stopped'
                    elif pr.status == 'waiting':
                        pr.status = 'stopped'
                bad = next((pr for pr in self.procs if pr.label in err.split(' ')[0]), None)
                if bad:
                    bad.status = 'failed'
                    self._select(self.procs.index(bad))
                self.toast('the stack did not come up: r retries', 'err')
                return
            self.phase = 'up'
            self._save()
            if len(self.procs) > 1 and all(p.status == 'ready' for p in self.procs):
                self.toast('everything is up in %s' % fmt_secs(time.time() - self.t0), 'ok')

    def _save(self):
        state = {'procs': [{'label': p.label, 'unit': p.unit, 'pid': p.pid, 'log': p.log, 'cmd': p.cmd,
                            'cwd': p.cwd, 'kind': p.kind, 'url': p.url} for p in self.procs if p.pid],
                 'compose': bool(self.deps), 'project': self.env['COMPOSE_PROJECT_NAME'], 'started': self.t0}
        dev.write_state(state)

    def _watch(self):
        """Exits, and the containers' states, in the background."""
        last_compose = 0
        while True:
            time.sleep(0.4)
            with self.lock:
                for pr in self.procs:
                    if pr.status in ('starting', 'ready') and pr.popen is not None and pr.popen.poll() is not None:
                        pr.code = pr.popen.poll()
                        pr.status = 'exited'
                        self.toast('%s exited (code %s): r restarts it' % (pr.label, pr.code),
                                   'warn' if pr.code == 0 else 'err')
                        self.dirty = True
            if self.phase == 'attached':
                for pr in list(self.procs):
                    if pr.status == 'ready' and pr.popen is None and not dev.alive(pr.pid):
                        pr.status = 'exited'
                        self.dirty = True
            if self.deps and time.time() - last_compose > 3:
                last_compose = time.time()
                self.services = data.compose_services(self.ws, self.env)
                self.dirty = True

    # -- actions

    def _find(self, label):
        for p in self.procs:
            if p.label == label:
                return p
        return None

    def _select(self, i):
        self.sel = max(0, min(i, len(self.procs) - 1)) if self.procs else 0
        if self.merged:
            self.pane.set_sources([(p.label, p.log) for p in self.procs])
        elif self.procs:
            p = self.procs[self.sel]
            self.pane.set_sources([(p.label, p.log)])

    def toast(self, text, kind='info'):
        self.toasts.append((text, kind, time.time()))
        self.toasts = self.toasts[-4:]
        self.dirty = True

    def _spawn(self, pr):
        u = self.um[pr.unit]
        if not pr.env:
            pr.env = dict(self.env, CLIENT_INDEX=pr.label.split('#')[-1] if '#' in pr.label else '0', UNIT=pr.unit)
        if not pr.cmd:
            pr.cmd = dev.expand(u['commands']['run'], pr.env)
            pr.cwd = dev.unit_dir(u)
        os.makedirs(os.path.dirname(pr.log), exist_ok=True)
        with open(pr.log, 'ab') as f:
            f.write(('\n--- %s %s ---\n' % ('restarted' if pr.started else 'started', time.strftime('%H:%M:%S')))
                    .encode('utf-8'))
            f.flush()
            pr.popen = dev.spawn(pr.cmd, pr.cwd, pr.env, f)
        pr.pid = pr.popen.pid
        pr.status, pr.started, pr.code = 'starting', time.time(), None

        def ready():
            # an extra client (game#2) shares the unit's ready check, which would see the first one's
            # port: it is ready when it stays up
            check = dict(u, ready=None) if '#' in pr.label else u
            ok = dev.wait_ready(check, pr.popen, pr.env, pr.log, 120)
            with self.lock:
                if pr.popen and pr.popen.poll() is None and ok:
                    pr.status = 'ready'
                    self.toast('%s is ready' % pr.label, 'ok')
                self.dirty = True

        threading.Thread(target=ready, daemon=True).start()
        self._save()

    def restart(self, pr):
        if self.phase == 'failed':
            self.error = None
            self.phase = 'starting'
            self.t0 = time.time()
            self.procs = self._plan()
            self._select(0)
            threading.Thread(target=self._start, daemon=True).start()
            self.toast('retrying', 'info')
            return
        if pr.alive():
            dev.kill_tree(pr.pid)
        self._spawn(pr)
        self._select(self.sel)
        self.toast('restarting %s' % pr.label, 'info')

    def toggle(self, pr):
        if pr.alive():
            dev.kill_tree(pr.pid)
            pr.status = 'stopped'
            self.toast('stopped %s' % pr.label, 'warn')
        else:
            self._spawn(pr)
            self.toast('starting %s' % pr.label, 'info')

    def add_client(self):
        clients = [u for u in self.units if u['kind'] == 'client' and u.get('multi') == 'process']
        if not clients:
            web = [p for p in self.procs if p.kind == 'client' and p.url]
            if web:
                data.open_target(web[0].url)
                self.toast('opened another tab: %s' % web[0].url, 'info')
            else:
                self.toast('no client to add', 'warn')
            return
        u = clients[0]
        same = [p for p in self.procs if p.unit == u['id']]
        if len(same) == 1 and '#' not in same[0].label:
            pass
        n = len(same) + 1
        pr = Proc('%s#%d' % (u['id'], n), u['id'], 'client', dev.expand(u.get('url', ''), self.env))
        pr.env = dict(self.env, CLIENT_INDEX=str(n - 1), UNIT=u['id'])
        self.procs.append(pr)
        self._spawn(pr)
        self._select(len(self.procs) - 1)
        self.toast('client %d starting' % n, 'info')

    def stop_all(self):
        for pr in reversed(self.procs):
            if pr.pid and pr.alive():
                dev.kill_tree(pr.pid)
                pr.status = 'stopped'
        try:
            os.remove(dev.STATE)
        except OSError:
            pass

    # -- drawing

    def fps(self):
        busy = any(p.status in ('starting', 'waiting') for p in self.procs) or self.phase == 'starting'
        return 14.0 if busy or self.toasts or self.modal else 5.0

    def draw(self, cv, now):
        with self.lock:
            self.pane.poll()
            w, h = cv.w, cv.h
            lw = self.left_w = max(26, min(36, w // 4))
            # top bar
            x = cv.spans(1, 0, gradient_spans(self.ws.get('name', 'game'), phase=now * 0.08, spread=0.7))
            x = cv.put(x + 1, 0, ' up ', S('panel_bg' if not CAPS.light else '#ffffff', bg='accent', bold=True))
            x = cv.put(x + 2, 0, fmt_secs(now - self.t0), S('accent2'))
            x = cv.put(x + 3, 0, 'PORT_BASE %s' % self.env['PORT_BASE'], MUTED)
            urls = [p.url for p in self.procs if p.url and p.kind == 'client'][:1]
            if urls:
                ux = cv.put(x + 3, 0, urls[0], S('info', underline=True, link=urls[0]))
                cv.hit(x + 3, 0, ux - 1, 0, ('open', urls[0]))
            phase = {'starting': (spinner(now) + ' starting', S('accent2')), 'up': (G.dot + ' up', S('ok')),
                     'attached': (G.dot + ' attached', S('ok')), 'failed': (G.err + ' failed', S('err'))}[self.phase]
            cv.put(w - width(phase[0]) - 2, 0, phase[0], phase[1])
            cv.put(0, 1, G.lines[0] * w, S('line'))
            # left: processes and services
            y = 2
            cv.put(2, y, 'PROCESSES', S('faint', bold=True))
            y += 1
            for i, pr in enumerate(self.procs):
                on = i == self.sel and not self.merged
                y0 = y
                if on:
                    cv.fill(0, y, lw, 1, S(bg='sel_bg'))
                    cv.put(0, y, G.sel, S('accent', bg='sel_bg'))
                icon, ist, label = self._state(pr, now)
                bg = 'sel_bg' if on else None
                cv.put(2, y, icon, S(ist, bg=bg, bold=True))
                cv.put(4, y, pr.label, S('text', bg=bg, bold=on), maxw=13)
                cv.put(18, y, label, S(ist if pr.status != 'ready' else 'muted', bg=bg), maxw=lw - 19)
                y += 1
                if pr.started and pr.status in ('ready', 'starting') and y < h - 3:
                    cv.put(4, y, 'pid %s  %s' % (pr.pid, fmt_secs(now - pr.started)), S('faint', bg=bg), maxw=lw - 5)
                    if on:
                        cv.fill(0, y, lw, 1, S(bg='sel_bg'))
                        cv.put(4, y, 'pid %s  %s' % (pr.pid, fmt_secs(now - pr.started)), S('faint', bg='sel_bg'),
                               maxw=lw - 5)
                    y += 1
                cv.hit(0, y0, lw - 1, y - 1, ('proc', i))
            if self.deps:
                y += 1
                cv.put(2, y, 'CONTAINERS', S('faint', bold=True))
                y += 1
                known = {s[0]: s for s in self.services}
                for d in self.deps:
                    s = known.get(d)
                    if s:
                        good = s[1] == 'running' and s[2] in ('', 'healthy')
                        cv.put(2, y, G.dot if good else G.ring, S('ok' if good else 'warn', bold=True))
                        cv.put(4, y, d, S('text'), maxw=13)
                        cv.put(18, y, s[2] or s[1], S('muted' if good else 'warn'), maxw=lw - 19)
                    else:
                        cv.put(2, y, spinner(now) if self.phase == 'starting' else G.ring, S('faint'))
                        cv.put(4, y, d, S('faint'), maxw=13)
                    y += 1
            if self.ws.get('ports'):
                y += 1
                cv.put(2, y, 'PORTS', S('faint', bold=True))
                y += 1
                for name in list(self.ws['ports'])[:max(0, h - y - 4)]:
                    cv.put(2, y, name.replace('_PORT', '').lower(), MUTED, maxw=14)
                    cv.put(18, y, self.env[name], S('text'))
                    y += 1
            for yy in range(2, h - 2):
                cv.put(lw, yy, G.lines[1], S('line'))
            # right: the log
            rx, rw = lw + 2, w - lw - 3
            if self.merged:
                title = [('all logs', BOLD), ('  %d processes' % len(self.procs), MUTED)]
            elif self.procs:
                pr = self.procs[self.sel]
                title = [(pr.label, BOLD), ('  ' + data.rel(pr.log), FAINT)]
            else:
                title = [('no processes', MUTED)]
            cv.spans(rx, 2, title)
            st = 'following' if self.pane.scroll == 0 else '%d up' % self.pane.scroll
            cv.put(w - len(st) - 2, 2, st, S('ok') if self.pane.scroll == 0 else S('warn'))
            self.h, self.w = h - 6, rw
            if self.error:
                self._error_panel(cv, rx, 3, rw, h - 5)
            else:
                self.pane.draw(cv, rx, 3, rw, h - 5)
            # bottom
            cv.put(0, h - 2, G.lines[0] * w, S('line'))
            if self.searching is not None:
                cv.spans(1, h - 1, [(' / ', S('panel_bg', bg='accent', bold=True)), (' ', None)]
                         + self.searching.spans(w=w - 10))
            else:
                cv.spans(1, h - 1, fit_hints([(G.updown, 'select'), ('r', 'restart'), ('s', 'stop/start'),
                                              ('c', '+client'), ('o', 'open'), ('a', 'all logs'), ('/', 'search'),
                                              ('d', 'detach'), ('q', 'quit'), ('?', 'more')],
                                             w - 2, keep=('q', '?', 'r')))
            self._draw_toasts(cv, now)
            if self.modal:
                self._draw_modal(cv)

    def _state(self, pr, now):
        if pr.status == 'starting':
            return spinner(now), 'accent2', 'starting'
        if pr.status == 'ready':
            return G.dot, 'ok', 'running'
        if pr.status == 'exited':
            return (G.ring, 'warn', 'closed') if pr.code in (0, None) else (G.err, 'err', 'exit %s' % pr.code)
        if pr.status == 'failed':
            return G.err, 'err', 'failed'
        if pr.status == 'stopped':
            return G.ring, 'faint', 'stopped'
        return G.ring, 'faint', 'waiting'

    def _error_panel(self, cv, x, y, w, h):
        cv.box(x, y, w, min(h, 4 + len(self.error.splitlines()[:h - 6])), S('err'), 'did not come up', S('err', bold=True))
        for i, l in enumerate(self.error.splitlines()[:h - 6]):
            cv.put(x + 2, y + 1 + i, l, S('text') if i else S('err', bold=True), maxw=w - 4)
        cv.spans(x + 2, y + 2 + len(self.error.splitlines()[:h - 6]), key_hints([('r', 'retry'), ('q', 'quit')]))

    def _draw_toasts(self, cv, now):
        self.toasts = [t for t in self.toasts if now - t[2] < 4.0]
        y = 3
        for text, kind, t0 in self.toasts:
            age = now - t0
            tw = min(width(text) + 6, cv.w - self.left_w - 6)
            slide = int(max(0.0, 1.0 - age / 0.18) * (tw + 2)) if CAPS.motion else 0
            x = cv.w - tw - 2 + slide
            icon = {'ok': G.ok, 'err': G.err, 'warn': G.warn}.get(kind, G.diamond)
            cv.fill(x, y, tw, 1, S(bg='chip_bg'))
            cv.put(x + 1, y, icon, S(kind if kind != 'info' else 'accent2', bg='chip_bg', bold=True))
            cv.put(x + 3, y, text, S('text', bg='chip_bg'), maxw=tw - 4)
            cv.hit(x, y, x + tw - 1, y, ('toast', t0))
            y += 2

    def _draw_modal(self, cv):
        if self.modal[0] == 'quit':
            lines = [('Stop everything?', BOLD), ('the processes stop; containers keep running', MUTED),
                     ('(d leaves everything running instead)', FAINT)]
            hints = [(G.enter, 'stop'), ('d', 'detach'), ('esc', 'stay')]
        else:
            lines = [('Keys', BOLD), ('%s / k j     select a process' % G.updown, S('text')),
                     ('PgUp PgDn    scroll the log (mouse wheel too)', S('text')),
                     ('End / f      follow the end', S('text')),
                     ('e  E         previous / next error', S('text')),
                     ('/  n  N      search, next / previous match', S('text')),
                     ('w            wrap long lines', S('text')),
                     ('r  s         restart / stop-start the selected', S('text')),
                     ('c            another game client', S('text')),
                     ('o            open its URL (or its log file)', S('text')),
                     ('a            all logs merged', S('text')),
                     ('d            detach: leave it running, back to the shell', S('text')),
                     ('q            stop everything (ctrl+c: at once)', S('text'))]
            hints = [('esc', 'close')]
        bw = max(width(t) for t, _ in lines) + 6
        bh = len(lines) + 4
        x, y = (cv.w - bw) // 2, (cv.h - bh) // 2
        cv.hit(0, 0, cv.w - 1, cv.h - 1, ('outside',))   # a click beside the box closes it
        cv.hit(x, y, x + bw - 1, y + bh - 1, ('inside',))
        cv.fill(x, y, bw, bh, S(bg='panel_bg'))
        cv.box(x, y, bw, bh, S('accent'))
        for i, (t, st) in enumerate(lines):
            cv.put(x + 3, y + 1 + i, t, st.but(bg='panel_bg'))
        cv.spans(x + 3, y + bh - 2, key_hints(hints))

    # -- input

    def on_click(self, payload, ev):
        with self.lock:
            kind = payload[0]
            if self.modal:
                if kind == 'outside' and ev.kind == 'down':
                    self.modal = None
                return None
            if ev.kind == 'down':
                if kind == 'proc':
                    self.merged = False
                    self._select(payload[1])
                elif kind == 'open':
                    data.open_target(payload[1])
                    self.toast('opened %s' % payload[1], 'info')
                elif kind == 'toast':
                    self.toasts = [t for t in self.toasts if t[2] != payload[1]]
            self.pane.click(payload, ev)
            return None

    def on_event(self, ev):
        with self.lock:
            if self.modal:
                if isinstance(ev, term.Key):
                    if self.modal[0] == 'quit' and (ev.name == 'enter' or ev.is_('y', 'q')):
                        self.stop_all()
                        return 'quit'
                    if self.modal[0] == 'quit' and ev.is_('d'):
                        return 'detach'
                    if ev.name == 'escape' or ev.is_('n', '?') or ev.name == 'enter':
                        self.modal = None
                return None
            if self.searching is not None:
                if isinstance(ev, term.Key) and ev.name == 'enter':
                    self.pane.find(self.searching.value, self.h, self.w)
                    self.searching = None
                    if self.pane.status:
                        self.toast(self.pane.status, 'warn' if self.pane.status == 'no match' else 'info')
                elif isinstance(ev, term.Key) and ev.name == 'escape':
                    self.searching = None
                else:
                    self.searching.handle(ev)
                return None
            if isinstance(ev, term.Mouse):
                self.pane.key(ev, self.h, self.w)   # (the wheel scrolls the log)
                return None
            if not isinstance(ev, term.Key):
                return None
            pr = self.procs[self.sel] if self.procs else None
            if ev.is_('ctrl+c'):
                self.stop_all()
                return 'quit'
            if ev.is_('q'):
                self.modal = ('quit',)
            elif ev.is_('d'):
                return 'detach'
            elif ev.is_('?'):
                self.modal = ('help',)
            elif ev.name == 'up' or ev.is_('k'):
                self.merged = False
                self._select(self.sel - 1)
            elif ev.name == 'down' or ev.is_('j') or ev.name == 'tab':
                self.merged = False
                self._select(self.sel + 1)
            elif ev.is_('a'):
                self.merged = not self.merged
                self._select(self.sel)
            elif ev.is_('r') and (pr or self.phase == 'failed'):
                self.restart(pr)
            elif ev.is_('s') and pr:
                self.toggle(pr)
            elif ev.is_('c'):
                self.add_client()
            elif ev.is_('o') and pr:
                target = pr.url or pr.log
                data.open_target(target)
                self.toast('opened %s' % target, 'info')
            elif ev.is_('/'):
                self.searching = TextInput(self.pane.search or '', 'search the log')
            elif ev.name == 'escape' and self.pane.search:
                self.pane.search = None
            else:
                self.pane.key(ev, self.h, self.w)
            return None


def run(ws, a):
    view = Dashboard(ws, a)
    try:
        res = run_fullscreen(view)
    except KeyboardInterrupt:
        view.stop_all()
        res = 'quit'
    from .canvas import println
    from .flows import RAIL
    name = ws.get('name', 'game')
    if res == 'detach':
        alive = [p for p in view.procs if p.pid and p.alive()]
        view._save()
        println([(G.diamond_o + '  ', S('ok')), (name, BOLD), ('  still running in the background: ', MUTED),
                 (', '.join(p.label for p in alive) or 'nothing', S('text'))])
        println([(G.bottom + '  ', RAIL)] + key_hints([('./dev', 'reattach'), ('./dev logs', 'logs'),
                                                       ('./dev down', 'stop')]))
        return 0
    msg = [(G.diamond_o + '  ', S('ok')), (name, BOLD), ('  stopped after %s' % fmt_secs(time.time() - view.t0), MUTED)]
    println(msg)
    if view.deps:
        println([(G.bottom + '  ', RAIL), ('the containers keep running for fast restarts; ', FAINT),
                 ('./dev down', S('accent2')), (' stops them', FAINT)])
    return 1 if view.phase == 'failed' else 0

"""The inline views: each draws a live, animated region under the scrollback while it works and
leaves a clean transcript behind. gate, setup, doctor, run, status, down, env, assets, help."""
import argparse
import os
import re
import shlex
import subprocess
import sys
import threading
import time

import dev

from . import data, prompts, term
from .canvas import Live, println
from .style import (ACCENT, BOLD, CAPS, FAINT, G, MUTED, S, gradient_spans, link, strip_ansi, width)
from .widgets import bar, delta, fmt_secs, key_hints, plural, spinner

RAIL = S('line')
TAIL_LINES = 4


def rail(spans=(), mark=None):
    return [((mark or G.bar) + '  ', RAIL)] + list(spans)


def header(ws, what, detail=''):
    """The first line of every inline view:  ┌  Lumen Deep  gate  · detail"""
    name = ws.get('name', 'game')
    out = [(G.top + '  ', RAIL)] + gradient_spans(name, phase=0.0, spread=0.6) + [('  ' + what, BOLD)]
    if detail:
        out.append(('  ' + G.arrow + ' ' + detail, MUTED))
    println(out)
    println(rail())


def color_line(line):
    """A log line, coloured by what it says."""
    low = line.lower()
    if dev.ERROR_RE.search(line) or re.search(r'\b(error|failed|fail|exception|traceback)\b', low):
        return S('err')
    if re.search(r'\b(warn|warning|deprecated)\b', low):
        return S('warn')
    if re.search(r'\b(pass|passed|ok|success|ready|done)\b', low):
        return S('ok')
    return FAINT


def tail_lines(path, n, w):
    if not path:
        return []
    text = dev.tail(path, n + 8)
    lines = [strip_ansi(l.split('\r')[-1]).rstrip() for l in text.splitlines()]
    lines = [l for l in lines if l.strip()][-n:]
    return [l.expandtabs(4)[:w] for l in lines]


def fail_block(log, errs=None, n=12):
    """The end of a failed step's log, framed, with the error lines first."""
    w = term.size()[0] - 10
    out = []
    shown = set()
    for e in (errs or [])[:5]:
        out.append(rail([('   ' + G.bar + ' ', S('err')), (strip_ansi(e)[:w], S('err'))]))
        shown.add(e)
    for l in tail_lines(log, n, w):
        if l not in shown:
            out.append(rail([('   ' + G.bar + ' ', S('err')), (l, color_line(l) if color_line(l) is not FAINT
                                                                 else S('muted'))]))
    if log:
        out.append(rail([('   log ', FAINT), link(log, data.file_url(log))]))
    return out


class Long:
    """Taskbar progress, the window title and a notification for runs long enough to tab away from."""

    def __init__(self, what):
        self.what, self.t0 = what, time.time()
        term.title('%s %s' % (G.spinner[0], what))

    def progress(self, frac, failed=False):
        term.progress(2 if failed else 1, frac * 100)

    def end(self, ok, message):
        term.progress(0)
        term.title('%s %s' % (G.ok if ok else G.err, self.what))
        if time.time() - self.t0 > 20:
            data.notify(self.what + (' passed' if ok else ' failed'), message)
            term.bell()


# ---------------------------------------------------------------------------- gate

class GateView(dev.GateReport):
    """The gate, live: every planned step, a spinner and the tail of the running one, an overall
    bar with an ETA from the last runs, times compared with the last run, failures framed."""

    def __init__(self, ws):
        self.ws = ws
        self.live = Live()
        self.hist = dev.read_history()['durations']
        self.steps = []
        self.state = {}
        self.secs = {}
        self.cur = None
        self.cur_log = None
        self.cur_t0 = 0
        self.t0 = time.time()
        self.fail = 0
        self.stop = threading.Event()
        self.long = Long('gate')
        self.notes = []

    # -- dev.GateReport

    def begin(self, plan, logdir):
        self.steps = list(plan)
        self.logdir = logdir
        for n in plan:
            self.state[n] = 'pending'
        est = sum(self.est(n) for n in plan)
        println(rail([(plural(len(plan), 'step'), BOLD), ('  ~%s' % fmt_secs(est) if self.hist else '', MUTED),
                      ('   logs ', FAINT), link(logdir, data.file_url(logdir))]))
        println(rail())
        threading.Thread(target=self._tick, daemon=True).start()

    def skip(self, name, why):
        self.live.commit([rail([(G.skip + ' ', FAINT), (name.ljust(24), FAINT), (why, FAINT)])])

    def start(self, name, log):
        with self.live.lock:
            self.cur, self.cur_log, self.cur_t0 = name, log, time.time()
            self.state[name] = 'running'

    def done(self, name, ok, secs, code, log, errs):
        with self.live.lock:
            self.state[name] = 'ok' if ok else 'fail'
            self.secs[name] = secs
            self.cur = None
            line = rail([((G.ok if ok else G.err) + ' ', S('ok') if ok else S('err')),
                         (name.ljust(24), S('text', bold=not ok)),
                         (fmt_secs(secs).rjust(6), MUTED)] + delta(secs, self.hist.get(name))
                        + ([('   exit %d' % code, S('err'))] if code else [])
                        + ([('   %s in the log' % plural(len(errs), 'error'), S('err'))] if errs else []))
            out = [line]
            if not ok:
                self.fail += 1
                out += fail_block(log, errs)
            self.live.commit(out)

    def note(self, text):
        self.live.commit([rail([(G.diamond_o + ' ', S('info')), (text, MUTED)])])

    def stack_failed(self, err):
        with self.live.lock:
            self.state['stack:start'] = 'fail'
            self.cur = None
            self.fail += 1
            lines = [rail([(G.err + ' ', S('err')), ('stack:start'.ljust(24), S('text', bold=True)),
                           ('the private stack did not come up', S('err'))])]
            for l in err.splitlines()[:14]:
                lines.append(rail([('   ' + G.bar + ' ', S('err')), (l[:term.size()[0] - 10], S('muted'))]))
            self.live.commit(lines)

    def service_logs(self, bad):
        with self.live.lock:
            if self.state.get('stack:start') == 'running':
                self.state['stack:start'] = 'ok'
                self.live.commit([rail([(G.ok + ' ', S('ok')), ('stack:start'.ljust(24), S('text')),
                                        (fmt_secs(time.time() - self.cur_t0).rjust(6), MUTED)])])
            self.state['stack:service-logs'] = 'fail' if bad else 'ok'
            out = [rail([((G.err if bad else G.ok) + ' ', S('err') if bad else S('ok')),
                         ('stack:service-logs'.ljust(24), S('text')),
                         ('errors in the service logs' if bad else 'clean', S('err') if bad else MUTED)])]
            for l in bad[:5]:
                out.append(rail([('   ' + G.bar + ' ', S('err')), (l[:term.size()[0] - 10], S('err'))]))
            if bad:
                self.fail += 1
            self.live.commit(out)

    def end(self, results, fail, logdir):
        self.stop.set()
        total = time.time() - self.t0
        ok = fail == 0
        n = len(results)
        if ok:
            self._celebrate('Gate passed', '%s  %s' % (plural(n, 'step'), fmt_secs(total)))
        else:
            self.live.done([rail(), [(G.bottom + '  ', RAIL), (G.err + ' ', S('err')),
                                     ('%d of %d failed' % (fail, n), S('err', bold=True)),
                                     ('  ' + fmt_secs(total), MUTED)]])
        self.long.end(ok, '%s, %s' % (plural(n, 'step'), fmt_secs(total)) if ok else '%d of %d failed' % (fail, n))

    # -- drawing

    def est(self, name):
        return self.hist.get(name, 3.0)

    def _celebrate(self, title, detail):
        """The pass line: a light sweep across it, then it settles."""
        if CAPS.motion:
            for k in range(14):
                ph = k / 14.0
                self.live.update([rail(), [(G.bottom + '  ', RAIL), (G.ok + ' ', S('ok'))]
                                  + gradient_spans(title, phase=ph, spread=0.8) + [('  ' + detail, MUTED)]])
                time.sleep(0.035)
        self.live.done([rail(), [(G.bottom + '  ', RAIL), (G.ok + ' ', S('ok')), (title, S('ok', bold=True)),
                                 ('  ' + detail, MUTED)]])

    def _tick(self):
        while not self.stop.is_set():
            try:
                self.draw()
            except Exception:
                pass
            self.stop.wait(0.08)

    def draw(self):
        with self.live.lock:
            if self.stop.is_set():
                return
            now = time.time()
            w = term.size()[0]
            lines = []
            if self.cur:
                el = now - self.cur_t0
                est = self.hist.get(self.cur)
                lines.append([(G.diamond + '  ', ACCENT), (spinner(now) + ' ', S('accent2')),
                              (self.cur.ljust(24), S('text', bold=True)), (fmt_secs(el).rjust(6), S('accent2'))]
                             + ([(' / ~%s' % fmt_secs(est), FAINT)] if est else []))
                for l in tail_lines(self.cur_log, TAIL_LINES, w - 12):
                    lines.append(rail([('   ' + G.bar + ' ', FAINT), (l, color_line(l))]))
            pending = [n for n in self.steps if self.state.get(n) == 'pending']
            for n in pending[:6]:
                lines.append(rail([(G.ring + ' ', FAINT), (n, FAINT)]))
            if len(pending) > 6:
                lines.append(rail([('  +%d more' % (len(pending) - 6), FAINT)]))
            done = sum(1 for n in self.steps if self.state.get(n) in ('ok', 'fail'))
            total = len(self.steps) or 1
            cur_frac = 0.0
            if self.cur:
                e = self.est(self.cur)
                cur_frac = min(0.95, (now - self.cur_t0) / max(0.5, e))
            frac = (done + cur_frac) / total
            left = sum(self.est(n) for n in pending) + (max(0.0, self.est(self.cur) - (now - self.cur_t0))
                                                        if self.cur else 0)
            bw = max(10, min(36, w - 40))
            lines.append(rail())
            lines.append([(G.bottom + '  ', RAIL)] + bar(bw, frac, now) + [
                ('  %d/%d' % (done, total), BOLD), ('  ' + fmt_secs(now - self.t0), MUTED),
                ('  ~%s left' % fmt_secs(left) if self.hist and left > 0.5 else '', FAINT),
                ('  %s %d failed' % (G.err, self.fail) if self.fail else '', S('err'))])
            self.long.progress(frac, self.fail > 0)
            self.live.update(lines)


def gate_args(**kw):
    a = argparse.Namespace(units=[], fast=False, no_stack=False, ci=False, steps=None)
    for k, v in kw.items():
        setattr(a, k, v)
    return a


def gate(ws, a, interactive=True):
    """Run the gate live; afterwards (in a person's terminal) offer to rerun what failed."""
    detail = ' '.join(x for x in (('fast' if a.fast else ''), ('only ' + a.steps if a.steps else ''),
                                  (' '.join(a.units) if a.units else '')) if x)
    header(ws, 'gate', detail)
    view = GateView(ws)
    try:
        fail = dev.run_gate(a, view)
    except KeyboardInterrupt:
        view.stop.set()
        view.live.done([rail(), [(G.bottom + '  ', RAIL), (G.err + ' interrupted', S('err', bold=True))]])
        term.progress(0)
        return 130
    if not interactive or not fail:
        return fail
    failed = [n for n in view.steps if view.state.get(n) == 'fail']
    while True:
        choice = prompts.select('What now?', [
            prompts.Option('Rerun the failed steps', 'rerun', ', '.join(failed)),
            prompts.Option('Read a failed log', 'log', 'full screen, searchable'),
            prompts.Option('Done', 'done')], filter_=False)
        if choice == 'rerun':
            only = ','.join(n for n in failed if not n.startswith('stack:'))
            stack = any(n.startswith('stack:') or n.endswith(':stack') for n in failed)
            b = argparse.Namespace(**vars(a))
            b.steps = only + (',stack:start' if stack else '') if only or stack else None
            return gate(ws, b, interactive)
        if choice == 'log':
            logs = [(n, os.path.join(view.logdir, n.replace(':', '-') + '.log')) for n in failed]
            logs = [(n, p) for n, p in logs if os.path.isfile(p)]
            pick = prompts.select('Which log?', [prompts.Option(n, p) for n, p in logs], filter_=False) if logs else None
            if pick:
                from . import logview
                logview.view_files([(os.path.basename(pick), pick)], title='gate log')
            continue
        return fail


def watch(ws, a):
    """Gate in watch mode: rerun whenever a tracked file changes (polling, so it works everywhere)."""
    while True:
        gate(ws, a, interactive=False)
        snap = _snapshot()
        live = Live()
        term.write(term.CURSOR_HIDE)
        try:
            with term.Input(mouse=True) as inp:
                while True:
                    live.update([[(G.diamond + '  ', ACCENT), (spinner(fps=6) + ' ', S('accent2')),
                                  ('watching %d files' % len(snap), MUTED), ('   ', None)]
                                 + key_hints([(G.enter, 'run now'), ('q', 'quit')])])
                    evs = prompts._events(inp, live, timeout=0.5)   # (its chips are clickable)
                    if any(isinstance(e, term.Key) and (e.is_('q', 'ctrl+c') or e.name == 'escape') for e in evs):
                        live.done([[(G.bottom + '  ', RAIL), ('watch stopped', MUTED)]])
                        return 0
                    if any(isinstance(e, term.Key) and e.name == 'enter' for e in evs):
                        break
                    new = _snapshot()
                    if new != snap:
                        changed = [p for p in new if new.get(p) != snap.get(p)][:3]
                        live.done([[(G.diamond_o + '  ', S('info')), ('changed: ' + ', '.join(changed), MUTED)]])
                        break
        finally:
            term.write(term.CURSOR_SHOW)
        println()


def _snapshot():
    code, out = data.run(['git', 'ls-files', '-co', '--exclude-standard'], timeout=10)
    snap = {}
    for p in out.splitlines():
        if p.startswith('out/') or '/out/' in p:
            continue
        try:
            snap[p] = os.path.getmtime(os.path.join(dev.ROOT, p))
        except OSError:
            pass
    return snap


# ---------------------------------------------------------------------------- setup

def run_steps(ws, title, steps, env):
    """Run [{name, cmd, cwd, label}] one after another, live (spinner, tail, bar). Returns the failed
    step's name or None."""
    live = Live()
    long = Long(title)
    logdir = os.path.join(dev.OUT, 'logs')
    os.makedirs(logdir, exist_ok=True)
    hist = dev.read_history()['durations']
    t_all = time.time()
    for i, st in enumerate(steps):
        log = os.path.join(logdir, '%s-%s.log' % (title.replace(' ', '-'), re.sub(r'[^\w.-]', '-', st['name'])))
        t0 = time.time()
        with open(log, 'wb') as f:
            p = dev.spawn(st['cmd'], st['cwd'], env, f)
            try:
                while p.poll() is None:
                    now = time.time()
                    w = term.size()[0]
                    est = hist.get('%s:%s' % (title, st['name']))
                    lines = [[(G.diamond + '  ', ACCENT), (spinner(now) + ' ', S('accent2')),
                              (st['name'].ljust(20), S('text', bold=True)), (fmt_secs(now - t0).rjust(6), S('accent2')),
                              (' / ~%s' % fmt_secs(est) if est else '', FAINT)],
                             rail([('   ' + st['cmd'][:w - 12], FAINT)])]
                    for l in tail_lines(log, TAIL_LINES, w - 12):
                        lines.append(rail([('   ' + G.bar + ' ', FAINT), (l, color_line(l))]))
                    frac = (i + min(0.95, (now - t0) / max(1.0, est or 20.0))) / len(steps)
                    lines += [rail(), [(G.bottom + '  ', RAIL)] + bar(max(10, min(36, w - 40)), frac, now)
                              + [('  %d/%d' % (i, len(steps)), BOLD), ('  ' + fmt_secs(now - t_all), MUTED)]]
                    long.progress(frac)
                    live.update(lines)
                    time.sleep(0.08)
            except KeyboardInterrupt:
                dev.kill_tree(p.pid)
                live.done([rail([(G.err + ' ', S('err')), (st['name'] + ' interrupted', S('err'))])])
                term.progress(0)
                raise
        code = p.wait()
        secs = time.time() - t0
        ok = code == 0
        line = rail([((G.ok if ok else G.err) + ' ', S('ok') if ok else S('err')), (st['name'].ljust(20), S('text')),
                     (fmt_secs(secs).rjust(6), MUTED)] + delta(secs, hist.get('%s:%s' % (title, st['name'])))
                    + ([('   exit %d' % code, S('err'))] if not ok else []))
        if ok:
            h = dev.read_history()
            h['durations']['%s:%s' % (title, st['name'])] = round(secs, 1)
            dev.write_history(h)
            live.commit([line])
        else:
            live.done([line] + fail_block(log))
            long.end(False, '%s failed' % st['name'])
            return st['name']
    long.end(True, 'done in %s' % fmt_secs(time.time() - t_all))
    live.done([])
    return None


def setup(ws, a, interactive=True):
    header(ws, 'setup', ' '.join(a.units) if a.units else 'everything')
    env = dev.make_env(ws)
    dev.sync_env_files(say=lambda m: println(rail([(G.diamond_o + ' ', S('info')), (m.replace('dev: ', ''), MUTED)])))
    plan = dev.setup_plan(ws, env, a.units, a.ci)
    if not plan:
        println(rail([('nothing to install', MUTED)]))
    t0 = time.time()
    while True:
        failed = run_steps(ws, 'setup', plan, env)
        if not failed:
            println([(G.bottom + '  ', RAIL), (G.ok + ' ', S('ok')), ('Set up', S('ok', bold=True)),
                     ('  ' + fmt_secs(time.time() - t0), MUTED), ('   next: ', FAINT), ('./dev up', S('accent2')),
                     (' or ', FAINT), ('./dev gate', S('accent2'))])
            return 0
        if not interactive:
            return 1
        choice = prompts.select('Setup of %s failed' % failed, [
            prompts.Option('Retry it', 'retry'), prompts.Option('Skip it and go on', 'skip'),
            prompts.Option('Stop', 'stop')], filter_=False)
        if choice == 'retry':
            plan = plan[[s['name'] for s in plan].index(failed):]
        elif choice == 'skip':
            plan = plan[[s['name'] for s in plan].index(failed) + 1:]
        else:
            return 1


# ---------------------------------------------------------------------------- doctor

def doctor(ws, a, interactive=True):
    header(ws, 'doctor', 'is everything this project needs installed?')
    env = dev.make_env(ws)
    live = Live()
    rows = []
    box = {'cur': 'python', 'done': False}

    def work():
        try:
            for r in dev.doctor_rows(ws, env):
                rows.append(r)
                box['cur'] = '...'
        finally:
            box['done'] = True

    th = threading.Thread(target=work, daemon=True)
    th.start()
    shown = 0
    bad = 0
    namew = 18
    while True:
        while shown < len(rows):
            name, have, status, hint, ok = rows[shown]
            line = rail([((G.ok if ok else G.err) + ' ', S('ok') if ok else S('err')), (name.ljust(namew), S('text')),
                         (have.ljust(44), MUTED if ok else S('text')), ('' if ok else status, S('err'))])
            out = [line]
            if not ok:
                bad += 1
                if status.upper().startswith('IN USE') and have.isdigit():
                    owner = data.port_owner(have)
                    if owner:
                        out.append(rail([('   held by ' + owner, S('warn'))]))
                if hint:
                    out.append(rail([('   ' + G.arrow + ' ' + hint, S('warn'))]))
            live.commit(out)
            shown += 1
        if box['done'] and shown >= len(rows):
            break
        live.update([[(G.diamond + '  ', ACCENT), (spinner() + ' ', S('accent2')), ('checking', MUTED)]])
        time.sleep(0.06)
    if not bad:
        live.done([rail(), [(G.bottom + '  ', RAIL), (G.ok + ' ', S('ok')), ('All good', S('ok', bold=True)),
                            ('  %s checked' % plural(len(rows), 'thing'), MUTED)]])
        return 0
    live.done([rail(), [(G.bottom + '  ', RAIL), (G.err + ' ', S('err')),
                        (plural(bad, 'problem'), S('err', bold=True))]])
    if interactive and any('setup' in (r[3] or '') for r in rows if not r[4]):
        if prompts.confirm('Run ./dev setup now?'):
            return setup(ws, argparse.Namespace(units=[], ci=False))
    return 1


# ---------------------------------------------------------------------------- run a unit command

def run_cmd(ws, unit_id, command, sid=None, extra=(), interactive=True, at=None, autopilot=False):
    """A unit command with a live footer, coloured output and, for captures, the frames it wrote."""
    um = dev.unit_map(ws)
    u = um.get(unit_id)
    if not u:
        println([(G.err + ' unknown unit ' + unit_id, S('err'))])
        return 2
    cmd = u['commands'].get(command)
    if dev.is_na(cmd):
        println([(G.err + ' %s has no %s command' % (unit_id, command), S('err'))])
        return 2
    if sid:
        try:
            dev.section_id(sid)
        except argparse.ArgumentTypeError as error:
            println([(G.err + ' ' + str(error), S('err'))])
            return 2
        cmd = data.with_section(cmd, sid, ws.get('engine', ''))
    elif '<id>' in cmd:
        secs = data.sections(ws)
        if not secs:
            println([(G.err + ' this command needs a section id (--id) and no section registry was found', S('err'))])
            return 2
        sid = prompts.select('Which section?', [prompts.Option(s['id'], s['id'], (s.get('title') or '') + (
            '  ' + G.arrow + ' ' + s['part'] if s.get('part') else '')) for s in secs])
        if not sid:
            return 130
        cmd = cmd.replace('<id>', sid)
    if extra:
        cmd += ' ' + shlex.join(extra)
    title = '%s %s %s' % (unit_id, G.arrow, command)
    return dev.run_with_capture(u, command, cmd, sid, at, autopilot,
                                lambda line: run_line(ws, u, title, sid, line))


def run_line(ws, u, title, sid, cmd):
    """Run a command line in a unit's folder, live, then show any frames it captured."""
    env = dev.make_env(ws)
    cmd = dev.expand(cmd, env)
    header(ws, title, sid or '')
    println(rail([(cmd, FAINT)]))
    println(rail())
    live = Live()
    long = Long(title)
    t0 = time.time()
    p = dev.spawn(cmd, dev.unit_dir(u), env, subprocess.PIPE)
    lines = []
    lock = threading.Lock()

    def pump():
        for raw in iter(p.stdout.readline, b''):
            line = strip_ansi(raw.decode('utf-8', 'replace').rstrip('\r\n').split('\r')[-1]).expandtabs(4)
            with lock:
                lines.append(line)

    th = threading.Thread(target=pump, daemon=True)
    th.start()
    try:
        while True:
            with lock:
                batch, lines[:] = lines[:], []
            if batch:
                live.commit([rail([(l, color_line(l) if color_line(l) is not FAINT else S('text'))]) for l in batch])
            if p.poll() is not None and not th.is_alive():
                break
            live.update([[(G.diamond + '  ', ACCENT), (spinner() + ' ', S('accent2')), ('running', MUTED),
                          ('  ' + fmt_secs(time.time() - t0), S('accent2')), ('   ctrl+c stops it', FAINT)]])
            time.sleep(0.05)
    except KeyboardInterrupt:
        dev.kill_tree(p.pid)
        live.done([rail(), [(G.bottom + '  ', RAIL), (G.err + ' stopped', S('err', bold=True))]])
        term.progress(0)
        return 130
    th.join(1)
    with lock:
        if lines:
            live.commit([rail([(l, color_line(l) if color_line(l) is not FAINT else S('text'))]) for l in lines])
    code = p.wait()
    secs = time.time() - t0
    ok = code == 0
    live.done([rail(), [(G.bottom + '  ', RAIL), ((G.ok if ok else G.err) + ' ', S('ok') if ok else S('err')),
                        ('done' if ok else 'exit %d' % code, S('ok' if ok else 'err', bold=True)),
                        ('  ' + fmt_secs(secs), MUTED)]])
    long.end(ok, '%s %s' % (title, 'done' if ok else 'failed'))
    shots = data.captures(ws, limit=4, since=t0 - 1)
    if shots:
        show_images(shots[:2])
        if len(shots) > 2:
            println([('   +%d more in %s' % (len(shots) - 2, os.path.dirname(shots[0])), FAINT)])
    return code


def show_images(paths, cols=None):
    """Captured frames, in the terminal: the real image (kitty / iTerm2) or colour half blocks."""
    w, h = term.size()
    cols = cols or max(24, min(72, w - 8))
    rows = max(6, min(18, h // 2))
    for p in paths:
        println([('   ', None), (G.play + ' ', S('accent2')),
                 link(data.rel(p), data.file_url(p))])
        esc = data.inline_image(p, cols)
        if esc:
            term.write('   ' + esc + '\n')
            term.flush()
            continue
        live = Live()
        res = {}
        th = threading.Thread(target=lambda: res.setdefault('g', data.thumbnail(p, cols, rows)), daemon=True)
        th.start()
        while th.is_alive():
            live.update([[('   ' + spinner() + ' ', S('accent2')), ('rendering a preview', FAINT)]])
            th.join(0.08)
        live.done([])
        grid = res.get('g')
        if grid:
            for spans in data.thumb_spans(grid):
                println([('   ', None)] + spans)
        println()


# ---------------------------------------------------------------------------- up -d, play

def up_detached(ws, a):
    """`./dev up -d`, live: each process with a spinner until it is ready, then the URLs."""
    env = dev.make_env(ws)
    st = dev.read_state()
    if st and any(dev.alive(p['pid']) for p in st.get('procs', [])):
        header(ws, 'up', 'already running')
        println(rail([(G.dot + ' ', S('ok')), ('already up: ', MUTED),
                      (', '.join(p['label'] for p in st['procs'] if dev.alive(p['pid'])), S('text'))]))
        println([(G.bottom + '  ', RAIL)] + key_hints([('./dev', 'dashboard'), ('./dev down', 'stop')]))
        return 0
    header(ws, 'up', 'in the background')
    units = dev.select(ws, a.units)
    live = Live()
    box = {'cur': 'starting', 'done': None}
    t0 = time.time()

    def say(msg):
        msg = msg.replace('dev: ', '')
        if msg.startswith('ready'):
            live.commit([rail([(G.ok + ' ', S('ok')), (msg[6:].strip(), S('text'))])])
        box['cur'] = msg

    def work():
        box['done'] = dev.start_stack(ws, env, units, dev.LOGS, detach=True, clients=a.clients, no_client=a.no_client,
                                      open_browser=a.open, echo=False, quiet=True, say=say)

    th = threading.Thread(target=work, daemon=True)
    th.start()
    try:
        while th.is_alive():
            live.update([[(G.diamond + '  ', ACCENT), (spinner() + ' ', S('accent2')), (box['cur'][:90], MUTED),
                          ('  ' + fmt_secs(time.time() - t0), FAINT)]])
            th.join(0.08)
    except KeyboardInterrupt:
        live.done([rail([(G.err + ' interrupted', S('err'))])])
        return 130
    procs, err = box['done']
    state = {'procs': [{k: v for k, v in p.items() if k in dev.STATE_KEYS} for p in procs],
             'compose': bool(dev.deps_of(units)), 'project': env['COMPOSE_PROJECT_NAME'], 'started': time.time()}
    dev.write_state(state)
    if err:
        live.done([rail([(G.err + ' ', S('err')), (err.splitlines()[0], S('err', bold=True))])]
                  + [rail([('   ' + G.bar + ' ' + l, S('muted'))]) for l in err.splitlines()[1:14]])
        dev.stop_procs(procs)
        try:
            os.remove(dev.STATE)
        except OSError:
            pass
        return 1
    urls = [p['url'] for p in procs if p.get('url')]
    live.done([rail()] + [rail([(G.play + ' ', S('accent2')), link(u, u)]) for u in urls]
              + [[(G.bottom + '  ', RAIL), (G.ok + ' ', S('ok')), ('Up in the background', S('ok', bold=True)),
                  ('  ' + fmt_secs(time.time() - t0) + '   ', MUTED)]
                 + key_hints([('./dev logs', 'logs'), ('./dev down', 'stop')])])
    return 0


def play(ws, unit_id, sid):
    """Start the game at a section: a web game opens its URL with ?warp=, an engine runs with it."""
    u = dev.unit_map(ws).get(unit_id)
    if not u:
        return 2
    env = dev.make_env(ws)
    if u.get('url') and u.get('multi') == 'url':
        st = dev.read_state() or {}
        if not any(p['unit'] == unit_id and dev.alive(p['pid']) for p in st.get('procs', [])):
            code = up_detached(ws, argparse.Namespace(units=[unit_id], clients=1, no_client=False, open=False))
            if code:
                return code
        url = data.section_url(dev.expand(u['url'], env), sid)
        data.open_target(url)
        println([(G.play + '  ', S('accent2')), ('opened ', MUTED), link(url, url)])
        return 0
    cmd = data.with_section(u['commands']['run'], sid, ws.get('engine', ''))
    return run_line(ws, u, 'play', sid, cmd)


# ---------------------------------------------------------------------------- status, down, env

def status(ws, a=None):
    env = dev.make_env(ws)
    header(ws, 'status')
    st = dev.read_state() or {}
    procs = st.get('procs', [])
    if not procs:
        println(rail([(G.ring + ' ', FAINT), ('nothing started by ./dev up', MUTED)]))
    for p in procs:
        up = dev.alive(p['pid'])
        println(rail([((G.dot if up else G.err) + ' ', S('ok') if up else S('err')), (p['label'].ljust(14), BOLD),
                      (('running' if up else 'exited').ljust(9), S('ok') if up else S('err')),
                      (('pid %d' % p['pid']).ljust(11), MUTED)]
                     + ([link(p['url'], p['url'])] if p.get('url') else [])))
    for svc, state, health in data.compose_services(ws, env):
        good = state == 'running' and health in ('', 'healthy')
        println(rail([((G.dot if good else G.ring) + ' ', S('ok') if good else S('warn')), (svc.ljust(14), BOLD),
                      ((health or state).ljust(9), S('ok') if good else S('warn')), ('docker', MUTED)]))
    for name in ws.get('ports', {}):
        free = dev.port_free(env[name])
        println(rail([(name.ljust(18), MUTED), (env[name].ljust(7), S('text')),
                      ('free' if free else 'listening', FAINT if free else S('info'))]))
    println([(G.bottom, RAIL)])
    return 0


def down(ws, a):
    env = dev.make_env(ws)
    header(ws, 'down', 'stop everything ./dev up started' + (' and wipe the databases' if a.volumes else ''))
    st = dev.read_state() or {}
    live = Live()
    for p in st.get('procs', []):
        if dev.alive(p['pid']):
            live.update([rail([(spinner() + ' ', S('accent2')), ('stopping ' + p['label'], MUTED)])])
            dev.kill_tree(p['pid'])
            live.commit([rail([(G.ok + ' ', S('ok')), ('stopped '.ljust(9) + p['label'], S('text')),
                               ('  pid %d' % p['pid'], FAINT)])])
    try:
        os.remove(dev.STATE)
    except OSError:
        pass
    if dev.compose_file(ws) and data.shutil.which('docker') and not dev.docker_ok():
        args = ['down', '--remove-orphans'] + (['--volumes'] if a.volumes else [])
        res = {}
        th = threading.Thread(target=lambda: res.setdefault('c', dev.compose(ws, env, *args, quiet=True)), daemon=True)
        th.start()
        while th.is_alive():
            live.update([rail([(spinner() + ' ', S('accent2')), ('docker compose down', MUTED)])])
            th.join(0.08)
        live.commit([rail([(G.ok + ' ' if res.get('c') == 0 else G.err + ' ', S('ok') if res.get('c') == 0 else S('err')),
                           ('compose stack down' + (' (volumes wiped)' if a.volumes else ''), S('text'))])])
    live.done([[(G.bottom + '  ', RAIL), (G.ok + ' ', S('ok')), ('Stopped', S('ok', bold=True))]])
    return 0


def env_view(ws, a):
    if getattr(a, 'json', False):
        dev.print_env(ws, dev.make_env(ws, 'gate' if a.gate else 'dev'), as_json=True)
        return 0
    env = dev.make_env(ws, 'gate' if getattr(a, 'gate', False) else 'dev')
    header(ws, 'env', 'the gate\'s private stack' if getattr(a, 'gate', False) else 'this checkout')
    keys = ['PORT_BASE'] + list(ws.get('ports', {})) + list(ws.get('env', {})) + ['COMPOSE_PROJECT_NAME']
    kw = max([width(k) for k in keys] + [12]) + 2
    for k in keys:
        v = env.get(k, '')
        val = link(v, v) if re.match(r'(https?|wss?)://', v) else (v, S('text'))
        println(rail([(k.ljust(kw), MUTED), val]))
    for u in ws['units']:
        if u.get('url'):
            url = dev.expand(u['url'], env)
            println(rail([((u['id'] + ' url').ljust(kw), MUTED), link(url, url)]))
    println(rail())
    println([(G.bottom + '  ', RAIL), ('every port is PORT_BASE + an offset; pin one in .env', FAINT)])
    return 0


# ---------------------------------------------------------------------------- assets

KINDS = [
    ('downloaded', 'Downloaded (CC0, CC-BY, OFL, ...)', 'from a website: source page and author'),
    ('ai', 'AI-generated', 'the tool and the prompt'),
    ('generated', 'Built by a script here', 'the generator script'),
    ('handmade', 'Made by hand by the team', 'who made it'),
]
LICENSES = ['CC0-1.0', 'CC-BY-4.0', 'CC-BY-SA-4.0', 'OFL-1.1', 'MIT', 'Public domain', 'other...']


def _registry():
    sys.path.insert(0, os.path.join(dev.ROOT, 'tools', 'assets'))
    import registry
    return registry


def assets(ws, a=None):
    """The registry, interactively: what is unregistered, then register it in a few questions."""
    header(ws, 'assets', 'the licence registry (licenses/asset_licenses.json)')
    try:
        reg = _registry()
    except ImportError:
        println(rail([(G.err + ' no tools/assets/registry.py in this repository', S('err'))]))
        return 1
    if not all(hasattr(reg, f) for f in ('tracked_files', 'problems', 'is_asset', 'matches', 'needs_text')):
        # an older registry (before files / generators / licence texts): show its own check
        p = subprocess.run([sys.executable, os.path.join(dev.ROOT, 'tools', 'assets', 'registry.py'), 'check'],
                           cwd=dev.ROOT, capture_output=True, text=True)
        for l in (p.stdout + p.stderr).strip().splitlines():
            println(rail([(l, S('ok') if p.returncode == 0 else S('text'))]))
        println([(G.bottom + '  ', RAIL), ('this repository has an older registry: register with ', MUTED),
                 ('./dev assets add <files> --license ...', S('accent2'))])
        return p.returncode
    db = reg.load()
    files = reg.tracked_files()
    ids = [x['id'] for x in db['assets']]
    problems = [(x['id'], p) for x in db['assets'] for p in reg.problems(x, files, ids, db)]
    ignore = db.get('ignore', [])
    unreg = [f for f in files if reg.is_asset(f, reg.ROOTS) and not any(reg.matches(f, p) for p in ignore)
             and not any(reg.matches(f, p) for x in db['assets'] for p in x['files'])]
    println(rail([(plural(len(db['assets']), 'entry', 'entries'), BOLD), ('   ', None),
                  (('%d unregistered' % len(unreg)) if unreg else 'nothing unregistered', S('warn') if unreg else S('ok')),
                  ('   ', None), ((plural(len(problems), 'problem')) if problems else 'no problems',
                                  S('err') if problems else S('ok'))]))
    for i, p in problems[:10]:
        println(rail([(G.err + ' ', S('err')), (i + ': ', BOLD), (p, S('text'))]))
    if not unreg:
        println([(G.bottom + '  ', RAIL), (G.ok + ' every asset file is registered' if not problems else
                                           'fix the problems above in licenses/asset_licenses.json',
                                           S('ok') if not problems else S('warn'))])
        return 1 if problems else 0
    println(rail())
    picked = prompts.multiselect('Register which files?', [prompts.Option(f, f) for f in unreg],
                                 preselect=unreg if len(unreg) <= 3 else ())
    if not picked:
        return 1
    kind = prompts.select('Where do they come from?', [prompts.Option(t, k, h) for k, t, h in KINDS], filter_=False)
    if not kind:
        return 1
    args = ['add'] + picked
    nonempty = lambda v: None if v else 'required'
    title = prompts.text('Title', placeholder=os.path.splitext(os.path.basename(picked[0]))[0])
    if title is None:
        return 1
    if title:
        args += ['--title', title]
    if kind == 'downloaded':
        lic = prompts.select('Licence', [prompts.Option(l) for l in LICENSES], filter_=False)
        if not lic:
            return 1
        if lic == 'other...':
            lic = prompts.text('Licence (SPDX id or name)', validate=nonempty)
            if not lic:
                return 1
        if 'nc' in lic.lower() or '-nd' in lic.lower():
            println(rail([(G.warn + ' NC / ND licences need the lead\'s written OK first', S('err'))]))
            return 1
        src = prompts.text('Source page (where you downloaded it)', placeholder='https://',
                           validate=lambda v: None if re.match(r'https?://', v) else 'a URL')
        author = prompts.text('Author', validate=nonempty)
        if src is None or author is None:
            return 1
        args += ['--license', lic, '--source', src, '--author', author]
        if 'by' in lic.lower():
            ch = prompts.text('What did you change?', default='none', hint='CC-BY asks you to say it ("none" is fine)')
            if ch is None:
                return 1
            args += ['--changes', ch]
        if reg.needs_text(lic):
            lt = prompts.text('Licence text file (copied into %s)' % db.get('license_dir', 'licenses'),
                              validate=lambda v: None if os.path.isfile(os.path.join(dev.ROOT, v)) else 'no such file')
            if lt is None:
                return 1
            args += ['--license-file', lt]
    elif kind == 'ai':
        tool = prompts.text('Tool / model', placeholder='e.g. gpt-image-2', validate=nonempty)
        prompt = prompts.text('Prompt', validate=nonempty)
        if tool is None or prompt is None:
            return 1
        args += ['--license', 'AI-generated (project-owned)', '--tool', tool, '--prompt', prompt]
    elif kind == 'generated':
        gen = prompts.text('Generator script (repository path)', placeholder='tools/...',
                           validate=lambda v: None if os.path.exists(os.path.join(dev.ROOT, v)) else 'no such file')
        if gen is None:
            return 1
        args += ['--license', 'Project-owned (procedural)', '--generator', gen]
    else:
        who = prompts.text('Who made it?', validate=nonempty)
        if who is None:
            return 1
        args += ['--license', 'Project-owned', '--author', who]
    used = prompts.text('Used for (optional)', placeholder='what breaks if it goes')
    if used:
        args += ['--used-for', used]
    ref = prompts.confirm('Ships with the game? (no = reference only, e.g. concept art)', default=not any(
        f.startswith('docs/') for f in picked))
    if ref is None:
        return 1
    if not ref:
        args.append('--reference')
    p = subprocess.run([sys.executable, os.path.join(dev.ROOT, 'tools', 'assets', 'registry.py')] + args,
                       cwd=dev.ROOT, capture_output=True, text=True)
    ok = p.returncode == 0
    for l in (p.stdout + p.stderr).strip().splitlines():
        println(rail([(l, S('ok') if ok else S('err'))]))
    println([(G.bottom + '  ', RAIL), ((G.ok + ' registered') if ok else (G.err + ' not registered'),
                                       S('ok' if ok else 'err', bold=True)),
             ('  ATTRIBUTION.md and the credits file are updated' if ok else '', MUTED)])
    return 0 if ok else 1


# ---------------------------------------------------------------------------- help

COMMANDS = [
    ('', 'the home screen: every action, searchable'),
    ('up [unit...]', 'start everything, live dashboard  (-d background, --clients N)'),
    ('gate [--fast]', 'lint, tests, build, smoke, assets, stack tests  (--watch reruns on save)'),
    ('setup', 'install everything'),
    ('doctor', 'check tools, versions and ports'),
    ('run [unit] [command]', 'any unit command; pickers for what is missing  (--id <section>)'),
    ('logs [unit]', 'full-screen log viewer (search, follow, jump to errors)'),
    ('status / down', 'what runs / stop it  (down --volumes wipes local databases)'),
    ('env', 'this checkout\'s ports and URLs'),
    ('assets', 'register assets interactively (assets add|check|sync for the registry itself)'),
    ('completion <shell>', 'tab completion for bash, zsh, fish, powershell'),
]


def help_view(ws, a=None):
    header(ws, 'help')
    w = max(width(c) for c, _ in COMMANDS) + 10
    for c, d in COMMANDS:
        println(rail([(('./dev ' + c).ljust(w), S('accent2')), (d, MUTED)]))
    println(rail())
    println(rail([('--plain', S('accent2')), ('  or DEV_PLAIN=1: the plain output (what agents and CI get)', MUTED)]))
    println(rail([('DEV_NO_ANIM=1', S('accent2')), ('  no animation   ', MUTED), ('NO_COLOR=1', S('accent2')),
                  ('  no colour', MUTED)]))
    println([(G.bottom + '  ', RAIL), ('workspace.json lists the units and their commands', FAINT)])
    return 0

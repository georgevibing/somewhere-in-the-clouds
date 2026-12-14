"""From a command line to a view. `./dev` alone opens the home screen and comes back to it after
each action; `./dev <command>` runs that command's view and exits with its code."""
import os
import subprocess
import sys

import dev

from . import data, flows, prompts, term
from .canvas import println
from .style import G, MUTED, S
from .widgets import key_hints


def main(argv):
    term.enable_vt()
    try:
        sys.stdout.reconfigure(errors='replace')
    except AttributeError:
        pass
    ws = dev.load_ws()
    try:
        if not argv:
            return home_loop(ws)
        return dispatch(ws, list(argv), from_home=False)
    except KeyboardInterrupt:
        term.progress(0)
        println([(G.err + '  interrupted', S('err'))])
        return 130
    except Exception as e:   # the terminal is already restored (term.py); never leave a person stuck
        import traceback
        log = os.path.join(dev.OUT, 'cli-error.log')
        try:
            os.makedirs(dev.OUT, exist_ok=True)
            with open(log, 'w', encoding='utf-8') as f:
                traceback.print_exc(file=f)
        except OSError:
            log = None
        println([(G.err + '  the interactive view failed: ', S('err')), ('%s: %s' % (type(e).__name__, e), S('text'))])
        println([('   the plain command always works: ', MUTED), ('./dev --plain %s' % ' '.join(argv), S('accent2'))]
                + ([('   details: ', MUTED), (log, S('text'))] if log else []))
        return 1


def home_loop(ws):
    from . import home
    while True:
        res = home.run(ws)
        if not res or res[0] == 'quit':
            farewell(ws)
            return 0
        kind, args = res[0], list(res[1]) if len(res) > 1 else []
        if kind in ('open', 'editor'):
            dispatch(ws, [kind] + args, from_home=True)
            continue
        code = dispatch(ws, [kind] + args, from_home=True)
        if kind in ('up', 'logs') and '-d' not in args:
            continue   # (full-screen views: straight back to the home screen)
        println()
        k = prompts.wait_key([(G.diamond_o + '  ', S('accent2'))] + key_hints([('enter', 'back to the menu'),
                                                                                ('q', 'quit')]),
                             ['enter', 'q', 'escape'])
        if k in ('q', 'quit'):
            return code or 0


def farewell(ws):
    st = dev.read_state() or {}
    running = [p['label'] for p in st.get('procs', []) if dev.alive(p['pid'])]
    if running:
        println([(G.diamond_o + '  ', S('ok')), (', '.join(running), S('text')),
                 (' still running in the background   ', MUTED)] + key_hints([('./dev down', 'stop')]))


def dispatch(ws, argv, from_home):
    cmd = argv[0]
    rest = argv[1:]
    if cmd in ('help', '-h', '--help'):
        return flows.help_view(ws)
    if cmd == 'assets':
        if rest:   # the registry's own commands: unchanged
            return subprocess.call([sys.executable, os.path.join(dev.ROOT, 'tools', 'assets', 'registry.py')] + rest)
        return flows.assets(ws)
    if cmd == 'completion':
        from . import completion
        return completion.main(rest)
    if cmd == 'play':
        return flows.play(ws, rest[0], rest[1])
    if cmd == 'open':
        ok = data.open_target(rest[0])
        println([(G.play + '  ', S('accent2')), ('opened ' if ok else 'could not open ', MUTED), (rest[0], S('text'))])
        return 0
    if cmd == 'editor':
        u = dev.unit_map(ws)[rest[0]]
        env = dev.make_env(ws)
        dev.spawn('sh tools/godot.sh --path . -e', dev.unit_dir(u), env, subprocess.DEVNULL)
        println([(G.play + '  ', S('accent2')), ('the Godot editor is opening', MUTED)])
        return 0
    if cmd == 'run' and len([x for x in rest if not x.startswith('-')]) < 2:
        return pick_and_run(ws, rest)
    if cmd == 'logs' and not [x for x in rest if not x.startswith('-')]:
        from . import logview
        if logview.unit_logs(ws) is None:
            println([(G.ring + '  no logs yet: ', MUTED), ('./dev up', S('accent2')), (' writes them', MUTED)])
        return 0
    try:
        a = dev.build_parser().parse_args(argv)
    except SystemExit as e:
        return e.code if isinstance(e.code, int) else 2
    c = a.cmd
    if c == 'up':
        if a.detach:
            return flows.up_detached(ws, a)
        from . import dashboard
        return dashboard.run(ws, a)
    if c == 'logs':
        from . import logview
        if logview.unit_logs(ws, a.unit) is None:
            println([(G.ring + '  no log for %s yet' % a.unit, MUTED)])
        return 0
    if c == 'gate':
        if a.watch:
            return flows.watch(ws, a)
        return flows.gate(ws, a, interactive=True)
    if c == 'setup':
        return flows.setup(ws, a)
    if c == 'doctor':
        return flows.doctor(ws, a)
    if c == 'status':
        return flows.status(ws, a)
    if c == 'down':
        return flows.down(ws, a)
    if c == 'env':
        return flows.env_view(ws, a)
    if c == 'run':
        extra = [x for x in a.args if x != '--']
        return flows.run_cmd(ws, a.unit, a.command, a.id, extra, at=a.at, autopilot=a.autopilot)
    return a.fn(a)


def pick_and_run(ws, rest):
    """`./dev run` with the unit or the command missing: pick them."""
    um = dev.unit_map(ws)
    unit = rest[0] if rest and rest[0] in um else None
    opts = []
    for u in ws['units']:
        if unit and u['id'] != unit:
            continue
        for name, cmd in u['commands'].items():
            if not dev.is_na(cmd):
                opts.append(prompts.Option('%s %s %s' % (u['id'], G.arrow, name), (u['id'], name), cmd[:70]))
    if not opts:
        println([(G.err + '  no commands', S('err'))])
        return 2
    flows.header(ws, 'run')
    pick = prompts.select('Which command?', opts)
    if not pick:
        return 130
    sid = None
    if '--id' in rest:
        i = rest.index('--id')
        sid = rest[i + 1] if i + 1 < len(rest) else None
    return flows.run_cmd(ws, pick[0], pick[1], sid)

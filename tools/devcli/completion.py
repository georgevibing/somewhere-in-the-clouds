"""Tab completion: `./dev completion bash|zsh|fish|powershell` prints a script; the scripts ask
`dev __complete <what>` for the live words (units, a unit's commands, section ids, logs)."""
import os
import sys

import dev

COMMANDS = ['up', 'down', 'status', 'logs', 'gate', 'setup', 'doctor', 'run', 'env', 'assets', 'completion', 'help']
FLAGS = {
    'up': ['-d', '--detach', '--clients', '--no-client', '--open'],
    'down': ['--volumes'],
    'gate': ['--fast', '--no-stack', '--ci', '--steps', '--watch'],
    'setup': ['--ci'],
    'logs': ['-n', '-f', '--follow'],
    'run': ['--id', '--at', '--autopilot'],
    'env': ['--json', '--gate'],
    'assets': ['add', 'check', 'sync', 'remove'],
    'completion': ['bash', 'zsh', 'fish', 'powershell'],
}

BASH = r'''# ./dev completion (bash). Add to ~/.bashrc:  source <(./dev completion bash)
_dev_complete() {
  local cur="${COMP_WORDS[COMP_CWORD]}" dev="${COMP_WORDS[0]}" words=""
  if [ "$COMP_CWORD" -eq 1 ]; then
    words="$("$dev" __complete commands 2>/dev/null)"
  else
    case "${COMP_WORDS[1]}" in
      run)
        if [ "$COMP_CWORD" -eq 2 ]; then words="$("$dev" __complete units 2>/dev/null)"
        elif [ "$COMP_CWORD" -eq 3 ]; then words="$("$dev" __complete unit-commands "${COMP_WORDS[2]}" 2>/dev/null)"
        elif [ "${COMP_WORDS[COMP_CWORD-1]}" = "--id" ]; then words="$("$dev" __complete sections 2>/dev/null)"
        elif [ "${COMP_WORDS[3]}" = capture ]; then words="--id --at --autopilot"
        else words="--id"; fi ;;
      up|gate|setup) words="$("$dev" __complete units 2>/dev/null) $("$dev" __complete flags "${COMP_WORDS[1]}" 2>/dev/null)" ;;
      logs) words="$("$dev" __complete logs 2>/dev/null) -n -f" ;;
      *) words="$("$dev" __complete flags "${COMP_WORDS[1]}" 2>/dev/null)" ;;
    esac
  fi
  COMPREPLY=( $(compgen -W "$words" -- "$cur") )
}
complete -F _dev_complete dev ./dev
'''

ZSH = r'''# ./dev completion (zsh). Add to ~/.zshrc:  source <(./dev completion zsh)
_dev() {
  local dev="${words[1]}"
  local -a w
  if (( CURRENT == 2 )); then
    w=(${(f)"$($dev __complete commands 2>/dev/null)"})
  else
    case "${words[2]}" in
      run)
        if (( CURRENT == 3 )); then w=(${(f)"$($dev __complete units 2>/dev/null)"})
        elif (( CURRENT == 4 )); then w=(${(f)"$($dev __complete unit-commands ${words[3]} 2>/dev/null)"})
        elif [[ "${words[CURRENT-1]}" == "--id" ]]; then w=(${(f)"$($dev __complete sections 2>/dev/null)"})
        elif [[ "${words[4]}" == capture ]]; then w=(--id --at --autopilot)
        else w=(--id); fi ;;
      up|gate|setup) w=(${(f)"$($dev __complete units 2>/dev/null)"} ${(f)"$($dev __complete flags ${words[2]} 2>/dev/null)"}) ;;
      logs) w=(${(f)"$($dev __complete logs 2>/dev/null)"} -n -f) ;;
      *) w=(${(f)"$($dev __complete flags ${words[2]} 2>/dev/null)"}) ;;
    esac
  fi
  compadd -- $w
}
compdef _dev dev ./dev
'''

FISH = r'''# ./dev completion (fish). Save as ~/.config/fish/completions/dev.fish:  ./dev completion fish > ~/.config/fish/completions/dev.fish
function __dev_cmd; set -l t (commandline -opc); echo $t[1]; end
complete -c dev -f
complete -c dev -n '__fish_use_subcommand' -a '(eval (__dev_cmd) __complete commands)'
complete -c dev -n '__fish_seen_subcommand_from run; and test (count (commandline -opc)) -eq 2' -a '(eval (__dev_cmd) __complete units)'
complete -c dev -n '__fish_seen_subcommand_from run; and test (count (commandline -opc)) -eq 3' -a '(eval (__dev_cmd) __complete unit-commands (commandline -opc)[3])'
complete -c dev -n '__fish_seen_subcommand_from run' -l id -a '(eval (__dev_cmd) __complete sections)'
complete -c dev -n '__fish_seen_subcommand_from capture' -l at -r
complete -c dev -n '__fish_seen_subcommand_from capture' -l autopilot
complete -c dev -n '__fish_seen_subcommand_from up gate setup' -a '(eval (__dev_cmd) __complete units)'
complete -c dev -n '__fish_seen_subcommand_from logs' -a '(eval (__dev_cmd) __complete logs)'
'''

POWERSHELL = r'''# ./dev completion (PowerShell). Add to $PROFILE:  .\dev completion powershell | Out-String | Invoke-Expression
Register-ArgumentCompleter -Native -CommandName dev, dev.cmd, '.\dev', '.\dev.cmd', './dev' -ScriptBlock {
  param($wordToComplete, $commandAst, $cursorPosition)
  $el = @($commandAst.CommandElements | ForEach-Object { $_.ToString() })
  $dev = $el[0]
  $n = $el.Count
  if ($wordToComplete -eq '') { $n = $n + 1 }
  if ($n -le 2) { $words = & $dev __complete commands }
  else {
    switch ($el[1]) {
      'run' {
        if ($n -eq 3) { $words = & $dev __complete units }
        elseif ($n -eq 4) { $words = & $dev __complete unit-commands $el[2] }
        elseif ($el[$n - 2] -eq '--id') { $words = & $dev __complete sections }
        elseif ($el[3] -eq 'capture') { $words = @('--id', '--at', '--autopilot') }
        else { $words = @('--id') }
      }
      { $_ -in 'up', 'gate', 'setup' } { $words = @(& $dev __complete units) + @(& $dev __complete flags $el[1]) }
      'logs' { $words = @(& $dev __complete logs) + @('-n', '-f') }
      default { $words = & $dev __complete flags $el[1] }
    }
  }
  $words | Where-Object { $_ -like "$wordToComplete*" } | ForEach-Object {
    [System.Management.Automation.CompletionResult]::new($_, $_, 'ParameterValue', $_)
  }
}
'''

SCRIPTS = {'bash': BASH, 'zsh': ZSH, 'fish': FISH, 'powershell': POWERSHELL}
HOW = {
    'bash': 'add to ~/.bashrc:      source <(./dev completion bash)',
    'zsh': 'add to ~/.zshrc:       source <(./dev completion zsh)',
    'fish': 'run once:              ./dev completion fish > ~/.config/fish/completions/dev.fish',
    'powershell': 'add to $PROFILE:       .\\dev completion powershell | Out-String | Invoke-Expression',
}


def words(args):
    """The live words for the scripts above (fast: workspace.json and the section registries)."""
    what = args[0] if args else 'commands'
    if what == 'commands':
        return COMMANDS
    if what == 'flags':
        return FLAGS.get(args[1] if len(args) > 1 else '', [])
    try:
        ws = dev.load_ws()
    except SystemExit:
        return []
    if what == 'units':
        return [u['id'] for u in ws['units']]
    if what == 'unit-commands':
        u = dev.unit_map(ws).get(args[1] if len(args) > 1 else '')
        return list(u['commands']) if u else []
    if what == 'sections':
        from . import data
        return [s['id'] for s in data.sections(ws)]
    if what == 'logs':
        if os.path.isdir(dev.LOGS):
            return [f[:-4] for f in sorted(os.listdir(dev.LOGS)) if f.endswith('.log')]
    return []


def main(args):
    if args[:1] == ['__complete']:
        args = args[1:]
    shell = args[0] if args else None
    if shell in SCRIPTS:
        sys.stdout.write(SCRIPTS[shell])
        return 0
    if shell in ('units', 'unit-commands', 'sections', 'logs', 'commands', 'flags'):
        sys.stdout.write('\n'.join(words(args)) + '\n')
        return 0
    if dev.interactive([]):
        return interactive()
    sys.stdout.write('usage: ./dev completion bash|zsh|fish|powershell\n' + ''.join('  %s\n' % v for v in HOW.values()))
    return 2


def guess_shell():
    if os.environ.get('PSModulePath') and os.name == 'nt' and not os.environ.get('SHELL'):
        return 'powershell'
    sh = os.path.basename(os.environ.get('SHELL', ''))
    return sh if sh in SCRIPTS else 'bash'


def interactive():
    from . import prompts
    from .canvas import println
    from .style import FAINT, G, MUTED, S
    shells = ['powershell', 'bash', 'zsh', 'fish']
    guess = guess_shell()
    pick = prompts.select('Tab completion for which shell?', [prompts.Option(s, s, '(yours, it seems)' if s == guess
                                                                             else '') for s in shells],
                          default=shells.index(guess), filter_=False)
    if not pick:
        return 1
    println([(G.diamond + '  ', S('accent')), ('To install it, ', MUTED), (HOW[pick], S('accent2'))])
    println([(G.bottom + '  ', S('line')), ('then ./dev <tab> completes commands, units, their commands and sections',
                                            FAINT)])
    return 0

"""The interactive front end of ./dev: a zero-dependency terminal interface (Python 3.8+) that works
in Windows Terminal, the classic Windows console, VS Code, macOS Terminal / iTerm2 and Linux
terminals. tools/dev.py hands over to app.main() only when a person is at a terminal; agents, CI
and pipes keep the plain output.

  term.py        the terminal: capabilities, raw input (keys, mouse, paste, resize), restore on exit
  style.py       colours (truecolor / 256 / 16 / none), the theme, text width, gradients
  canvas.py      a cell grid with diff rendering (full screen) and a live region (inline)
  widgets.py     spinners, progress bars, boxes, the banner font, fuzzy matching, text input
  data.py        project facts: git, sections, captures, images, notifications, ports, history
  prompts.py     inline prompts: select, multi-select, confirm, text
  flows.py       inline views: gate, setup, doctor, run, status, down, env, assets
  home.py        the home screen (./dev with no arguments)
  dashboard.py   the live process dashboard (./dev up)
  logview.py     the log viewer (./dev logs)
  completion.py  shell completion scripts
  app.py         routing: argv -> a view
"""

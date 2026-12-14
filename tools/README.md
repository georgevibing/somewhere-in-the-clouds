# tools

Repository tooling, run from the repository root.

- `dev.py` (through `./dev` / `dev.cmd`): the one entry point: `doctor`, `setup`, `up`, `down`,
  `status`, `logs`, `gate`, `run`, `env`, `assets`, `completion`. It reads `workspace.json`;
  `./dev help` for the rest. Plain text for agents, CI and pipes (and with `--plain`).
- `devcli/`: its interactive front end, used when a person runs `./dev` in a terminal: the home
  screen, the `up` dashboard, live gate / setup / doctor / run views, pickers, the log viewer,
  the asset wizard, completion scripts. Zero dependencies; `DEV_NO_ANIM=1` stills it,
  `NO_COLOR=1` drops colour.
- `engines.py`: finds the pinned engine on this machine (and downloads Godot when missing): every
  engine script calls it, so nobody has to set GODOT / UNITY_EDITOR / UE_ROOT. `list <engine>`.
- `gate.sh`: the gate under its usual name (`./dev gate`).
- `agents/commit_own.sh`: commit only the given paths through a private index (parallel agents).
- `assets/registry.py` (`./dev assets`): the asset licence registry, `licenses/asset_licenses.json`:
  `add` (`--help` lists the cases), `check` (a gate step), `sync` (rewrites `licenses/ATTRIBUTION.md`
  and the game's credits file), `remove`.

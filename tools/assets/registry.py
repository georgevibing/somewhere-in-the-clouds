#!/usr/bin/env python3
"""The asset licence registry: licenses/asset_licenses.json, the source of truth for where every
asset came from and what its licence asks of us. ATTRIBUTION.md and the game's credits file are
generated from it.

  registry.py add FILES... --license CC0-1.0 --source URL --author NAME [--title T] [--used-for U]
  registry.py add FILES... --license CC-BY-4.0 --source URL --author NAME --changes "none"
  registry.py add FILES... --license OFL-1.1 --source URL --author NAME --license-file PATH
  registry.py add FILES... --license "AI-generated (project-owned)" --tool MODEL --prompt "..."
  registry.py add FILES... --license "Project-owned (procedural)" --generator tools/x/bake.py
  registry.py add FILES... --license "Project-owned" --author "the team (<who>)"
  registry.py add FILES... ... --reference        # reference only (concept art, paint-overs): not shipped
  registry.py check                               # the gate step: exit 1 on any problem
  registry.py sync                                # rewrite ATTRIBUTION.md and the credits file
  registry.py remove ID

In the credits file, license_file is relative to the credits file's own folder (web:
`licenses/x.txt` next to credits.json; Godot: `res://assets/` + it), so the game can open it.

FILES are paths, directories (cover everything under them) or globs ("docs/concept/target_*.png",
quoted). Re-running `add` with the same --id (default: from the title or first file) updates it.

Policy, enforced by `add` and `check`:
- NC / ND licences are refused unless --allow-restricted --allowed-by "<who, date>" (ask the lead).
- Third-party assets need --source and --author. CC0 / public domain need no credit; every other
  licence is attribution_required, gets a credit line (default built from title, author, source,
  licence and its URL, and the changes; --credit sets the exact one) and is shipped in the game's
  credits. CC-BY licences need --changes ("none", or what you changed: cropped, recoloured, looped).
- Licences whose text must travel with the asset (OFL, MIT, BSD, Apache, GPL, MPL, zlib, ISC)
  need --license-file: the licence text, committed in the registry's license_dir (a folder the
  game ships) when the asset ships with the game.
- AI-generated assets need --tool and --prompt (the prompt is how it is regenerated in style).
- Project-owned assets need --generator (the script that builds them: edit that, never the
  output) or --author (made by hand by the team).
- `check` also fails on entries whose files are gone, on asset files nobody registered, and on
  a stale ATTRIBUTION.md or credits file. Ignore non-assets (test baselines) with the registry's
  top-level "ignore" list.
Top-level keys: game_dir, license_dir, credits_out (written by the scaffold), ignore, and
"attribution": "manual" for an adopted repository that keeps its hand-written ATTRIBUTION.md.
Zero dependencies (Python 3.8+).
"""
import argparse
import datetime
import fnmatch
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# licenses/ in a scaffold; an adopted repository may keep its register in assets/
REG = next((p for p in (os.path.join(ROOT, d, 'asset_licenses.json') for d in ('licenses', 'assets'))
            if os.path.isfile(p)), os.path.join(ROOT, 'licenses', 'asset_licenses.json'))
ATTR = os.path.join(os.path.dirname(REG), 'ATTRIBUTION.md')
ROOTS = ('apps', 'services', 'packages', 'assets', 'art-src', 'docs')
NO_CREDIT = ('cc0', 'public domain', 'unlicense')
RESTRICTED = ('-nc', 'noncommercial', 'non-commercial', '-nd', 'noderivatives', 'no derivatives')
NEEDS_TEXT = ('ofl', 'mit', 'bsd', 'apache', 'gpl', 'mpl', 'zlib', 'isc')
ASSET_EXT = {
    # images and textures
    '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tga', '.tif', '.tiff', '.psd', '.svg', '.ico',
    '.icns', '.exr', '.hdr', '.dds', '.ktx', '.ktx2', '.basis', '.kra', '.aseprite', '.ase',
    # models, scenes and animation
    '.glb', '.gltf', '.fbx', '.obj', '.dae', '.3ds', '.blend', '.blend1', '.abc', '.usd', '.usda', '.usdc',
    '.usdz', '.vox', '.ply', '.stl', '.spine', '.skel', '.atlas',
    # audio
    '.wav', '.ogg', '.mp3', '.flac', '.aif', '.aiff', '.m4a', '.opus', '.mid', '.midi', '.sf2', '.bank', '.fev',
    # video
    '.mp4', '.webm', '.ogv', '.mov',
    # fonts
    '.ttf', '.otf', '.ttc', '.woff', '.woff2', '.fnt',
    # engine and tool binaries
    '.uasset', '.umap', '.spp', '.sbsar', '.unitypackage',
}
# build output, caches and test results are not assets (used when git is unavailable)
SKIP_DIRS = {'node_modules', 'Library', 'Temp', 'Logs', 'obj', 'Intermediate', 'Saved', 'DerivedDataCache',
             'Binaries', 'build', 'dist', 'out', 'test-results', 'playwright-report', 'coverage'}
FIELDS = ('id', 'files', 'title', 'author', 'license', 'license_url', 'source_url', 'changes', 'attribution_required',
          'credit_line', 'license_file', 'used_for', 'generator', 'tool', 'prompt', 'shipped', 'allowed_by',
          'date_added', 'notes')


def license_url(lic):
    """The canonical URL of a Creative Commons or OFL licence id (CC-BY-4.0, CC-BY-SA-3.0, OFL-1.1)."""
    m = re.match(r'(?i)^cc-(by(?:-sa|-nd|-nc|-nc-sa|-nc-nd)?)-(\d\.\d)$', lic.strip())
    if m:
        return 'https://creativecommons.org/licenses/%s/%s/' % (m.group(1).lower(), m.group(2))
    if re.match(r'(?i)^cc0', lic.strip()):
        return 'https://creativecommons.org/publicdomain/zero/1.0/'
    if re.match(r'(?i)^ofl', lic.strip()):
        return 'https://openfontlicense.org/'
    return None


def kind(lic):
    """restricted | ai | own | free (third party, no credit) | credit (third party, credit required)"""
    low = lic.lower()
    if any(k in low for k in RESTRICTED):
        return 'restricted'
    if low.startswith('ai-generated'):
        return 'ai'
    if low.startswith('project-owned'):
        return 'own'
    if any(k in low for k in NO_CREDIT):
        return 'free'
    return 'credit'


def needs_text(lic):
    return any(re.search(r'\b%s\b' % k, lic.lower()) for k in NEEDS_TEXT)


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', os.path.splitext(s)[0].lower()).strip('-') or 'asset'


def load():
    if not os.path.isfile(REG):
        return {'assets': []}
    with open(REG, encoding='utf-8') as f:
        db = json.load(f)
    for a in db.setdefault('assets', []):  # older single-path entries
        if 'path' in a:
            a.setdefault('files', [a.pop('path')])
        if 'source' in a:
            a.setdefault('source_url', a.pop('source'))
        if 'added' in a:
            a.setdefault('date_added', a.pop('added'))
        if 'credit' in a:
            a.setdefault('credit_line', a.pop('credit'))
        a.setdefault('id', slug(a.get('title') or os.path.basename(a['files'][0])))
    return db


def save(db):
    os.makedirs(os.path.dirname(REG), exist_ok=True)
    # known fields in a fixed order, then any others an adopted register carries (never dropped)
    db['assets'] = [dict([(k, a[k]) for k in FIELDS if k in a] + [(k, x) for k, x in a.items() if k not in FIELDS])
                    for a in sorted(db['assets'], key=lambda a: a['id'])]
    with open(REG, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(db, f, indent=2, ensure_ascii=False)
        f.write('\n')


def matches(path, pattern):
    pat = pattern.rstrip('/')
    return path == pat or path.startswith(pat + '/') or fnmatch.fnmatchcase(path, pat)


def tracked_files():
    """Every file git would commit (tracked + untracked, minus .gitignore); a walk without git."""
    try:
        out = subprocess.run(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=ROOT,
                             stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True).stdout
        return [p for p in out.decode('utf-8').split('\0') if p and os.path.isfile(os.path.join(ROOT, p))]
    except (OSError, subprocess.CalledProcessError):
        files = []
        for d, dirs, names in os.walk(ROOT):
            dirs[:] = [x for x in dirs if not x.startswith('.') and x not in SKIP_DIRS]
            files += [os.path.relpath(os.path.join(d, n), ROOT).replace(os.sep, '/') for n in names]
        return files


def is_asset(path, roots):
    return (os.path.splitext(path)[1].lower() in ASSET_EXT
            and any(r in ('.', '') or matches(path, r) for r in roots))


def problems(a, files, ids, db):
    """Policy problems of one entry (empty list = fine)."""
    out = []
    lic = a.get('license', '')
    k = kind(lic)
    if not lic:
        out.append('no licence')
    if ids.count(a['id']) > 1:
        out.append('duplicate id')
    if not a.get('files'):
        out.append('no files')
    for p in a.get('files', []):
        if not any(matches(f, p) for f in files) and not os.path.exists(os.path.join(ROOT, p)):
            out.append('stale: nothing matches %s (remove the entry or fix the path)' % p)
    if k == 'restricted' and not a.get('allowed_by'):
        out.append('%s is non-commercial / no-derivatives and has no allowed_by (ask the lead)' % lic)
    if k == 'ai' and not (a.get('tool') and a.get('prompt')):
        out.append('AI-generated without tool and prompt')
    if k == 'own' and not (a.get('generator') or a.get('author')):
        out.append('project-owned without generator (the script that builds it) or author')
    if k in ('free', 'credit', 'restricted') and not (a.get('source_url') and a.get('author')):
        out.append('third-party asset without source_url and author')
    if 'cc-by' in lic.lower() and not a.get('changes'):
        out.append('%s asks you to say whether you changed it: changes ("none", or what you changed)' % lic)
    if a.get('attribution_required') and not a.get('credit_line'):
        out.append('attribution required but no credit_line')
    if needs_text(lic):
        lf = a.get('license_file')
        if not lf:
            out.append('%s needs its licence text shipped with it (license_file)' % lic)
        elif not os.path.isfile(os.path.join(ROOT, lf)):
            out.append('license_file missing: %s' % lf)
        elif in_game(a, db) and db.get('license_dir') and not matches(lf, db['license_dir']):
            out.append('licence text %s does not ship with the game: move it under %s' % (lf, db['license_dir']))
    g = a.get('generator')
    if g and not os.path.exists(os.path.join(ROOT, g.split()[0])):
        out.append('generator missing: %s' % g)
    return out


def in_game(a, db):
    game = db.get('game_dir')
    return bool(game) and a.get('shipped', True) and any(matches(f, game) for f in a.get('files', []))


def table(rows, head):
    if not rows:
        return ['(none)']
    return ['| ' + ' | '.join(head) + ' |', '|' + '---|' * len(head)] + \
           ['| ' + ' | '.join(str(c).replace('|', '\\|').replace('\n', ' ') for c in r) + ' |' for r in rows]


def label(a):
    return '%s (%s)' % (a.get('title') or a['id'], ', '.join('`%s`' % f for f in a['files']))


def attribution_text(db):
    shipped = [a for a in db['assets'] if a.get('shipped', True)]
    by = {k: [a for a in shipped if kind(a['license']) == k] for k in ('free', 'ai', 'own')}
    lines = ['# Attribution', '',
             'Generated from `asset_licenses.json` by `tools/assets/registry.py`; edit the registry, never this',
             'file. The game ships the credits file the registry names in `credits_out`.', '',
             "## Credits required (shown in the game's credits)", '']
    lines += table([(label(a), a['credit_line'], a['license'],
                     '`%s`' % a['license_file'] if a.get('license_file') else '', a.get('source_url', ''))
                    for a in shipped if a.get('attribution_required')],
                   ('Asset', 'Credit line', 'Licence', 'Licence text', 'Source'))
    lines += ['', '## Third party, no attribution required (listed for the record)', '']
    lines += table([(label(a), a.get('author', ''), a['license'], a.get('source_url', ''))
                    for a in by['free'] if not a.get('attribution_required')], ('Asset', 'Author', 'Licence', 'Source'))
    lines += ['', '## AI-generated (project-owned)', '',
              "For store disclosures (e.g. Steam's AI content survey). The prompts are in the registry.", '']
    lines += table([(label(a), a['tool'], a.get('used_for', '')) for a in by['ai']], ('Asset', 'Tool', 'Used for'))
    lines += ['', '## Made by the project', '']
    lines += table([(label(a), '`%s`' % a['generator'] if a.get('generator') else a.get('author', ''),
                     a.get('used_for', '')) for a in by['own']], ('Asset', 'Generator / author', 'Used for'))
    lines += ['', '## Reference only (not shipped)', '']
    lines += table([(label(a), a['license'], a.get('tool') or a.get('author', ''))
                    for a in db['assets'] if not a.get('shipped', True)], ('Asset', 'Licence', 'Tool / author'))
    return '\n'.join(lines) + '\n'


def shipped_path(p, db):
    """A licence file's path as the game sees it: relative to the credits file's folder."""
    if not p or not db.get('credits_out'):
        return p
    return os.path.relpath(os.path.join(ROOT, p), os.path.dirname(os.path.join(ROOT, db['credits_out'][0]))).replace(
        os.sep, '/')


def credits_text(db):
    """What players see. Deterministic (no dates), so the gate can tell when it is stale."""
    shipped = [a for a in db['assets'] if a.get('shipped', True)]

    def entry(a):
        return {k: v for k, v in (('title', a.get('title') or a['id']), ('author', a.get('author', '')),
                                  ('license', a['license']), ('license_url', a.get('license_url', '')),
                                  ('source', a.get('source_url', '')),
                                  ('credit', a.get('credit_line', '')),
                                  ('license_file', shipped_path(a.get('license_file', ''), db))) if v}
    data = {
        '_generated': 'by tools/assets/registry.py from licenses/asset_licenses.json; do not edit',
        'required': [entry(a) for a in shipped if a.get('attribution_required')],
        'third_party': [entry(a) for a in shipped
                        if kind(a['license']) == 'free' and not a.get('attribution_required')],
        'ai_tools': sorted({a['tool'] for a in shipped if kind(a['license']) == 'ai' and a.get('tool')}),
    }
    return json.dumps(data, indent=2, ensure_ascii=False) + '\n'


def outputs(db):
    # "attribution": "manual" keeps an adopted repository's hand-written ATTRIBUTION.md
    attr = [] if db.get('attribution') == 'manual' else [(ATTR, attribution_text(db))]
    return attr + [(os.path.join(ROOT, p), credits_text(db))
                                             for p in db.get('credits_out', [])]


def read(p):
    try:
        with open(p, encoding='utf-8') as f:
            return f.read()
    except OSError:
        return None


def sync(db):
    for p, text in outputs(db):
        if read(p) != text:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, 'w', encoding='utf-8', newline='\n') as f:
                f.write(text)


def to_rel(p):
    return os.path.relpath(os.path.abspath(p), ROOT).replace(os.sep, '/')


def cmd_add(a):
    db = load()
    files = [to_rel(p) for p in a.files]
    if any(f.startswith('..') for f in files):
        print('refused: %s is outside the repository (copy in only the files the game uses)' % ', '.join(files))
        return 1
    k = kind(a.license)
    if k == 'restricted' and not (a.allow_restricted and a.allowed_by):
        print('refused: %s is non-commercial / no-derivatives. Ask the lead; with a written OK pass '
              '--allow-restricted --allowed-by "<who, date>"' % a.license)
        return 1
    attribution = a.attribution or k in ('credit', 'restricted')
    credit = a.credit
    lurl = a.license_url or license_url(a.license)
    if attribution and not credit:
        # title, author, source, licence (Creative Commons' TASL), and the changes made
        credit = '"%s" by %s%s, licensed under %s%s%s' % (
            a.title or os.path.basename(files[0].rstrip('/')), a.author or '?',
            (' (%s)' % a.source) if a.source else '',
            a.license, (' (%s)' % lurl) if lurl else '',
            ('; changes: %s' % a.changes) if a.changes and a.changes.lower() != 'none' else '')
    entry = {key: v for key, v in {
        'id': a.id or slug(a.title or os.path.basename(files[0].rstrip('/'))), 'files': files, 'title': a.title,
        'author': a.author, 'license': a.license, 'license_url': lurl, 'source_url': a.source,
        'changes': a.changes, 'attribution_required': attribution,
        'credit_line': credit, 'license_file': to_rel(a.license_file) if a.license_file else None,
        'used_for': a.used_for, 'generator': a.generator, 'tool': a.tool, 'prompt': a.prompt,
        'shipped': False if a.reference else None, 'allowed_by': a.allowed_by,
        'date_added': datetime.date.today().isoformat(), 'notes': a.notes,
    }.items() if v not in (None, '')}
    others = [x for x in db['assets'] if x['id'] != entry['id']]
    bad = problems(entry, tracked_files(), [x['id'] for x in others] + [entry['id']], db)
    if bad:
        print('not registered (%s):\n  %s' % (entry['id'], '\n  '.join(bad)))
        return 1
    db['assets'] = others + [entry]
    save(db)
    sync(db)
    print('registered %s: %s (%s%s)' % (entry['id'], ', '.join(files), a.license,
                                        ', credit required' if attribution else ''))
    return 0


def cmd_check(a):
    db = load()
    files = tracked_files()
    ids = [x['id'] for x in db['assets']]
    bad = 0
    for x in db['assets']:
        for p in problems(x, files, ids, db):
            print('%s: %s' % (x['id'], p))
            bad += 1
    ignore = db.get('ignore', [])
    roots = a.roots.split(',') if a.roots else ROOTS
    for f in files:
        if is_asset(f, roots) and not any(matches(f, p) for p in ignore) \
                and not any(matches(f, p) for x in db['assets'] for p in x['files']):
            print('UNREGISTERED: %s (python tools/assets/registry.py add %s --license ...)' % (f, f))
            bad += 1
    for p, text in outputs(db):
        if read(p) != text:
            print('stale: %s (run: python tools/assets/registry.py sync)' % to_rel(p))
            bad += 1
    print('%d asset entr%s, %d problem(s)' % (len(db['assets']), 'y' if len(db['assets']) == 1 else 'ies', bad))
    return 1 if bad else 0


def cmd_remove(a):
    db = load()
    left = [x for x in db['assets'] if x['id'] != a.id]
    if len(left) == len(db['assets']):
        print('no entry %s' % a.id)
        return 1
    db['assets'] = left
    save(db)
    sync(db)
    print('removed %s' % a.id)
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('add', help='register (or update) an asset entry', description=__doc__,
                       formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('files', nargs='+', help='files, directories or quoted globs')
    p.add_argument('--license', required=True,
                   help='SPDX id or name: CC0-1.0, CC-BY-4.0, OFL-1.1, "AI-generated (project-owned)", '
                        '"Project-owned (procedural)", "Project-owned"')
    p.add_argument('--id')
    p.add_argument('--title')
    p.add_argument('--author')
    p.add_argument('--source', help='the page the asset was downloaded from')
    p.add_argument('--license-url', help='the licence text online (default for CC and OFL ids)')
    p.add_argument('--changes', help='what you changed ("none" if nothing): CC-BY licences require saying so')
    p.add_argument('--credit', help='the exact credit line (default: built from title, author, licence, source)')
    p.add_argument('--attribution', action='store_true', help='credit it although the licence does not require it')
    p.add_argument('--license-file', help='the licence text, committed next to the asset (OFL, MIT, ...)')
    p.add_argument('--used-for', help='where the game uses it')
    p.add_argument('--generator', help='the script that builds it (project-owned)')
    p.add_argument('--tool', help='AI tool / model that generated it')
    p.add_argument('--prompt')
    p.add_argument('--reference', action='store_true', help='reference only (concept art, targets): not shipped')
    p.add_argument('--notes')
    p.add_argument('--allow-restricted', action='store_true')
    p.add_argument('--allowed-by', help='who allowed an NC / ND licence, and when')
    c = sub.add_parser('check', help='the gate step: policy, unregistered assets, stale generated files')
    c.add_argument('--roots', help='comma-separated folders to scan (default: %s)' % ','.join(ROOTS))
    sub.add_parser('sync', help='rewrite ATTRIBUTION.md and the credits file from the registry')
    sub.add_parser('attribution', help='same as sync')
    r = sub.add_parser('remove', help='delete an entry (after deleting its files)')
    r.add_argument('id')
    a = ap.parse_args(argv)
    if a.cmd == 'add':
        return cmd_add(a)
    if a.cmd == 'check':
        return cmd_check(a)
    if a.cmd == 'remove':
        return cmd_remove(a)
    sync(load())
    return 0


if __name__ == '__main__':
    sys.exit(main())

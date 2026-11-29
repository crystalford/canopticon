"""Writes packages/api/content/covers.json and docs/blackbox/COVERS.md from
covers_list.py, so the list, the data and the table never drift apart.
Run after changing covers_list.py; the build then checks every word, and
`pnpm tsx scripts/covers-sheet.mts <dir>` (in packages/api) draws them all."""
import json, os, re, collections
from covers_list import SPECS

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', '..')

def words(v, out):
    if isinstance(v, str): out.append(re.sub(r'^[*!?~]', '', v))
    elif isinstance(v, (list, tuple)):
        for x in v: words(x, out)
    elif isinstance(v, dict):
        for x in v.values(): words(x, out)
    return out

data = {}
rows = []
for slug, (unit, args) in SPECS.items():
    d = {'unit': unit}
    d.update({k: (list(v) if isinstance(v, tuple) else v) for k, v in args.items()})
    data[slug] = json.loads(json.dumps(d))
    shown = [w for w in words(args, []) if w and w not in ('+', '−', '=', '→', '>')]
    rows.append(f"| `{slug}` | {unit} | {'; '.join(dict.fromkeys(shown))} |")

with open(os.path.join(ROOT, 'packages', 'api', 'content', 'covers.json'), 'w') as f:
    json.dump(data, f, ensure_ascii=False, indent=1)
    f.write('\n')

count = collections.Counter(u for u, _ in SPECS.values())
md = f"""# Covers: the chart chosen for each piece

Written by the design pass, 29 November 2026 (third version). The author found the type-as-image covers goofy and the drawn illustrations (cups, a spiral, a seesaw) unprofessional, and asked for graphs and charts: elegant and simple, mostly black and white, with one quiet colour used deliberately.

So every cover stands on one light ground and names its subject plainly at the top. Its data is black, its context grey, what is missing dashed, and one mark, the point, takes its topic's colour (`TOPIC_ACCENT` in `covers.ts`): the same subject wears the same colour everywhere. The colours are clean and kept to one mark (indigo, teal, green, rose, plum, brick, amber, steel); brick red is kept to drugs and public health, where a warning colour fits.

- The data is `packages/api/content/covers.json`; `prototypes/covers_list.py` is the list and `python3 docs/blackbox/prototypes/covers_write.py` writes this file and the JSON from it.
- The units are drawn by `packages/api/src/site/pages/covers.ts`. `pnpm tsx scripts/covers-sheet.mts <dir>` (in `packages/api`) draws every cover as the site does.
- The build checks every word and figure on a cover against the piece's own file. A chart shows only figures written in the piece; a shape with no figures (two lines parting, a dip and return) carries no numbers.
- `UNITS.md` describes each chart. Pieces not listed are drawn from their type: an essay's, paper's or theory's formula as a row of words, a method's as a checklist, a report's, question's, scene's or poem's own words set as its title, a term at its roots.

{len(SPECS)} pieces: {', '.join(f'{n} {u}' for u, n in count.most_common())}.

| Piece | Chart | What it shows |
|---|---|---|
""" + '\n'.join(rows) + '\n'
with open(os.path.join(HERE, '..', 'COVERS.md'), 'w') as f: f.write(md)
print(len(data), 'covers written')

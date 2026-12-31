"""Build simplified LGD navigation shapes. Run from the repository root.

Input files: states.parquet from the directory job, plus LGD_States.parquet
and LGD_Districts.parquet from the ramSeraph Indian administrative releases.
Map sources and attribution are documented in the README.
"""
import collections
import json
from pathlib import Path
import sys

import duckdb
import shapely
from shapely.geometry import MultiPolygon

source = Path(sys.argv[1])
out = Path('docs/areas')
out.mkdir(exist_ok=True)
directory = json.loads(Path('docs/places/index.json').read_text(encoding='utf8'))
db = duckdb.connect(config={'threads': 2})


def rows(name, columns):
    return db.execute(f'select {columns} from read_parquet(?) order by 1',
                      [str(source / (name + '.parquet'))]).fetchall()


def save(name, shapes):
    path = out / (str(name) + '.json')
    path.write_text(json.dumps(shapes, ensure_ascii=False, separators=(',', ':'))
                    + '\n', encoding='utf8')


def pack(raw, tolerance):
    shape = shapely.from_wkb(raw)
    parts = list(shapely.get_parts(shape))
    biggest = max(parts, key=lambda p: p.area)
    point = biggest.representative_point()
    pieces = []
    for poly in parts:
        if poly is not biggest and poly.area < tolerance**2 / 2:
            continue
        simplified = poly.simplify(min(tolerance, poly.area**0.5 / 10))
        if not simplified.is_empty:
            pieces.append(simplified)
    if not pieces:
        raise ValueError('Missing navigation area')
    # Four decimals keep small islands visible without shipping survey detail.
    coords = MultiPolygon(pieces).__geo_interface__['coordinates']
    vertices = [[[[round(x, 4), round(y, 4)] for x, y in ring]
                 for ring in poly] for poly in coords]
    return [[round(point.y, 4), round(point.x, 4)], vertices]


states = {}
for code, name in rows('states', 'state_code, state_name'):
    name = name.replace(' And ', ' and ').removeprefix('The ')
    assert name in directory, name
    states[code] = name

overview = {}
for code, raw in rows('LGD_States', 'State_LGD, geometry'):
    name = states[str(code)]
    overview[name] = [str(code), *pack(raw, .045)]
assert set(overview) == set(directory)
save('india', overview)

regions = collections.defaultdict(dict)
for district, state, raw in rows('LGD_Districts', 'dist_lgd, state_lgd, geometry'):
    name = states[str(state)]
    if not any(d[0] == str(district) for d in directory[name]):
        continue
    assert str(district) not in regions[state]
    regions[state][str(district)] = pack(raw, .009)
for code in states:
    save(code, regions[int(code)])
print(len(overview), 'states,', sum(map(len, regions.values())), 'districts')
print('Total bytes', sum(p.stat().st_size for p in out.glob('*.json')))

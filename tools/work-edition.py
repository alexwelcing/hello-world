"""Render work-01 from Farm 2 of each county. No network or randomness."""
from collections import Counter
import subprocess
from catalog import DEFAULT, ROOT, WORK, KINDS, TRADES, stead, encode, volume, survey_edition

# Object stations in local millimetres, yaw in milliradians. The last
# item of each group is portable. Keep stairs and the narrow entry clear.
# Different layouts group useful tools near the surfaces that use them.
stations = (
    ((-1470, 6830, 335), (1530, 8480, -173), (-1110, 9060, 970)),
    ((1530, 6990, 810), (-1750, 8810, 240), (1050, 9620, 560)),
    ((-1610, 9300, -270), (1280, 7490, 510), (-1200, 7300, -80)),
    ((1660, 9260, 240), (-1770, 6900, -420), (950, 7400, -850)),
    ((-1420, 7070, 1420), (1430, 9380, 180), (1440, 6680, 1280)),
    ((1520, 6920, 350), (-1520, 9110, -190), (925, 9600, 980)),
)


# In alternate groups of twenty counties, put the work surface closer to
# the path between field and porch. Avoid the two arrival footprints.
# Leave the third slot enough clearance to lift a tool from either side.
crossing = {
    'bale': (-305, 7980, 210), 'desk': (205, 7950, 160),
    'trunk': (85, 7970, -170)
}


def printing():
    exe = ROOT / 'engine/build/census'
    rows = subprocess.check_output([str(exe), '--work'], text=True).splitlines()
    entries = []
    for row in rows:
        county, i, j = map(int, row.split())
        t = stead(i, j)
        h = (i * 223431 ^ j * 1283113 ^ county * 137) & 0xffffffff
        side = -1 if h & 1 else 1
        for k, ((x, z, angle), number) in enumerate(zip(stations[t], TRADES[t])):
            h = (h * 1664525 + 1013904223) & 0xffffffff
            kind = KINDS[number-1]
            if (county-1)//20 % 2:
                x, z, angle = crossing.get(kind, (x, z, angle))
                if t == 3 and kind == 'broom':
                    x, z = 1280, 6940
            entries.append(dict(schema=1, id=f'work-{county:04d}-{kind}', site=[i,j],
                                slot=7+k, kind=kind, x=side*(x+h%221-110),
                                z=z+((h>>8)%241)-120, yaw=(side*angle+(h>>16)%391-195)%6283))
    lines = [encode(o).decode('ascii').strip() for o in entries]
    data = ('{"edition":"'+WORK+'","objects":[\n'+',\n'.join(lines)+'\n]}\n').encode()
    survey_edition(volume(data, WORK), WORK)
    print(Counter(o['kind'] for o in entries))
    return data


if __name__ == '__main__':
    data = printing()
    path = DEFAULT / 'editions' / (WORK+'.json')
    path.parent.mkdir(exist_ok=True)
    if path.exists():
        if path.read_bytes() != data:
            raise SystemExit('Conflicting local edition. Published records are immutable.')
    else:
        with path.open('xb') as stream:
            stream.write(data)
    print(path.name, len(data), 'bytes')

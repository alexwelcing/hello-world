"""Build the first printing of the county collection, offline and repeatable."""
import subprocess
from catalog import EDITION, ROOT, encode, volume, survey_edition

# Six joinery arrangements. Placements stay in the outer yard and
# outside the door approach. The assembly survives updates in Git.
recipes = [
    (7, 1550, 7430, 180), (8, -1460, 9030, 5620),
    (9, -1730, 5950, 296), (8, 1830, 8600, 360),
    (7, -1870, 7900, 4590), (9, 1540, 6350, 5840),
]


def printing(rows):
    entries = []
    for line in rows:
        no,i,j = map(int, line.split())
        h = (i*2654435761 ^ j*2246822519 ^ no*117) & 0xffffffff
        slot,x,z,yaw = recipes[h % len(recipes)]
        kind = ('stool','bench','fork')[slot-7]
        obj = dict(schema=1, id=f'county-{no:04d}-{kind}', site=[i,j], slot=slot,
                   kind=kind, x=x+(h>>3)%311-155, z=z+(h>>13)%361-180,
                   yaw=(yaw+(h>>21)%399-199)%6283)
        entries.append(obj)
    lines = [encode(obj).decode().rstrip() for obj in entries]
    data = ('{"edition":"'+EDITION+'","objects":[\n'+',\n'.join(lines)+'\n]}\n').encode()
    survey_edition(volume(data))
    return data


if __name__ == '__main__':
    rows = subprocess.check_output([str(ROOT/'engine/build/census'),'--index'],text=True).splitlines()
    packed = printing(rows)
    path = ROOT/'world/objects/editions'/(EDITION+'.json')
    path.parent.mkdir(exist_ok=True)
    if path.exists() and path.read_bytes()!=packed:
        raise SystemExit('Published editions are immutable. Issue a new edition instead.')
    path.write_bytes(packed)
    print(path.name, len(packed), 'bytes', len(local(ROOT/'world/objects')), 'total placements')

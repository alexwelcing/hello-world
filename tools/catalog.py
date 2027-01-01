#!/usr/bin/env python3
"""Author yard objects. Local validation and header generation need Python only.

Use existing Google Application Default Credentials for publish and pull.
Install google-auth and requests for those commands. No cloud access is
needed when building the game or loading a save.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parents[1]
DEFAULT = ROOT / 'world/objects'
HEADER = ROOT / 'engine/catalog.h'
PROJECT = 'witching-606c6'
COLLECTION = f'projects/{PROJECT}/databases/(default)/documents/ftlcGardenCreationsV1'
URL = 'https://firestore.googleapis.com/v1/' + COLLECTION
LIMIT, MAX_BYTES = 8192, 4096
KINDS = ('stool', 'bench', 'fork', 'crate', 'trunk', 'broom', 'tub', 'sawhorse',
         'mallet', 'bale', 'desk', 'pin')
TRADES = ((4, 5, 6), (7, 5, 6), (4, 8, 9), (10, 8, 6), (7, 11, 12), (4, 11, 9))


def stead(i, j):
    # Unsigned 32-bit arithmetic, shared with atlas.c and stead.js
    n = (i * 2654435761 ^ j * 2246822519 ^ 0x68495031) & 0xffffffff
    n = ((n ^ (n >> 16)) * 0x7feb352d) & 0xffffffff
    return (n ^ (n >> 15)) % len(TRADES)

FIELDS = {'schema', 'id', 'site', 'slot', 'kind', 'x', 'z', 'yaw'}


class Invalid(ValueError):
    pass


def require(valid, message):
    if not valid:
        raise Invalid(message)


def unique_fields(pairs):
    obj = dict(pairs)
    require(len(obj) == len(pairs), 'Repeated JSON property')
    return obj


def integer(value, low, high):
    return type(value) is int and low <= value <= high


def decode(data):
    require(len(data) <= MAX_BYTES, 'Object exceeds 4096 bytes')
    try:
        obj = json.loads(data.decode('utf-8'), object_pairs_hook=unique_fields)
    except Invalid:
        raise
    except (ValueError, RecursionError) as exc:
        raise Invalid('Expected UTF-8 JSON') from exc
    require(isinstance(obj, dict) and obj.keys() == FIELDS, 'Missing or unknown object properties')
    require(integer(obj['schema'], 1, 1), 'Expected schema 1')
    name = obj['id']
    require(isinstance(name, str) and len(name) <= 48 and re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', name),
            'Expected a lowercase slug of at most 48 characters')
    site = obj['site']
    require(isinstance(site, list) and len(site) == 2 and all(integer(v, -16384, 16383) for v in site),
            'Expected two signed 15-bit site coordinates')
    slot = obj['slot']
    require(integer(slot, 4, 9) and obj['kind'] in KINDS[(slot-4)%3::3], 'Slot and kind disagree')
    for field, low, high in [('x', -3450, 3450), ('z', 5200, 10500), ('yaw', 0, 6282)]:
        require(integer(obj[field], low, high), f'{field} must be an integer from {low} to {high}')
    return obj


def encode(obj):
    return (json.dumps(obj, sort_keys=True, separators=(',', ':')) + '\n').encode()


def address(obj):
    return (*obj['site'], obj['slot'])


def key(obj):
    i, j, slot = address(obj)
    return f'{i}_{j}_{slot}'


def identity(obj):
    # Position and yaw do not change an existing object's identity.
    i, j, slot = address(obj)
    label = f"objects/v1/{i}/{j}/{slot}.json:{obj['id']}"
    digest = hashlib.sha256(label.encode('ascii')).digest()
    return 1_000_000 + int.from_bytes(digest[:8], 'big') % (2**31 - 1_000_000)


def checked(objects):
    names, ids, occupied, sites = set(), set(), set(), {}
    for obj in objects:
        name = obj['id']
        require(len(names) < LIMIT, f'Catalogue exceeds {LIMIT} objects')
        require(address(obj) not in occupied, 'Slot already occupied at ' + key(obj))
        require(name not in names, 'Duplicate ID ' + name)
        require(identity(obj) not in ids, 'Integer identity collision at ' + name)
        others = sites.setdefault(tuple(obj['site']), [])
        for other in others:
            gap = (other['x'] - obj['x'])**2 + (other['z'] - obj['z'])**2
            require(gap >= 1350**2, f"{name} is within 1350 mm of {other['id']}")
        others.append(obj)
        names.add(name)
        ids.add(identity(obj))
        occupied.add(address(obj))
    return sorted((o for site in sites.values() for o in site), key=address)


def read(path):
    require(path.is_file() and not path.is_symlink() and path.suffix == '.json',
            f'Expected a regular .json file at {path}')
    try:
        with path.open('rb') as stream:
            return decode(stream.read(MAX_BYTES + 1))
    except Invalid as exc:
        raise Invalid(f'{path} — {exc}') from exc


# Large authored batches share one immutable Firestore document per edition.
# They expand into ordinary Creation records in the native compilation.
EDITION_LIMIT = 480_000
EDITION = 'county-01'
WORK = 'work-01'
EDITIONS = {EDITION: 1000, WORK: 3000}
EDITION_PATH = f'projects/{PROJECT}/databases/(default)/documents/ftlcGardenEditionsV1'


def volume(data, edition=EDITION):
    require(len(data) <= EDITION_LIMIT, 'Edition exceeds the transport limit')
    try:
        spec = json.loads(data.decode('utf-8'), object_pairs_hook=unique_fields)
    except (ValueError, RecursionError) as exc:
        raise Invalid('Invalid edition JSON') from exc
    require(edition in EDITIONS and isinstance(spec, dict) and spec.keys() == {'edition','objects'} and
            spec['edition'] == edition and isinstance(spec['objects'], list) and
            len(spec['objects']) == EDITIONS[edition], 'Incomplete or unexpected edition')
    objects = [decode(encode(o)) for o in spec['objects']]
    for k, obj in enumerate(objects):
        if edition == EDITION:
            require(obj['id'] == f"county-{k+1:04d}-{obj['kind']}" and obj['kind'] in KINDS[:3],
                    'Out of order county collection')
        else:
            require(obj['id'] == f"work-{k//3+1:04d}-{obj['kind']}" and obj['slot'] == 7+k%3 and
                    obj['kind'] == KINDS[TRADES[stead(*obj['site'])][k%3]-1],
                    'Work object disagrees with its setting or order')
    checked(objects)
    return objects


def local(directory):
    require(directory.is_dir(), f'Missing object directory {directory}')
    objects = [read(p) for p in sorted(directory.glob('*.json'))]
    for name in EDITIONS:
        edition = directory / 'editions' / (name + '.json')
        if edition.exists():
            require(edition.is_file() and not edition.is_symlink() and not edition.parent.is_symlink(),
                    'Invalid edition file')
            with edition.open('rb') as stream:
                objects.extend(volume(stream.read(EDITION_LIMIT + 1), name))
    return checked(objects)


def render(directory):
    entries = local(directory)
    require(entries, 'Cannot generate an empty catalogue')
    lines = ['// Generated by python3 tools/catalog.py generate', 'static const Creation creations[]={']
    for obj in entries:
        fields = (*address(obj), obj['x'], obj['z'], obj['yaw'], identity(obj), KINDS.index(obj['kind']) + 1)
        lines.append('    {' + ','.join(map(str, fields)) + '},')
    lines.extend(['};','static const unsigned short by_identity[]={'])
    order = sorted(range(len(entries)), key=lambda i: identity(entries[i]))
    for off in range(0, len(order), 18):
        lines.append('    ' + ','.join(map(str, order[off:off+18])) + ',')
    lines.extend(['};', 'static const int trades[6][3]={'])
    for kinds in TRADES:
        lines.append('    {' + ','.join(map(str, kinds)) + '},')
    return len(entries), '\n'.join(lines + ['};', '']).encode('ascii')


def generate(directory, output):
    count, data = render(directory)
    output.write_bytes(data)
    return count


def check(directory, output):
    count, data = render(directory)
    require(output.is_file() and output.read_bytes() == data,
            f'{output} differs from {directory}. Run python3 tools/catalog.py generate')
    return count


def session():
    try:
        import google.auth
        from google.auth.transport.requests import AuthorizedSession
    except ImportError as exc:
        raise Invalid('Install google-auth and requests to use remote storage') from exc
    try:
        credentials, _ = google.auth.default(scopes=['https://www.googleapis.com/auth/cloud-platform'])
        return AuthorizedSession(credentials)
    except Exception as exc:
        raise Invalid('Application Default Credentials unavailable') from exc


def request(client, params, document=None, *, endpoint=URL):
    # Never follow links from responses. Only the fixed collection is used
    # and the only write is an atomic createDocument, never a PATCH.
    try:
        response = client.request('POST' if document is not None else 'GET', endpoint,
                                  params=params, json=document,
                                  allow_redirects=False, timeout=30)
    except Exception as exc:
        raise Invalid('Firestore request failed. Check ADC and connectivity.') from exc
    if response.status_code == 409:
        raise Invalid('Slot already occupied. Pull and choose a new slot.')
    require(response.status_code == 200, f'Firestore HTTP {response.status_code}')
    try:
        obj = response.json()
    except ValueError as exc:
        raise Invalid('Malformed Firestore response') from exc
    require(isinstance(obj, dict), 'Expected a Firestore response object')
    return obj


def definition(doc):
    require(isinstance(doc, dict), 'Invalid Firestore document')
    fields = doc.get('fields')
    require(isinstance(fields, dict) and fields.keys() == {'definition'}, 'Expected only definition')
    field = fields['definition']
    require(isinstance(field, dict) and field.keys() == {'stringValue'} and
            isinstance(field['stringValue'], str) and field['stringValue'].isascii(),
            'Expected a JSON string field')
    obj = decode(field['stringValue'].encode('ascii'))
    require(doc.get('name') == COLLECTION + '/' + key(obj), 'Document path and contents disagree')
    return obj


def remote(client):
    params = {'pageSize': 500}
    seen, entries = set(), []
    while True:
        page = request(client, params.copy())
        docs = page.get('documents', [])
        require(isinstance(docs, list) and len(docs) + len(entries) <= LIMIT, 'Invalid catalogue size')
        entries.extend(definition(doc) for doc in docs)
        token = page.get('nextPageToken')
        if token is None:
            return checked(entries)
        require(isinstance(token, str) and token and token not in seen, 'Invalid pagination token')
        seen.add(token)
        params['pageToken'] = token


def publish(client, obj, editions=()):
    checked([*remote(client), *editions, obj])
    # createDocument also protects against another writer taking the slot
    # between listing and creation. Pull rechecks cross-slot spacing.
    field = {'stringValue': encode(obj).decode('ascii').rstrip()}
    created = request(client, {'documentId': key(obj)}, {'fields': {'definition': field}})
    require(definition(created) == obj, 'Unexpected created document')
    return key(obj)


def pull(client, directory):
    objects = remote(client)
    existing = {address(o): o for o in local(directory)} if directory.exists() else {}
    new = [o for o in objects if o != existing.get(address(o))]
    checked([*existing.values(), *new])
    for obj in new:
        path = directory / (obj['id'] + '.json')
        require(not path.exists() and not path.is_symlink(), f'Local filename conflict at {path}')
    directory.mkdir(parents=True, exist_ok=True)
    for obj in new:
        with (directory / (obj['id'] + '.json')).open('xb') as stream:
            stream.write(encode(obj))
    return len(new)


def survey_edition(objects, edition=EDITION):
    exe = ROOT / 'engine/build/census'
    require(exe.is_file(), 'Build the native index with make -C engine build/census')
    rows = subprocess.check_output([str(exe), '--work' if edition == WORK else '--index'],
                                   text=True).splitlines()
    require(len(rows) == 1000 and len(objects) == EDITIONS[edition], 'Incomplete native county index')
    width = len(objects) // 1000
    for k, row in enumerate(rows):
        for obj in objects[k*width:(k+1)*width]:
            require(list(map(int, row.split())) == [k+1, *obj['site']], 'Edition disagrees with native index')


def publish_edition(client, data, edition=EDITION):
    objects = volume(data, edition)
    survey_edition(objects, edition)
    others = [o for name in EDITIONS if name != edition
              for o in volume((DEFAULT/'editions'/(name+'.json')).read_bytes(), name)]
    checked([*remote(client), *others, *objects])
    doc = {'fields':{'catalogue':{'stringValue':data.decode('utf-8')}}}
    result = request(client, {'documentId':edition}, doc,
                     endpoint='https://firestore.googleapis.com/v1/'+EDITION_PATH)
    require(result.get('name') == EDITION_PATH+'/'+edition and result.get('fields') == doc['fields'],
            'Unexpected Firestore edition response')


def read_edition(client, edition=EDITION):
    name = EDITION_PATH + '/' + edition
    result = request(client, {}, endpoint='https://firestore.googleapis.com/v1/'+name)
    require(result.get('name') == name, 'Unexpected edition path')
    try:
        fields = result['fields']
        require(set(fields) == {'catalogue'} and set(fields['catalogue']) == {'stringValue'},
                'Unexpected edition fields')
        data = fields['catalogue']['stringValue'].encode('utf-8')
    except (AttributeError, KeyError, TypeError, UnicodeError) as exc:
        raise Invalid('Expected an edition document') from exc
    objects = volume(data, edition)
    survey_edition(objects, edition)
    return data


def pull_edition(client, directory, edition=EDITION):
    data = read_edition(client, edition)
    target = directory / 'editions' / (edition + '.json')
    require(not target.parent.is_symlink() and not target.is_symlink(), 'Invalid edition path')
    existing = local(directory) if directory.exists() else []
    if target.exists():
        require(target.read_bytes() == data, 'Local and hosted editions differ')
        return 0
    objects = volume(data, edition)
    checked([*existing, *objects])
    target.parent.mkdir(parents=True, exist_ok=True)
    # A hard link makes the fully written file visible in one operation and
    # never replaces a concurrent author's work.
    with NamedTemporaryFile(dir=target.parent) as f:
        f.write(data)
        f.flush()
        target.hardlink_to(f.name)
    return len(objects)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='action', required=True)
    for command in ['validate', 'pull', 'pull-edition', 'generate', 'check']:
        p = commands.add_parser(command)
        p.add_argument('directory', type=Path, nargs='?', default=DEFAULT)
        if command == 'pull-edition':
            p.add_argument('--edition', choices=EDITIONS, default=EDITION)
        if command in ('generate', 'check'):
            p.add_argument('--output', type=Path, default=HEADER)
    commands.add_parser('publish').add_argument('file', type=Path)
    for action in ('publish-edition', 'verify-edition'):
        commands.add_parser(action).add_argument('--edition', choices=EDITIONS, default=EDITION)
    args = parser.parse_args()
    try:
        if args.action == 'validate':
            print('Validated', len(local(args.directory)), 'objects')
        elif args.action == 'generate':
            print('Generated', generate(args.directory, args.output), 'entries in', args.output)
        elif args.action == 'check':
            print('Matched', check(args.directory, args.output), 'entries in', args.output)
        elif args.action == 'pull-edition':
            with session() as client:
                print('Downloaded', pull_edition(client, args.directory, args.edition), args.edition, 'objects')
        elif args.action in ('publish-edition','verify-edition'):
            check(DEFAULT, HEADER)
            data = (DEFAULT/'editions'/(args.edition+'.json')).read_bytes()
            with session() as client:
                if args.action == 'publish-edition':
                    publish_edition(client, data, args.edition)
                require(read_edition(client, args.edition) == data, 'Local and hosted editions differ')
                print('Verified', args.edition, 'in Firestore,', EDITIONS[args.edition], 'objects')
        elif args.action == 'publish':
            obj = read(args.file)
            # A draft can already be in the checked-out collection. Validate
            # against shipped county placements, even when working offline.
            editions = []
            for name in EDITIONS:
                path = DEFAULT / 'editions' / (name + '.json')
                require(path.is_file(), f'Pull {name} before publishing')
                editions.extend(volume(path.read_bytes(), name))
            checked([*editions, obj])
            garden = ROOT / 'engine/build/garden'
            require(garden.is_file(), 'Build the native survey first with make -C engine build/garden')
            result = subprocess.run([str(garden), 'lot', *map(str, obj['site'])], check=False)
            require(result.returncode != 1, 'The selected site has no house')
            require(result.returncode == 0, 'Survey failed. Rebuild with make -C engine build/garden')
            with session() as client:
                print('Created', publish(client, obj, editions))
        else:
            with session() as client:
                print('Downloaded', pull(client, args.directory), 'new objects')
    except (Invalid, OSError, subprocess.CalledProcessError) as exc:
        print(exc, file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())

"""Check or read back the matched county study. No player files or runtime SDK."""
from pathlib import Path
import argparse
import hashlib
import json
import sys
import catalog

ROOT = Path.cwd()
REPORT = ROOT / 'world/evaluations/county-01.json'
NAME = 'county-01'
COLLECTION = f'projects/{catalog.PROJECT}/databases/(default)/documents/ftlcGardenStudiesV1'
URL = 'https://firestore.googleapis.com/v1/' + COLLECTION


def expected():
    data = REPORT.read_bytes()
    catalog.require(0 < len(data) < 10000, 'Invalid study size')
    digest = hashlib.sha256(data).hexdigest()
    catalog.require(digest == '8ae3616dd6d564e69719eaf0983ed50c0c453e5a22a5683c402a4a030a0308bd', 'Study does not match the reviewed edition')
    study = json.loads(data)
    return {'fields': {
        'sha256': {'stringValue': digest},
        'revision': {'stringValue': study['revision']},
        'pairs': {'integerValue': str(study['pairs'])},
        'edition': {'stringValue': NAME},
        'results': {'stringValue': data.decode('utf-8')},
    }}


def check(doc, fields):
    catalog.require(doc.get('name') == COLLECTION + '/' + NAME and doc.get('fields') == fields,
                    'Unexpected evaluation path or content')


def sync(client, document, create):
    if create:
        result = catalog.request(client, {'documentId': NAME}, document, endpoint=URL)
        check(result, document['fields'])
    stored = catalog.request(client, {}, endpoint=URL + '/' + NAME)
    check(stored, document['fields'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['check', 'verify', 'publish'])
    args = parser.parse_args()
    try:
        doc = expected()
        if args.action != 'check':
            with catalog.session() as client:
                sync(client, doc, args.action == 'publish')
        print('Verified', NAME, 'matched evaluation', args.action, doc['fields']['sha256']['stringValue'])
        return 0
    except (catalog.Invalid, OSError) as error:
        print(error, file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())

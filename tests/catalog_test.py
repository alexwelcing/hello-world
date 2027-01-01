"""Offline catalogue tests. Run with python3 -B tests/catalog_test.py."""
from pathlib import Path
import io
import json
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import catalog as c

FIRST = dict(schema=1, id='orchard-fork', site=[3, 11], slot=9, kind='fork', x=-1600, z=6000, yaw=375)
SECOND = dict(FIRST, id='bench', slot=5, kind='bench', x=-250)


def document(obj):
    field = {'stringValue': c.encode(obj).decode('ascii').rstrip()}
    return {'name': c.COLLECTION + '/' + c.key(obj), 'fields': {'definition': field}}


def client(*responses):
    fake = Mock()

    def response(item):
        reply = Mock(status_code=item if isinstance(item, int) else 200)
        reply.json.return_value = item
        return reply

    fake.request.side_effect = [response(o) for o in responses]
    return fake


class Catalog(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.directory = Path(tmp.name)
        self.path = self.directory / 'orchard-fork.json'
        self.path.write_bytes(c.encode(FIRST))

    def test_strict_schema(self):
        self.assertEqual(c.decode(c.encode(FIRST)), FIRST)
        for changes in [dict(site=[-16385, 11]), dict(site=[1, 16384]), dict(site=[1]),
                        dict(slot=3), dict(kind='bench'), dict(slot=4.0), dict(schema=True),
                        dict(x=True), dict(x=3451), dict(z=5199), dict(yaw=6283), dict(extra=0),
                        dict(id='x' * 49), dict(id='../a'), dict(id='UPPER')]:
            with self.subTest(changes=changes), self.assertRaises(c.Invalid):
                c.decode(c.encode(dict(FIRST, **changes)))
        for data in [b'[]', b'{"schema":1,"schema":1}', b'\xff', b' ' * 4097, b'{}']:
            with self.assertRaises(c.Invalid):
                c.decode(data)

    def test_collisions_and_separation(self):
        self.assertEqual(c.checked([FIRST, SECOND]), [SECOND, FIRST])
        for change in [dict(x=-251), dict(id=FIRST['id']), dict(slot=9, kind='fork')]:
            with self.assertRaises(c.Invalid):
                c.checked([FIRST, dict(SECOND, **change)])
        with patch.object(c, 'identity', return_value=1234567), self.assertRaises(c.Invalid):
            c.checked([FIRST, SECOND])
        with patch.object(c, 'LIMIT', 1), self.assertRaises(c.Invalid):
            c.checked([FIRST, SECOND])

    def test_stable_header(self):
        header = self.directory / 'catalog.h'
        self.assertEqual(c.identity(dict(FIRST, yaw=2000)), 1380655494)
        (self.directory / 'second.json').write_bytes(c.encode(SECOND))
        self.assertEqual(c.generate(self.directory, header), 2)
        lines = header.read_text().splitlines()
        self.assertIn('{3,11,5,', lines[2])
        self.assertIn('{3,11,9,-1600,6000,375,1380655494,3}', lines[3])

    def test_checked_in_catalogue(self):
        self.assertGreater(c.check(c.DEFAULT, c.HEADER), 0)
        header = self.directory / 'catalog.h'
        c.generate(self.directory, header)
        header.write_bytes(header.read_bytes() + b' ')
        with self.assertRaises(c.Invalid):
            c.check(self.directory, header)

    def test_cli_rejects_empty_lot_before_adc(self):
        garden = self.directory / 'engine/build/garden'
        garden.parent.mkdir(parents=True)
        garden.touch()
        with patch.object(c, 'ROOT', self.directory), patch.object(c, 'session') as session, \
                patch.object(sys, 'argv', ['catalog.py', 'publish', str(self.path)]), \
                patch.object(c.subprocess, 'run', return_value=Mock(returncode=1)) as run, \
                patch.object(sys, 'stderr', io.StringIO()):
            self.assertEqual(c.main(), 1)
            run.assert_called_once_with([str(garden), 'lot', '3', '11'], check=False)
            session.assert_not_called()

    def test_publish_immutable(self):
        fake = client({}, document(FIRST))
        self.assertEqual(c.publish(fake, c.read(self.path)), '3_11_9')
        call = fake.request.call_args
        url = ('https://firestore.googleapis.com/v1/projects/witching-606c6/'
               'databases/(default)/documents/ftlcGardenCreationsV1')
        self.assertEqual(call.args, ('POST', url))
        self.assertEqual(call.kwargs['params'], {'documentId': '3_11_9'})
        self.assertEqual(call.kwargs['json'], {'fields': document(FIRST)['fields']})
        self.assertFalse(call.kwargs['allow_redirects'])
        with self.assertRaises(c.Invalid):
            c.publish(client({}, 409), c.read(self.path))

    def test_publish_checks_remote_before_upload(self):
        for obj in [FIRST, dict(SECOND, x=-251)]:
            fake = client({'documents': [document(obj)]})
            with self.assertRaises(c.Invalid):
                c.publish(fake, c.read(self.path))
            self.assertTrue(all(call.args[0] == 'GET' for call in fake.request.call_args_list))

    def test_edition(self):
        source = c.DEFAULT / 'editions' / (c.EDITION+'.json')
        data = source.read_bytes()
        doc = {'name': c.EDITION_PATH+'/'+c.EDITION,
               'fields': {'catalogue': {'stringValue': data.decode()}}}
        self.assertEqual(len(c.volume(data)), 1000)
        with patch.object(c, 'survey_edition') as survey:
            fake = client({}, doc, doc, doc)
            c.publish_edition(fake, data)
            post = fake.request.call_args_list[1]
            self.assertEqual(post.args, ('POST', 'https://firestore.googleapis.com/v1/'+c.EDITION_PATH))
            self.assertEqual(post.kwargs['params'], {'documentId': c.EDITION})
            self.assertEqual(c.pull_edition(fake, self.directory), 1000)
            self.assertEqual(c.pull_edition(fake, self.directory), 0)
            self.assertEqual(survey.call_count, 3)
            self.assertEqual(len(c.local(self.directory)), 1001)
            target = self.directory / 'editions' / source.name
            self.assertEqual(target.read_bytes(), data)
            target.write_bytes(data+b' ')
            with self.assertRaises(c.Invalid):
                c.pull_edition(client(doc), self.directory)
            self.assertEqual(target.read_bytes(), data+b' ')
        for bad in [dict(doc, name='other'), dict(doc, fields={}),
                    dict(doc, fields=dict(doc['fields'], extra=1)), 403]:
            with self.assertRaises(c.Invalid):
                c.read_edition(client(bad))

    def test_invalid_editions(self):
        data = (c.DEFAULT / 'editions' / (c.EDITION+'.json')).read_bytes()
        spec = json.loads(data)
        objects = spec['objects']
        for change in [dict(edition='other'), dict(extra=True), dict(objects=objects[:-1]),
                       dict(objects=objects[::-1]), dict(objects=[{},*objects[1:]])]:
            with self.assertRaises(c.Invalid):
                c.volume(c.encode(dict(spec, **change)))
        for bad in [b' '*(c.EDITION_LIMIT+1), b'[]', b'{"edition":1,"edition":1}']:
            with self.assertRaises(c.Invalid):
                c.volume(bad)

    def test_work(self):
        data = (c.DEFAULT / 'editions' / 'work-01.json').read_bytes()
        self.assertEqual(len(c.volume(data, c.WORK)), 3000)
        with self.assertRaises(c.Invalid):
            c.volume(data)  # An edition may never be promoted under another ID.
        spec = json.loads(data)
        records = spec['objects']
        self.assertEqual(set(o['kind'] for o in records), set(c.KINDS[3:]))
        for change in [dict(id='work-0001-crate', kind='crate'), dict(slot=4),
                       dict(x=records[1]['x'], z=records[1]['z'])]:
            with self.assertRaises(c.Invalid):
                c.volume(c.encode(dict(spec, objects=[dict(records[0], **change), *records[1:]])), c.WORK)
        doc = {'name': c.EDITION_PATH+'/work-01', 'fields':{'catalogue':{'stringValue':data.decode()}}}
        with patch.object(c, 'survey_edition'):
            fake = client({}, doc, doc, doc)
            c.publish_edition(fake, data, c.WORK)
            self.assertEqual(fake.request.call_args.kwargs['params'], {'documentId': 'work-01'})
            self.assertEqual(c.pull_edition(fake, self.directory, c.WORK), 3000)
            self.assertEqual(c.pull_edition(fake, self.directory, c.WORK), 0)
        fake = client({})
        with self.assertRaises(c.Invalid):
            c.publish(fake, dict(records[0], slot=4, id='near-kitchen'), records)
        self.assertEqual(fake.request.call_count, 1)

    def test_paged_pull(self):
        fake = client({'documents': [document(FIRST)], 'nextPageToken': 'page2'},
                      {'documents': [document(SECOND)]})
        self.assertEqual(c.pull(fake, self.directory), 1)
        self.assertEqual(c.local(self.directory), [SECOND, FIRST])
        self.assertEqual(fake.request.call_args.kwargs['params']['pageToken'], 'page2')
        self.assertTrue(all(call.args == ('GET', c.URL) for call in fake.request.call_args_list))

    def test_bad_metadata_or_contents_leave_local_intact(self):
        doc = document(FIRST)
        for bad in [dict(doc, name=doc['name'].replace(c.PROJECT, 'other')),
                    dict(doc, name=doc['name'].replace('(default)', 'other')),
                    dict(doc, name=c.COLLECTION + '/3_11_8'),
                    dict(doc, fields=dict(doc['fields'], extra={})),
                    dict(doc, fields={'definition': {'integerValue': '1'}}),
                    dict(doc, fields={'definition': {'stringValue': 'not-json'}}),
                    document(dict(FIRST, yaw=20))]:
            with self.assertRaises(c.Invalid):
                c.pull(client({'documents': [bad]}), self.directory)
            self.assertEqual(c.local(self.directory), [FIRST])

    def test_incomplete_or_oversized_listing(self):
        page = {'documents': [document(SECOND)], 'nextPageToken': 'n'}
        for fake in [client(page, 403), client(page, dict(nextPageToken='n')),
                     client({'documents': [document(FIRST)] * (c.LIMIT + 1)})]:
            with self.assertRaises(c.Invalid):
                c.pull(fake, self.directory)
            self.assertEqual(c.local(self.directory), [FIRST])


if __name__ == '__main__':
    unittest.main()

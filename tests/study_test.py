"""Exercise the release record against an in-memory Firestore transport."""
import sys
from pathlib import Path
from unittest.mock import Mock
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import study_store as store
from catalog import Invalid


class Study(unittest.TestCase):
    def setUp(self):
        self.doc = store.expected()
        self.ok = Mock(status_code=200)
        self.ok.json.return_value = dict(self.doc, name=store.COLLECTION+'/'+store.NAME)

    def test_read(self):
        fake = Mock()
        fake.request.return_value = self.ok
        store.sync(fake, self.doc, False)
        self.assertEqual(fake.request.call_args.args, ('GET', store.URL+'/'+store.NAME))

    def test_fail_closed(self):
        fake = Mock()
        for wrong in [dict(self.doc, name='wrong'), dict(self.ok.json(), fields={})]:
            fake.request.return_value = Mock(status_code=200)
            fake.request.return_value.json.return_value = wrong
            with self.assertRaises(Invalid):
                store.sync(fake, self.doc, False)
        fake.request.return_value = Mock(status_code=409)
        with self.assertRaises(Invalid):
            store.sync(fake, self.doc, True)

    def test_publish_and_read_back(self):
        fake = Mock()
        fake.request.return_value = self.ok
        store.sync(fake, self.doc, True)
        post, read = fake.request.call_args_list
        self.assertEqual(post.args, ('POST', store.URL))
        self.assertEqual(post.kwargs['params'], {'documentId': store.NAME})
        self.assertEqual(read.args, ('GET', store.URL+'/'+store.NAME))
        self.assertFalse(post.kwargs['allow_redirects'])


if __name__ == '__main__':
    unittest.main()

import unittest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from packages import pack, unpack


class SignedPackageTests(unittest.TestCase):
    def test_signature_and_component_checks(self):
        key = Ed25519PrivateKey.generate()
        files = {
            "package.json": b'{"version":"1.0.0"}',
            "server/start.mjs": b"server",
            "dist/index.html": b"<!doctype html>",
        }
        packed = pack("web", "1.0.0", "any", files, key)
        public = key.public_key()
        self.assertEqual(unpack(packed, "web", "amd64", public), ("1.0.0", files))
        with self.assertRaises(Exception):
            unpack(packed[:-1] + bytes([packed[-1] ^ 1]), "web", "amd64", public)
        with self.assertRaises(Exception):
            unpack(packed, "core", "amd64", public)


if __name__ == "__main__":
    unittest.main()

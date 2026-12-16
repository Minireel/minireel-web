"""Create signed update archives and the immutable Docker seed."""
import base64
import json
import os
import sys
from pathlib import Path
from urllib.request import urlopen

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from packages import (CORE_VERSION, CORE_HASH, LIMIT, asset_name, core_files, pack, unpack,
                      write_files)


def publish(component, number, arch, files):
    key = Ed25519PrivateKey.from_private_bytes(base64.b64decode(os.environ["MINIREEL_RELEASE_KEY"]))
    blob = pack(component, number, arch, files, key)
    unpack(blob, component, arch)
    Path("release").mkdir(exist_ok=True)
    (Path("release") / asset_name(component, number, arch, True)).write_bytes(blob)


if __name__ == "__main__":
    number = json.loads(Path("package.json").read_text())["version"]
    if sys.argv[1] == "web":
        files = {f.as_posix(): f.read_bytes() for f in [
            Path("package.json"), *Path("dist").rglob("*"), *Path("server").glob("*.mjs")
        ] if f.is_file() and not f.name.endswith(".test.mjs")}
        publish("web", number, "any", files)
    else:
        arch = sys.argv[2]
        number = CORE_VERSION
        filename = asset_name("core", number, arch)
        cache = Path(".minireel") / filename
        if not cache.exists():
            cache.parent.mkdir(exist_ok=True)
            with urlopen(f"https://github.com/Amor5207/lvguo-core/releases/download/v{CORE_VERSION}/{filename}", timeout=45) as response:
                cache.write_bytes(response.read(LIMIT + 1))
        files = core_files(cache.read_bytes(), CORE_HASH[arch])
        if sys.argv[1] == "seed":
            write_files(Path("seed") / arch, files)
        elif sys.argv[1] == "core":
            publish("core", number, arch, files)
        else:
            raise SystemExit("Expected web, seed or core")

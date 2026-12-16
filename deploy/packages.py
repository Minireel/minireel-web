"""Release format shared by the image builder, CI signer and Linux supervisor."""
import base64
import hashlib
import io
import json
import re
import tarfile
import zipfile
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

LIMIT = 24 * 1024 * 1024
CORE_FILES = {"lvguo-web", "liblvguo_core.so"}
CORE_VERSION = "3.3.5"
CORE_HASH = {
    "amd64": "956a02db1f423857fec1afc83fd4641495e2e1d0e512f7eb23958f202b53fbcf",
    "arm64": "7f86736958055eff412b376bd2032d9b8bdcbd62b172d3b9aa15e3286e419717",
}
PUBLIC_KEY = Ed25519PublicKey.from_public_bytes(
    base64.b64decode(Path(__file__).with_name("release.pub").read_bytes()))


def version(value):
    if not isinstance(value, str) or not re.fullmatch(r"(0|[1-9]\d{0,8})(\.(0|[1-9]\d{0,8})){2}", value, re.ASCII):
        raise ValueError("Invalid release version")
    return tuple(map(int, value.split(".")))


def asset_name(component, number, arch, offline=False):
    version(number)
    if component == "web":
        return f"minireel-web-{number}-linux.zip"
    if offline:
        return f"lvguo-core-{number}-linux-{arch}.zip"
    return f"lvguo-web-{number}-linux-{arch}.tar.gz"


def core_files(blob, sha256):
    if len(blob) > LIMIT or hashlib.sha256(blob).hexdigest() != sha256:
        raise ValueError("Core checksum mismatch")
    result = {}
    with tarfile.open(fileobj=io.BytesIO(blob), mode="r:gz") as archive:
        for entry in archive:
            if entry.name in CORE_FILES:
                if not entry.isfile() or entry.name in result or not 0 < entry.size <= LIMIT:
                    raise ValueError("Invalid Core file")
                result[entry.name] = archive.extractfile(entry).read()
    if result.keys() != CORE_FILES:
        raise ValueError("Core package incomplete")
    return result


def pack(component, number, arch, files, private_key):
    # Sign a ZIP with an empty comment. Store the signature in the ZIP comment.
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("release.json", json.dumps({
            "format": 1, "component": component, "version": number, "arch": arch,
        }))
        for name, content in sorted(files.items()):
            archive.writestr(name, content)
    raw = bytearray(data.getvalue())
    raw[-2:] = b"\x00\x00"
    signed = bytes(raw)
    raw[-2:] = b"\x40\x00"
    return bytes(raw) + private_key.sign(signed)


def unpack(blob, component, arch, public_key=PUBLIC_KEY):
    if not 86 <= len(blob) <= LIMIT or blob[-66:-64] != b"\x40\x00" or blob[-86:-82] != b"PK\x05\x06":
        raise ValueError("Missing signature")
    raw = bytearray(blob[:-64])
    raw[-2:] = b"\x00\x00"
    public_key.verify(blob[-64:], bytes(raw))
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        entries = archive.infolist()
        if len(entries) > 3000 or sum(e.file_size for e in entries) > 64 * 1024 * 1024:
            raise ValueError("Package too large")
        if len(set(archive.namelist())) != len(entries):
            raise ValueError("Duplicate filename")
        meta = json.loads(archive.read("release.json"))
        number = meta["version"]
        version(number)
        if meta != {"format": 1, "version": number, "component": component,
                    "arch": arch if component == "core" else "any"}:
            raise ValueError("Wrong component or architecture")
        files = {e.filename: archive.read(e) for e in entries if e.filename != "release.json"}
        if component == "core":
            if files.keys() != CORE_FILES:
                raise ValueError("Invalid Core files")
        else:
            if not {"package.json", "dist/index.html", "server/start.mjs"} <= files.keys():
                raise ValueError("Web package incomplete")
            if json.loads(files["package.json"])["version"] != number:
                raise ValueError("Web version mismatch")
            for name in files:
                if name == "package.json":
                    continue
                if not re.fullmatch(r"(?:server|dist)/[a-zA-Z0-9_@./+-]+", name) or any(
                        not part or part.startswith(".") for part in name.split("/")):
                    raise ValueError("Unexpected path")
    return number, files


def write_files(folder, files):
    for name, content in files.items():
        path = folder / name
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("xb") as target:
            target.write(content)
        if name == "lvguo-web":
            path.chmod(0o755)

"""Only fetch GitHub assets selected by the server, never client URLs."""
import hashlib
import json
import os
from urllib.request import Request, urlopen

from packages import LIMIT, asset_name, core_files, unpack, version

REPOS = {"web": "Minireel/minireel-web", "core": "Amor5207/lvguo-core"}


def github(component, endpoint, binary=False):
    headers = {"User-Agent": "MiniReel-Web", "Accept": "application/octet-stream" if binary else "application/vnd.github+json"}
    req = Request(f"https://api.github.com/repos/{REPOS[component]}/releases/{endpoint}", headers=headers)
    if component == "web" and os.getenv("MINIREEL_GITHUB_TOKEN"):
        # urllib does not copy unredirected headers to release storage hosts.
        req.add_unredirected_header("Authorization", "Bearer " + os.environ["MINIREEL_GITHUB_TOKEN"])
    with urlopen(req, timeout=30 if binary else 10) as response:
        blob = response.read((LIMIT if binary else 2**20) + 1)
    if len(blob) > (LIMIT if binary else 2**20):
        raise ValueError("Oversized asset")
    return blob if binary else json.loads(blob)


def latest(component, arch):
    release = github(component, "latest")
    number = release["tag_name"].removeprefix("v")
    version(number)
    name = asset_name(component, number, arch)
    asset = next(a for a in release["assets"] if a["name"] == name)
    return number, asset


def download(component, arch, expected):
    number, asset = latest(component, arch)
    if number != expected:
        raise ValueError("Release changed")
    blob = github(component, "assets/" + str(int(asset["id"])), True)
    digest = hashlib.sha256(blob).hexdigest()
    if asset.get("digest") != "sha256:" + digest:
        raise ValueError("Release checksum mismatch")
    if component == "core":
        return number, core_files(blob, digest)
    actual, files = unpack(blob, component, arch)
    if actual != number:
        raise ValueError("Version mismatch")
    return actual, files

"""Run Web and Core as unprivileged children. Commit only healthy releases."""
import hashlib
import hmac
import json
import os
import secrets
import shutil
import signal
import subprocess
import tempfile
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen

from packages import CORE_VERSION, LIMIT, unpack, version, write_files
from releases import download, latest

ROOT = Path("/data/updates")
ARCH = {"x86_64": "amd64", "aarch64": "arm64"}[os.uname().machine]
TOKEN = secrets.token_hex(32)
SEEDS = {"core": Path("/opt/lvguo"), "web": Path("/opt/minireel")}
BUNDLED = {"core": CORE_VERSION, "web": json.loads((SEEDS["web"] / "package.json").read_text())["version"]}
HEALTH = {"core": "http://127.0.0.1:8780/api/capabilities", "web": "http://127.0.0.1:8787/admin"}
children = {}
pending = None
running = True


def save():
    temporary = ROOT / ".state"
    temporary.write_text(json.dumps(state))
    temporary.replace(ROOT / "state.json")


def location(component, number):
    return SEEDS[component] if number == BUNDLED[component] else ROOT / f"{component}-{number}"


def start(component, number):
    folder = location(component, number)
    if component == "web":
        env = {k: v for k, v in os.environ.items() if k != "MINIREEL_GITHUB_TOKEN"}
        env["MINIREEL_UPDATER_TOKEN"] = TOKEN
        cmd = ["node", "server/start.mjs"]
    else:
        env = {k: os.environ[k] for k in ("PATH", "HOME", "LANG") if k in os.environ}
        cmd = [str(folder / "lvguo-web"), "--listen", "127.0.0.1:8780", "--data-dir", "/data/core",
               "--update-mode", "disabled", "--core", str(folder / "liblvguo_core.so")]
    child = subprocess.Popen(cmd, cwd=folder, env=env)
    children[component] = child
    for _ in range(60):
        if child.poll() is not None or not running:
            break
        try:
            with urlopen(HEALTH[component], timeout=1) as response:
                if response.status == 200:
                    return
        except OSError:
            pass
        time.sleep(0.25)
    raise RuntimeError(f"{component} failed startup check")


def stop(component):
    child = children.get(component)
    if child and child.poll() is None:
        child.terminate()
        try:
            child.wait(5)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait()


def activate(component, number, files):
    previous = state["installed"][component]
    target = location(component, number)
    staging = Path(tempfile.mkdtemp(dir=ROOT, prefix=".candidate-"))
    try:
        try:
            write_files(staging, files)
            if target.exists():
                shutil.rmtree(target)
            staging.replace(target)
        finally:
            shutil.rmtree(staging, ignore_errors=True)
        stop(component)
        start(component, number)
        state["installed"][component] = number
        state["last"] = f"{component} v{number} 更新成功"
        save()
    except Exception as exc:
        print("Activation failed:", type(exc).__name__)
        state["installed"][component] = previous
        state["last"] = f"{component} v{number} 更新失败，已恢复 v{previous}"
        stop(component)
        start(component, previous)
        save()
    print(state["last"])
    active = state["installed"][component]
    keep = {location(component, active), location(component, previous)}
    for directory in ROOT.glob(component + "-*"):
        if directory.is_dir() and directory not in keep:
            shutil.rmtree(directory, ignore_errors=True)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def reply(self, status, **value):
        data = json.dumps({"ok": status == 200, **value}).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        global pending
        if not hmac.compare_digest(self.headers.get("X-Update-Key", ""), TOKEN):
            return self.reply(403, error="拒绝访问")
        action, _, component = self.path.lstrip("/").partition("/")
        if action == "status":
            return self.reply(200, enabled=True, arch=ARCH, **state)
        if action == "check":
            updates = {}
            for name in SEEDS:
                try:
                    number, _ = latest(name, ARCH)
                    updates[name] = {"version": number, "available": version(number) > version(state["installed"][name])}
                except HTTPError as exc:
                    updates[name] = {"error": f"GitHub HTTP {exc.code}" + ("，请检查仓库读取权限" if name == "web" else "")}
                except Exception:
                    updates[name] = {"error": "无法获取匹配此架构的发行包，请检查网络和 Release"}
            return self.reply(200, enabled=True, arch=ARCH, latest=updates, **state)
        if component not in SEEDS or action not in ("upload", "apply"):
            return self.reply(400, error="无效的更新操作")
        size = int(self.headers.get("Content-Length", 0))
        if not 0 < size <= (LIMIT if action == "upload" else 1024):
            return self.reply(413, error="更新包大小无效")
        upload = ROOT / (component + ".zip")
        try:
            data = self.rfile.read(size)
            if action == "upload":
                number, files = unpack(data, component, ARCH)
                checksum = hashlib.sha256(data).hexdigest()
                tmp = upload.with_suffix(".tmp")
                tmp.write_bytes(data)
                tmp.replace(upload)
                return self.reply(200, version=number, checksum=checksum)
            info = json.loads(data)
            if "checksum" in info:
                blob = upload.read_bytes()
                if info["checksum"] != hashlib.sha256(blob).hexdigest():
                    return self.reply(409, error="上传包已变化，请重新上传")
                number, files = unpack(blob, component, ARCH)
            else:
                number, files = download(component, ARCH, info["version"])
            if number != info["version"] or version(number) <= version(state["installed"][component]):
                return self.reply(409, error="只能安装已确认且高于当前版本的更新包")
            pending = (component, number, files)
            self.reply(200, accepted=True)
        except HTTPError as exc:
            self.reply(502, error=f"GitHub 下载失败，HTTP {exc.code}")
        except Exception as exc:
            print("Update rejected:", type(exc).__name__)
            self.reply(400, error="校验失败，请检查发布签名、组件、架构及版本" if action == "upload" else "下载或校验失败，请重新检查更新")


def shutdown(*_):
    global running
    running = False


if __name__ == "__main__":
    os.umask(0o077)
    ROOT.mkdir(parents=True, exist_ok=True)
    state = {"installed": BUNDLED.copy(), "last": ""}
    if (ROOT / "state.json").exists():
        state = json.loads((ROOT / "state.json").read_text())
    signal.signal(signal.SIGTERM, shutdown)
    signal.signal(signal.SIGINT, shutdown)
    with HTTPServer(("127.0.0.1", 8790), Handler) as server:
        server.timeout = 0.4
        try:
            for name in SEEDS:
                if version(state["installed"][name]) < version(BUNDLED[name]):
                    state["installed"][name] = BUNDLED[name]
                start(name, state["installed"][name])
            save()
            os.environ.pop("MINIREEL_ADMIN_PASSWORD", None)
            while running:
                server.handle_request()
                if pending:
                    activate(*pending)
                    pending = None
                if any(child.poll() is not None for child in children.values()):
                    raise RuntimeError("Service stopped unexpectedly")
        finally:
            for name in children:
                stop(name)

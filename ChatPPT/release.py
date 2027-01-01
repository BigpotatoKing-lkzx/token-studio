"""Create local Windows release archives using explicit input lists. No downloads or uploads."""
import argparse
import hashlib
import json
import re
import zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parent
VERSION = "0.6.5"
APP = "ChatPPT"
BASE = APP + "-" + VERSION
FULL = BASE + "-Windows-x64.zip"
PATCH = BASE + "-更新包-Windows-x64.zip"
SOURCES = BASE + "-源码.zip"
CHECKSUMS = BASE + "-SHA256SUMS.txt"
DOCUMENT = "使用说明.md"
SOURCE_FILES = tuple("""
README.md 使用说明.md build.py release.py release-assets.json
account.js chat.js custom-models.js examples.js hints.js local-models.js personal.js picker.js power.js
settings.js shell.js ui.js integration.css picker.css settings.css style.css unified.css
page.html settings.html skydive.html skydive.js
desktop/app.ico desktop/app.manifest desktop/build-icon.ps1 desktop/ChatEngine.cs
desktop/MainWindow.cs desktop/ModelCatalog.cs desktop/Program.cs desktop/SkydiveWindow.cs
personal/app.js personal/avatar.png personal/data.js personal/embedded.css personal/export.js
personal/icons.js personal/model.js personal/page.html personal/themes.css personal/ui.css
tests/account.test.cjs tests/activity.test.cjs tests/chat.test.cjs tests/custom.test.cjs tests/clarity.test.cjs tests/integration.test.cjs
tests/ModelCatalogSmoke.cs tests/plans.test.cjs tests/power.test.cjs tests/reference.test.cjs
tests/sidebar.test.cjs tests/unified.test.cjs tests/usage.test.cjs tests/workspace.test.cjs tests/rail.test.cjs
""".split())
UPDATE_GUIDE = """ChatPPT 0.6.5 · Windows x64 更新说明

先退出 ChatPPT 或旧版轻聊。
把本压缩包的 ChatPPT 文件夹内的 ChatPPT.exe 和使用说明.md 复制到原程序目录，保留 model、runtime 和 notices。
双击新版 ChatPPT.exe，检查历史记录和个人资料。聊天数据保存在本机，升级无需搬迁配置。
首次使用或文件不齐请改用 ChatPPT-0.6.5-Windows-x64.zip 完整包。
""".encode("utf-8-sig")


def checksum(stream):
    digest = hashlib.sha256()
    for block in iter(lambda: stream.read(1024 * 1024), b""):
        digest.update(block)
    return digest.hexdigest()


def fingerprint(value):
    if isinstance(value, bytes):
        return hashlib.sha256(value).hexdigest()
    with value.open("rb") as stream:
        return checksum(stream)


def local_file(base, name):
    # Windows symlinks and junctions must not redirect approved entries to personal data.
    file = base / name
    if file.resolve() != file or not file.is_file():
        raise ValueError("缺失或重定向的文件 " + name)
    return file


def asset_files(folder):
    locked = json.loads((ROOT / "release-assets.json").read_text(encoding="utf-8"))
    if len(locked) != 26 or "model/Qwen3-0.6B-Q4_K_M.gguf" not in locked:
        raise ValueError("运行文件清单不完整")
    result = {}
    for name, expected in locked.items():
        rel = PurePosixPath(name)
        if (len(rel.parts) != 2 or rel.parts[0] not in ("model", "runtime", "notices")
                or rel.as_posix() != name or not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.-]*", rel.name)
                or not re.fullmatch("[0-9a-f]{64}", expected)):
            raise ValueError("清单路径或摘要无效 " + name)
        file = local_file(folder, name)
        if fingerprint(file) != expected:
            raise ValueError("资源与发布清单不符 " + name)
        result[APP + "/" + name] = file
    return result


def archive(target, files):
    hashes = {name: fingerprint(content) for name, content in files.items()}
    with zipfile.ZipFile(target, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for name, content in sorted(files.items()):
            if isinstance(content, bytes):
                z.writestr(name, content)
            else:
                codec = zipfile.ZIP_STORED if name.endswith(".gguf") else zipfile.ZIP_DEFLATED
                z.write(content, name, compress_type=codec)
    with zipfile.ZipFile(target, "r") as z:
        if z.namelist() != sorted(files):
            raise ValueError("压缩包条目不符")
        for name, expected in hashes.items():
            with z.open(name) as stream:
                if checksum(stream) != expected:
                    raise ValueError("压缩包内部文件内容不符 " + name)
    print("PASS", target.name, len(files), "files", target.stat().st_size, "bytes")
    return fingerprint(target) + "  " + target.name


def main():
    parser = argparse.ArgumentParser(description="离线构建 ChatPPT 分发包。先运行 python -B build.py。")
    parser.add_argument("--assets", type=Path, default=ROOT, help="包含 model、runtime、notices 的目录")
    parser.add_argument("--out", type=Path, default=ROOT / "dist", help="输出目录，请使用空目录或新版本号")
    args = parser.parse_args()
    dest = args.out.resolve()
    for name in [FULL, PATCH, SOURCES, CHECKSUMS]:
        if (dest / name).exists():
            raise SystemExit("目标已存在，换用另一个 --out 目录 " + str(dest / name))
    if len(set(SOURCE_FILES)) != len(SOURCE_FILES):
        raise ValueError("源码清单有重复条目")
    src = {"ChatPPT-src/" + k: local_file(ROOT, k) for k in SOURCE_FILES}
    app = {APP + "/" + k: local_file(ROOT, k) for k in [APP + ".exe", DOCUMENT]}
    with app[APP + "/" + APP + ".exe"].open("rb") as exe:
        if exe.read(2) != b"MZ":
            raise ValueError("请重新编译 Windows 可执行文件")
    assets = asset_files(args.assets.resolve())
    dest.mkdir(parents=True, exist_ok=True)
    lines = [archive(dest / FULL, {**app, **assets}),
             archive(dest / PATCH, {**app, "更新方法.txt": UPDATE_GUIDE}),
             archive(dest / SOURCES, src)]
    with (dest / CHECKSUMS).open("x", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(*lines, sep="\n")


if __name__ == "__main__":
    main()


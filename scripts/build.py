"""Build the offline HTML and its ZIP. Add --windows to also build the desktop app."""

import argparse
import base64
import os
import re
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
DESKTOP = ROOT / "desktop"
DIST = ROOT / "dist"


def standalone_html():
    def read(name):
        return (SRC / name).read_text(encoding="utf-8")

    styles = [read(name).replace("\n", "\r\n") for name in ("ui.css", "themes.css")]
    modules = ("model.js", "data.js", "charts.js", "export.js", "app.js")
    script = "\n".join(read(name) for name in modules)
    avatar = base64.b64encode((SRC / "assets/avatar.png").read_bytes()).decode("ascii")
    page = read("page.html")
    replacements = {
        "/*STYLES*/": "\n".join(styles),
        "/*AVATAR*/": "data:image/png;base64," + avatar,
        "/*LOGIC*/": re.sub(r"</script", lambda _: r"<\/script", script, flags=re.I),
    }
    for marker, contents in replacements.items():
        if page.count(marker) != 1:
            raise ValueError(f"Expected one {marker} in src/page.html")
        page = page.replace(marker, contents, 1)
    return page.encode("utf-8")


def webview_sdk():
    configured = os.environ.get("TOKEN_STUDIO_WEBVIEW2_SDK")
    if configured:
        folders = [Path(configured)]
    else:
        vs = Path(os.environ["ProgramFiles"]) / "Microsoft Visual Studio"
        folders = sorted(vs.glob("*/*/Common7/IDE/CommonExtensions/Microsoft/ModelBuilder"), reverse=True)

    for folder in folders:
        managed_name = "Microsoft.Web.WebView2.Core.dll"
        managed_paths = (folder / managed_name, folder / "lib/net462" / managed_name,
                         folder / "lib/net45" / managed_name)
        core = next((p for p in managed_paths if p.is_file()), None)
        libraries = {}
        for arch in ("x86", "x64", "arm64"):
            candidates = (folder / f"runtimes/win-{arch}/native/WebView2Loader.dll",
                          folder / f"build/native/{arch}/WebView2Loader.dll")
            loader = next((p for p in candidates if p.is_file()), None)
            if loader:
                libraries[arch] = loader
        if core and len(libraries) == 3:
            return core, libraries
    raise SystemExit("Set TOKEN_STUDIO_WEBVIEW2_SDK to an extracted Microsoft.Web.WebView2 SDK.")


def build_exe(html, exe):
    if os.name != "nt":
        raise SystemExit("The desktop build requires Windows.")
    core, libraries = webview_sdk()
    framework = Path(os.environ["WINDIR"]) / "Microsoft.NET"
    compilers = [framework / name / "v4.0.30319/csc.exe" for name in ("Framework64", "Framework")]
    compiler = next((p for p in compilers if p.is_file()), None)
    if not compiler:
        raise SystemExit("The .NET Framework C# compiler (csc.exe) is required.")

    resources = {"studio.page": html, "webview.core": core}
    resources.update({f"webview.{arch}": path for arch, path in libraries.items()})
    subprocess.run([
        str(compiler), "/nologo", "/target:winexe", "/platform:anycpu", "/optimize+", "/debug-",
        "/codepage:65001", f"/out:{exe}", f"/win32manifest:{DESKTOP / 'app.manifest'}",
        f"/win32icon:{DESKTOP / 'app.ico'}", "/reference:System.dll", "/reference:System.Core.dll",
        "/reference:System.Drawing.dll", "/reference:System.Windows.Forms.dll", f"/reference:{core}",
        *[f"/resource:{path},{name}" for name, path in resources.items()],
        str(DESKTOP / "Program.cs"), str(DESKTOP / "MainWindow.cs"),
    ], check=True)


def zip_file(file, name):
    target = file.with_name(name)
    with ZipFile(target, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
        archive.write(file, file.name)
    return target


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--windows", action="store_true", help="also compile the Windows app and ZIP")
    args = parser.parse_args()

    DIST.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=DIST) as temp:
        html = Path(temp) / "Token Studio.html"
        html.write_bytes(standalone_html())
        files = [html, zip_file(html, "Token-Studio.zip")]
        if args.windows:
            exe = Path(temp) / "Token Studio.exe"
            build_exe(html, exe)
            files.extend([exe, zip_file(exe, "Token-Studio-Windows.zip")])
        for file in files:
            dest = file.replace(DIST / file.name)
            print(dest.relative_to(ROOT))


if __name__ == "__main__":
    main()

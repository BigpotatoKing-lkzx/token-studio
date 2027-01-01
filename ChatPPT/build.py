"""Bundle the local interface and compile the WebView2 Windows shell. No downloads."""
from pathlib import Path
import os
import base64
import re
import subprocess

ROOT = Path(__file__).resolve().parent
DESKTOP = ROOT / "desktop"

def webview_sdk():
    configured = os.environ.get("POCKET_CHAT_WEBVIEW2_SDK")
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
    raise SystemExit("Set POCKET_CHAT_WEBVIEW2_SDK to an extracted Microsoft.Web.WebView2 SDK.")


def build_exe(html, exe):
    if os.name != "nt":
        raise SystemExit("The desktop build requires Windows.")
    core, libraries = webview_sdk()
    framework = Path(os.environ["WINDIR"]) / "Microsoft.NET"
    compilers = [framework / name / "v4.0.30319/csc.exe" for name in ("Framework64", "Framework")]
    compiler = next((p for p in compilers if p.is_file()), None)
    if not compiler:
        raise SystemExit("The .NET Framework C# compiler (csc.exe) is required.")

    resources = {"studio.page": html, "studio.skydive": ROOT / "skydive.html", "webview.core": core}
    resources.update({f"webview.{arch}": path for arch, path in libraries.items()})
    subprocess.run([
        str(compiler), "/nologo", "/target:winexe", "/platform:x64", "/optimize+", "/debug-",
        "/codepage:65001", f"/out:{exe}", f"/win32manifest:{DESKTOP / 'app.manifest'}",
        f"/win32icon:{DESKTOP / 'app.ico'}", "/reference:System.dll", "/reference:System.Core.dll",
        "/reference:System.Net.Http.dll", "/reference:System.Web.Extensions.dll",
        "/reference:System.Drawing.dll", "/reference:System.Windows.Forms.dll", f"/reference:{core}",
        *[f"/resource:{path},{name}" for name, path in resources.items()],
        str(DESKTOP / "ModelCatalog.cs"), str(DESKTOP / "ChatEngine.cs"), str(DESKTOP / "Program.cs"), str(DESKTOP / "MainWindow.cs"),
        str(DESKTOP / "SkydiveWindow.cs"),
    ], check=True)



def personal_document():
    src=ROOT/'personal'
    def read(name):return (src/name).read_text(encoding='utf8')
    page=read('page.html')
    css='\n'.join(read(file) for file in ('ui.css','themes.css','embedded.css'))
    scripts='\n'.join(read(file) for file in ('model.js','data.js','icons.js','export.js','app.js'))
    avatar=base64.b64encode((src/'avatar.png').read_bytes()).decode('ascii')
    for marker,source in [('/*STYLES*/',css),('/*LOGIC*/',re.sub(r'</script',lambda _:r'<\/script',scripts,flags=re.I)),('/*AVATAR*/','data:image/png;base64,'+avatar)]:
        assert page.count(marker)==1
        page=page.replace(marker,source)
    return base64.b64encode(page.encode('utf8')).decode('ascii')


if __name__ == "__main__":
    page=(ROOT/'page.html').read_text(encoding='utf8')
    page=page.replace('{{personal-document}}',personal_document())
    page=page.replace('{{skydive-document}}',base64.b64encode((ROOT/'skydive.html').read_bytes()).decode('ascii'))
    for name in ('hints.js','personal.js','integration.css','style.css','picker.css','settings.html','settings.css','chat.js','power.js',
                 'account.js','ui.js','examples.js','local-models.js','custom-models.js','unified.css','picker.js','shell.js','settings.js','skydive.js'):
        marker='{{'+name+'}}'
        assert page.count(marker)==1
        page=page.replace(marker,(ROOT/name).read_text(encoding='utf8'))
    html=ROOT/'preview.html'
    html.write_text(page,encoding='utf8')
    exe=ROOT/'ChatPPT.exe'
    build_exe(html,exe)
    print('Built',exe)

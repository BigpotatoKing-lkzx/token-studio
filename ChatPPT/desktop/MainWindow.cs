using Microsoft.Web.WebView2.Core;
using System;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace PocketChat
{
    internal sealed class MainWindow : Form
    {
        private const string Host = "pocket-chat.invalid";
        private const string Home = "https://" + Host + "/index.html";
        private const string ProjectUrl = "https://github.com/BigpotatoKing-lkzx/token-studio";
        private readonly byte[] page = Program.ReadResource("studio.page");
        private CoreWebView2Controller controller;
        private CoreWebView2Environment environment;
        private bool closing;
        private ChatEngine engine;
        private SkydiveWindow skydive;

        internal MainWindow()
        {
            Text = "ChatPPT";
            Name = "PocketChatWindow";
            FormBorderStyle = FormBorderStyle.None;
            AutoScaleMode = AutoScaleMode.None;
            BackColor = Color.FromArgb(33, 33, 33);
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            StartPosition = FormStartPosition.CenterScreen;
            var workArea = Screen.FromPoint(Cursor.Position).WorkingArea;
            using (var graphics = CreateGraphics())
            {
                var scale = graphics.DpiX / 96f;
                MinimumSize = new Size((int)(350 * scale), (int)(300 * scale));
                ClientSize = new Size(Math.Min((int)(1280 * scale), (int)(workArea.Width * .92)),
                    Math.Min((int)(800 * scale), (int)(workArea.Height * .88)));
            }
        }

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr handle, int attribute, ref int value, int size);

        [DllImport("user32.dll")]
        private static extern bool ReleaseCapture();
        [DllImport("user32.dll", CharSet=CharSet.Auto)]
        private static extern IntPtr SendMessage(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam);

        private void WindowCommand(string cmd)
        {
            if (closing) return;
            if (cmd == "close") { Close(); return; }
            if (cmd == "min") { WindowState = FormWindowState.Minimized; return; }
            if (cmd == "max")
            {
                var screen = Screen.FromControl(this);
                var wa = screen.WorkingArea;
                MaximizedBounds = new Rectangle(wa.X - screen.Bounds.X, wa.Y - screen.Bounds.Y, wa.Width, wa.Height);
                WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
                return;
            }
            string[] edges = { "w", "e", "n", "nw", "ne", "s", "sw", "se" };
            int edge = Array.IndexOf(edges, cmd);
            if ((cmd != "drag" && edge < 0) || (Control.MouseButtons & MouseButtons.Left) == 0) return;
            var cursor = Cursor.Position;
            if (WindowState == FormWindowState.Maximized)
            {
                if (cmd != "drag") return;
                double ratio = (cursor.X - Left) / (double)Math.Max(1, Width);
                WindowState = FormWindowState.Normal;
                Location = new Point(cursor.X - (int)(Width * ratio), cursor.Y - 14);
            }
            ReleaseCapture();
            SendMessage(Handle, 0x00A1, (IntPtr)(edge < 0 ? 2 : 10 + edge),
                (IntPtr)((cursor.Y << 16) | (cursor.X & 65535)));
        }

        private void SetTitleTheme(bool dark)
        {
            var value = dark ? 1 : 0;
            if (DwmSetWindowAttribute(Handle, 20, ref value, 4) != 0)
                DwmSetWindowAttribute(Handle, 19, ref value, 4);
        }

        protected override async void OnShown(EventArgs e)
        {
            base.OnShown(e);
            try
            {
                SetTitleTheme(true);
                int rounding = 2;
                DwmSetWindowAttribute(Handle, 33, ref rounding, 4);
                CoreWebView2Environment.SetLoaderDllFolderPath(Program.PrepareLoader());
                // Grayscale antialiasing keeps small glyphs neutral on scaled and non-RGB panels.
                var options = new CoreWebView2EnvironmentOptions("--disable-lcd-text");
                environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.DataRoot, "Profile"), options);
                if (closing) return;
                var view = await environment.CreateCoreWebView2ControllerAsync(Handle);
                if (closing) { view.Close(); return; }
                controller = view;
                controller.Bounds = ClientRectangle;
                controller.DefaultBackgroundColor = BackColor;
                var web = controller.CoreWebView2;
                engine = new ChatEngine(json => { if (!closing) web.PostWebMessageAsJson(json); });
                web.Settings.IsStatusBarEnabled = false;
                web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
                web.WebResourceRequested += ServeLocalPage;
                web.NavigationStarting += (s, nav) => {
                    if (!IsHome(nav.Uri)) { nav.Cancel = true; return; }
                    if (skydive != null) { skydive.End(); skydive = null; }
                };
                web.NewWindowRequested += (s, popup) => { popup.Handled = true; };
                web.WindowCloseRequested += (s, evt) => Close();
                web.DocumentTitleChanged += (s, evt) => { if (!closing) Text = web.DocumentTitle; };
                web.WebMessageReceived += (s, message) => {
                    if (!closing && IsHome(message.Source))
                    {
                        string theme = message.TryGetWebMessageAsString();
                        if (theme == "light" || theme == "dark") SetTitleTheme(theme == "dark");
                        else if (theme.StartsWith("window:", StringComparison.Ordinal))
                            BeginInvoke((Action)(() => WindowCommand(theme.Substring(7))));
                        else if (theme == "studio-import") ReadStudioProfile();
                        else if (theme == "open-project") BeginInvoke((Action)OpenProject);
                        else if (theme.StartsWith("skydive:", StringComparison.Ordinal))
                            BeginInvoke((Action)(() => SkydiveCommand(theme.Substring(8))));
                        else if (theme == "models:scan" || theme == "models:import")
                            BeginInvoke((Action)(() => ReadModels(theme == "models:import")));
                        else engine.Handle(theme);
                    }
                };
                await web.AddScriptToExecuteOnDocumentCreatedAsync(
                    "if(window===window.top)document.addEventListener('DOMContentLoaded',()=>{const root=document.documentElement;" +
                    "const sync=()=>chrome.webview.postMessage(root.dataset.appearance||'dark');" +
                    "new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-appearance']});sync();})");
                if (closing) return;
                web.Navigate(Home);
                controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
            }
            catch (WebView2RuntimeNotFoundException) { StartupError("这台电脑缺少 Microsoft Edge WebView2 运行时。请从微软官网安装 Evergreen Runtime 后重开 ChatPPT。\nhttps://developer.microsoft.com/microsoft-edge/webview2/"); }
            catch (Exception ex) { StartupError("桌面窗口启动失败。\n" + ex.Message); }
        }

        // Only an explicit button action can launch this fixed page in the
        // system browser. The embedded view remains on the local application.
        private void ReportSkydive(string command)
        {
            if (closing || controller == null) return;
            var json = new System.Web.Script.Serialization.JavaScriptSerializer();
            controller.CoreWebView2.PostWebMessageAsJson(json.Serialize(new { type = "skydive", value = command }));
        }
        private void SkydiveCommand(string command)
        {
            if (closing) return;
            try
            {
                if (command == "open")
                {
                    if (skydive == null || skydive.IsDisposed)
                        skydive = new SkydiveWindow(environment, Screen.FromControl(this), ReportSkydive);
                    skydive.Reveal();
                }
                else if (skydive != null && !skydive.IsDisposed)
                {
                    if (command == "hide") skydive.Dismiss();
                    else if (command.StartsWith("state:", StringComparison.Ordinal))
                        skydive.WriteState(command.Substring(6));
                }
            }
            catch (Exception)
            {
                ReportSkydive("error");
                if (skydive != null) { skydive.End(); skydive = null; }
            }
        }
        private void OpenProject()
        {
            if (closing) return;
            try
            {
                var browser = System.Diagnostics.Process.Start(
                    new System.Diagnostics.ProcessStartInfo(ProjectUrl) { UseShellExecute = true });
                if (browser != null) browser.Dispose();
            }
            catch (System.ComponentModel.Win32Exception) { ProjectOpenFailed(); }
            catch (InvalidOperationException) { ProjectOpenFailed(); }
        }

        private void ProjectOpenFailed()
        {
            if (!closing && controller != null)
                controller.CoreWebView2.PostWebMessageAsString("project-open-failed");
        }

        private bool inspectingModels;
        private void ModelsReply(object payload)
        {
            if (!closing && controller != null)
                controller.CoreWebView2.PostWebMessageAsJson(
                    new System.Web.Script.Serialization.JavaScriptSerializer().Serialize(payload));
        }

        private async void ReadModels(bool import)
        {
            if (inspectingModels || closing) return;
            inspectingModels = true;
            try
            {
                if (import)
                {
                    var result = await ModelCatalog.ChooseAsync(this, () => ModelsReply(new {type = "model-copying"}));
                    ModelsReply(result);
                }
                else ModelsReply(ModelCatalog.Snapshot(null, null, false));
            }
            catch (Exception ex)
            {
                string message = ex is InvalidOperationException ? ex.Message :
                    "模型导入失败。请检查文件是否可读、磁盘空间和个人目录写入权限。";
                ModelsReply(ModelCatalog.Snapshot(null, message, true));
            }
            finally { inspectingModels = false; }
        }

        // Read only the simulator's public profile key via its own WebView2 origin.
        // The temporary view is invisible and never loads a network response.
        private bool readingStudio;
        private async void ReadStudioProfile()
        {
            if (readingStudio) return;
            readingStudio = true;
            CoreWebView2Controller reader = null;
            string status = "unavailable", value = "null";
            try
            {
                string profile = Path.Combine(Environment.GetFolderPath(
                    Environment.SpecialFolder.LocalApplicationData), "Token Studio", "Profile");
                bool redirected = !String.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER"));
                if (!redirected && !Directory.Exists(profile)) { status = "empty"; return; }
                var env = redirected ? environment : await CoreWebView2Environment.CreateAsync(null, profile, null);
                if (closing) return;
                reader = await env.CreateCoreWebView2ControllerAsync(Handle);
                if (closing) return;
                reader.IsVisible = false;
                const string url = "https://token-studio.invalid/index.html";
                var view = reader.CoreWebView2;
                view.Settings.AreDevToolsEnabled = false;
                view.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
                view.WebResourceRequested += (sender, e) => {
                    if (e.Request.Uri == url)
                        e.Response = env.CreateWebResourceResponse(new MemoryStream(System.Text.Encoding.UTF8.GetBytes(
                            "<!doctype html><meta charset=utf-8><title>Local profile</title>")), 200, "OK",
                            "Content-Type: text/html\r\nCache-Control: no-store\r\nContent-Security-Policy: default-src 'none'");
                    else e.Response = env.CreateWebResourceResponse(null, 404, "Not Found", "");
                };
                view.NavigationStarting += (sender, e) => { if(e.Uri != url) e.Cancel = true; };
                var ready = new System.Threading.Tasks.TaskCompletionSource<bool>();
                view.NavigationCompleted += (sender, e) => ready.TrySetResult(e.IsSuccess);
                view.Navigate(url);
                await System.Threading.Tasks.Task.WhenAny(ready.Task, System.Threading.Tasks.Task.Delay(3500));
                if (closing || !ready.Task.IsCompleted || !ready.Task.Result || view.Source != url) return;
                string stored = await view.ExecuteScriptAsync("localStorage.getItem('token-studio.portable.v2')");
                if (stored == "null") status = "empty";
                else if (!String.IsNullOrEmpty(stored) && stored.Length <= 2000000 && stored[0] == '"')
                {
                    value = stored;
                    status = "ok";
                }
            }
            catch (Exception) { status = "unavailable"; }
            finally
            {
                readingStudio = false;
                if (reader != null) reader.Close();
                if (!closing && controller != null)
                    controller.CoreWebView2.PostWebMessageAsJson("{\"type\":\"studio-import\",\"status\":\""
                        + status + "\",\"value\":" + value + "}");
            }
        }


        private static bool IsHome(string address)
        {
            Uri uri;
            return Uri.TryCreate(address, UriKind.Absolute, out uri) && uri.Scheme == "https"
                && uri.Host == Host && uri.IsDefaultPort && uri.AbsolutePath == "/index.html";
        }

        private void ServeLocalPage(object sender, CoreWebView2WebResourceRequestedEventArgs e)
        {
            string url = e.Request.Uri;
            if (IsHome(url))
                e.Response = environment.CreateWebResourceResponse(new MemoryStream(page, false), 200, "OK",
                    "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
            else if (url.StartsWith("http:", StringComparison.OrdinalIgnoreCase) || url.StartsWith("https:", StringComparison.OrdinalIgnoreCase))
                e.Response = environment.CreateWebResourceResponse(null, 404, "Not Found", "Cache-Control: no-store");
        }

        private void StartupError(string message)
        {
            if (closing) return;
            MessageBox.Show(this, message, "ChatPPT", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            if (controller == null) return;
            controller.IsVisible = WindowState != FormWindowState.Minimized;
            if (controller.IsVisible) {
                controller.Bounds = ClientRectangle;
                controller.CoreWebView2.PostWebMessageAsJson(WindowState == FormWindowState.Maximized ?
                    "{\"maxed\":true}" : "{\"maxed\":false}");
            }
        }

        protected override void OnMove(EventArgs e)
        {
            base.OnMove(e);
            if (controller != null) controller.NotifyParentWindowPositionChanged();
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            base.OnFormClosing(e);
            if (e.Cancel) return;
            closing = true;
            if (skydive != null) { skydive.End(); skydive = null; }
            if (engine != null) engine.Dispose();
            if (controller != null) { controller.Close(); controller = null; }
        }
    }
}

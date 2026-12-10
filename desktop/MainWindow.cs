using Microsoft.Web.WebView2.Core;
using System;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace TokenStudio
{
    internal sealed class MainWindow : Form
    {
        private const string Host = "token-studio.invalid";
        private const string Home = "https://" + Host + "/index.html";
        private readonly byte[] page = Program.ReadResource("studio.page");
        private CoreWebView2Controller controller;
        private CoreWebView2Environment environment;
        private bool closing;

        internal MainWindow()
        {
            Text = "Token Studio";
            Name = "TokenStudioWindow";
            AutoScaleMode = AutoScaleMode.None;
            BackColor = Color.FromArgb(45, 45, 43);
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            StartPosition = FormStartPosition.CenterScreen;
            var workArea = Screen.FromPoint(Cursor.Position).WorkingArea;
            using (var graphics = CreateGraphics())
            {
                var scale = graphics.DpiX / 96f;
                MinimumSize = new Size((int)(350 * scale), (int)(300 * scale));
                ClientSize = new Size(Math.Min((int)(1080 * scale), (int)(workArea.Width * .91)),
                    Math.Min((int)(820 * scale), (int)(workArea.Height * .84)));
            }
        }

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr handle, int attribute, ref int value, int size);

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
                CoreWebView2Environment.SetLoaderDllFolderPath(Program.PrepareLoader());
                environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.DataRoot, "Profile"), null);
                if (closing) return;
                var view = await environment.CreateCoreWebView2ControllerAsync(Handle);
                if (closing) { view.Close(); return; }
                controller = view;
                controller.Bounds = ClientRectangle;
                controller.DefaultBackgroundColor = BackColor;
                var web = controller.CoreWebView2;
                web.Settings.IsStatusBarEnabled = false;
                web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
                web.WebResourceRequested += ServeLocalPage;
                web.NavigationStarting += (s, nav) => { if (!IsHome(nav.Uri)) nav.Cancel = true; };
                web.NewWindowRequested += (s, popup) => { popup.Handled = true; };
                web.WindowCloseRequested += (s, evt) => Close();
                web.DocumentTitleChanged += (s, evt) => { if (!closing) Text = web.DocumentTitle; };
                web.WebMessageReceived += (s, message) => {
                    if (!closing && IsHome(message.Source))
                    {
                        string theme = message.TryGetWebMessageAsString();
                        if (theme == "light" || theme == "dark") SetTitleTheme(theme == "dark");
                    }
                };
                await web.AddScriptToExecuteOnDocumentCreatedAsync(
                    "document.addEventListener('DOMContentLoaded',()=>{const root=document.documentElement;" +
                    "const sync=()=>chrome.webview.postMessage(root.dataset.appearance||'dark');" +
                    "new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-appearance']});sync();})");
                if (closing) return;
                web.Navigate(Home);
                controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
            }
            catch (WebView2RuntimeNotFoundException) { StartupError("这台电脑需要安装 Microsoft Edge WebView2 运行时才能打开 Token Studio。"); }
            catch (Exception ex) { StartupError("桌面窗口启动失败。\n" + ex.Message); }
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
            MessageBox.Show(this, message, "Token Studio", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            if (controller == null) return;
            controller.IsVisible = WindowState != FormWindowState.Minimized;
            if (controller.IsVisible) controller.Bounds = ClientRectangle;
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
            if (controller != null) { controller.Close(); controller = null; }
        }
    }
}

using Microsoft.Web.WebView2.Core;
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Windows.Forms;

namespace PocketChat
{
    // A separate, unowned window stays usable when the main form is minimized.
    // Only the chat composer is hosted here. The main window owns the local model.
    internal sealed class SkydiveWindow : Form
    {
        private const string Home = "https://skydive.pocket-chat.invalid/panel.html";
        private readonly CoreWebView2Environment environment;
        private readonly Action<string> report;
        private CoreWebView2Controller view;
        private bool ready, ended;
        private int heightPixels;
        private float scale;
        private readonly byte[] page = Program.ReadResource("studio.skydive");

        private Point? dragOrigin;

        internal SkydiveWindow(CoreWebView2Environment env, Screen screen, Action<string> post)
        {
            environment = env;
            report = post;
            Text = "Skydive · ChatPPT";
            Name = "ChatPPTSkydive";
            FormBorderStyle = FormBorderStyle.None;
            AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.Manual;
            ShowInTaskbar = false;
            TopMost = true;
            BackColor = Color.FromArgb(48,48,47);
            var wa = screen.WorkingArea;
            Location = new Point(wa.Left + wa.Width / 2 - 200, wa.Top + 28);
            using (var g = CreateGraphics()) scale = g.DpiX / 96f;
            heightPixels = Px(60);
            Fit(screen, true);
        }

        private int Px(int units) { return (int)Math.Round(units * scale); }
        private void Fit(Screen screen, bool center)
        {
            Rectangle area = screen.WorkingArea;
            int width = Math.Min(Px(488), area.Width - 16);
            int height = Math.Min(heightPixels, area.Height - 16);
            int left = center ? area.Left + (area.Width - width) / 2 : Left;
            int top = center ? area.Top + Px(24) : Top;
            left = Math.Max(area.Left + 8, Math.Min(left, area.Right - width - 8));
            top = Math.Max(area.Top + 8, Math.Min(top, area.Bottom - height - 8));
            Bounds = new Rectangle(left, top, width, height);
        }
        internal void Reveal()
        {
            if (ended) return;
            Fit(Screen.FromControl(this), false);
            Show(); Activate();
            if (view != null)
            {
                view.IsVisible = true;
                view.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
            }
            if (ready) report("opened");
        }
        internal void Dismiss()
        {
            if (ended) return;
            dragOrigin = null;
            if (view != null) view.IsVisible = false;
            Hide();
            report("hidden");
        }
        internal void WriteState(string json)
        {
            if (ready && !ended && view != null) view.CoreWebView2.PostWebMessageAsJson(json);
        }
        private void Command(string action)
        {
            if (ended || String.IsNullOrEmpty(action)) return;
            if (action == "ready")
            {
                ready = true;
                if (Visible)
                {
                    view.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
                    report("opened");
                }
                return;
            }
            if (action == "hide") { Dismiss(); return; }
            if (action.StartsWith("drag:", StringComparison.Ordinal))
            {
                if (!Visible) return;
                if (action == "drag:start") { dragOrigin = Location; return; }
                if (!dragOrigin.HasValue) return;
                if (action == "drag:end")
                {
                    dragOrigin = null;
                    Fit(Screen.FromControl(this), false);
                    return;
                }
                if (action.Length > 32) return;
                string[] offset = action.Substring(5).Split(',');
                int dx, dy;
                Rectangle desktop = SystemInformation.VirtualScreen;
                if (offset.Length != 2 || !int.TryParse(offset[0], out dx) || !int.TryParse(offset[1], out dy)
                    || dx < -desktop.Width || dx > desktop.Width || dy < -desktop.Height || dy > desktop.Height) return;
                Point origin = dragOrigin.Value;
                Location = new Point(Math.Max(desktop.Left, Math.Min(desktop.Right - Width, origin.X + dx)),
                                     Math.Max(desktop.Top, Math.Min(desktop.Bottom - Height, origin.Y + dy)));
                return;
            }
            if (action.StartsWith("height:", StringComparison.Ordinal))
            {
                int h;
                if (int.TryParse(action.Substring(7), out h))
                {
                    heightPixels = Math.Min(Px(456), Math.Max(Px(60), h));
                    Fit(Screen.FromControl(this), false);
                }
                return;
            }
            if (action == "stop" || action == "reset" || action.StartsWith("send:", StringComparison.Ordinal))
                report(action);
        }
        private void Failed()
        {
            if (ended) return;
            report("error");
            End();
        }
        protected override async void OnShown(EventArgs e)
        {
            base.OnShown(e);
            try
            {
                var controller = await environment.CreateCoreWebView2ControllerAsync(Handle);
                if (ended) { controller.Close(); return; }
                view = controller;
                view.DefaultBackgroundColor = BackColor;
                view.Bounds = ClientRectangle;
                view.IsVisible = Visible;
                var web = view.CoreWebView2;
                web.Settings.IsStatusBarEnabled = false;
                web.Settings.AreDefaultContextMenusEnabled = false;
                web.Settings.IsZoomControlEnabled = false;
                web.Settings.AreBrowserAcceleratorKeysEnabled = false;
                web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
                web.WebResourceRequested += (s, req) => {
                    req.Response = req.Request.Uri == Home
                        ? environment.CreateWebResourceResponse(new MemoryStream(page, false), 200, "OK",
                            "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store")
                        : environment.CreateWebResourceResponse(null, 404, "Not Found", "Cache-Control: no-store");
                };
                web.NavigationStarting += (s, nav) => { if (nav.Uri != Home) nav.Cancel = true; };
                web.NewWindowRequested += (s, popup) => { popup.Handled = true; };
                web.WebMessageReceived += (s, msg) => {
                    if (ended || msg.Source != Home) return;
                    string command = msg.TryGetWebMessageAsString();
                    BeginInvoke((Action)(() => Command(command)));
                };
                web.NavigationCompleted += (s, nav) => { if (!ended && !nav.IsSuccess) BeginInvoke((Action)Failed); };
                web.WindowCloseRequested += (s, args) => Dismiss();
                web.Navigate(Home);
            }
            catch (Exception) { if (!ended) Failed(); }
        }
        protected override void OnResizeEnd(EventArgs e)
        {
            base.OnResizeEnd(e);
            if (!ended) Fit(Screen.FromControl(this), false);
        }
        protected override void OnMove(EventArgs e)
        {
            base.OnMove(e);
            if (view != null) view.NotifyParentWindowPositionChanged();
        }
        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            if (view != null) view.Bounds = ClientRectangle;
            if (scale <= 0 || Width < 2 || Height < 2) return;
            int d = Math.Min(Px(heightPixels <= Px(64) ? 60 : 44), Math.Min(Width,Height));
            using (var path = new GraphicsPath())
            {
                path.AddArc(0,0,d,d,180,90);
                path.AddArc(Width-d,0,d,d,270,90);
                path.AddArc(Width-d,Height-d,d,d,0,90);
                path.AddArc(0,Height-d,d,d,90,90);
                path.CloseFigure();
                var previous = Region;
                Region = new Region(path);
                if (previous != null) previous.Dispose();
            }
        }
        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!ended && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                Dismiss();
            }
            base.OnFormClosing(e);
        }
        internal void End()
        {
            if (ended) return;
            ended = true;
            if (view != null) { view.Close(); view = null; }
            Close();
        }
    }
}

using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Windows.Forms;

[assembly: AssemblyTitle("Token Studio")]
[assembly: AssemblyProduct("Token Studio")]
[assembly: AssemblyDescription("Offline Codex profile and DeepSeek usage simulator")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace TokenStudio
{
    internal static class Program
    {
        internal static readonly string DataRoot = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Token Studio");

        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            AppDomain.CurrentDomain.AssemblyResolve += ResolveSdk;
            try { OpenWindow(); }
            catch (Exception ex) { MessageBox.Show(ex.Message, "Token Studio", MessageBoxButtons.OK, MessageBoxIcon.Error); }
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        private static void OpenWindow()
        {
            using (var window = new MainWindow()) Application.Run(window);
        }

        private static readonly Lazy<Assembly> ManagedSdk = new Lazy<Assembly>(
            () => Assembly.Load(ReadResource("webview.core")));

        private static Assembly ResolveSdk(object sender, ResolveEventArgs args)
        {
            return new AssemblyName(args.Name).Name == "Microsoft.Web.WebView2.Core"
                ? ManagedSdk.Value : null;
        }

        internal static byte[] ReadResource(string name)
        {
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
            {
                if (stream == null) throw new IOException("缺少内嵌资源 " + name);
                using (var memory = new MemoryStream())
                {
                    stream.CopyTo(memory);
                    return memory.ToArray();
                }
            }
        }

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool IsWow64Process2(IntPtr process, out ushort processMachine, out ushort nativeMachine);

        private static string ProcessArchitecture()
        {
            if (IntPtr.Size == 4) return "x86";
            try
            {
                ushort processMachine, nativeMachine;
                using (var process = Process.GetCurrentProcess())
                    if (IsWow64Process2(process.Handle, out processMachine, out nativeMachine))
                        return (processMachine == 0 ? nativeMachine : processMachine) == 0xAA64 ? "arm64" : "x64";
            }
            catch (EntryPointNotFoundException) { }
            return "x64";
        }

        private static string Digest(byte[] data)
        {
            using (var hash = SHA256.Create()) return BitConverter.ToString(hash.ComputeHash(data)).Replace("-", "");
        }

        internal static string PrepareLoader()
        {
            var bytes = ReadResource("webview." + ProcessArchitecture());
            string digest = Digest(bytes);
            string folder = Path.Combine(DataRoot, "Loader", digest);
            Directory.CreateDirectory(folder);
            string target = Path.Combine(folder, "WebView2Loader.dll");
            if (File.Exists(target) && Digest(File.ReadAllBytes(target)) == digest) return folder;
            string pending = Path.Combine(folder, Guid.NewGuid().ToString("N") + ".tmp");
            try
            {
                File.WriteAllBytes(pending, bytes);
                if (File.Exists(target)) File.Replace(pending, target, null);
                else File.Move(pending, target);
            }
            catch (IOException)
            {
                if (!File.Exists(target) || Digest(File.ReadAllBytes(target)) != digest) throw;
            }
            finally { if (File.Exists(pending)) File.Delete(pending); }
            return folder;
        }
    }
}

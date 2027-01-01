using System;
using System.Collections.Generic;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace PocketChat
{
    // The web layer chooses a bare file name. Neither paths nor command line flags
    // from the page are passed to the server. Imports use a native file dialog.
    internal static class ModelCatalog
    {
        internal const string DefaultName = "Qwen3-0.6B-Q4_K_M.gguf";
        private static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
        private static readonly string Packaged = Path.Combine(Root, "model");
        private static string Library
        {
            get
            {
                string profile = Environment.GetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER");
                return Path.Combine(String.IsNullOrWhiteSpace(profile) ? Program.DataRoot : profile, "Models");
            }
        }

        internal static bool RuntimePresent()
        {
            foreach (string name in new [] {"llama-server.exe", "llama-server-impl.dll", "llama.dll",
                "llama-common.dll", "ggml.dll", "ggml-base.dll", "libomp.dll", "mtmd.dll", "ggml-cpu-x64.dll"})
                if (!File.Exists(Path.Combine(Root, "runtime", name))) return false;
            return true;
        }

        private static bool SafeName(string name)
        {
            return !String.IsNullOrWhiteSpace(name) && name.Length <= 160 && name == name.Trim()
                && name.IndexOfAny(Path.GetInvalidFileNameChars()) < 0
                && !name.StartsWith(".") && name.EndsWith(".gguf", StringComparison.OrdinalIgnoreCase);
        }

        // This checks the container header only. Actual architecture and chat
        // template compatibility are checked by loading and generating a reply.
        private static bool Valid(string file)
        {
            try
            {
                if (!File.Exists(file) || (File.GetAttributes(file) & FileAttributes.ReparsePoint) != 0) return false;
                using (var reader = new BinaryReader(File.Open(file, FileMode.Open, FileAccess.Read, FileShare.Read)))
                {
                    if (reader.BaseStream.Length < 1024 || reader.ReadUInt32() != 0x46554747) return false; // GGUF
                    uint version = reader.ReadUInt32();
                    return (version == 2 || version == 3) && reader.ReadUInt64() > 0 && reader.ReadUInt64() > 0;
                }
            }
            catch (IOException) { return false; }
            catch (UnauthorizedAccessException) { return false; }
        }

        internal static string Resolve(string name)
        {
            if (String.IsNullOrEmpty(name)) name = DefaultName;
            if (SafeName(name))
            {
                foreach (string dir in new [] { Packaged, Library })
                {
                    string file = Path.Combine(dir, name);
                    if (Valid(file)) return file;
                }
            }
            throw new InvalidOperationException("本地模型缺失或 GGUF 文件无效。请在「设置 → 本地模型」重新选择，或解压完整包。");
        }

        internal static object Snapshot(string installed, string notice, bool failed)
        {
            var items = new List<object>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            int skipped = 0;
            foreach (string dir in new [] { Packaged, Library })
            {
                try
                {
                    if (!Directory.Exists(dir)) continue;
                    foreach (var file in Directory.EnumerateFiles(dir, "*.gguf", SearchOption.TopDirectoryOnly))
                    {
                        string name = Path.GetFileName(file);
                        if (!SafeName(name) || !Valid(file) || !seen.Add(name)) { skipped++; continue; }
                        items.Add(new {name, bytes = new FileInfo(file).Length, source = dir == Packaged ? "程序目录" : "个人目录"});
                    }
                }
                catch (IOException) { skipped++; }
                catch (UnauthorizedAccessException) { skipped++; }
            }
            return new {type = "local-models", items, skipped, installed, notice, failed, runtime = RuntimePresent()};
        }

        // Exposed internally for the local integration test. Only the path returned
        // by ShowDialog is accepted from the desktop, never a path in a message.
        internal static async Task<string> InstallAsync(string source)
        {
            string name = Path.GetFileName(source);
            if (!SafeName(name) || !Valid(source))
                throw new InvalidOperationException("请选择完整的 GGUF v2 或 v3 单文件模型。文件头无效、文件名不合适或文件不可读。");
            string target = Path.Combine(Library, name);
            if (File.Exists(Path.Combine(Packaged, name)) || File.Exists(target))
                throw new InvalidOperationException("已存在同名模型。请直接选择，或给待导入的文件换个名字。");
            Directory.CreateDirectory(Library);
            string part = Path.Combine(Library, Guid.NewGuid().ToString("N") + ".partial");
            bool owned = false;
            try
            {
                using (var input = new FileStream(source, FileMode.Open, FileAccess.Read, FileShare.Read, 131072, true))
                using (var output = new FileStream(part, FileMode.CreateNew, FileAccess.Write, FileShare.None, 131072, true))
                {
                    owned = true;
                    await input.CopyToAsync(output, 131072);
                    await output.FlushAsync();
                    if (input.Length != output.Length) throw new IOException();
                }
                if (!Valid(part)) throw new IOException();
                File.Move(part, target); // Atomic within this folder, never replace an existing file.
                owned = false;
                return name;
            }
            finally
            {
                if (owned) try { File.Delete(part); } catch (IOException) { } catch (UnauthorizedAccessException) { }
            }
        }

        internal static async Task<object> ChooseAsync(IWin32Window owner, Action copying)
        {
            string picked;
            using (var dialog = new OpenFileDialog {
                Title = "导入本地 GGUF 模型", Filter = "GGUF 模型 (*.gguf)|*.gguf",
                Multiselect = false, RestoreDirectory = true, CheckFileExists = true, DereferenceLinks = false
            })
            {
                if (dialog.ShowDialog(owner) != DialogResult.OK) return Snapshot(null, "已取消导入。", false);
                picked = dialog.FileName;
            }
            copying();
            string installed = await InstallAsync(picked);
            return Snapshot(installed, "已导入并选中模型。请运行回复测试以确认兼容性。", false);
        }
    }
}

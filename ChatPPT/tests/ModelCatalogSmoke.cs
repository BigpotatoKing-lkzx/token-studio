// Compile this test with desktop/ModelCatalog.cs in a fresh directory.
// It uses only the temporary application/profile paths passed by the test runner.
using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace PocketChat
{
    internal static class Program
    {
        internal static readonly string DataRoot = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "test-profile");
        private static void Check(bool flag, string name)
        {
            if (!flag) throw new Exception(name);
            Console.WriteLine("PASS " + name);
        }
        private static string Digest(string file)
        {
            using (var stream = File.OpenRead(file))
            using (var sha = SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(stream));
        }
        private static async Task Test(string[] args)
        {
            string root = AppDomain.CurrentDomain.BaseDirectory;
            string dir = Path.GetFullPath(args[1]);
            if (Directory.Exists(dir)) throw new Exception("Use a fresh isolated folder");
            Directory.CreateDirectory(dir);
            Environment.SetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER", dir);
            string source = Path.GetFullPath(args[0]), name = Path.GetFileName(source);
            string bad = Path.Combine(dir, "fake.gguf");
            File.WriteAllBytes(bad, new byte[2048]);
            bool refused = false;
            try { await ModelCatalog.InstallAsync(bad); }
            catch (InvalidOperationException) { refused = true; }
            Check(refused && File.Exists(bad), "invalid container rejected; original untouched");
            Check(!ModelCatalog.RuntimePresent(), "missing runtime detected");
            string chosen = await ModelCatalog.InstallAsync(source);
            Check(chosen == name, "imported file name");
            var stored = ModelCatalog.Resolve(chosen);
            Check(stored == Path.Combine(dir, "Models", name) && Digest(source) == Digest(stored), "private import, hash match");
            bool clash=false;
            try { await ModelCatalog.InstallAsync(source); }
            catch (InvalidOperationException) { clash=true; }
            Check(clash && Digest(source) == Digest(stored), "duplicate refused without overwrite");
            bool outside=false;
            try { ModelCatalog.Resolve(source); }
            catch (InvalidOperationException) { outside=true; }
            Check(outside, "absolute name rejected");
            Check(!Directory.GetFiles(Path.GetDirectoryName(stored), "*.partial").Any(), "no partial copy");
            Check(new JavaScriptSerializer().Serialize(ModelCatalog.Snapshot(null,null,false)).Contains(name), "model enumerated");
        }
        [STAThread] public static void Main(string[] args)
        {
            Test(args).GetAwaiter().GetResult();
        }
    }
}

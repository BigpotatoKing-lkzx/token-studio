using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace PocketChat
{
    // The page cannot make network requests. Only this host talks to its own
    // loopback process, using a fresh bearer secret for every engine launch.
    internal sealed class ChatEngine : IDisposable
    {
        public class Message { public string role {get;set;} public string content {get;set;} }
        public class Request { public string type {get;set;} public string id {get;set;} public string mode {get;set;} public bool lean {get;set;} public Message[] messages {get;set;}
            public string model {get;set;} public double? temperature {get;set;} public int maxTokens {get;set;}
            public int reviewTokens {get;set;} public int listItems {get;set;} }
        public class Part { public Message delta {get;set;} }
        public class Chunk { public Part[] choices {get;set;} }

        private readonly JavaScriptSerializer json = new JavaScriptSerializer();
        private readonly Action<string> post;
        private Process process;
        private HttpClient client;
        private CancellationTokenSource current;
        private string currentId;
        private bool ready;
        private bool lean;
        private string modelFile;
        private readonly System.Windows.Forms.Timer idle = new System.Windows.Forms.Timer();

        internal ChatEngine(Action<string> send)
        {
            post = send;
            idle.Tick += (s, e) => { if (current == null) Shutdown(); };
        }

        private void Emit(string id, string type, string value)
        {
            post(json.Serialize(new {id, type, value}));
        }

        private void Launch()
        {
            var dir = AppDomain.CurrentDomain.BaseDirectory;
            var exe = Path.Combine(dir, "runtime", "llama-server.exe");
            var gguf = modelFile;
            if (!ModelCatalog.RuntimePresent() || !File.Exists(gguf))
                throw new FileNotFoundException();
            int port;
            var listener = new TcpListener(IPAddress.Loopback, 0);
            try { listener.Start(); port = ((IPEndPoint)listener.LocalEndpoint).Port; }
            finally { listener.Stop(); }
            var key = Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N");
            int threads = Math.Max(1, Math.Min(lean ? 2 : 4, Environment.ProcessorCount - 1));
            var start = new ProcessStartInfo {
                FileName = exe, WorkingDirectory = Path.GetDirectoryName(exe),
                Arguments = "--host 127.0.0.1 --port " + port +
                    " --offline --no-webui --no-agent --no-slots --no-warmup --no-repack --no-mmproj" +
                    " --cache-ram 0 --log-disable --reasoning off -ngl 0 -np 1 " +
                    (lean ? "-c 2048 -b 64 -ub 64 -t " : "-c 4096 -b 128 -ub 128 -t ") +
                    threads + " -m \"" + gguf + "\"",
                UseShellExecute = false, CreateNoWindow = true, WindowStyle = ProcessWindowStyle.Hidden
            };
            foreach (var k in new List<string>(GetKeys(start)))
                if (k.StartsWith("LLAMA_", StringComparison.OrdinalIgnoreCase)) start.EnvironmentVariables.Remove(k);
            start.EnvironmentVariables["LLAMA_API_KEY"] = key;
            process = Process.Start(start);
            client = new HttpClient(new HttpClientHandler { UseProxy = false, AllowAutoRedirect = false });
            client.BaseAddress = new Uri("http://127.0.0.1:" + port + "/");
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", key);
            client.Timeout = TimeSpan.FromMinutes(3);
        }

        private static IEnumerable<string> GetKeys(ProcessStartInfo info)
        {
            foreach (string k in info.EnvironmentVariables.Keys) yield return k;
        }

        private async Task EnsureReady(CancellationToken token)
        {
            if (process == null || process.HasExited) { Shutdown(); Launch(); }
            if (ready) return;
            var timer = Stopwatch.StartNew();
            while (timer.Elapsed.TotalSeconds < 70)
            {
                token.ThrowIfCancellationRequested();
                if (process.HasExited) throw new InvalidOperationException("推理程序已退出。请确认模型兼容、内存和运行库完整，或在「设置 → 本地模型」恢复默认。");
                try {
                    using (var response = await client.GetAsync("health", token))
                    {
                        token.ThrowIfCancellationRequested();
                        if (response.IsSuccessStatusCode) { ready = true; return; }
                    }
                } catch (HttpRequestException) { }
                await Task.Delay(120, token);
            }
            throw new InvalidOperationException("模型加载超时。请关闭占用内存的应用后重试。");
        }

        private async Task Generate(Request job, CancellationToken token)
        {
            var messages = new List<Message>();
            string instructions = "You are ChatPPT, a local assistant. Answer in the user's language. Lead with the answer, then give only useful explanation or examples. Respect requested formats. Do not include private reasoning, drafts or claims about actions you did not perform.";
            if (job.mode == "codex") instructions += " Give practical coding help with concise code examples. You cannot run commands or access the user's files.";
            else instructions += " Help plan, draft and organize work when asked. You cannot use external apps.";
            messages.Add(new Message {role="system",content=instructions});
            if (job.messages == null || job.messages.Length > 15 || job.messages.Length % 2 != 1)
                throw new ArgumentException();
            int size = 0;
            foreach (Message m in job.messages)
            {
                if (m == null || m.role != (messages.Count % 2 == 1 ? "user" : "assistant") ||
                    String.IsNullOrWhiteSpace(m.content) || (size += Encoding.UTF8.GetByteCount(m.content)) > (lean ? 1300 : 2900))
                    throw new ArgumentException();
                messages.Add(m);
            }
            string selected = ModelCatalog.Resolve(job.model);
            if (!String.Equals(modelFile, selected, StringComparison.OrdinalIgnoreCase))
            {
                Shutdown();
                modelFile = selected;
            }
            Emit(job.id, "status", ready ? "正在回复" : "正在加载本地模型");
            await EnsureReady(token);
            token.ThrowIfCancellationRequested();
            int limit = lean ? 256 : 512;
            int requested = job.maxTokens;
            if (requested != 64 && requested != 128 && requested != 256 && requested != 512) requested = limit;
            double heat = job.temperature ?? 0.2;
            if (Double.IsNaN(heat) || heat < 0 || heat > 1) heat = 0.2;
            int review = job.reviewTokens;
            if (review != 64 && review != 96 && review != 128 && review != 160) review = 0;
            if (review > 0)
            {
                Emit(job.id, "status", "正在拟答");
                var candidate = new StringBuilder();
                await StreamReply(messages, Math.Min(lean ? 64 : review, requested), Math.Min(heat, 0.3),
                    part => candidate.Append(part), token);
                token.ThrowIfCancellationRequested();
                if (candidate.Length > 0)
                {
                    // Use the previous exchange to request a final checked answer. Only
                    // the final stream is sent to the UI. No intermediate text is logged.
                    string question = messages[messages.Count - 1].content;
                    bool chinese = System.Text.RegularExpressions.Regex.IsMatch(question, @"[\u3400-\u9fff]");
                    string format = "";
                    if (job.listItems >= 2 && job.listItems <= 99)
                        format = chinese
                            ? " 原问题要求 " + job.listItems + " 项。请检查数量、重复和遗漏，按原格式写出各项。"
                            : " Check the requested " + job.listItems + " items for omissions and duplicates. Keep the requested format.";
                    messages.Add(new Message {role="assistant",content=candidate.ToString()});
                    messages.Add(new Message {role="user",content=(chinese
                        ? "请对照原问题检查上一条回答，改正不符合实际情景或题目要求的内容。按原问题的语言和格式直接给出完整答案。不要描述核对过程。"
                        : "Check the previous answer against my original question. Correct mistakes. Give just the complete final answer in the requested language and format, without discussing the review.")+format});
                    Emit(job.id, "status", "正在复核");
                }
                else Emit(job.id, "status", "正在回复");
            }
            else Emit(job.id, "status", "正在回复");
            token.ThrowIfCancellationRequested();
            await StreamReply(messages, Math.Min(limit, requested), heat, part => Emit(job.id, "delta", part), token);
        }

        private async Task StreamReply(List<Message> messages, int maxTokens, double heat, Action<string> accept, CancellationToken token)
        {
            var payload = json.Serialize(new {
                model="local", messages, stream=true, temperature=heat, top_p=0.85,
                max_tokens=maxTokens, repeat_penalty=1.0, chat_template_kwargs=new {enable_thinking=false}
            });
            using (var request = new HttpRequestMessage(HttpMethod.Post,"v1/chat/completions"))
            {
                request.Content = new StringContent(payload, Encoding.UTF8, "application/json");
                using (var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, token))
                {
                    if (!response.IsSuccessStatusCode) throw new HttpRequestException();
                    using (token.Register(response.Dispose))
                    using (var reader = new StreamReader(await response.Content.ReadAsStreamAsync(), Encoding.UTF8))
                    {
                        while (true)
                        {
                            string line = await reader.ReadLineAsync();
                            token.ThrowIfCancellationRequested();
                            if (line == null) throw new EndOfStreamException();
                            if (!line.StartsWith("data:", StringComparison.Ordinal)) continue;
                            string data = line.Substring(5).Trim();
                            if (data == "[DONE]") return;
                            var chunk = json.Deserialize<Chunk>(data);
                            if (chunk == null || chunk.choices == null || chunk.choices.Length == 0) continue;
                            Message delta = chunk.choices[0].delta;
                            if (delta != null && !String.IsNullOrEmpty(delta.content))
                                accept(delta.content);
                        }
                    }
                }
            }
        }

        internal async void Handle(string input)
        {
            if (String.IsNullOrEmpty(input) || input.Length > 24000) return;
            Request job;
            try { job = json.Deserialize<Request>(input); } catch { return; }
            if (job == null || String.IsNullOrEmpty(job.id)) return;
            if (job.type == "stop")
            {
                if (current != null && currentId == job.id) current.Cancel();
                return;
            }
            if (job.type == "unload" && current == null) { Shutdown(); return; }
            if (job.type != "send") return;
            if (current != null) current.Cancel();
            idle.Stop();
            if (lean != job.lean) { Shutdown(); lean = job.lean; }
            using (var source = new CancellationTokenSource(TimeSpan.FromMinutes(5)))
            {
                current = source;
                currentId = job.id;
                try {
                    await Generate(job, source.Token);
                    if (!source.IsCancellationRequested) Emit(job.id,"done","");
                } catch (Exception ex) {
                    if (source == current)
                    {
                        string text = source.IsCancellationRequested ? "已停止生成。" :
                            ex is FileNotFoundException ? "模型或运行库不在旁边，请完整解压 ChatPPT 文件夹。" :
                            ex is ArgumentException ? "这段对话太长了，请缩短问题重试。" :
                            ex is InvalidOperationException ? ex.Message : "本地模型没有正常回复，请重试。";
                        if (!source.IsCancellationRequested) Shutdown();
                        Emit(job.id,"error",text);
                    }
                } finally {
                    if (source == current) {
                        current = null;
                        if (process != null) {
                            idle.Interval = lean ? 60000 : 300000;
                            idle.Start();
                        }
                    }
                }
            }
        }
        private void Shutdown()
        {
            idle.Stop();
            ready = false;
            if (client != null) { client.Dispose(); client = null; }
            if (process == null) return;
            try { if (!process.HasExited) process.Kill(); }
            catch (InvalidOperationException) { }
            catch (System.ComponentModel.Win32Exception) { }
            process.Dispose();
            process = null;
        }
        public void Dispose()
        {
            if (current != null) current.Cancel();
            Shutdown();
            idle.Dispose();
        }
    }
}

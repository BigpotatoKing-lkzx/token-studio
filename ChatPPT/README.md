# ChatPPT 0.6.5

一个可以离线聊天的 Windows x64 桌面界面模拟器。ChatGPT 与 Codex 是界面练习的参照。该项目独立制作，未获 OpenAI 背书，未连接 OpenAI 的服务，也不要求任何账户、密码或 API 密钥。

## 直接体验

1. 首次使用选完整包 **ChatPPT-0.6.5-Windows-x64.zip**。GitHub 自动生成的 Source code 和单独的源码包均不含模型与推理程序。已有完整旧版本的用户可用小更新包。
2. 将整个文件夹解压到本地。保留 `ChatPPT.exe` 旁的 `model`、`runtime`、`notices` 目录。请先核对校验值，当前预览版未签名。
3. 在安装了 .NET Framework 和 [Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/) 的 Windows x64 电脑上双击 `ChatPPT.exe`。内置 Qwen3 0.6B Q4_K_M，在 CPU 上运行。首次发消息需要加载模型。普通使用不需要安装 Python、Node.js、CUDA 或模型管理器。

| 想体验的功能 | 路径 |
| --- | --- |
| 打开 Skydive | 点左下角额度圆环右边的灰色图标，在独立浮窗里打字。拖动图标移动，按 Esc 隐藏 |
| 置顶或归档 | 悬停在一条聊天上，点击图钉或归档盒。右键仍可重命名或移动项目 |
| 恢复归档 | 侧边栏显示选项 → 已归档的聊天 → 悬停点恢复 |
| 查看更新 | 设置 → 关于 → 查看更新，在默认浏览器打开 GitHub 项目 |
| 查看或替换实际的回复模型 | 设置 → 本地模型 → 开始测试 / 导入 GGUF |
| 让模型先拟答再核对 | 设置 → 本地模型 → 回复前复核。自动复核高及以上档位和部分中档复杂请求，Instant 跳过 |
| 看套餐与额度 | 点击左下角头像看套餐，点击圆环看剩余比例。鼠标移到限额行，或用方向键选中它，就能看到多久后重置 |
| 调整演示用量 | 点限额行直接改比例，或在「管理用量」里设置日期和时刻。Plus 也可以打开自动扣减与重置 |
| 显示 GPT-Ada、GPT-100 Astra 或自取名称 | 设置 → 模型显示 → 分别勾选 ChatGPT / Codex。回到主界面，点输入框的模型名，再点滑杆上方的模型名 |
| 添加或编辑名称 | 设置 → 自定义模型。添加后进入当前界面的菜单，保留正在使用的模型 |
| 体验 6.3 Astra 极速 | 设置 → 套餐与速度 → Pro 500。回到主界面，点输入框的 6.3 Astra → 闪电 → 极速 |
| 切换推理档位 | Ctrl + Shift + M，点或拖动滑杆 |
| 体验持续模式 | 设置 → 常规 → 推理 → 持续模式。切到 Codex 的 GPT-6.3 Astra，点 ∞。点击轨道或拖动 ∞ 退出 |
| 看 Codex 审批菜单 | 点对话框的「帮我批准」，可切换到「请求批准」。这只改变本地显示，不会授权模型操作电脑 |
| 请本地模型看代码 | 在 Codex 左侧点「代码审查」，选任务，粘贴代码后发送。不会自动读取仓库或执行代码 |
| 切换虚构项目 | 设置 → 常规 → 显示示例项目和对话 |
| 查看个人用量模拟 | 左下角头像 → 个人资料 |
| 调整字号及字体 | 设置 → 外观 |

[使用说明](使用说明.md) 包含低配置选项、快捷键、迁移和故障处理。普通记录保存在当前 Windows 用户的 WebView2 资料中，请勿将资料文件夹发给别人。使用「保存为我的聊天」会将一条示例及其续聊复制为本机个人记录。

## 能力范围

- 主要参照用户授权的本地界面截图，以及 OpenAI 帮助中心的[统一聊天入口](https://help.openai.com/zh-hans-cn/articles/20001733-bringing-chat-and-work-together-in-chatgpt)与[Pro 档位](https://help.openai.com/zh-hans-cn/articles/9793128-about-chatgpt-pro-tiers)。实际产品会随版本、地区和账户变化。
- 本地复核启用时，符合条件的档位会让同一个模型先拟答，再核对原问题。只展示最终回复和实际运行阶段、耗时，候选答复不会进入聊天记录。复核会增加计算量，小模型仍可能给出错误答案。
- Plus 显示 5 小时和每周两项，Pro 100、200、500 显示每周一项。默认手动模拟，倒计时不会扣减或恢复额度。Plus 自动模式下，两个周期各自重置。这里的数字都与真实账户无关。
- 快速、极速不改变电脑性能，持续模式不会自动执行任务。
- Skydive 只提供本地文字对话。它与主窗口共用本地模型，每次响应一个请求。隐藏时保留浮窗草稿和会话，退出程序即清空。它不监听麦克风、不看屏幕、不执行电脑操作。
- 更新入口位于「设置 → 关于」。[GitHub 项目](https://github.com/BigpotatoKing-lkzx/token-studio) 仅在手动点击时打开，程序不会自动更新。
- 导入其他模型时，使用可信且适用于内置 llama.cpp 的单文件 GGUF。兼容性需用「开始测试」验证。包含的资源来源和第三方许可见[组件与源码](使用说明.md#组件与源码)以及完整包的 notices 目录。源码包不包含官方软件或用户截图。

## 本地开发

用 Windows x64、Python 3.10+、Node.js 22+、.NET Framework 的 C# 编译器和解压后的 Microsoft.Web.WebView2 SDK。构建脚本也会查找本机 Visual Studio 的 ModelBuilder 目录。源码不带 SDK、模型或运行库，不会自行联网获取依赖。

```powershell
# 仅在默认目录找不到 SDK 时，在当前 PowerShell 窗口设置本机路径。
$env:POCKET_CHAT_WEBVIEW2_SDK = "D:\SDK\Microsoft.Web.WebView2"
node --test --test-reporter=spec
python -B build.py
```

构建生成 ChatPPT.exe 和仅供检查界面的 preview.html。把生成的 EXE 复制到单独解压的完整包中即可本地测试。开发时可为测试进程指定独立的 `WEBVIEW2_USER_DATA_FOLDER`，避免接触个人资料。

## 制作可分享的 ZIP

准备一份完整包并解压。把 `--assets` 指向包含三个资源目录的 ChatPPT 文件夹，输出目录不要放进资料目录。

```powershell
python -B release.py --assets "D:\Releases\ChatPPT" --out "D:\Releases\build-065"
Get-FileHash -Algorithm SHA256 -LiteralPath "D:\Releases\build-065\ChatPPT-0.6.5-Windows-x64.zip"
```

`release.py` 按 `release-assets.json` 核对 26 个资源文件的 SHA-256，按白名单制作完整包、更新包和源码包，逐项解压校验并写入 SHA256SUMS。不会读取资料目录或上传文件。更新依赖时请同时确认来源、许可、清单、版本号和断网首启结果。不要将整个开发目录或自动生成的程序数据提交进仓库。


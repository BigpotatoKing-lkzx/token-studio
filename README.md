# token装逼模拟器

**新推出 [ChatPPT](#chatppt)，这回能更进一步装逼了。** 模型名自己取，套餐自己选，连 Plus 还剩多少额度也能调。

**[下载 ChatPPT 0.6.5 完整包 · Windows x64 · 398 MiB](https://github.com/BigpotatoKing-lkzx/token-studio/releases/download/chatppt-v0.6.5/ChatPPT-0.6.5-Windows-x64.zip)**

解压整个 ZIP，打开 `ChatPPT` 文件夹，双击 **`ChatPPT.exe`**，输入一句话就能聊。模型已经装好，不用登录、填 API 密钥或另装 Python。

这是本地娱乐模拟器，与 OpenAI 无关。实际回复由内置的 Qwen3 0.6B 生成。模型名、套餐、额度和用量都是模拟显示，语音按钮只演示界面。

<details>
<summary>已有完整包？升级、系统要求和源码</summary>

- 升级旧版 ChatPPT 请先退出程序，再按 [更新包](https://github.com/BigpotatoKing-lkzx/token-studio/releases/download/chatppt-v0.6.5/ChatPPT-0.6.5-Update-Windows-x64.zip) 里的说明覆盖同名文件。首次使用请选择上面的完整包。
- 需要 Windows x64、.NET Framework 和 [WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。保留整个文件夹，首次回复会加载模型。
- 预览版未签名。[校验值](https://github.com/BigpotatoKing-lkzx/token-studio/releases/download/chatppt-v0.6.5/ChatPPT-0.6.5-SHA256SUMS.txt) · [使用说明](ChatPPT/使用说明.md) · [源码和构建方法](ChatPPT/README.md) · [全部版本](https://github.com/BigpotatoKing-lkzx/token-studio/releases)

</details>

## 用量截图怎么玩

群里有人晒了张图，说自己这个月烧了 100 亿 Token。底下一排「大佬牛逼」。

我也挺羡慕的。打开自己的用量看了一眼，默默关掉，写了个 **token装逼模拟器**。

现在轮到你了。想用多少就填多少，100 亿嫌少，后面再敲一个零。头像换成自己的，连哪天通宵、哪天摸鱼，都能在图上看出来。

Codex 个人主页和 DeepSeek 消费页都是照着原版截图一点点对的，连鼠标放上去弹出来的小框也抠了。点右上角「保存图片」就能出图。全程在本地跑，烧了多少 Token 全看你的键盘。

## 下载 Token Studio

只想做 Codex 或 DeepSeek 的用量截图，可以选下面的小包。

| 版本 | 下载文件 | 解压后打开 |
| --- | --- | --- |
| Windows 桌面版 | [Token-Studio-Windows.zip](https://github.com/BigpotatoKing-lkzx/token-studio/releases/download/v1.1.0/Token-Studio-Windows.zip) | 双击 `Token Studio.exe`，需要系统的 WebView2 运行时 |
| 离线网页版 | [Token-Studio.zip](https://github.com/BigpotatoKing-lkzx/token-studio/releases/download/v1.1.0/Token-Studio.zip) | 用 Edge、Chrome 等现代浏览器打开 `Token Studio.html` |

## 能改什么

- **Codex 主页**　填总用量、单日峰值和起止日期，每天的用量自动分。想换一组就在设置里点「重新生成」。头像能换形状，聊天总数和最长任务用时都可以留空。
- **DeepSeek 消费页**　填 Token 后可以自动估算金额和请求次数，也能自己填。把鼠标放到图表上，就能看当天各项费用。

| Codex 个人主页 | DeepSeek 消费页 |
| --- | --- |
| [![Codex 个人主页预览](docs/images/codex.png)](docs/images/codex.png) | [![DeepSeek 消费页预览](docs/images/deepseek.png)](docs/images/deepseek.png) |

## ChatPPT

**打开 ChatPPT，模型名也随你取。** 在「设置 → 模型显示」里给 ChatGPT 或 Codex 勾上 GPT-100 Astra，再回主界面选它聊两句。想用自己的名字，就去「自定义模型」里添加。

左上角能切换 ChatGPT 和 Codex。在设置里选 Plus，调一调 5 小时和每周的剩余额度。选 Pro 500，回到主界面点 6.3 Astra，再点闪电就能演示极速。

解压 Windows 完整包，双击 ChatPPT.exe 就能离线聊天，不需要账号或 API 密钥。回复默认由本地 Qwen3 0.6B 生成，也可以导入自己的 GGUF。自定义名称只改显示，套餐和额度仅供模拟。

## 从源码运行 Token Studio

在仓库目录执行 `python scripts/build.py`，然后用浏览器打开 `dist/Token Studio.html`。构建网页版只用 Python 3 标准库。

Windows 桌面版用系统的 .NET Framework C# 编译器和 WebView2 SDK。将环境变量 `TOKEN_STUDIO_WEBVIEW2_SDK` 指向解压后的 SDK 目录，再运行 `python scripts/build.py --windows`，两个 ZIP 都会出现在 `dist/`。[WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2/)

用量模型可用 Node.js 18 或更高版本测试，运行 `node --test` 即可。

## 最后说句正经的

**消耗了多少 Token 不是成果，你用 AI 做出了什么才是。**

理智使用，仅供娱乐。

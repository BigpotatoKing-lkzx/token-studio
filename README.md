# Token Studio

今天烧了 100 亿 Token（手填的）。

在本地做一张 Codex 个人主页或 DeepSeek 消费页的截图。改头像、填用量，点右上角的「保存图片」就能导出 PNG。断网也能玩，全程不用 API 密钥。

## 下载

选一个 ZIP，解压后就能用。[查看所有版本](https://github.com/BigpotatoKing-lkzx/token-studio/releases)

| 版本 | 下载文件 | 解压后打开 |
| --- | --- | --- |
| Windows 桌面版 | [Token-Studio-Windows.zip](https://github.com/BigpotatoKing-lkzx/token-studio/releases/latest/download/Token-Studio-Windows.zip) | 双击 `Token Studio.exe`，需要系统的 WebView2 运行时 |
| 离线网页版 | [Token-Studio.zip](https://github.com/BigpotatoKing-lkzx/token-studio/releases/latest/download/Token-Studio.zip) | 用 Edge、Chrome 等现代浏览器打开 `Token Studio.html` |

## 能改什么

- **Codex 主页**　自己定总用量、单日峰值和起止日期，生成每天的活动记录。满意就保存，想换一组再点设置里的「重新生成」。
- **DeepSeek 消费页**　填 Token 后可以自动估算金额和请求次数，也能自己填。把鼠标放到图表上，就能看当天各项费用。

| Codex 个人主页 | DeepSeek 消费页 |
| --- | --- |
| [![Codex 个人主页预览](docs/images/codex.png)](docs/images/codex.png) | [![DeepSeek 消费页预览](docs/images/deepseek.png)](docs/images/deepseek.png) |

## 从源码运行

在仓库目录执行 `python scripts/build.py`，然后用浏览器打开 `dist/Token Studio.html`。构建网页版只用 Python 3 标准库。

Windows 桌面版用系统的 .NET Framework C# 编译器和 WebView2 SDK。将环境变量 `TOKEN_STUDIO_WEBVIEW2_SDK` 指向解压后的 SDK 目录，再运行 `python scripts/build.py --windows`，两个 ZIP 都会出现在 `dist/`。[WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2/)

用量模型可用 Node.js 18 或更高版本测试，运行 `node --test` 即可。

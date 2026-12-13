# Token Studio · Token 装逼模拟器

群里有人晒了张图，说自己这个月烧了 100 亿 Token。底下一排「大佬牛逼」。

我也挺羡慕的。打开自己的用量看了一眼，默默关掉，写了个 **Token 装逼模拟器**。

现在轮到你了。想用多少就填多少，100 亿嫌少，后面再敲一个零。头像换成自己的，连哪天通宵、哪天摸鱼，都能在图上看出来。

Codex 个人主页和 DeepSeek 消费页都是照着原版截图一点点对的，连鼠标放上去弹出来的小框也抠了。点右上角「保存图片」就能出图。全程在本地跑，烧了多少 Token 全看你的键盘。

## 下载

选一个 ZIP，解压后就能用。[查看所有版本](https://github.com/BigpotatoKing-lkzx/token-studio/releases)

| 版本 | 下载文件 | 解压后打开 |
| --- | --- | --- |
| Windows 桌面版 | [Token-Studio-Windows.zip](https://github.com/BigpotatoKing-lkzx/token-studio/releases/latest/download/Token-Studio-Windows.zip) | 双击 `Token Studio.exe`，需要系统的 WebView2 运行时 |
| 离线网页版 | [Token-Studio.zip](https://github.com/BigpotatoKing-lkzx/token-studio/releases/latest/download/Token-Studio.zip) | 用 Edge、Chrome 等现代浏览器打开 `Token Studio.html` |

## 能改什么

- **Codex 主页**　填总用量、单日峰值和起止日期，每天的用量自动分。想换一组就在设置里点「重新生成」。头像能换形状，聊天总数和最长任务用时都可以留空。
- **DeepSeek 消费页**　填 Token 后可以自动估算金额和请求次数，也能自己填。把鼠标放到图表上，就能看当天各项费用。

| Codex 个人主页 | DeepSeek 消费页 |
| --- | --- |
| [![Codex 个人主页预览](docs/images/codex.png)](docs/images/codex.png) | [![DeepSeek 消费页预览](docs/images/deepseek.png)](docs/images/deepseek.png) |

## 下一步想玩点什么

截图发完，群友来了一句：「那你让它回句话看看？」

行，下一步就做个真能聊的。先照着 ChatGPT 把聊天窗口做出来，里面塞个使劲量化过的小模型，拔了网线也能回你。要是哪天能在抽屉里那台老年机上跑起来，就算我折腾明白了。

## 从源码运行

在仓库目录执行 `python scripts/build.py`，然后用浏览器打开 `dist/Token Studio.html`。构建网页版只用 Python 3 标准库。

Windows 桌面版用系统的 .NET Framework C# 编译器和 WebView2 SDK。将环境变量 `TOKEN_STUDIO_WEBVIEW2_SDK` 指向解压后的 SDK 目录，再运行 `python scripts/build.py --windows`，两个 ZIP 都会出现在 `dist/`。[WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2/)

用量模型可用 Node.js 18 或更高版本测试，运行 `node --test` 即可。

## 最后说句正经的

**消耗了多少 Token 不是成果，你用 AI 做出了什么才是。**

理智使用，仅供娱乐。

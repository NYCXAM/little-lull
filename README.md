# 歇一会

Windows 桌面护眼助手，个人使用优先。它根据用眼时长、画面和键鼠操作估算负担，等你有空当时再提醒休息。估算不是医学测量。

## 运行

双击 `启动Tauri版.cmd`。关闭窗口后它留在托盘，左键打开主页，右键可以显示摆件或退出。
“设置 → 启动与氛围”里可以打开开机自启。自启时只出现托盘图标，上次开着的摆件会回到原来的位置。

“设置 → 主页布局”有五种：沉浸、赏景、宽景、均衡、信息。沉浸模式只留景色和时间，点一下画面看全部，再点一下画面、按 Esc 或离开软件 10 秒就收起。

第一次打开会有一个八步的新手教程，每一步直接在界面上设好；以后在“设置”最上面可以再看一遍。中文和英文也在那里切换。

## 目录

| 目录 | 内容 |
| --- | --- |
| `eyecare/core` | 计时、负担估算、场景识别、休息推荐、统计。不依赖 Windows |
| `eyecare/platforms/windows` | 前台窗口、键鼠、画面、显示器亮度、调暗屏幕、自启 |
| `eyecare/bridge.py` | 后台进程，只在本机 127.0.0.1 上给界面提供数据 |
| `native` | 两个 C++ 小程序：`capture.exe` 把画面变成数字，`input.dll` 统计键鼠次数 |
| `tauri-app/src` | 界面、桌面摆件、提醒卡片。风景和动物在 `scenes`，日夜和换景在 `sky.js`，昼夜配色在 `shade.js` 和 `shades.css` |
| `tauri-app/src/i18n.js`、`en.js` | 英文。代码里照常写中文，显示时按 `en.js` 换成英文，后台拼出来的句子也一样；漏掉的由 `test/words.test.mjs` 找出来 |
| `tauri-app/src/brand.js` | 软件的中英文名字，只在这里改（安装包里的初始名在 `tauri.conf.json`） |
| `tauri-app/src-tauri` | 窗口、托盘、单实例、启动后台 |
| `tools/installer` | 制作 Windows 安装包 |
| `tools/scenes` | 训练场景识别用的样张和脚本 |
| `tests`、`tauri-app/test` | 后台和界面的测试 |
| `site` | 产品页的源文件，直接用应用里的风景和界面，文案在 `words.js`。在 `tauri-app` 里运行 `npm run site`，成品在 `site/dist`；`npm run site:view` 在本机打开看。地址后面加 `/zh/` 是中文，`/en/` 是英文，不加就按访客的语言跳转 |
| `docs/DEVELOPMENT_BRIEF.md` | 最初的设想 |

## 编译

需要 Python 3.13、Visual Studio C++ 生成工具、Rust 和 Node.js。程序运行只用 Python 标准库。

~~~powershell
python -m venv .venv
.\native\build.cmd
cd tauri-app
npm install
npm run tauri build
~~~

重新编译前先从托盘退出正在运行的程序。

## 安装包

~~~powershell
py -3.13 tools/installer/build.py
~~~

要用 python.org 的 Python 3.13，它的运行文件会一起放进安装包，所以别人的电脑不需要装 Python、Node 或 Rust。
成品在 `local/installer/release/out`，编译不会碰到正在运行的程序。加 `--test` 会做一个名字和编号都不同的测试版，可以和正式版同时装。

- 只装给当前用户，不需要管理员权限，默认在 `%LOCALAPPDATA%\歇一会`。
- 卸载时默认保留设置和统计；勾选“删除应用程序数据”才会一起删掉。开机自启的登记总会清掉。
- 还没有签名，第一次运行时 Windows 会提示“未知发布者”。
- 许可清单 `THIRD-PARTY-NOTICES.txt` 由 `tools/installer/notices.py` 生成，装好后在安装目录里。

## 测试

~~~powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -t .
cd tauri-app
npm test
~~~

界面测试会在后台打开一个隐藏的 Edge，约一分钟，结束后自动关闭。

## 隐私

- 不联网。日出日落按时区在本机估算。系统自带的浏览器组件（WebView2）本来会自己去连微软的配置服务，`tauri.conf.json` 里的启动参数让它只能访问本机。
- 摄像头是可选功能，默认关闭。打开后，画面只在本机内存里分析，随即丢弃；距离、眨眼等读数也不记录。保存的只有校准结果。唯一的例外是“哪个应用最费眼”：它有单独的开关，默认关闭，只存每个应用的累计数字，可以随时清除。
- 识别人脸用的是 [MediaPipe](https://github.com/google-ai-edge/mediapipe)（Apache 2.0），模型随软件附带，不联网下载。它自带的使用统计（不含画面）会发给 Google，软件里已经拦掉：摄像头窗口只能连接本机，`test/offline.test.mjs` 检查这一点。
- 屏幕分析默认关闭，开启后画面在内存里变成数字就丢弃，不存截图，不识别文字，不读窗口标题。
- 键鼠只统计次数和类别，不记录按了什么键。
- 设置和统计保存在 `%LOCALAPPDATA%\AdaptiveEyeCare`。
- 在 `native` 目录放一个名为 `STOP` 的文件，可以立即停止屏幕分析。

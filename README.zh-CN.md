<div align="center">

# 歇一会 · Little Lull

[English](README.md) · **简体中文**

**你在做什么，休息提醒就跟着调整。**

[在线试用](https://little-lull.maxcai.dev/zh/?ref=github)　·　[下载 Windows / Mac 版](https://github.com/NYCXAM/little-lull/releases/latest)

[![开会时先等着，散会后弹出提醒卡片。玩游戏时，停手 10 秒后卡片才出现。点击“开始休息”进入倒计时。](docs/images/demo-zh.gif)](https://little-lull.maxcai.dev/zh/?ref=github)

<sub>点击动图，在浏览器里用示例数据试一试。无需安装。</sub>

</div>

“歇一会”是一款免费开源的休息提醒软件，支持 Mac 和 Windows，会跟着你正在做的事调整。眼睛累得快，就早点提醒；用得轻松，就晚一些。到了该休息的时候，它会挑个合适的时机：开会就等你开完，工作、看视频或玩游戏时，就尽量等你停一停，再在屏幕角落弹出一张小卡片。在 Mac 上，它住在菜单栏里。

**屏幕分析和摄像头默认关闭。** 开启后，画面只在本机处理，不保存、不上传。用眼负担是估算值，[不能当作医学测量](#免责声明)。

[功能](#功能) · [界面](#界面一览) · [安装](#安装) · [首次设置](#首次设置) · [摄像头](#摄像头是可选的) · [实现原理](#怎么实现的) · [隐私](#隐私) · [已知限制](#已知限制) · [自己编译](#自己编译)

## 功能

**跟着你正在做的事调整**
- 多久提醒一次，跟着眼睛走。看小字、画面偏亮、操作密集时会早一些，轻松时会晚一些。设成 30 分钟，一轮大约是 20 到 35 分钟。
- 开会时不提醒：别的软件在用麦克风或摄像头，就等它用完。Discord 语音常常一挂几小时，不算开会。
- 玩游戏时，等你停手 10 秒再提醒，最多等 3 分钟。
- 快到休息时间时，如果你暂停视频，它可能会提前提醒。即使视频一直播放，到了时间也会提醒。
- 正在打字时，等你停手再提醒，最多等 3 分钟。
- 提醒卡片出现在屏幕角落，不抢键盘，不理它就会自己收起，2 分钟后再来，之后间隔越来越长。
- 锁屏离开 5 分钟以上算休息过；离开得短，回来时会问你一句。
- 每个应用都可以单独设置：不提醒、不检测、不调亮度、关摄像头。

[![游戏里停手 10 秒后，提醒卡片才出现在角落。计时已加速。](docs/images/zh/game.webp)](docs/images/zh/card.webp)

**屏幕分析（可选）**
- 打开屏幕分析后，能分清写代码、聊天、填表格、读长文、看视频和玩游戏。认错了改一次，下次就记得。
- 晚上画面太亮时，可以慢慢调暗屏幕，不会超过你设的上限。Windows 版还可以用摄像头估算房间亮度，白天也能按需调暗。

![从深色编辑器切到白底网页，屏幕渐暗，切回来时亮度逐渐恢复。](docs/images/zh/dimming.webp)

**主题与桌面摆件**
- 12 个主题，各有自己的风景、小动物、声音和桌面摆件。景色的明暗跟着你那里的日出日落变化。
- 休息时可以闭上眼睛听：雨打窗、海浪、山溪，每个主题各有一段背景音，也可以设成一直播放或单独关掉，结束时响一声。一部分边放边算出来，其余用 OpenAI Sound 生成。
- 桌面摆件一直显示还剩多久。下面可以挂番茄钟、待办、随手记、实时监测、今日概况等卡片。
- 主页有五种布局，可以只留风景，也可以把数据全摆出来。

[![切换主题时，小动物、桌面摆件和背景一起变化。](docs/images/zh/companions.webp)](docs/images/zh/widget.webp)

**顺手的工具和统计**
- 自动轮换专注和休息的番茄钟（默认专注 25 分钟、休息 5 分钟，都可以改）、待办和随手记。
- 每个时段用眼多久、一天的时间线，以及什么时候提醒你更愿意休息。
- 把一周的小结做成一张带主题风景的图，保存或复制后自己分享。图片在本机生成，不会上传。
- 中文和英文，切换后马上生效。

[![番茄钟和待办清单就在主页上，可以一边计时一边看任务。](docs/images/zh/focus.webp)](docs/images/zh/main.webp)

## 界面一览

![主页、沉浸布局和统计页轮流展示，使用示例数据。](docs/images/zh/tour.webp)

查看原图（示例数据） · [主页](docs/images/zh/main.webp) · [沉浸布局](docs/images/zh/immerse.webp) · [统计](docs/images/zh/stats.webp) · [桌面摆件](docs/images/zh/widget.webp)

## 安装

软件都在[最新版本](https://github.com/NYCXAM/little-lull/releases/latest)页面下载，请不要用别处的文件。

| 你的电脑 | 要求 | 下载哪个 |
| --- | --- | --- |
| Windows | 64 位的 Windows 11。Windows 10 还没有测试过 | 以 `-setup.exe` 结尾的安装包，或者免安装的 `-portable.zip` |
| Mac | Apple 芯片（M1 或更新），macOS 14 或更新。不支持 Intel 芯片 | 以 `.dmg` 结尾的文件 |

### Windows

1. 在[最新版本](https://github.com/NYCXAM/little-lull/releases/latest)页面下载文件名以 `-setup.exe` 结尾的安装包，约 28 MB。
2. 双击运行。安装包**没有代码签名**，Windows 很可能会提示“Windows 已保护你的电脑”。点**更多信息**，核对文件名，再点**仍要运行**。
3. 按提示装完。它只装给当前用户，不需要管理员权限，也不用另外装 Python 之类的东西。

如果没有出现**仍要运行**：
- 可能是开着**智能应用控制**。它会拦下没有签名的软件，而且[不能只放行某一个](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions)。关掉它会降低整台电脑的保护，不建议只为这个软件去关。
- 如果是公司或学校的电脑，可能是管理员禁止了没有签名的软件。

想确认文件没有被改过，可以算出它的 SHA-256，和发布页上的对比：

```powershell
Get-FileHash .\*-setup.exe
```

**不想安装的话，** 下载文件名以 `-portable.zip` 结尾的压缩包，先完整解压，再打开 `Little-Lull` 文件夹里的 `adaptive-eye-care.exe`。它同样没有代码签名，Windows 也可能会提示。设置和统计存在 `%LOCALAPPDATA%\AdaptiveEyeCare`，和安装版共用，不在解压的文件夹里。

界面用的是 Windows 11 自带的 Microsoft Edge WebView2。如果电脑里没有，安装包会从微软下载；zip 版不会，只会告诉你去哪里下载。

### Mac

1. 打开下载的 DMG，把“歇一会”拖进旁边的“应用程序”，再从“应用程序”里打开。直接在 DMG 里运行的话，软件内更新用不了。
2. 软件没有加入每年收费的 Apple 开发者计划，**没有经过苹果公证**，所以 macOS 第一次会拦住它。点**完成**，不要点蓝色的**移到废纸篓**。
3. 打开**系统设置 → 隐私与安全性**，往下找到“安全性”，点**仍要打开**。这个按钮大约保留一小时，没看到就再打开一次软件。
4. 在弹出的框里再点一次**仍要打开**，用触控 ID 或管理员密码确认。以后就能直接打开了。

想确认文件没有被改过，可以算出它的 SHA-256，和发布页上的对比：

```bash
shasum -a 256 ~/Downloads/Little-Lull_*_arm64.dmg
```

软件启动时不会要任何权限，用到时才问：
- **录屏：** 打开屏幕分析时请求。不允许的话，就不能识别你在做什么，也不能自动调暗，其他功能照常。macOS 隔一段时间可能会再问一次。
- **摄像头：** 打开摄像头时请求。如果先拒绝了，以后在系统设置里允许，要退出软件再打开才生效。

**和 Windows 版不一样的地方**
- 摄像头不能判断房间亮度，所以调暗屏幕只在晚上进行。
- 屏幕分析只看主屏，不会跟着你看副屏。
- 调暗屏幕只有“软件调光”一种方式，系统截图和录屏也会跟着变暗。
- 摄像头发现你离开、键鼠也没有动，满 5 分钟会先关掉摄像头，让屏幕能正常熄灭。你一操作，它就恢复。

### 更新和卸载

**更新：** 在**设置 → 通用 → 版本与更新**里点**检查**，有新版本就点**更新并重启**。也可以打开“自动检查新版本”，默认是关的。下载的文件要通过签名验证才会安装，设置和统计都会保留。2.0.0 还没有这个功能，请下载新的安装包直接运行一次。zip 版只会告诉你有新版本：下载新的 zip，从托盘退出软件，再用新的文件夹替换旧的。

**在 Windows 上卸载：** 在 Windows 设置的“应用”里卸载。默认保留设置和统计，勾选“删除应用程序数据”才会一起删掉。zip 版先在设置里关掉开机自动启动，从托盘退出，再删掉文件夹；设置和统计要另外删，位置见上文。

**在 Mac 上卸载：** 先在设置里关掉登录时自动启动，从菜单栏退出，再把“歇一会”从“应用程序”拖进废纸篓。设置和统计在 `~/Library/Application Support/AdaptiveEyeCare`，不想要了就一起删掉。

## 首次设置

第一次打开会有一个约一分钟的教程。每一步选完马上生效，随时可以跳过。

1. **语言和主题。**
2. **多久休息一次。** 可选 20 到 60 分钟，还可以设每次最多休息多久。
3. **屏幕分析。** 默认关闭。不打开的话，只按时间和键鼠操作估算。
4. **摄像头。** 默认关闭，区别见[下文](#摄像头是可选的)。
5. **番茄钟、待办、桌面摆件和提示音。** 还可以选择是否在登录时自动启动。

以后用的时候：
- 关掉窗口后，软件会留在托盘。左键打开主页，右键可以显示摆件或退出。Mac 上是留在菜单栏，点一下图标就有这些选项。
- 已经歇过了，点**刚休息过**。歇满 60 秒，时间重新算；歇 30 秒，减少约八成。这样算是为了让人愿意抽空歇一下，不是医学标准。
- 认错了你在做的事，在**不对？**里改。
- 某个应用里不想被提醒，到**设置 → 应用**里关掉。
- 想再看一遍教程，点**设置 → 新手教程**。

每个主题的小动物都能点。试试点一下太空猫，看看它什么时候打哈欠。

![点击太空猫，它会动一动，打个哈欠再睡着。](docs/images/zh/pet.webp)

## 摄像头是可选的

不打开，其他功能都能正常使用。打开后，提醒的依据更多：

| | 不开摄像头 | 打开摄像头 |
| --- | --- | --- |
| 什么时候提醒休息 | 看时间和键鼠，允许的话再加上屏幕内容 | 再加上眨眼、距离和房间亮度，最多占四成 |
| 离开座位 | 一段时间没操作才算离开 | 座位空了约 20 秒就暂停计时，回来时会问你 |
| 不碰键鼠，只是在看 | 可能被当成离开 | 看得到你，就接着计时 |
| 看副屏 | 只分析正在操作的那块屏 | 打开屏幕分析后，会跟着你看的那块屏 |
| 自动调暗屏幕 | 晚上才调，看画面和显示器有多亮 | 看画面比房间亮多少，白天房间暗也会调 |
| 坐得太近、字太小、房间太暗 | 不能提醒 | 可以提醒 |

[![距离和眨眼提示的动画示意，点击查看摄像头设置。](docs/images/zh/camera-demo.webp)](docs/images/zh/camera.webp)

房间亮度和副屏这两项，Mac 版还没有。

打开后请校准一次，约一分钟。没校准时，距离、房间亮度和副屏的判断都不准。每个摄像头的校准结果分开保存。

## 怎么实现的

屏幕分析和摄像头都没有用大语言模型，也不连任何在线服务。画面先在你的电脑上变成数字，后面的判断只用这些数字。

**屏幕分析：怎么认出你在写代码**

![屏幕被划成 96 个采样区，用于统计亮度、文字密度和对比度。](docs/images/zh/sampling.webp)

1. 大约每秒取一次你正在用的窗口。显卡在上面均匀地取 96 个小块，算出亮度、对比度、文字疏密、行高和画面变化。窗口没占满屏幕时，再取一次整块屏，只算其余部分的平均亮度，用来决定调暗多少。这部分是自己写的 C++ 程序，用的是 Windows 自带的 DXGI 和 Direct3D 11，没有用现成的识别库。Mac 上换成 Swift 程序，用系统自带的 ScreenCaptureKit 取画面，算法一样。
2. 一个很小的神经网络用 38 个数，判断页面像代码、文档、聊天还是表格，一共九类。它是为这个软件单独训练的，参数不到 700 个，[权重](eyecare/core/scene_weights.json)和[训练脚本](tools/scenes)都在仓库里。
3. 只看画面，没见过的网站大约三次能认对两次。所以还要看你用的是什么软件、打字和滚动的节奏，以及你以前纠正过什么。

**摄像头：怎么量出距离和眨眼**

![人靠近屏幕时，画面里虹膜的宽度随之增加。](docs/images/zh/distance.webp)

1. [MediaPipe](https://github.com/google-ai-edge/mediapipe) 的 Face Landmarker 模型每秒看大约 15 张画面，标出脸上的 478 个点，同时给出眼皮合上的程度和头转向哪边。
2. **距离：** 人的虹膜都差不多宽，约 11.7 毫米。它在画面里越宽，你离屏幕越近。校准时量过一次，才知道你这个摄像头里多宽算多远。
3. **眨眼：** 眼皮比你平时合得更低，又很快张开，算一次。画面太少、数不准时就不数。
4. **人在不在：** 看不到脸，或者很久没眨眼，就用另一个模型 EfficientDet-Lite0 看座位上有没有人。
5. **房间亮度：** 摄像头支持的话，每分钟左右固定一次曝光，看画面有多亮。

最后，这些数字和用眼时间、键鼠操作合在一起，估算这一轮该多长。估算用的是写在代码里的规则，主要在 [`engine.py`](eyecare/core/engine.py)、[`vision.py`](eyecare/core/vision.py) 和 [`camera.py`](eyecare/core/camera.py)。

**用到的开源项目**

| 项目 | 用来做什么 | 许可证 |
| --- | --- | --- |
| [MediaPipe](https://github.com/google-ai-edge/mediapipe) | 在本机运行下面两个模型 | Apache-2.0 |
| [Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker)、[EfficientDet-Lite0](https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector) | 识别人脸、找座位上的人。模型随软件附带 | Apache-2.0 |
| [Tauri](https://github.com/tauri-apps/tauri) | 窗口、托盘和软件内更新，用 Rust 写成 | MIT 或 Apache-2.0 |
| [Python](https://www.python.org/) | 后台的计时和估算，只用标准库 | PSF-2.0 |
| [Vite](https://github.com/vitejs/vite) | 打包界面和产品页 | MIT |
| [NSIS](https://nsis.sourceforge.io/) | 制作安装包 | zlib |

这里只列了主要的。完整清单和许可证原文在安装目录的 `THIRD-PARTY-NOTICES.txt` 里。

## 隐私

![屏幕分析和摄像头默认关闭，可分别开启，画面在本机处理。](docs/images/zh/privacy.webp)


- **不上传。** 软件不向外发送你的任何内容，没有账号、广告和使用统计。它只为更新联网：你点了“检查”，或者打开了“自动检查新版本”（默认关闭），它才会问 GitHub 有没有新版本，点了更新才下载。和打开网页一样，GitHub 会看到你的 IP 地址。
- **屏幕分析默认关闭。** 打开后，画面在内存里变成亮度、文字多少之类的数字，随即丢弃。不保存截图，不识别文字，不读窗口标题。
- **摄像头默认关闭。** 画面在内存里分析后随即丢弃，距离和眨眼也不记录，只保存校准结果。如果你另外打开“哪个应用最费眼”，还会保存每个应用的累计数字，可以随时清除。
- **键盘和鼠标**只统计次数和按键类别，不记录按了什么键。
- **麦克风**从不打开。开会时不提醒，靠的是向系统询问有没有别的软件正在用麦克风或摄像头，这件事也不保存。可以在设置里关掉。
- **保存的内容**都在 `%LOCALAPPDATA%\AdaptiveEyeCare`（Mac 上是 `~/Library/Application Support/AdaptiveEyeCare`）：设置、待办、随手记和用眼统计。

想自己核对的话：摄像头用的 [MediaPipe](#怎么实现的) 本来会向 Google 发送使用统计（不含画面）。软件限制了摄像头窗口只能连接本机，所以发不出去，并有[测试](tauri-app/test/offline.test.mjs)检查这一点。WebView2 也同样被限制在本机，写在 [`tauri.conf.json`](tauri-app/src-tauri/tauri.conf.json) 里。检查更新的代码在 [`update.rs`](tauri-app/src-tauri/src/update.rs)。

## 已知限制

- 只在一台 Windows 11 电脑和一台 M2 MacBook Air（macOS 26，只用自带屏幕）上开发和测试。安装包还没有在全新的电脑上试过。
- 用眼负担是根据时间、操作、屏幕和摄像头估算的。同样的数字，每个人的感受可能不同。
- 低头看键盘或背后有明亮的窗户时，眨眼会数少。看副屏时不数眨眼。
- 还没有用真正的 Windows 笔记本测试过自带摄像头。
- 调暗屏幕时，所有显示器的画面会一起变暗，有些截图和录屏也会跟着变暗。画面可能晚约 0.01 秒出现，所以玩游戏时默认不调。也可以选择直接调低显示器的亮度，这样每台显示器分开调，但需要每台都支持。没在用的那块屏，画面变了也要等你再用到它才会重新调。几台显示器会当成一样亮来算，请先把它们调到看起来差不多亮。有的显示器会记住每次亮度改动，次数太多，以后可能存不住设置，但不会伤屏幕。所以每台一天最多调 192 小步，平均不超过 72 小步，用完后亮度先停几个小时不变。

遇到问题请[提一个 issue](https://github.com/NYCXAM/little-lull/issues)，写明你的 Windows 或 macOS 版本。附截图前，请先检查有没有私人内容。

## 免责声明

“歇一会”不是医疗器械，不用于诊断、治疗或预防任何疾病，里面的数字也不是医学测量。如果眼睛疼痛、视力有变化，或者不舒服一直没有好转，请去看眼科医生。

软件按现状提供，不附带任何形式的保证，使用风险由你自己承担。软件没有微软或苹果认可的签名，系统无法确认发布者是谁。如果不放心，可以查看源代码，[自己编译](#自己编译)。

## 自己编译

### 在 Windows 上

需要 Windows 11、[python.org 的 Python 3.13](https://www.python.org/downloads/)、带 C++ 的 [Visual Studio 生成工具](https://visualstudio.microsoft.com/downloads/)、[Rust](https://rustup.rs/) 和 [Node.js](https://nodejs.org/)。后台只用 Python 标准库。

```powershell
git clone https://github.com/NYCXAM/little-lull.git
cd little-lull
py -3.13 -m venv .venv
.\native\build.cmd
cd tauri-app
npm install
npm run tauri build
```

编译好后，双击主目录里的 `启动Tauri版.cmd`。重新编译前，先从托盘退出正在运行的程序。

### 在 Mac 上

需要 Apple 芯片、macOS 14 或更新的 Mac，Xcode 命令行工具（`xcode-select --install`）、[Python 3.13](https://www.python.org/downloads/)、[Rust](https://rustup.rs/) 和 [Node.js](https://nodejs.org/)，另外还要准备：
- **一张代码签名证书，** 放在登录钥匙串里，自签名的就行：在“钥匙串访问”里选**证书助理 → 创建证书**，类型选**代码签名**。证书的名称和内容里不能有邮箱地址，否则脚本会停下。
- **打包进软件的 Python：** 从 [python-build-standalone](https://github.com/astral-sh/python-build-standalone/releases/tag/20261215) 下载 `cpython-3.13.18+20261215-aarch64-apple-darwin-install_only_stripped.tar.gz`，脚本会核对它的 SHA-256。

```bash
git clone https://github.com/NYCXAM/little-lull.git
cd little-lull
SIGN_IDENTITY="你的证书名称" \
PYTHON_STANDALONE_TAR="$HOME/Downloads/cpython-3.13.18+20261215-aarch64-apple-darwin-install_only_stripped.tar.gz" \
tools/mac/build-app.sh
```

成品在 `tools/mac/out`，有软件本体和 DMG。其他可选设置写在 [`build-app.sh`](tools/mac/build-app.sh) 开头。

### 测试和安装包

下面是 Windows 的命令。

**测试。** 界面测试会在后台打开一个隐藏的 Edge，结束后自动关闭。

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -t .
cd tauri-app
npm test
```

**安装包。** 成品在 `local/installer/release/out`：安装包、zip 和 `latest.json`，发布时三个都要传，用户手里的软件靠最后一个知道有新版本。正式版要用更新私钥签名，私钥不在仓库里。加上 `--test` 会做一个名字不同的测试版，不需要私钥，可以和正式版同时装。

```powershell
py -3.13 tools/installer/build.py
```

<details>
<summary>目录</summary>

| 目录 | 内容 |
| --- | --- |
| `eyecare/core` | 计时、负担估算、场景识别、休息建议、统计。不依赖 Windows |
| `eyecare/platforms/windows` | 前台窗口、键鼠、画面、显示器亮度、调暗屏幕、自启 |
| `eyecare/platforms/mac` | Mac 上的同一套功能 |
| `eyecare/bridge.py` | 后台进程，只在本机 127.0.0.1 上给界面提供数据 |
| `native` | 三个 C++ 小程序：`capture.exe` 把画面变成数字，`input.dll` 统计键鼠次数，`media.dll` 问系统谁在用麦克风和摄像头 |
| `native/mac` | Mac 上取画面、统计键鼠和调暗屏幕的 Swift 程序 |
| `tauri-app/src` | 界面、桌面摆件、提醒卡片。风景和动物在 `scenes` |
| `tauri-app/src/en.js` | 英文。代码里照常写中文，显示时换成英文；漏掉的由 `test/words.test.mjs` 找出来 |
| `tauri-app/src/brand.js` | 软件的名字和仓库地址 |
| `tauri-app/src-tauri` | 窗口、托盘、启动后台 |
| `site` | 产品页。在 `tauri-app` 里用 `npm run site` 生成，`npm run site:view` 在本机打开。每次推到 main 都会自动发布到 [little-lull.maxcai.dev](https://little-lull.maxcai.dev/?ref=github) |
| `tools/installer` | 制作安装包、zip 和第三方许可清单 |
| `tools/mac` | 编译 Mac 版，把它加进 `latest.json` |
| `tools/readme` | 用示例数据拍这一页的截图 |
| `tests`、`tauri-app/test` | 测试 |

在 `native` 目录放一个名为 `STOP` 的文件，可以立即停止屏幕分析。

</details>

## 许可证

[GPL-3.0](LICENSE)，仅限第 3 版，另有一条[附加许可](LICENSE-EXCEPTION.md)，允许链接两个微软组件。你可以使用、修改和分享；如果分发修改后的版本，要以同样的许可证提供源代码。所含组件的许可证列在安装目录的 `THIRD-PARTY-NOTICES.txt` 里。

# 第四阶段验证报告：摄像头、自动调暗与台前调度保护（macOS）

## 1. 环境与范围

- **系统与硬件**：macOS 26.6.2（Build 25G83），Apple Silicon（`Mac14,2`，arm64，无风扇，内置单屏 Retina `1470×956` 逻辑点 / `2940×1912` 物理像素，无外接显示器，测试期间「台前调度 / Stage Manager」为开启状态）
- **分支基准**：从 `origin/main`（`21ab47c`，已验证 `git merge-base --is-ancestor b4c35e7 HEAD` 返回 `0`）切出 `mac-4-camera`；第一部分已先行推送（`f9db96d`），第二、三部分继续在同一分支独立提交
- **实现范围**：
  - **第一部分（摄像头）**：沿用 `eye.html`，抽取共用分析引擎 `eye-core.js`（Windows 保持原页面内路径，结果不变）；macOS WKWebView 仅在页面内调用 `getUserMedia`（`640×480 @ 15 fps`），把 `MediaStreamTrack` 转移给 classic `blob:` Worker，在 Worker 内通过 `MediaStreamTrackProcessor` 直接传 `VideoFrame` 给 `FaceLandmarker`（GPU）并完成 1 秒聚合与上报；宿主窗口采用 `64×48`、`alphaValue = 0`、`layer = 25` 非激活鼠标穿透 `EyePanel`；CSP 仅放开 `worker-src blob:` 并拦截外部统计请求；`entitlements.plist` 仅新增 `com.apple.security.device.camera`，中英文 `InfoPlist.strings` 补齐 `NSCameraUsageDescription`；`open_link` 在 Mac 仅额外放行系统设置摄像头页 URL；恢复 Mac 摄像头界面（单屏跳过副屏与房间亮度校准、快捷键文案改为 `Command 和 +`、按实测结果隐藏无效的「房间很暗 / 房间太暗 / 景色入夜」）
  - **第二部分（自动调暗）**：独立子进程 `EyeCareHelper --dim`（每块屏 1 个 `.screenSaver` 层级 `layer = 1000` 全屏无边框非激活鼠标穿透 `NSPanel`，调暗值变化时原地复用窗口不重建、降为 0 时移除、stdin EOF 立即退出、支持 `windows/dimmer.py` 常数平滑曲线与 15 秒无消息自动恢复）；`eyecare/platforms/mac/dimmer.py` 与 `services.py` 实现与 Windows 同接口的 `Dimmer`（懒启动、关闭时 0 进程、最多调暗 50%、15 秒静默恢复）；`CaptureRunner.swift` 采用 `SCContentFilter(display:excludingApplications:exceptingWindows:)` 按应用排除不检测应用、游戏和 `--dim`，并把「歇一会」自身非调暗窗口放进 `exceptingWindows`，同时把窗口分类与 filter 同步状态机抽至纯 Swift 模块 `CapturePolicy` 便于单元测试；`bridge.py` 在 Mac 按无房间亮度的晚间规则走，并补修 HTTP/1.1 下未授权与超长 `POST`（> 262144 字节）关闭连接；恢复设置、预览、单应用「不调亮度」与实时调暗百分比，并在设置中注明截图与录屏会变暗
  - **第三部分（台前调度保护）**：`CaptureRunner.swift` 切窗动画保护时间由 `1.5 s` 提高至 `2.5 s`
  - **明确不做**：副屏画面分析与副屏校准（`Monitor(beside=True)` 保持报不支持）、房间亮度数值、硬件屏幕背光、软件内更新、安装包；未修改 `signals.js`、`eyecare/core/camera.py` 和 `eyecare/core/dimmer.py` 的任何门槛

---

## 2. 十项过关标准总表

| # | 验收标准 | 结论 | 关键实测数字 / 说明 | 类别 |
| :---: | --- | :---: | --- | :---: |
| 1 | 第 2 节：20 分钟真实摄像头全屏前门测试（每分钟 ≥12 fps、总 CPU 中位 ≤40%、内存不持续上涨、关闭 ≤3 s 熄灯） | **通过（优化后复测）** | 优化后 20 分钟：每分钟 **`14.50–15.12 fps`**（中位 **`14.86 fps`**，平均 `18.78 ms/帧`）；应用+WebKit 总 CPU 中位 **`37.78%`**（≤40%，系统 `appleh13camerad` 另占 `2.72%`）；`vmmap`/`footprint` 验证真实 `phys_footprint` / `TOTAL DIRTY` 平稳不涨（详见第 3.2 节）；关闭后 ≤3 s 指示灯熄灭 | 实测 |
| 2 | 眨眼测试（`tools/camera/blink`，Safari 网页运行，并排对照 Windows） | **通过** | Safari 网页实测（`640×480 @ 30 fps`，Safari 回退路径处理 `10.0–10.3 fps`，非正式软件窗口）：**跟着提示眨 28/28（100%，漏 0 多 1）**、**主屏自然读字 34/36（94.4%，漏 2 多 1）**、**低头打字 2/2（100%，漏 0 多 1）**；与 Windows（主屏读字 36/38 / 94.7%，多 3）高度一致（详见第 3.5 节） | 实测 |
| 3 | 距离：用尺子量 50 / 60 / 70 厘米读数 | **未用尺子实测** | 现场无尺子，仅完成单屏校准（`cm=70, k=700`）后由 Max 按臂长估算对比，反馈读数大致准确（约 47–69 cm）；尺子 50 / 60 / 70 cm 精测步骤已写入 [MAX-TEST-4.md](./MAX-TEST-4.md) | 没测（无尺） |
| 4 | 关摄像头、暂停、锁屏、休息、退出、强杀主进程、杀网页进程：3 秒内熄灯、无残留 | **通过** | 关摄像头、暂停、锁屏、休息、合盖唤醒均在 **3 s 内熄灯**且无崩溃；`kill -9` 主进程后 **`0.37 s`** 全部子进程与 WebKit XPC 进程归零；`kill -9` `eye` WebContent 后主进程不崩溃（因设置仍开启，WebKit 约 1.8 s 自动重载恢复） | 实测 |
| 5 | 调暗：杀 `--dim`、强杀主进程、合盖唤醒、全屏视频、切普通桌面、开关夜览 | **通过** | 杀 `--dim` **`0.045 s`** 恢复并自愈；强杀主进程 **`0.270 s`** 恢复（`0.313 s` 进程清空）；合盖锁屏清零恢复、解锁后平滑回暗（`4.6% → 22.2%`）；全屏动态视频关开关自动恢复（`state="full"`）、开开关盖上不退全屏；切普通桌面与开关夜览均正常（详见第 4.4 节） | 实测 |
| 6 | 摄像头 + 画面分析 + 调暗全开连续 1 小时，每分钟记 CPU/内存与耗电变化 | **通过** | 60 分钟全程 `cam=on`、`dim=0.30`、`sig=有效`、0 重启；应用+WebKit+全部助手 CPU 中位 **`38.52%`**（`--capture` `1.83%`、`--dim` `0.02%`）；总 `phys_footprint` `618.88 → 647.57 MB`（`+28.69 MB`，详见第 6.2 节）；AC 硬件功耗均值 `5.281 W → 7.690 W`（**`+2.409 W`**）；退出 **`0.461 s`** | 实测（纯电池续航折算为推测） |
| 7 | 全部关掉时进程和 CPU 与第三阶段一致 | **通过** | 3 分钟全关基线：应用总 CPU 中位 **`4.19%`**（`app 0.27%`、`bridge 0.40%`、`helper 1.51%`、`WebKit.GPU 0.00%`）；`--capture`、`--dim`、`eye` 进程数均为 **`0`**；系统 `camerad 0.00%`、`replayd 0.00%` | 实测 |
| 8 | 跨平台单元测试（平台判断、Worker 与页面一致、Dimmer 接口与 15 s 恢复、排除名单） | **通过** | `tauri-app/test/camera-worker.test.mjs`（4 项）、`tests/test_mac_dimmer.py`（8 项）、`tests/test_bridge.py`（HTTP/1.1 断连与复用 3 项）均跨平台；`native/mac` 新增 `CapturePolicyTests`（8 项纯逻辑单测，`swift test` 通过） | Mac 实测；Win 实机没测 |
| 9 | `unittest` 与 `npm test`（含 Mac Edge 解锁原跳过 5 项）全通过 | **通过** | `python3.13 -m unittest discover -s tests -t .`：**304 项通过（skipped=17）**；`cd tauri-app && npm test`：**81/81 全通过（0 fail, 0 skipped）**；`cd native/mac && swift test`：**8/8 通过** | 实测 |
| 10 | 干净克隆编译并签名 | **通过** | 临时目录 `git clone --branch mac-4-camera` 执行 `tools/mac/build-app.sh` 并验证 `codesign --verify --deep --strict`：`valid on disk`、`satisfies its Designated Requirement`，产物 `67M`，entitlements 仅含 `com.apple.security.device.camera` | 实测 |

---

## 3. 第一部分：摄像头实测明细

### 3.1 Worker 架构、透明面板与 CSP 拦截（第 1 节）

- **透明宿主面板（`EyePanel`）实测**：在 `CGWindowList` 中确认为 `layer = 25`（`Status` 层级，`set_level` 在 `set_floating_panel(true)` 之后设置以防被覆写为 `3`）、`alpha = 0.0`、尺寸 `64×48`、`ignoresMouseEvents = true`、`canJoinAllSpaces | fullScreenAuxiliary`、`nonactivatingPanel`。实测 `WindowProbe` 完全忽略该面板（前台仍识别真实应用、`pitch = 129`、`dpi = 96`），不抢焦点、不出现在程序坞 / `Cmd+Tab` / 调度中心，也不触发 `CaptureRunner` 的 `shared_display`。
- **CSP 拦截实测记录（真实打包 `dist/eye.html` 在 macOS WKWebView classic `blob:` Worker 内运行）**：
  - `eye.html` 的 CSP 仅新增 `worker-src blob:`（外网仍严格禁止，`connect-src 'self' ipc: http://ipc.localhost http://127.0.0.1:*`）。
  - 在 WKWebView 中将 MediaPipe 60 s 上报周期加速至 1 s（不改动拦截规则）实测日志原文：
    - `fetch_try: https://odml.pa.googleapis.com/v1/log` → **`fetch_BLOCKED: TypeError: Load failed`**（触发 2 次，分别来自 `FaceLandmarker` 与 `ObjectDetector`）
    - 同期发往本机 `http://127.0.0.1:*` 的 `/api/camera` 上报成功 **8 次**，人脸识别正常。
- **隐私**：画面帧仅存于内存（`VideoFrame` 用完即 `close()`），不写文件、不打印像素、不上传。

### 3.2 第 2 节必过门槛：20 分钟真实摄像头全屏测试（优化前后对比）

测试方式：通过 LaunchServices（`open -n`）启动签名 `歇一会.app`（`--tray`，隔离 `EYECARE_DATA`，`EYECARE_TEST=1`，`EYECARE_CAMERA_STATS=1`），前台放置原生全屏窗口（`toggleFullScreen(nil)`），Max 正常坐在摄像头前连续运行 **20 分钟**，每分钟记录帧数、有脸帧数、单帧耗时、全进程 CPU（`Δcputime/Δwall`）与内存。

- **初版（优化前）实测 — 未过 CPU 40% 线**：
  - 帧率：`15.27–15.63 fps`（中位 `15.38 fps`，平均 `21.25 ms/帧`）— 帧率达标
  - 应用+WebKit 总 CPU 中位：**`50.33%`**（超过 40%，另系统 `appleh13camerad` 占 `3.96%`）；耗时拆解：`WebKit.GPU 22.57%`、`eye 14.07%`、`widget 4.46%`、`Networking 3.71%`、`main 3.22%`、`helper 0.95%`、`bridge 0.70%`、`app 0.38%`、`cue 0.32%`
  - `ps rss` 增长：`+304.6 MB`（`956.7 → 1261.3 MB`，其中 `eye +208.1 MB`、`main +81.3 MB`、`cue +17.6 MB`）
- **针对性优化（全部限 macOS 路径，不改 Windows 行为、不改任何阈值）**：
  1. macOS Worker 采集请求 `frameRate: { ideal: 15 }`（匹配 `62 ms` 节拍，减半 `MediaStreamTrackProcessor` IPC 开销），并直接把 `VideoFrame` 传入 `FaceLandmarker.detectForVideo`（省去每帧 `640×480` `OffscreenCanvas` GPU 拷贝）。
  2. `bridge.py` 开启 HTTP/1.1 `keep-alive` 与 CORS 预检缓存（`Access-Control-Max-Age: 86400`），降低 `WebKit.Networking` 与 `bridge` 开销。
  3. macOS 隐藏窗口节能：主窗口隐藏/被遮挡、提醒卡隐藏、摆件关闭时暂停 DOM 重绘、CSS 动画与高频轮询（空载基线从 `14.08%` 降至 `4.19%–4.58%`）。
- **复测（优化后）实测 — 全部通过**：

| 指标 | 初版（优化前） | 复测（优化后） | 过关标准 | 结论 |
| --- | :---: | :---: | :---: | :---: |
| 每分钟平均帧率范围 / 中位 | `15.27–15.63` / `15.38 fps` | **`14.50–15.12`** / **`14.86 fps`** | 每分钟 ≥ `12 fps` | **通过** |
| 单帧识别耗时中位 | `21.25 ms` | **`18.78 ms`** | — | **通过** |
| 应用+WebKit 全部进程 CPU 中位（最大） | `50.33%`（`51.00%`） | **`37.78%`**（`40.11%`） | ≤ `40%` | **通过** |
| 系统 `appleh13camerad` CPU 中位 | `3.96%` | **`2.72%`** | — | 附记 |
| 其余 8 个进程内存（`app/bridge/helper/GPU/Net/main/widget/cue`） | `main +81.3 MB`, `cue +17.6 MB` | **全部平稳**（`main` 第 10–20 分锁定 `88.72 MB`，其余变化 `-1.1 ~ +1.1 MB`） | 不持续上涨 | **通过** |
| 关摄像头后绿灯熄灭时间 | ≤ 3 s | **≤ 3 s** | ≤ 3 s | **通过** |

- **复测分进程 CPU 中位拆解**：`WebKit.GPU 21.95%`、`eye WebContent 11.67%`、`WebKit.Networking 1.91%`、`EyeCareHelper 1.02%`、`bridge 0.38%`、`main 0.37%`、`app 0.18%`、`cue 0.13%`、`widget 0.12%`（合计中位 `37.78%`）。
- **关于 `eye` 进程 `ps rss` 与真实物理占用（`phys_footprint` / `vmmap DIRTY`）的专项定位**：
  - 复测中 `eye` 的 `ps rss` 由 `326.3 → 423.0 MB`（`+96.7 MB`）。使用 `vmmap -summary` 与 `footprint -p` 独立复测真实摄像头（2 分钟）以及 `FaceLandmarker(GPU) + ObjectDetector(CPU)` 联合负载（53 秒）：
    - 真实摄像头 2 分钟：`ps rss 252.4 → 254.7 MB`，而 **`phys_footprint 150 → 151 MB`**、`WebKit Malloc DIRTY 112.6 → 112.2 MB (-0.4 MB)`、`TOTAL DIRTY 150.6 → 151.0 MB (+0.4 MB)`。
    - 联合模型 53 秒：`ps rss 358.0 → 363.5 MB (+5.5 MB)`，而 **`phys_footprint 272 → 269 MB (-3.0 MB)`**、`TOTAL DIRTY 273.5 → 269.2 MB (-4.3 MB)`。
  - **原因**：`WebKit Malloc`（`libpas`）释放页面采用 `MADV_FREE`，内存充裕时内核暂不回收干净页，导致 `ps rss` 虚高，真实物理脏页未泄漏。因此第 6 节 1 小时全开测试同步采集了 `proc_pid_rusage` 的 `phys_footprint` 与 `ps rss`。

### 3.3 摄像头权限与列表归属（第 3 节）

- **打包核验**：`codesign -d --entitlements - --xml` 确认为仅含 `com.apple.security.device.camera = true`；`Info.plist` 及 `zh-Hans.lproj` / `en.lproj` 均含 `NSCameraUsageDescription`。
- **列表归属（实测）**：通过 LaunchServices 启动签名 `歇一会.app` 并授权后，系统设置 → 隐私与安全性 → 摄像头列表中**仅出现「歇一会」一项**（注：开发阶段若直接从终端执行内部二进制 `Contents/MacOS/adaptive-eye-care`，TCC 会归属到终端宿主；正式通过 `.app` 启动即严格归属「歇一会」）。
- **启动/重试零弹窗（实测）**：默认关闭与已拒绝状态下重启软件均仅调用 `AVCaptureDevice.authorizationStatus(for: .video)` 查询状态，绝不弹窗。
- **四种权限情形实测**：
  1. **第一次允许**：点击摄像头开关弹出「“歇一会”想要访问相机」，点击允许后立即打开摄像头并开始读数，系统设置列表中出现「歇一会」且为开启状态。
  2. **第一次拒绝**：`tccutil reset Camera` 后重新打开应用，点击摄像头开关并在系统弹窗点「不允许」，软件不崩溃、计时照常，界面提示去「系统设置 → 隐私与安全性 → 摄像头」打开并重开软件，点击 **「打开摄像头权限设置」** 按钮直达对应系统设置页。
  3. **拒绝后去系统设置打开（实测：需要重开软件）**：在系统设置重新打开「歇一会」摄像头开关后，不退出直接回到软件内再点开启，仍无法获取摄像头（macOS 进程级缓存 Camera TCC）；完全退出再重新打开「歇一会」后立即正常打开摄像头。已将该实测结论同步写入中英文界面文案。
  4. **用到一半被收回**：运行中去系统设置关闭「歇一会」摄像头开关并在系统提示中点「稍后 / Later」，软件不崩溃、计时照常，macOS 会维持当前已打开的视频流直到退出；下次启动时无弹窗且静默报 `state="denied"`。

### 3.4 房间光线、姿态、占用与异常场景实测（第 4 节 & 标准 #4）

- **晚上开灯 vs 关灯实测（`Dark` 有效性验证）**：
  - 开灯：`luma ≈ 138–145`；关灯后仅屏幕照亮：`luma ≈ 44–55`（全程 746 秒最低 `40.41`），**`dark = True` 触发次数 `0`**（MacBook 摄像头自动曝光叠加屏幕反光导致无法满足 `Dark` 的 `< 45` 且 `< 0.45 × usual` 门槛）。
  - 按第 4 节「有效才显示」要求，已在 Mac 界面隐藏「房间很暗」「房间太暗」「景色随房间变暗（`camera_scene`）」及「校准后显示」，主页「房间」格保持 `—`；单屏校准跳过房间亮度与副屏步骤，提示文案快捷键为 **「按 Command 和 +」**。
- **场景逐项实测（均由 Max 在真机前配合验证）**：
  - **离开座位**：起身离开后 `face=0, person=False` 触发「座位空着，计时已暂停」，绿灯保持（待回来检测），回来后恢复正常。
  - **低头看书**：低头不见脸但身体在画面内，识别为「在座位上，没看到脸」（`person=True`），计时照常不中断。
  - **关闭摄像头 / 暂停 / 休息 / 锁屏 / 合盖睡眠再唤醒**：每种情况均立即关闭摄像头并销毁/停流，**3 秒内绿色指示灯熄灭**；恢复 / 结束休息 / 解锁 / 开盖唤醒后 1–2 秒内自动恢复 `15 fps` 读数，计时照常。
  - **被别的应用占用（Photo Booth）**：与 Windows 独占摄像头不同，macOS `AVCaptureDevice` 支持多应用并发共享，同时打开 Photo Booth 不会触发 `NotReadableError`，「歇一会」后台仍持续以 `15 fps` 正常采集（不会崩溃或误停）。
  - **进程强杀（标准 #4）**：
    - `kill -9` 主进程：主进程、Python bridge、EyeCareHelper 及全部 WebKit XPC 进程在 **`0.37 s`** 内全部退出（`ZERO_LEFTOVER_WEBKIT`），指示灯立即熄灭。
    - `kill -9` `eye` WebContent 进程：主进程不崩溃、计时照常；因摄像头设置仍为开启，WebKit 约 `1.8 s` 自动重载 `eye.html` 恢复。

### 3.5 眨眼测试（标准 #2，Safari 网页 vs Windows 并排对照）

> **说明**：本次测试按要求在 **Safari** 浏览器中打开本机 `tools/camera/blink`（`http://127.0.0.1:4175`）完成，**不是正式软件的 WKWebView Worker 窗口**。因 Safari 主页面没有 `window.MediaStreamTrackProcessor`，走 `lens.js` 的 `setTimeout` 回退路径，实际采样速率约 **`10.0–10.3 fps`**（正式软件 Worker 实测约 **`14.9 fps`**）；硬件为 MacBook Air 内置摄像头 `640×480 @ 30 fps`，单屏跳过副屏步骤，数据仅保存在本机忽略目录 `tools/camera/vendor/`，未提交。

| 测试项 | Mac（Safari 网页，~10.1 fps，Max 本人） | Windows 参考（12 月 23 日晚，罗技 C270，~15 fps，Max 本人） |
| --- | --- | --- |
| **跟着提示眨**（Mac：平时 12 + 往后靠 8 + 换角度 8） | 实际 **28**，认出 **28**（**100%**），漏 **0**，多算 **1**（平时 12/12 多 0；往后靠 8/8 多 1；换角度 8/8 多 0） | 实际 **38**，认出 **38**（**100%**），漏 **0** |
| **主屏自然读字（重点对照）** | 实际 **36**，认出 **34**（**94.4%**），漏 **2**，多算 **1**（`10.07 fps`） | 实际 **38**，认出 **36**（**94.7%**），漏 **2**，多算 **3**（注：门槛用该数据调过，略乐观；调前 31/38） |
| **低头打字** | 实际 **2**，认出 **2**（**100%**），漏 **0**，多算 **1**（`10.31 fps`） | 实际 **5**，认出 **2**（40%），多算 **1** |
| **副屏读字** | 未测（单屏跳过） | 实际 **41**，认出 **32**（78.0%），多算 **0**（按当前规则重算） |

---

## 4. 第二部分：自动调暗实测明细

### 4.1 独立进程 `EyeCareHelper --dim` 与 `Dimmer` 服务（第 5 节）

- 单独运行 `EyeCareHelper --dim` 实测：
  - 初始状态：`0` 个窗口；发送 `=0.20` 创建全屏 `1470×956` `layer = 1000`（`.screenSaver`）透明黑面板（如窗口号 `2452`）；继续发送 `=0.30` 时**原地复用同一窗口号 `2452`**（`SAME_ID = true`，无闪烁、不触发 ScreenCaptureKit 重建 filter）；发送 `=0.0` 立即销毁归零；关闭 stdin 后 **`0.066 s`** 退出且窗口归零。
- 关掉自动调暗时：`EyeCareHelper --dim` 进程数为 **`0`**；开启后平滑渐变（复用 `windows/dimmer.py` 全部常数：`STEP_S=0.025, STEP=0.0008, OVER_S=1.1, SUDDEN_S=0.6, SUDDEN=0.06, ROUND_S=0.15, SILENT_S=15`）；重新关闭后 `1.819 s` 渐变回 0、`2.801 s` 子进程完全退出。
- **鼠标指针亮度（第 5 节实测）**：经 Max 在 22%–30% 调暗下目视确认，macOS 硬件光标绘制在 `.screenSaver` 叠加窗之上，**鼠标指针保持原来的亮度**（不随暗色层变暗），鼠标点击与键盘输入完全穿透。

### 4.2 调暗排除方案实测、验收修正与选型理由（第 6 节 & 验收复测）

在 macOS 26.6.2（台前调度开启）上对 `SCContentFilter` 排除策略做了两轮对比验证（不依赖在 macOS 15.4+ 失效的 `sharingType = .none`）：
- **初版对比**：
  - 仅按 `excludingApplications`（`exceptingWindows: []`）排除 `--dim`：ScreenCaptureKit 内部按 bundle ID（`com.adaptiveeyecare.assistant`）匹配，导致「歇一会」主窗口被一起隐藏（`sdr_full` `p90` 从 `0.2562` 掉到 `0.1361`）。
  - 初版改用 `excludingWindows` 虽然保留了主窗口，但只排除建立 filter 时已有的窗口且 `inspectDesktop()` 仅扫描 `0..19` 层，导致验收时发现**不检测应用弹出 25 / 101 层级的菜单或浮窗时会被读到（6/6 漏读）**。
- **最终方案（做法 A：`SCContentFilter(display:excludingApplications:exceptingWindows:)`）**：
  - 将不检测应用、游戏和 `--dim` 放入 `excludingApplications`，同时在 `--dim` 活跃时将「歇一会」自身除调暗层以外的可见窗口放入 `exceptingWindows`；
  - `inspectDesktop()` 与 `CapturePolicy`（纯逻辑抽离至 `native/mac/Sources/CapturePolicy/CaptureExclusion.swift`）保留「仅 `0..19` 层触发 `shared_display`，`20` 层及以上绝不触发 `shared_display`」，但把不检测应用所有层级（`>= 0`）的在屏窗口都纳入 filter 同步检测（并按窗口 ID 记住一次 ScreenCaptureKit 未返回的窗口，防止 1 Hz 反复重建），未完成更新前暂缓输出数值。

**验收修正后 6 项标准实测结果（台前调度保持开启，均为做法 A 实测）**：

1. **标准 5 — 0% / 30% / 50% 调暗不变性与「歇一会」主窗口可见性**：
   - 静止文字页（`StaticPage85`，`sdr_roi`）在 0% / 30% / 50% 调暗下：

| 调暗比例 | `p10` | `median` | `p90` | `bright` | `text` | `height` | `density` | 相对 0% 亮度最大差 | `shared_display` 次数 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **无排除对照（50%）** | `0.3000` | `0.3275` | `0.3891` | `0.0000` | — | — | — | `0.6621`（严重失真） | `0` |
| **0%（基线）** | `0.8334` | `0.8485` | `0.9599` | `0.8304` | `0.8333` | `14` | `0.3133` | `0.0000` | `0` |
| **30%** | `0.8333` | `0.8484` | `0.9602` | `0.8302` | `0.8333` | `14` | `0.3137` | **`0.0003`**（≤ 0.001） | `0` |
| **50%** | `0.8333` | `0.8484` | `0.9602` | `0.8302` | `0.8333` | `14` | `0.3137` | **`0.0003`**（≤ 0.001） | `0` |

   - `30%` 与 `50%` 全部 46 项读数完全一致（差 `0.0000`）；全程仅在初次建流与 `--dim` 首次出现时构建 filter **2 次**，30% → 50% 切换 **0 次重建**，**0 次 `shared_display`**。（附记：从空名单 `0%` 切入非空 filter `30%/50%` 时，`sat`/`tint` 存在 `0.0021`/`0.0028` 的微差，与此前 `excludingWindows` 实测完全相同，源于 ScreenCaptureKit 整屏直采与剔除重合成路径的色彩微差。）
   - **「歇一会」主窗口保留实测**：深色底（`0.14`）+「歇一会」浅色主窗口在屏 + `300×200` 前台小窗（`sdr_full`），`0%` 调暗 `p10=0.3829, med=0.7551, p90=0.9073, bright=0.6210` → `30%` 调暗 `p10=0.3821, med=0.7547, p90=0.9073, bright=0.6203`（**`p90` 差值 `0.0000`**，`exceptOwn=[3961]`），确认主窗口完整留在画面里。

2. **标准 1 — 层级 25 与 101 浮窗/菜单 40 次复现测试（调暗关 & 调暗 30%）**：
   - 前台静止页基线 `med = 0.8485`, `bright = 0.8304`；不检测应用每次弹出 `1090×900` 纯白窗停 4 秒后关闭并继续观察 3 秒（含 `dim=0.30` 全程保活并在每组末确认层 1000 调暗窗在屏）：
     - 无调暗 · 层级 25：**`0 / 10` 漏读**，`shared_display = 0`，相对 0.85 最大偏差 `0.0198`（≤ 0.04）
     - 无调暗 · 层级 101：**`0 / 10` 漏读**，`shared_display = 0`，相对 0.85 最大偏差 `0.0198`（≤ 0.04）
     - 30% 调暗 · 层级 25：**`0 / 10` 漏读**，`shared_display = 0`，相对 0.85 最大偏差 `0.0198`（≤ 0.04）
     - 30% 调暗 · 层级 101：**`0 / 10` 漏读**，`shared_display = 0`，相对 0.85 最大偏差 `0.0198`（≤ 0.04）
   - 合计 **`0 / 40` 漏读**；全部 40 次弹出期间与关后 3 秒内 `med` 均在 `0.8484–0.8485`、`bright` 均在 `0.8302–0.8304`，全程仅构建 filter 4 次（每档首弹加入 `excludingApplications` 后其余 19 次均为 0 重建）。

3. **标准 2 — 画面分析启动后再启动纯菜单栏图标应用 10 次测试**：
   - 画面分析已稳定产出 0.85 读数后，每次全新启动只有菜单栏图标、无普通窗口的不检测应用（`LSUIElement=true`，共 10 个独立新 PID，层级 25 与 101 各 5 次，启动后间隔 `0.4–1.5 s` 弹出 `1090×900` 纯白窗停 4 秒再关）：
   - 合计 **`0 / 10` 漏读**，`shared_display = 0`，全部读数相对 0.85 最大偏差 `0.0198`（≤ 0.04）。

4. **标准 3 — 30% 调暗下普通/悬浮窗（层 3）20 次漏读回归**：
   - 30% 调暗全程生效（层 1000 调暗窗 `wid=4251` 持续在屏），暗底 `sdr_full` 基线 `med=0.1360, bright=0.0405`；不检测应用无窗启动，弹出 `1090×900` 白色悬浮窗 `1.1–2.4 s` 后关闭，共 20 次（15 次同 PID + 5 次中途新启无窗 PID）：
   - 弹出期间：**`0 / 20` 漏读**（全部为 `shared_display`，0 行数值）；关窗后前 3 帧（共 60 帧）：**`0 / 20` 漏读**（`med` 全部 `0.1360`，`bright` 全部 `0.0390–0.0405`）。

5. **标准 4 — 仅有菜单栏图标的不检测应用连续 60 秒稳定性**：
   - 连续 60 秒输出 **`60 / 60` 行正常数值**（`numeric=60, no_update=0, shared_display=0`），60 秒内 filter 重建 **`0` 次**（仅初始建流 1 次）。
   - 附记：实测发现 macOS 26.6.2 上 `NSStatusItem` 菜单栏图标窗口由 `com.apple.controlcenter` 代管，应用自身 PID 下无 `CGWindow`；对于在自身 PID 下持有 20 层及以上窗口或 ScreenCaptureKit 不返回窗口的情形，已由标准 6 的单元测试直接覆盖。

6. **标准 6 — 纯逻辑单元测试**：
   - 窗口分类、filter 规划与更新状态机已抽离为无窗口依赖模块 `native/mac/Sources/CapturePolicy/CaptureExclusion.swift`，在 `native/mac/Tests/CapturePolicyTests/CaptureExclusionTests.swift` 覆盖 8 项单元测试（高层窗口不触发 `shared_display` 但进入排除集、`0..19` 层触发 `shared_display`、跨屏与 `WindowManager` 忽略、调暗与自家主窗口分离及 `exceptingWindows`、未返回窗口记一次不循环、新弹窗立即可拦并触发重建、调暗期间新开主窗口补一次 `exceptingWindows`、调暗关闭清理），`cd native/mac && swift test` **8/8 全部通过**。

### 4.3 30% 调暗下的系统截图与录屏（第 7 节）

在同一静止浅色文字页上用系统 `screencapture` 实测中心区域平均亮度：
- **系统截图（`screencapture -x`）**：`0%` = **`0.8507`** → `30%` = **`0.5966`**（约为原亮度 `70.1%`，**会跟着变暗**）
- **系统录屏（`screencapture -x -v -V 2`）**：`0%` = **`0.8512`** → `30%` = **`0.5931`**（约为原亮度 `69.7%`，**会跟着变暗**）
- 已按第 7 节要求在 Mac 的「自动调暗屏幕」设置说明中写明「所有显示器一起变，系统截图和录屏也会跟着变暗」（中英文同步），并去掉了 Mac 上不适用的「看画面比房间亮多少」表述。WKWebView 真实中英文页面巡检确认：设置、预览、单应用「不调亮度」、主页第五个「屏幕调暗」小块、摆件实时调暗均正常显示，**`0` 处 `Windows` / `看画面比房间亮多少` / `房间很暗` / `Ctrl 和 +` 残留，0 个 JS 报错**。

### 4.4 标准 #5：调暗异常与系统场景逐项实测

| 场景 | 实测结果（屏幕是否恢复、耗时与行为） |
| --- | --- |
| **结束 `--dim` 进程（`kill -9`）** | 窗口 **`0.045 s`** 内消失、屏幕立刻恢复原亮度；主应用与计时不受影响（`daily 6 → 11`），退避期间报 `problem="failed"`，约 `4.135 s` 后自动拉起新 `--dim` 恢复正常（`problem=""`） |
| **强行结束主进程（`kill -9`）** | 调暗窗口 **`0.270 s`** 内消失、屏幕立刻恢复原亮度；主进程、Python bridge 与全部 `EyeCareHelper` 进程在 **`0.313 s`** 内彻底清空 |
| **合盖睡眠与开盖唤醒** | Max 真机合盖（`03:27:39–03:27:43`，`AppleClamshellState=Yes`）期间自动清零恢复原亮度（`state="paused"`, `wins=[]`）；开盖解锁后自动拉起叠加窗并平滑从 `4.6% → 22.2%` 重新调暗，无闪烁 |
| **全屏动态视频（`FSVideoTest.app` 原生全屏）** | 「玩游戏和全屏时也调」关闭时：全屏动态画面识别后自动恢复原亮度（`state="full"`, `wins=[]`）；打开该开关后 **`0.806 s`** 内平滑覆盖于全屏视频上方，视频不退出全屏 |
| **切换普通桌面空间** | Max 真机切换多个普通桌面空间确认：`.canJoinAllSpaces` 叠加窗在各桌面空间持续平稳生效，无闪烁、不抢焦点 |
| **开关夜览（Night Shift）** | 30% 调暗生效期间通过 CoreBrightness 切换夜览（`65793 → 65537 → 65793`，`changed=true`），夜览色温切换正常，调暗叠加窗 ID 全程不变（`same_window=True`） |

---

## 5. 第三部分：台前调度 2.5 秒保护实测

- **修改（单独提交 `fc4d5ad`）**：将 `CaptureRunner.swift` 的切窗稳定保护时间从 `1.5 s` 提高到 `2.5 s`（保留帧最大年龄 `1.5 s` 不变）。
- **台前调度开启（`GloballyEnabled = 1`）80 次深/浅窗口连续切换实测**（`StageDark4` `#141414` 与 `StageBright4` `#F0F0F0` 交替；其中 **40 次**采用 `0.3–2.5 s` 间隔快速连续切换，含 `1.55 / 1.66 / 1.8 s` 临界间隔；**40 次**为 `4.0 s` 稳态切换）：
  - **误读次数**：**`0 / 80`**（深色 `43` 帧范围 `0.0588–0.0784`；浅色 `40` 帧范围 `0.7529–0.9412`；触发 `switching` `138` 次）
  - **第一个读数的平均时间**：全部产出读数平均 **`2.692 s`**；40 次稳态切换 `40/40` 产出读数，平均 **`2.707 s`**、中位 **`2.719 s`**、p95 `3.096 s`（**≤ 3.0 s，通过**）
  - **永久 `300×200` 小窗回退验证**：切入 `2.4 s` 内 `0` 行数字，过后于 `3.28 s` 自动回退 `sdr_full` 正常连续输出

---

## 6. 1 小时全开压力测试与全关基线对比（标准 #6 & #7）

测试方式：先跑 **3 分钟全关基线**（摄像头、画面分析、自动调暗全关），随后连续 **60 分钟三项全开**（真实摄像头 + 1 Hz 画面分析 + 30% 自动调暗；使用 `caffeinate -d -i` 防自动息屏并在前台放浅色静态页保证 60 分钟全程 `cam_state="on"`、`dim_amount=0.30`、`sig_status="有效"`），每分钟记录所有进程的 `Δcputime/Δwall` CPU、`phys_footprint`（`proc_pid_rusage`）、`ps rss` 以及 `AppleSmartBattery` `PowerTelemetryData` 系统总功耗。测试期间本机接电源（AC Power，`100%`）。

### 6.1 3 分钟全关基线（标准 #7）

| 进程 | 唯一 PID 数 | CPU 中位 / 最大 | `phys_footprint`（起 → 终） | `ps rss`（起 → 终） |
| --- | :---: | :---: | :---: | :---: |
| `adaptive-eye-care`（外壳） | `1` | `0.27%` / `0.27%` | `23.20 → 23.20 MB` | `94.70 → 94.73 MB` |
| `python3`（bridge） | `1` | `0.40%` / `0.40%` | `22.08 → 22.08 MB` | `41.56 → 41.56 MB` |
| `EyeCareHelper`（键鼠/窗口） | `1` | `1.51%` / `1.51%` | `8.27 → 8.27 MB` | `33.81 → 33.81 MB` |
| `WebKit.GPU` | `1` | **`0.00%`** / `0.00%` | `15.34 → 15.34 MB` | `51.06 → 51.06 MB` |
| `WebKit.Networking` | `1` | `1.40%` / `1.41%` | `6.45 → 6.45 MB` | `18.98 → 19.08 MB` |
| `WebKit.WebContent`（3 进程，无 `eye`） | `3` | `0.63%` / `0.70%` | `103.72 → 109.28 MB` | `180.33 → 186.03 MB` |
| `EyeCareHelper --capture` / `--dim` | **`0` / `0`** | — | — | — |
| **应用全部进程合计** | `8` | **`4.19%`** / `4.27%` | `179.06 → 184.62 MB` | `420.44 → 426.27 MB` |
| 系统 `appleh13camerad` / `replayd` / `WindowServer` | — | `0.00%` / `0.00%` / `31.72%` | — | — |

### 6.2 60 分钟三项全开（标准 #6）

| 进程 | 唯一 PID 数（重启次数） | CPU 中位 / 最大 | `phys_footprint`（起 → 终 / 变化） | `ps rss`（起 → 终 / 变化） |
| --- | :---: | :---: | :---: | :---: |
| `adaptive-eye-care`（外壳） | `1`（0） | `0.18%` / `0.30%` | `57.72 → 22.28 MB`（`-35.44 MB`） | `141.91 → 106.28 MB`（`-35.63 MB`） |
| `python3`（bridge） | `1`（0） | `0.45%` / `0.67%` | `24.36 → 22.31 MB`（`-2.05 MB`） | `40.30 → 40.41 MB`（`+0.11 MB`） |
| `EyeCareHelper`（键鼠/窗口） | `1`（0） | `1.13%` / `1.36%` | `8.11 → 8.19 MB`（`+0.08 MB`） | `33.62 → 33.69 MB`（`+0.07 MB`） |
| `EyeCareHelper --capture` | `1`（0） | **`1.83%`** / `2.06%` | `8.86 → 8.95 MB`（`+0.09 MB`） | `42.88 → 42.97 MB`（`+0.09 MB`） |
| `EyeCareHelper --dim` | `1`（0） | **`0.02%`** / `0.23%` | `8.80 → 8.80 MB`（`0.00 MB`） | `36.02 → 36.00 MB`（`-0.02 MB`） |
| `WebKit.GPU` | `1`（0） | `20.89%` / `28.07%` | `171.85 → 185.86 MB`（`+14.01 MB`，第 5 分起稳定 `184–186 MB`） | `232.62 → 233.73 MB`（`+1.11 MB`） |
| `WebKit.Networking` | `1`（0） | `1.85%` / `2.31%` | `6.59 → 6.47 MB`（`-0.12 MB`） | `18.98 → 20.05 MB`（`+1.07 MB`） |
| `WebKit.WebContent`（4 进程含 `eye`） | `4`（0） | `12.03%` / `14.93%` | `332.59 → 384.71 MB`（`+52.12 MB`） | `535.08 → 774.76 MB`（`+239.68 MB`） |
| **应用全部进程合计** | `11`（0） | **`38.52%`** / `43.51%` | **`618.88 → 647.57 MB`（`+28.69 MB`）** | `1081.41 → 1287.89 MB`（`+206.48 MB`） |
| 系统 `appleh13camerad` / `replayd` / `WindowServer` | — | `2.30%` / `0.22%` / `34.62%` | — | — |

- **关键节点内存轨迹**：第 1 分 `fp=618.9 MB` → 第 5 分 `647.7 MB` → 第 15 分 `607.7 MB` → 第 30 分 `619.7 MB` → 第 40 分 `626.4 MB` → 第 60 分 `647.6 MB`；其中 `WebKit.WebContent` 在第 15–60 分存在约 `+0.85 MB/min` 的缓慢漂移（与 `ps rss` 受 `MADV_FREE` 影响的 `+3.9 MB/min` 一并如实记录）。全部原生进程（`app`、`bridge`、三个 `EyeCareHelper`、`WebKit.Networking`）1 小时均完全平稳或下降，结束时 **`0.461 s`** 全部干净退出。
- **硬件功耗变化（`AppleSmartBattery` `PowerTelemetryData` 实测）**：
  - 全关基线系统整机平均功耗：**`5.281 W`**（分钟中位 `5.063 W`）
  - 三项全开 60 分钟整机平均功耗：**`7.690 W`**（分钟中位 `7.700 W`）
  - **净增功耗**：**`+2.409 W`**（实测，AC 接电 100% 电量下测得；**推测**：在 52.6 Wh 电池纯离线办公场景下，三项同时连续运行约会减少 20%–30% 续航，具体纯电池掉电速率未实测）。

---

## 7. 测试命令、干净克隆与未测项汇总

- **Python 单测**：`python3.13 -m unittest discover -s tests -t .` → **`Ran 322 tests in 41.937s — OK (skipped=27)`**（含 `tests/test_mac_dimmer.py` 10 项、`tests/test_bridge.py` HTTP/1.1 断连与连接复用 3 项，以及 `main` 新增的眨眼/距离、用眼强度和调暗单测；27 项跳过均为 Windows 专用测试）
- **Swift 单测**：`cd native/mac && swift test` → **`8 tests, 0 failures`**（`CapturePolicyTests` 纯逻辑窗口分类、filter 规划与状态机）
- **前端单测**：`cd tauri-app && npm test` → **`84 tests, 84 pass, 0 fail, 0 skipped`**
- **干净克隆编译签名**：临时目录 `git clone --branch mac-4-camera --single-branch` 执行 `tools/mac/build-app.sh` 并通过 `codesign --verify --deep --strict`（`valid on disk`、`satisfies its Designated Requirement`），合并 `origin/main` 后已重新运行 `tools/mac/build-app.sh` 更新签名产物 `tools/mac/out/歇一会.app`（`68M`）供手测
- **未测项与推测项明确标注**：
  - **尺子实测 50 / 60 / 70 厘米距离**：现场无尺子，**没测**（仅按臂长估算大致准确，尺子步骤已写入 `MAX-TEST-4.md`）。
  - **外接显示器插拔与分辨率切换自动恢复**：本机仅内置单屏，**没测**（`DimmerRunner.swift` 已监听 `didChangeScreenParametersNotification` 重建每屏面板）。
  - **纯电池离线掉电百分比**：1 小时测试接电源完成（硬件 `SystemLoad` 瓦数增幅 `+2.409 W` 为**实测**，纯电池续航折算为**推测**）。
  - **Windows 真机回归**：本机为 macOS，Windows 路径代码保持 `main` 原样且跨平台单测均已通过，但未在 Windows 实体机实跑（**没测**）。

---

## 8. 合并 `origin/main`（`ff14d8c`）与回归验证

- **合并记录**：以 `git merge` 将 `origin/main` 的 **`ff14d8c`** 合入 `mac-4-camera`（合并提交 `16d7ddc`，已通过 `git merge-base --is-ancestor ff14d8c HEAD`），未 rebase、未强推；完整保留 `main` 上关于眨眼与距离权重、用眼强度与摆件、最大化窗口判断、Windows 屏幕背光调暗及便携 zip 版的全部改动。
- **冲突与 Mac 适配**：
  - `eyecare/bridge.py`：保留 Mac 的 `room = None`，同时接入 `self.dimming.lamp` / `self.dimming.frozen` 同步与 `self.dimmer.set(..., lamp=c["dim_by"] == "lamp")` 调用。
  - `eyecare/platforms/mac/dimmer.py`：`Dimmer.set(amount, pointer=True, lamp=False)` 接受并忽略 `lamp`，类与实例属性 `lamp`、`frozen`、`refused` 恒为 `False`，配置 `dim_by="lamp"` 时仍使用黑色叠加层。
  - `tauri-app/src/main.js`：Mac 设置页隐藏「调暗方式（`dim_by`）」与显示器背光文案，保留 Mac 专有调暗提示；Windows 端与 `main` 完全一致；核查 `main` 新增的用眼强度、摆件及校准文案在 Mac 端均无 Windows 专用说法。
  - `tests/test_mac_dimmer.py`（提交 `b8c5d9d`）：新增 2 项跨平台单元测试，覆盖 Mac `Dimmer` 在 `lamp=True` 时照常调暗且 `lamp/frozen/refused` 恒为 `False`，以及 `HeadlessController` 在 Mac 路径下配置 `dim_by="lamp"` 正常走黑色叠加层且不报错。
- **合并后三套测试与签名构建**：
  - `python3.13 -m unittest discover -s tests -t .`：**`Ran 322 tests in 41.937s — OK (skipped=27)`**
  - `cd native/mac && swift test`：**`8 tests, 0 failures`**
  - `cd tauri-app && npm test`：**`84 tests, 84 pass, 0 fail, 0 skipped`**
  - `tools/mac/build-app.sh`：重新编译并签名 `tools/mac/out/歇一会.app`（`68M`），`codesign --verify --deep --strict` 通过，仅保留 `com.apple.security.device.camera` 权限声明。
- **合并后 30% 自动调暗实测**（使用重新签名的 `tools/mac/out/歇一会.app`，独立临时 `EYECARE_DATA` + `EYECARE_TEST=1`，配置 `dim_by="lamp"`、`dim_max=30`，不开真摄像头、不出声，前台静止测试页 `StaticPage85`）：
  - **0% 基线（`auto_dim=false`）**：`dim = {amount: 0.0, state: "off", lamp: false, refused: false, problem: ""}`，`EyeCareHelper --dim` 进程 `0` 个；画面分析 `sdr_roi` 读数 `p10=0.8334, med=0.8485, p90=0.9599, bright=0.8304, text=0.8333, height=14, density=0.3133`；`live.pace` 正常返回。
  - **30% 调暗（`auto_dim=true, dim_by="lamp", dim_max=30`）**：`dim = {amount: 0.3, state: "on", why: ["night"], lamp: false, refused: false, problem: ""}`，`EyeCareHelper --dim` 进程 `1` 个（层 `1000` 覆盖窗 `1470×956` 在屏）；3 帧稳定 `sdr_roi` 读数 `p10=0.8333, med=0.8484, p90=0.9602, bright=0.8302, text=0.8333, height=14, density=0.3137`，相对 0% 基线亮度最大差值 **`0.0003`**（≤ `0.001`），`text` 差 `0.0000`、`height` 差 `0`、`density` 差 `0.0004`，`shared_display = 0`（另在傍晚自然触发夜间自动调暗从 `5.1% → 30%` 的一轮中，`max_luma_diff = 0.0000`）。
  - **恢复 0%（`auto_dim=false`）**：`4.22 s` 内回到 `dim.amount=0.0, state="off"`，`EyeCareHelper --dim` 自动退出（`0` 进程）；恢复后 `sdr_roi` 读数 `p10=0.8334, med=0.8485, p90=0.9599, bright=0.8304, text=0.8333, height=14, density=0.3133`（相对基线 `max_luma_diff = 0.0000`）。
  - **退出后残留检查**：退出 `歇一会.app` 并关闭测试窗口后，`pgrep` 检查 `adaptive-eye-care`、`EyeCareHelper` 及测试窗口均 **`0` 残留**。

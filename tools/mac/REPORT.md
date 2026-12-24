# Mac 版第一阶段可行性验证报告

验证分支：`mac-1-probe`（基于 `origin/main` `ef91fc1`，包含 `f095641`）
验证程序：`tools/mac/out/EyeCareLab.app`（独立 Tauri `=2.13.1` 外壳 + `runner.py` Python 中间层 + Swift `EyeCareHelper`，均原生 `arm64` 编译并以本地自签名代码签名证书签名，通过 `open` 启动测试）

---

## 1. 环境与第 0 步现状

### 1.1 硬件与系统
- **系统版本（`sw_vers`）**：`macOS 26.6.2`（Build `25G83`）
- **架构与芯片（`uname -m`）**：`arm64`，`Apple M2`（无风扇）
- **内存与存储**：`16 GB` 统一内存；内置 `228 GiB` SSD（起始空闲 `70 GiB`，当前空闲 `64 GiB`，满足 ≥ 40 GiB 要求）
- **显示器（仅内置屏，无外接屏）**：
  - 型号：Built-in Liquid Retina Display，原生分辨率 `2560 × 1664 Retina`
  - 当前缩放：逻辑 `1470 × 956 pt`（`backingScaleFactor = 2.0`，后备物理模式 `2940 × 1912 @ 60 Hz`）
  - 可用区与刘海：`visibleFrame` 为 `1470 × 923 pt`（CG 顶左坐标 `y = 33`），刘海安全区 `safeAreaInsets.top = 32 pt`，菜单栏高度 `33 pt`
- **显示特性（测试基线）**：
  - 自动调节亮度（Automatically Adjust Brightness）：默认 `No`（D1 专项测试时由用户临时开启为 `Yes` 并验证后恢复）
  - True Tone：`enabled = True`
  - 夜览（Night Shift）：`enabled = True, active = True, mode = 2`（定时开启；D1/D2 专项测试时由用户手动开关验证）

### 1.2 开发工具链（全部原生 `arm64`，无 Rosetta）
- **Xcode Command Line Tools**：`26.6`（`Apple Swift 6.4` `arm64e`；注：本机此前已装有完整 Xcode，本次未额外安装）
- **Rust**：`rustc 1.100.1 (20ddd0171 2026-11-25)`，`cargo 1.100.1`（`arm64`）
- **Node.js / npm**：`v23.11.0`（`arm64`）/ `11.3.0`
- **Python**：`3.13.1`（universal2 `arm64`）；打包实验 G 采用独立可再分发 `cpython-3.13.18` `arm64`

### 1.3 第 0.3 步：独立克隆试跑现有仓库代码
在临时独立克隆中运行（测试完成后已删除克隆内 `target` 与 `node_modules`）：
- **Python 单元测试**：`python3.13 -m unittest discover -s tests -t .`
  - 总计 `214` 项，耗时 `26.401 s`
  - **通过（`ok`）**：`202`
  - **失败（`FAIL`）**：`0`
  - **错误（`ERROR`）**：`7`
    - 5 个测试文件因顶层引用 Windows 模块（`winreg` / `WinDLL`）导入失败：`test_dimmer`、`test_full_screen`、`test_interruption`、`test_startup_and_pause`、`test_windows`
    - 2 个运行期 `OSError`（缺少 `native/input.dll`）：`test_live.test_controller`、`test_silent.test_native_buckets`
  - **跳过（`skipped`）**：`5`（`test_capture_native` 4 项，`test_platform_boundary` 1 项）
- **现有 Tauri 外壳编译**：`npm ci && npm run tauri build -- --bundles app`
  - **可编译通过**：耗时 `1m 15s`，产物 `歇一会.app`（`16.83 MiB`；`target` 目录约 `1.0 GB`）
  - **打开后现象与问题**：
    1. 窗口以 `1240 × 761` 无边框形式显示，但**没有启动 `eyecare.bridge` 后台**：原因在于现有 `find_repo_root()` 仅向上查找 6 层，而 `.app/Contents/MacOS/adaptive-eye-care` 位于仓库根下第 9 层，找不到 `eyecare/bridge.py`。
    2. 窗口右上角是 Windows 风格自定义最小化/关闭按钮；托盘图标与菜单沿用 Windows 假定；后台数据路径依赖 `%LOCALAPPDATA%`（macOS 上不存在）。

---

## 2. 总表（A 到 G）

| 项 | 结论 | 关键实测数字 | 后续阶段建议 |
| --- | --- | --- | --- |
| **A. 界面引擎与摄像头 (WKWebView)** | **有条件**（A1/A2/CSP **行**；A3 **有条件**；A4 **不行**） | A1 默认 ATS `HTTP 200`（`18–36 ms`）；A2 `isSecureContext=true`、`MediaStreamTrackProcessor=false`；A3 隐藏/遮挡窗 `getUserMedia` 均挂起（`0 fps`，含 `http://127.0.0.1` 备选），可见 `64×48` 浮窗在全屏前景下用页面 `setTimeout` 前 `47 s` 为 `10–12 fps`、第 `48 s` 突降至 `1.00 fps`（`2000 ms` 定时器合并），后续复测表明仅页面自身定时器被限流（Web Worker 定时器约 `15 Hz`、外部推送约 `14 Hz` 不受影响）；CSP 拦下 `odml.pa.googleapis.com` 2 次；A4 无 `exposureMode`/`exposureTime` | 第二阶段界面与本地通信可直接沿用 WKWebView 默认配置（无需 `NSAllowsLocalNetworking`）；**第四阶段开始前须用 Web Worker 定时器开摄像头重测 20 分钟**，再决定是否留在 WKWebView 或改用原生 `AVFoundation`（同时需解决隐藏窗 `getUserMedia` 挂起问题）；房间亮度按原则置“未知” |
| **B. 全屏不抢焦点卡片** | **行** | 4 个场景（普通桌面、TextEdit 全屏、Edge 静音全屏视频、桌面空间 2）× 4 种模式（B1、`B2-floating`/`statusBar`/`screenSaver`）全部 **`5/5` 可见、`5/5` 焦点保持**、0 漏字、0 退全屏；全屏上点击卡片按钮响应且继续打字直接进 TextEdit | 第二阶段直接采用 **B2 `NSPanel`（`nonactivatingPanel` + `canJoinAllSpaces` + `fullScreenAuxiliary` + `hidesOnDeactivate=false`）** + `Accessory` 进程策略；虽然本机实测 `floating (4)` 即可覆盖，但考虑兼容菜单栏与全屏视频控制栏，推荐默认 **`statusBar (25)`** 或 **`screenSaver (1000)`**，并给透明窗阴影预留足够内边距防裁切 |
| **C. 画面采集 (ScreenCaptureKit)** | **有条件**（C1/C2/C4/C5/C7 **行**；C3 按 50 ms p95 过关线 **没过**） | C1 录屏列表仅 `EyeCareLab` 1 项；C2 全物理像素 `2940×1912` 纯内存算 96 块；C3 改用同源时钟 `mach_absolute_time()` 对照每帧 `displayTime` 重跑 1 FPS `SCStream` 10 分钟（596 帧）：**采集延迟中位 `3.17 ms` / p95 `632.43 ms`**、**计算时间中位 `5.81 ms` / p95 `9.14 ms`**、**两者之和中位 `9.06 ms` / p95 `638.88 ms`（超过 50 ms 线，没过）**，CPU 中位 `1.0%`、RSS `53.80 → 51.38 MB` 零泄漏（对比 `SCScreenshotManager` 缓存 filter 需中位 `96.25 ms` / p95 `100.31 ms`）；C4 退出及重编重签权限持久；C5 拒权报 `-3801` 其余照常；C7 排除应用均值从 `0.1238 → 0.2824` | 纯计算耗时（p95 `9.14 ms`）与 CPU（`1.0%`）很低；`capture_ms` 高分位主要来自 1 Hz `minimumFrameInterval` 下稀疏重绘的帧龄（而非算力阻塞），活跃期仍有零星 `50–70 ms` 尖峰。第三阶段可继续用 `SCStream`（比 `SCScreenshotManager` 省电得多），但必须把“画面可能滞后最多 ~0.6 s”纳入切窗对齐逻辑并在第三阶段复核 |
| **D. 调暗屏幕** | **行**（D1 与 D2 在本机均 **行**，综合推荐 **D2 为主 / D1 备选**） | **D1（Gamma）**：自动亮度关/开下肉眼均明显变暗，`CGError=0`，读回 `0.85`/`0.70`，`kill -9` 后 2 s 自动恢复 `1.0`，采集亮度不受影响，切夜览及合盖唤醒后保持 `0.70`，全屏视频不退不掉帧；**D2（黑色叠加窗）**：肉眼变暗、鼠标穿透、`kill -9` 后 0.5 s 窗口清零、切夜览与合盖唤醒保持、全屏视频不退不掉帧、用 `excludingWindows` 仅排调暗窗后 `p50` 从 `0.3849 → 0.3839/0.3840` 精准复原 | 本机 M2 + 26.6.2 上 D1 与 D2 均过关。考虑社区报告 D1 在部分新机型（如 M5）或不同自动亮度条件下存在失效风险，第四阶段建议**默认使用 D2（`NSPanel` 叠加 + `SCContentFilter(display:excludingWindows:)` 精准排除）**，或保留 D1 作为可选回退并在更多机型实测 |
| **E. 键鼠与手柄** | **行**（键鼠无权限 **行**；手柄未测） | E1 全程 `CGPreflightListenEventAccess=false`、无弹窗、输入监控列表无项；E3 **打字 `100/100`（误差 `0.0%`）、点击 `50/50`（误差 `0.0%`）**；E4 触控板惯性滚动松手后持续 `1201–2552 ms`（`71–141` 次事件），无公开非 EventTap 区分接口；E5 无权限甩动 `turns` 达 `16 次/秒`；E6 全屏打字 `110` 次准确 | 第二阶段直接用 `CGEventSource.counterForEventType(.combinedSessionState)` 每 50 ms 轮询 + `NSEvent.mouseLocation` 算 `turns`，`move_keys`/`skills`/`cursor` 填 `-1`；需在 Mac 端考虑触控板 1–3 秒惯性滚动尾拖对“操作判定”的影响 |
| **F. 前台应用、全屏与锁屏** | **行** | F1 20 次快速切换 20/20 捕获（0 漏）；F2 无录屏权限可取 `bounds` 且不读标题；F3 发现刘海屏原生全屏坐标 `(0,33,1470,923)` 与桌面最大化相同且保留 layer 24 菜单栏，改用**最大 `layer=0` 窗口 + Finder 桌面图标层 / Dock 全屏背景层**后精准区分普通/最大化/原生全屏/左右分屏全屏；F4 锁屏与合盖睡眠全部毫秒级捕获；F5 后台跑 34.7 分钟（2082 tick）`dt_ms` 中位 `1000 ms`、最大 `1008 ms`、0 次超 1100 ms | 第二阶段按本次修正后的 `WindowProbe` 逻辑实现全屏与分屏识别；锁屏检测组合公开 `NSWorkspace`（`frontmostApplication == loginwindow`、`willSleep`/`screensDidSleep`）与已验证未文档化信号（`CGSSessionScreenIsLocked`、`com.apple.screenIsLocked`、`AppleClamshellState`） |
| **G. 把 Python 后台装进 .app** | **行**（需调整目录位置） | G1 `python-build-standalone` `cpython-3.13.18` `arm64` 精简后 `46 MB`，完整 `.app` 共 `63 MB`；G2 移出仓库独立运行 0 个仓库文件句柄；G3 `Contents/MacOS/runtime` 签名失败，**移入 `Contents/Resources/` 后 `codesign --verify --deep --strict` 全通过**；G4 正常退出 `0.27 s`、`SIGTERM` `0.34 s`、`kill -9` 外壳 `0.36 s`（全进程清空） | **第二/五阶段必须修改正式版 `lib.rs` 的 Python 查找路径**：Mac `.app` 内将 `runtime/`、`eyecare/`、`runner.py` 放进 **`Contents/Resources/`**，仅保留 Mach-O 可执行文件在 `Contents/MacOS/`；第五阶段用带 Team ID 的正式 Developer ID 证书时可复测能否移除 Python 的 `disable-library-validation` entitlement |

---

## 3. 每项的做法与原始输出

### A. 界面引擎与摄像头（WKWebView）

#### A1. 默认 ATS 下的本地 HTTP 通信
- **做法**：不添加 `NSAllowsLocalNetworking`（`Info.plist` 仅含 `NSCameraUsageDescription`），由已签名 `EyeCareLab.app` 从 `tauri://localhost` 携带 `X-EyeCare-Token` 请求 `http://127.0.0.1:<port>/api/state`。
- **原始输出**：
  ```json
  {"ms": 25, "ok": true, "origin": "tauri://localhost", "status": 200, "url": "http://127.0.0.1:63537/api/state"}
  ```
  多次冷启动实测耗时 `18–36 ms`，均返回 `HTTP 200`。
- **结论**：**行**。无需在 `Info.plist` 中放宽 ATS。

#### A2. 从不显示的窗口环境探测
- **做法**：构建 `visible: false` 的 `eye` 窗口，加载 `eye.html`（不调用摄像头），上报浏览器安全上下文与 API 能力。
- **原始输出**：
  ```json
  {
    "origin": "tauri://localhost",
    "isSecureContext": true,
    "hasMediaDevices": true,
    "hasGetUserMedia": true,
    "hasMediaStreamTrackProcessor": false,
    "visibilityState": "hidden",
    "hidden": true
  }
  ```
- **结论**：**行**（安全上下文与 `mediaDevices` 存在）。意外发现 `MediaStreamTrackProcessor` 在 WKWebView 中为 **`false`**，因此 `tauri-app/src/lens.js` 自动落入离屏 `<video>` + `setTimeout(62)` 路径。

#### A3. 摄像头人脸识别、CSP 拦截、备选方案与全屏前台 20 分钟测试
- **做法**：
  - `eye.html` 原样复用 `tauri-app/eye.html` 的 `Content-Security-Policy`（`default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' ipc: http://ipc.localhost http://127.0.0.1:*`），复用 `tauri-app/src/lens.js` 与 `tauri-app/face/face_landmarker.task`，窗口配置 `BackgroundThrottlingPolicy::Disabled`；
  - 依次测试 5 种窗口/来源配置：
    1. `hidden`（`visible: false`，`tauri://localhost`）；
    2. `panel-tiny`（`32×24` 非激活透明 `NSPanel`，`tauri://localhost`）；
    3. 备选方案 `http://127.0.0.1:<port>/probe.html`（等效于 `tauri-plugin-localhost`）对比 `hidden` 与 `tiny`；
    4. 前台全屏应用（`Antigravity`，`window_mode="fullscreen"`）下 `Regular` 策略 + `tiny (64×48)` 遮挡 45 秒；
    5. 前台全屏应用下 `Accessory` 策略 + `tiny (64×48)`（浮于全屏空间上层，`visibilityState="visible"`）连续跑 20 分钟（加 `caffeinate -di` 防息屏）。
- **原始输出**：
  1. **CSP 拦截（符合预期）**：
     ```json
     [
       {"blockedURI": "https://odml.pa.googleapis.com/v1/log", "effectiveDirective": "connect-src", "violatedDirective": "connect-src", "sourceFile": "tauri://localhost/assets/vision_bundle-BmasssPw.js"},
       {"blockedURI": "https://odml.pa.googleapis.com/v1/log", "effectiveDirective": "connect-src", "violatedDirective": "connect-src", "sourceFile": "tauri://localhost/assets/vision_bundle-BmasssPw.js"}
     ]
     ```
     其余无任何 CSP 拦截；MediaPipe 模型本地加载耗时 `171–245 ms`，人脸识别正常输出 `yaw / closed / iris`。
  2. **隐藏 / 遮挡窗口全部挂起在 `getUserMedia`（`0 fps`）**：
     - `tauri://localhost` `hidden`：`detector_loaded (171 ms)` → `enumerateDevices (video_inputs=1)` → `calling_getUserMedia` 无限挂起，`0 fps`。
     - `tauri://localhost` `panel-tiny`：`visibilityState="hidden"`，同样卡在 `calling_getUserMedia`，`0 fps`。
     - **备选 `http://127.0.0.1`**：
       - `hidden` 窗口：`loaded (5 ms)` → `enumerated (121 ms, video_inputs=1, isSecureContext=true, visibilityState="hidden")` → 8 秒内始终未返回流（挂起）。
       - 同页在 `tiny` 可见窗口：`loaded (5 ms)` → `enumerated (8 ms)` → **`got_stream (269 ms)`**（`640×480 @ 30 fps`）。
     - **全屏前景 `Regular + tiny`（被全屏遮挡 45 秒）**：`visibility="hidden"`，`detector_loaded (245 ms)` → 卡在 `calling_getUserMedia`，45 秒内 `samples=0, avg_fps=0.0, avg_cpu=0.8%`。
  3. **全屏前景 `Accessory + tiny (64×48)` 连续 20 分钟逐分钟实测**：
     - 关键跳变节点（每秒 tick 原始时间戳）：
       ```text
       #02 +  0.99s dt= 994ms fps= 7 faces= 7 tot=   7 vis=visible
       #03 +  2.00s dt=1002ms fps=10 faces= 5 tot=  17 vis=visible
       #04 +  3.00s dt=1002ms fps=12 faces= 0 tot=  29 vis=visible
       ...（第 3–47 秒持续稳定 10–11 fps，dt=1001–1044 ms）...
       #47 + 46.30s dt=1004ms fps=10 faces=10 tot= 467 vis=visible
       #48 + 47.31s dt=1004ms fps= 8 faces= 8 tot= 475 vis=visible
       #49 + 48.56s dt=1249ms fps= 1 faces= 1 tot= 476 vis=visible
       #50 + 50.56s dt=1999ms fps= 2 faces= 2 tot= 478 vis=visible
       #51 + 52.56s dt=2000ms fps= 2 faces= 2 tot= 480 vis=visible
       ```
     - 每分钟真实帧率（`frames / 60s`）与 CPU（`eyecare-lab + WebKit` 总和，单核满载记 100%）：
       | 分钟 | tick 数 | 本分钟帧数 | 真实平均 FPS | 平均 CPU% | 峰值 CPU% | `visibilityState` | 前台模式 |
       | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
       | Min 01 | 53 | 484 | **8.07**（前 47 s 为 10–12 fps，48 s 起跌至 1.00） | 36.8% | 78.4% | `visible` | `fullscreen` |
       | Min 02 | 30 | 60 | **1.00** | 10.4% | 17.3% | `visible` | `fullscreen` |
       | Min 03 | 30 | 60 | **1.00** | 9.2% | 14.1% | `visible` | `fullscreen` |
       | Min 04 | 30 | 60 | **1.00** | 9.0% | 14.1% | `visible` | `fullscreen` |
       | Min 05 | 30 | 60 | **1.00** | 7.7% | 9.6% | `visible` | `fullscreen` |
       | Min 06 | 30 | 60 | **1.00** | 10.1% | 15.6% | `visible` | `fullscreen` |
       | Min 07 | 30 | 60 | **1.00** | 10.6% | 17.4% | `visible` | `fullscreen` |
       | Min 08 | 30 | 60 | **1.00** | 9.0% | 14.5% | `visible` | `fullscreen` |
       | Min 09 | 30 | 60 | **1.00** | 8.8% | 15.1% | `visible` | `fullscreen` |
       | Min 10 | 30 | 60 | **1.00** | 8.8% | 16.6% | `visible` | `fullscreen` |
       | Min 11 | 30 | 60 | **1.00** | 9.7% | 14.8% | `visible` | `fullscreen` |
       | Min 12 | 30 | 60 | **1.00** | 10.2% | 19.1% | `visible` | `fullscreen` |
       | Min 13 | 30 | 60 | **1.00** | 7.7% | 10.7% | `visible` | `fullscreen` |
       | Min 14 | 30 | 60 | **1.00** | 9.5% | 16.5% | `visible` | `fullscreen` |
       | Min 15 | 30 | 60 | **1.00** | 9.4% | 15.7% | `visible` | `fullscreen` |
       | Min 16 | 30 | 60 | **1.00** | 7.4% | 11.1% | `visible` | `fullscreen` |
       | Min 17 | 30 | 60 | **1.00** | 8.5% | 13.1% | `visible` | `fullscreen` |
       | Min 18 | 30 | 60 | **1.00** | 8.2% | 11.0% | `visible` | `fullscreen` |
       | Min 19 | 30 | 60 | **1.00** | 9.8% | 16.3% | `visible` | `fullscreen` |
       | Min 20 | 30 | 60 | **1.00** | 11.0% | 18.9% | `visible` | `fullscreen` |
       - 结束关闭摄像头后，`state="stopped", running=false`，摄像头指示灯熄灭。
- **根因分析（区分遮挡 vs 发热 vs 页面定时器限流）**：
  - **不是无风扇发热降频**：CPU 在第 `48 s` 瞬间从 `36.8%` 阶跃跌至 `7.4–11.0%`，并非温度爬坡导致的渐进降频；
  - **变慢的是页面自身的定时器，而非整个 WKWebView 进程**：在不使用摄像头的对照复测中，前台为全屏窗口约 50 秒后，页面 `setTimeout` 确实掉到每秒 1 次，但同一页面里 **Web Worker 定时器仍保持约 15 次/秒，外部推送消息仍保持约 14 次/秒**，在从不显示的窗口里结果也一样；`lens.js` 在 WKWebView 无 `MediaStreamTrackProcessor` 时直接依赖页面 `setTimeout(62)`，因此被页面定时器限流钳死到 `1.00 fps`。
  - **隐藏/遮挡窗口 `getUserMedia` 挂起是独立问题**：如上实测，`hidden`、`panel-tiny`、`Regular + tiny` 被全屏遮挡，以及 `http://127.0.0.1` 隐藏窗均会在 `getUserMedia` 处挂起（`0 fps`），无法直接复刻 Windows 的“从不显示窗口取摄像头”。
- **结论**：**有条件**（仅靠现有页面 `setTimeout` + 隐藏窗不达标，但仅凭本轮页面定时器降频还不足以断定必须放弃 WKWebView）。**对后续阶段影响**：**第四阶段开始前，必须改用 Web Worker 定时器开摄像头在全屏前景下重测 20 分钟**（测清真实帧率与无风扇发热表现，并验证如何在不破坏体验的前提下解决隐藏窗 `getUserMedia` 挂起）；若仍不达标或小窗体验不可接受，再在第四阶段改用原生 `AVFoundation`。本次先不重测。

#### A4. 摄像头曝光能力（`getCapabilities()`）
- **做法**：在成功拿到视频流后调用 `track.getCapabilities()`，并对照原生 `AVCaptureDevice.isExposureModeSupported(...)` 复核。
- **原始输出**：
  ```json
  {
    "aspectRatio": {"min": 0.0005208333333333333, "max": 1920},
    "backgroundBlur": [false],
    "frameRate": {"min": 1, "max": 30},
    "height": {"min": 1, "max": 1920},
    "width": {"min": 1, "max": 1920}
  }
  ```
  - 无 `exposureMode`、无 `exposureTime` 字段。
  - 原生 `AVFoundation` 中 `minExposureDuration`/`maxExposureDuration` 在 macOS SDK 标记为 `API_UNAVAILABLE(macos)`，本机内置摄像头查询 `isExposureModeSupported(.custom/.locked/.autoExpose/.continuousAutoExposure)` 全为 `false`。
- **结论**：**不行**（系统与硬件不支持）。按产品原则，Mac 版“房间亮度”记为**未知**。

---

### B. 卡片能否出现在全屏应用上，又不打断用户

- **做法**：在 `Accessory` 进程策略下对比：
  - **B1**：普通 Tauri 窗口（`visibleOnAllWorkspaces=true`、`alwaysOnTop=true`、`focusable=false`）；
  - **B2**：`tauri-nspanel 2.1.1`（`nonactivatingPanel`、`canJoinAllSpaces + fullScreenAuxiliary`、`hidesOnDeactivate=false`、`orderFrontRegardless`），分别测 `floating`（layer 4）、`statusBar`（layer 25）、`screenSaver`（layer 1000）三级。
  - 每个场景每种做法各弹 5 次，同时通过 `CGWindowListCopyWindowInfo`、`NSWorkspace.frontmostApplication` 与用户肉眼确认可见性、打字连续性、按钮响应与焦点保持。
- **原始输出汇总**：

| 场景 | B1 (`layer=5`) | B2 `floating` (`layer=4`) | B2 `statusBar` (`layer=25`) | B2 `screenSaver` (`layer=1000`) | 焦点保持 / 漏字 / 退全屏 / 点击按钮 |
| --- | --- | --- | --- | --- | --- |
| 普通桌面（前台 TextEdit） | 5/5 可见 | 5/5 可见 | 5/5 可见 | 5/5 可见 | 20/20 焦点保持，0 漏字 |
| TextEdit 原生全屏 | 5/5 可见 | 5/5 可见 | 5/5 可见 | 5/5 可见 | 20/20 焦点保持，连续打字 0 漏字，0 退全屏；点 `b2-screenSaver`「开始休息」记录 `{"action":"rest","count":1,"frontmost":"TextEdit (com.apple.TextEdit)"}`，点完直接敲字继续输入 TextEdit |
| 浏览器静音全屏视频（Edge） | 5/5 可见 | 5/5 可见 | 5/5 可见 | 5/5 可见 | 20/20 焦点保持，视频正常播放，0 退全屏 |
| 另一个桌面空间（Desktop 2，前台 Finder） | 5/5 可见 | 5/5 可见 | 5/5 可见 | 5/5 可见 | 20/20 焦点保持，0 拉回桌面 1 |
| 外接屏 / 全屏游戏 | 没测 | 没测 | 没测 | 没测 | 本机无外接屏、未装全屏游戏 |

- **实测细节与坑**：
  1. 在 `tauri-nspanel` 中，`set_level` / `hide` 等 AppKit 操作必须严格在主线程执行，且不要对已封装为 `NSPanel` 的窗口调用 `to_window().destroy()`（测试初期因这两点各触发过一次 `SIGABRT`，修复后全程稳定）。
  2. 透明窗口中 CSS `box-shadow` 超出 `body` 内边距会在 macOS WKWebView 上出现淡矩形裁切；加大内边距后若超窗口高度又会裁切底部，需把窗口高度与内边距/阴影一起留足余量。
- **结论**：**行**。四组在四个已测场景下全部 5/5 可见且 0 抢焦点。虽然在 macOS 26.6.2 本机实测连 `floating (4)` 与 B1 (`5`) 均可见，但为确保在用户唤出全屏菜单栏（layer 24）或播放器覆盖层时仍可靠显示且不触发激活，推荐第二阶段采用 **B2 `NSPanel` + `Accessory`**，窗口层级选 **`statusBar (25)`** 或 **`screenSaver (1000)`**。

---

### C. 画面采集（ScreenCaptureKit）

- **做法**：由 `EyeCareLab → bundled Python 3.13 (runner.py) → EyeCareHelper` 三层链启动；`EyeCareHelper` 位于 `EyeCareLab.app/Contents/MacOS/`；仅使用 `ScreenCaptureKit`（对比 `SCScreenshotManager` 单张与 `SCStream` 1 FPS）；按 `CGDisplayCopyDisplayMode` 取全物理分辨率 `2940 × 1912`，在内存中计算 `12 × 8 = 96` 块（每块 `128 × 96`，对照 `native/features.h`）亮度均值与分位后立即释放，绝不写磁盘。
- **原始输出**：
  - **C1（TCC 归属）**：
    - `tccd` 系统日志确认：`responsible=com.adaptiveeyecare.lab, requesting=EyeCareHelper, subject=com.adaptiveeyecare.lab`。
    - 系统设置 → 隐私与安全性 → 录屏与系统录音 列表中**仅有 `EyeCareLab` 一项**（无 `EyeCareHelper`，无 `python3`）。
    - 注：首次系统权限弹窗由用户直接点击允许，未能逐字抄录弹窗原文。
  - **C2（物理像素与纯内存）**：
    - 采集尺寸 `2940 × 1912`（与当前缩放模式后备物理像素一致，非 `1470 × 956` 逻辑点），96 块与均值实时输出，零图像文件落盘。
  - **C3（性能与 10 分钟稳定性；已修正 `SCStream` 采集延迟测量）**：
    - `SCScreenshotManager`（不缓存 `SCShareableContent`）：单帧 `116–167 ms`（其中纯计算 `2.25–4.78 ms`）。
    - `SCScreenshotManager`（缓存 `SCContentFilter`，10 帧热态）：**中位数 `96.25 ms`，p95 `100.31 ms`**（超过 50 ms 过关线）。
    - **`SCStream`（1 FPS，使用同源时钟 `mach_absolute_time()` 对照帧附件 `SCStreamFrameInfo.displayTime` 实测，连续 600 秒 / 10 分钟）**：
      - 时钟口径：`CaptureProbe.swift` 改为在回调入口取 `recvMach = mach_absolute_time()`，按 `mach_timebase_info`（M2 实测 `125/3 ns/tick`）用整数换算 `capture_ms = recvMach - displayTime`、`compute_ms = doneMach - recvMach`、`total_ms = capture_ms + compute_ms`（预先用 `CMClockGetHostTimeClock() - CMSampleBufferGetPresentationTimeStamp()` 交叉核对，误差 `0.001 ms`，确认二者为同一单调时钟）。注：旧版报告中的 `7.15 ms / 9.62 ms` 因把 `capture_ms` 固定写为 `0`，实际仅为计算耗时。
      - 原始汇总（`596` 帧采样）：
      ```json
      {
        "mode": "stream",
        "duration_s": 600,
        "samples": 596,
        "capture_ms_min": -10.51,
        "capture_ms_median": 3.17,
        "capture_ms_p95": 632.43,
        "capture_ms_max": 655.91,
        "compute_ms_min": 2.91,
        "compute_ms_median": 5.81,
        "compute_ms_p95": 9.14,
        "compute_ms_max": 12.11,
        "total_ms_min": -5.24,
        "total_ms_median": 9.06,
        "total_ms_p95": 638.88,
        "total_ms_max": 663.51,
        "cpu_median": 1.0,
        "cpu_max": 3.1,
        "rss_start_mb": 53.8,
        "rss_mid_mb": 51.33,
        "rss_end_mb": 51.38,
        "rss_max_mb": 53.8
      }
      ```
      - **分开指标结论**：
        - 采集延迟（`capture_ms`）：中位数 **`3.17 ms`**，p95 **`632.43 ms`**；
        - 计算时间（`compute_ms`）：中位数 **`5.81 ms`**，p95 **`9.14 ms`**；
        - 两者之和（`total_ms`）：中位数 **`9.06 ms`**，p95 **`638.88 ms`**。
      - **现象解释（实测分布）**：全程 602 个有效 tick 中，`124` 个（`20.6%`）总耗时超过 `50 ms`。其中前约 100 秒桌面仅有低频更新时，`SCStream` 在 `minimumFrameInterval = 1 s` 节流下按 1 Hz 节奏投递前一次合成的帧，`recv - displayTime` 反映的是该帧在 1 Hz 窗口内等待投递的“帧龄”（集中于 `592–655 ms`）；屏幕持续刷新时段 `capture_ms` 中位回落至个位数毫秒（甚至有 `216` 帧因 WindowServer 在 VSync 扫描前提前回调而呈负值，最低 `-10.51 ms`），但活跃期仍有零星帧 `capture_ms` 达 `47–66 ms`（`total_ms` `51–72 ms`）。
      - **过关判定**：按“采集延迟 + 计算时间的 p95 < 50 ms”标准，**C3 没过**（`638.88 ms > 50 ms`）。但纯计算耗时（p95 `9.14 ms`）、CPU（中位 `1.0%`）和内存稳定性（`53.80 → 51.38 MB`）表现良好。
  - **C4（权限持久性）**：
    - 退出并重开：`CGPreflightScreenCaptureAccess() = true`，无需重新授权。
    - 重新编译并以同一本地自签名代码签名证书重新签名后打开：`preflight_access = true`，无需重新授权（Designated Requirement 稳定）。
    - 重启电脑后再打开：未测（见第 5 节）。
  - **C5（拒绝权限降级）**：
    - 用户在系统设置关闭 `EyeCareLab` 录屏开关后再次点击采集，助手立即返回 `status="denied", preflight_access=false`，系统原始错误：
      `com.apple.ScreenCaptureKit.SCStreamErrorDomain(-3801): The user declined TCCs for application, window, display capture`
    - 同期键鼠计数与前台窗口监控继续正常运行，程序未崩溃。
  - **C6（受保护视频）**：没测（无 DRM 流媒体订阅账号）。
  - **C7（`SCContentFilter` 排除应用）**：
    - 暗色 TextEdit 覆盖较亮桌面时：不排除 `mean_luma=0.1238`（`p10/p50/p90 = 0.1176 / 0.1176 / 0.1320`）；排除 `com.apple.TextEdit` 后 `mean_luma=0.2827`（`SCScreenshotManager`）/ `0.2824`（`SCStream`，计算耗时 `5.67 ms`，`p10/p50/p90 = 0.1180 / 0.2850 / 0.4630`，`excluded_apps_matched=["com.apple.TextEdit"]`）。
- **结论**：**有条件**（C1、C2、C4、C5、C7 过关；**C3 按 50 ms p95 过关线没过**，`total_ms` 中位 `9.06 ms` / p95 `638.88 ms`，主要受 1 Hz `SCStream` 帧龄影响，而纯计算 p95 为 `9.14 ms`、CPU 中位 `1.0%`）。第三阶段如采用 1 FPS `SCStream`，需接受低频变化桌面下最高 ~0.6 s 的帧龄并在切窗时丢弃过期帧，或测试是否需调整采样策略。

---

### D. 调暗屏幕

- **做法**：先准备一键恢复脚本 `tools/mac/restore_screen.sh`（强杀 `EyeCareHelper` + `CGDisplayRestoreColorSyncSettings()`），随后分别测试：
  - **D1**：`CGSetDisplayTransferByFormula` 压低 RGB 上限至 `0.85` 与 `0.70`，在「自动调节亮度」关闭（`No`）与打开（`Yes`）下各测一遍；
  - **D2**：每块屏幕创建全屏无边框半透明黑色 `NSPanel`（`alpha=0.15` / `0.30`，`ignoresMouseEvents=true`，`nonactivatingPanel`，`screenSaver` 层级，`canJoinAllSpaces + fullScreenAuxiliary`）；
  - 两者均测：用户肉眼确认、`kill -9 EyeCareHelper` 自动恢复、与 C 采集交互（含 D2 排除调暗层）、全屏视频播放、开关夜览、合盖睡眠唤醒。
- **原始输出**：
  - **D1（Gamma）**：
    - 自动调节亮度 `No`：85% / 70% **肉眼均变暗**；`CGError=0`，外部 `CGGetDisplayTransferByFormula` 读回 `(0, 0.85, 0.85, 0.85)` / `(0, 0.7, 0.7, 0.7)`；85% 时采集 `mean_luma` 保持 `0.6339`（与基线 `0.6339` 相同，不受 gamma 影响）。
    - 自动调节亮度 `Yes`（`system_profiler` 确认为 `Automatically Adjust Brightness: Yes`）：85% / 70% **肉眼同样变暗**；读回 `(0, 0.85, 0.85, 0.85)` / `(0, 0.7, 0.7, 0.7)`。
    - `kill -9 EyeCareHelper`：强杀前 `(0, 0.7, 0.7, 0.7)`，强杀 `2 s` 后系统自动恢复为 `(0, 1.0, 1.0, 1.0)`。
    - 切夜览（`65793,2 → 65537,2 → 65793,2`）+ 合盖睡眠锁屏唤醒（`clamshell: false → true → false`）：外部 gamma 全程保持 `[0, 0.7, 0.7, 0.7]`，用户肉眼确认无突然回升。
    - 全屏视频（Edge 70% 持续 3 s）：正常播放，不退全屏。
  - **D2（半透明黑色叠加窗）**：
    - 85%（`alpha=0.15`）/ 70%（`alpha=0.30`）：**肉眼均变暗**，鼠标键盘完全穿透。
    - `kill -9 EyeCareHelper`：强杀 `0.5 s` 后系统自动销毁叠加窗（`remaining_helper_windows=0`）。
    - 与 C 采集交互（先按 app 排除发现会误排 `EyeCareLab` 自身主窗，随后改为 `SCContentFilter(display:excludingWindows:)` 仅排除调暗窗 ID）：
      - 基线 100%：`mean_luma=0.5672, p50=0.3849`
      - 85%：含遮罩 `0.4807 (p50=0.3274)` → 排除 `overlay:11902` 后 **`0.5701 (p50=0.3839)`**
      - 70%：含遮罩 `0.3916 (p50=0.2693)` → 排除 `overlay:11908` 后 **`0.5605 (p50=0.3840)`**
      - 恢复 100%：`mean_luma=0.5548, p50=0.3852`
    - 切夜览 + 合盖睡眠唤醒：窗口 ID `12333` 全程保持，肉眼无异常，鼠标点击不受阻。
    - 全屏视频（Edge 70% 持续 3 s）：正常播放，不退全屏。
  - **未测项**：插拔外接屏（本机无外接屏）。
- **结论**：**行**（在本机 M2 + 26.6.2 上 D1 与 D2 均满足全部过关条件）。因社区已有 D1 在部分新硬件（如 M5）上返回成功但画面不变的报告，第四阶段推荐以 **D2（`NSPanel` + `excludingWindows` 排除）作为默认实现**（跨机型确定性最高），D1 可留作备选。另注：用户询问是否可直接改硬件背光；macOS 无公开背光调节 API（第三方均用私有 `DisplayServicesSetBrightness`），且软件调暗能保证进程崩溃自恢复、不改系统滑块，符合设计原则（代价是不降背光功耗，供后续权衡）。

---

### E. 键鼠和手柄

- **做法**：仅使用公开 `CGEventSource.counterForEventType(.combinedSessionState, ...)` 每 50 ms 轮询一次（不建 `CGEventTap`，不申请“输入监控”），对照 `eyecare/core/inputs.py` 的 `Summary` 汇总为每秒一行；鼠标折返 `turns` 通过 50 ms 轮询 `NSEvent.mouseLocation` 按 32 pt 累计位移反向计算；`move_keys`、`skills`、`cursor`（`CGCursorIsVisible` 自 macOS 10.9 弃用且在 SDK 中不可用）均填 `-1`；初始化时设置 `GCController.shouldMonitorBackgroundEvents = true`。
- **原始输出**：
  - **E1（零权限验证）**：全程 `CGPreflightListenEventAccess() = false`，零权限弹窗，系统设置「输入监控」列表中无 `EyeCareLab`；`combinedSessionState` 与 `hidSystemState` 计数均实时递增（macOS 26.6.2 未阻断公开 `counterForEventType` 累计计数）。
  - **E2 / E3（精确计数校验，前台 TextEdit）**：
    - 英文输入法连打 **100 个字符**：`total_releases` 由 `2` 增至 `102` → **实测 `100`（误差 `0.0%`）**。
    - 连续点击 **50 次左键**：`total_clicks` 由 `2` 增至 `52` → **实测 `50`（误差 `0.0%`）**。
  - **E4（触控板惯性滚动）**：
    - 在 Edge 网页上双指快速甩滑后立刻松手，连续 2 次：
      - 第 1 次：松手后持续计数 **`2552 ms`**，累计 **`141` 次 `scrollWheel` 事件**（跨越 4 个 1 秒桶：`8, 60, 47, 26`）；
      - 第 2 次：持续计数 **`1201 ms`**，累计 **`71` 次事件**（跨越 2 个 1 秒桶：`25, 46`）。
    - 结论：无公开且免权限的全局接口能获取 `NSEvent.momentumPhase` 来过滤惯性阶段。
  - **E5（无权限甩鼠标折返 `turns`）**：快速左右甩动 3 秒，无权限记录 `turns = 1, 16, 11`（峰值 `16 次/秒`）。
  - **E6（全屏输入 & 手柄）**：TextEdit 原生全屏连续打字约 110 字，实测 `total_releases = 110`（其中前 20 次卡片弹出期间 `97` 次 + 点击按钮后 `13` 次）；手柄未测（无外接手柄，`controllers_count = 0`）。
- **结论**：**行**（E1–E5 及 E6 全屏键鼠全过关）。

---

### F. 前台应用、全屏和锁屏

- **做法**：助手以 `NSApplication.shared`（`.prohibited`）运行主 RunLoop；用 `NSWorkspace.frontmostApplication` + `didActivateApplicationNotification` 监听前台应用；用 `CGWindowListCopyWindowInfo` 取窗口几何（**严禁读取 `kCGWindowName`**）；同时监听公开 `NSWorkspace` 通知与未文档化 `CGSession` / `DistributedNotificationCenter` / IOKit 信号；后台静默跑 >30 分钟测 App Nap。
- **原始输出**：
  - **F1（快速切换 20 次）**：`Finder ↔ TextEdit` 快速切换 20 次，捕获 **`20/20`**（另计收尾切回 1 次共 21 次，0 漏，切换间隔 `249–500 ms`）。
  - **F2（无录屏权限取窗口位置）**：在 C5 关闭录屏权限（`preflight_access=false`）期间，`CGWindowListCopyWindowInfo` 仍完整返回前台窗口 `bounds` 与层信息，不读窗口标题。
  - **F3（窗口状态区分与刘海屏关键发现）**：
    - 普通窗口：如 `Antigravity (735, 33, 735, 923)` → `normal`；
    - 桌面铺满最大化：如 `Antigravity (0, 33, 1470, 923)`，`desktop_icon_layer_present=true, fullscreen_backdrop_present=false` → **`maximized`**；
    - 原生全屏（TextEdit / Antigravity / Edge 视频）：
      - 刘海屏上主窗口落于 `(0, 33, 1470, 923)`（与桌面最大化坐标完全重合！）且 `layer=24` 菜单栏窗口仍存在；
      - Edge/TextEdit 等在全屏时会额外在 `layer=0` 顶层生成工具栏窗口（Edge `1470×109`，TextEdit `1470×68`）；
      - 改用**前台 PID 最大面积 `layer=0` 窗口** + 桌面图标层（`Finder`, `layer=-2147483603`）消失且出现全屏背景层（`Dock`, `layer=-2147483622`）后，原生全屏准确识别为 **`fullscreen`**；
    - 左右分屏全屏（TextEdit + Finder）：`TextEdit (0, 33, 733, 923)` + `Finder (745, 33, 725, 923)` + 13 pt 分隔条（`desktop_icon_layer=false, fullscreen_backdrop=true`）→ 准确识别为 **`split_fullscreen`**；
    - 副屏窗口：没测（无外接屏）。
  - **F4（锁屏、合盖与睡眠）**：
    - **主动锁屏（`Control + Command + Q`）**：
      - 公开接口：`NSWorkspace.frontmostApplication` 变为 **`loginwindow`**；（注：`CGSessionCopyCurrentDictionary()[kCGSessionOnConsoleKey]` 仍为 `true`，仅在快速切换用户时才变 `false`）。
      - 未文档化接口：`CGSessionCopyCurrentDictionary()["CGSSessionScreenIsLocked"]` 变为 **`true`**（解锁回 `null`）；`DistributedNotificationCenter` 收到 **`com.apple.screenIsLocked`** 与 **`com.apple.screenIsUnlocked`**。
      - `input.session` 准确由 `1 → 0 → 1`。
    - **合盖与睡眠唤醒**：
      - 公开接口：`NSWorkspace` 依次触发 `willSleep` → `screensDidSleep` → `screensDidWake` → `didWake`。
      - 未文档化 / IOKit：`IOPMrootDomain` 的 `AppleClamshellState` 变为 **`true`**（开盖回 `false`），同时伴随 `com.apple.screenIsLocked` / `CGSSessionScreenIsLocked=true`。
    - 屏保与快速切换用户：没测。
  - **F5（后台 App Nap 30 分钟长测）**：
    - 在 `app_nap_prevented=false`（未调用 `beginActivity`）下，助手于后台连续运行 **`34.7 分钟`（`2081.0 s`，`2082` 个 tick）**：
      - `dt_ms`：最小 `992 ms`，**中位数 `1000 ms`**，p95 `1003 ms`，**最大 `1008 ms`**，**`0` 次 > 1100 ms**；
      - `rss_mb`：`28.0–33.7 MB` 平稳无涨。
    - 未发生 App Nap 降频（推测因助手每秒持续向管道 stdout 写数据且保持活跃 50 ms 计时器；第二阶段仍可按需保留 `beginActivity` 开关以防低电量模式）。
- **结论**：**行**。

---

### G. 把 Python 后台装进 `.app`

- **做法**：从 `astral-sh/python-build-standalone` 下载独立 Python 3.13，参考 `tools/installer/build.py` 裁剪无关标准库（`test`/`tkinter`/`idlelib`/`pip`/`ensurepip`/`sqlite3` 等），先试放进 `Contents/MacOS/runtime`（与正式版 `lib.rs` 一致），失败后改放 `Contents/Resources/runtime` 并从里到外开启 `--options runtime`（hardened runtime）签名，移到仓库外独立目录运行并验证进程退出清理。
- **原始输出**：
  - **G1（Python 来源、版本、许可与体积）**：
    - 来源：`astral-sh/python-build-standalone` release `20261215`
    - 文件：`cpython-3.13.18+20261215-aarch64-apple-darwin-install_only_stripped.tar.gz`（压缩 `21.9 MiB`，已对照官方 `SHA256SUMS` 校验一致）
    - 许可：CPython 为 `PSF-2.0`，构建脚本为 `MPL-2.0`（可再分发，第五阶段须写入第三方声明）
    - 体积：解压 `63 MB` → 裁剪后 `46 MB`；完整签名 `EyeCareLab.app` 总大小 **`63 MB`**。
  - **G2（独立运行与路径位置）**：
    - **放入 `Contents/MacOS/` 失败**：`codesign` 报错 `runtime/lib/python3.13: bundle format unrecognized, invalid, or unsuitable` 与 `eyecare/.../dimmer.py: code object is not signed at all`。
    - **改放 `Contents/Resources/` 成功**：`Contents/MacOS/` 仅保留 `eyecare-lab` 与 `EyeCareHelper` 两个 Mach-O；`Contents/Resources/` 放 `runtime/`、`eyecare/`、`runner.py`。
    - 将 `.app` 复制到仓库外临时路径运行，全三层链（`eyecare-lab → Contents/Resources/runtime/bin/python3 → EyeCareHelper`）正常启动，`lsof` 确认打开仓库内文件数为 **`0`**，`otool -L` 确认无非系统绝对动态库路径。
  - **G3（Hardened Runtime 签名与 Entitlements）**：
    - `codesign --verify --deep --strict --verbose=2` 原文：
      ```text
      --prepared:.../EyeCareLab.app/Contents/MacOS/EyeCareHelper
      --validated:.../EyeCareLab.app/Contents/MacOS/EyeCareHelper
      .../EyeCareLab.app: valid on disk
      .../EyeCareLab.app: satisfies its Designated Requirement
      ```
    - 使用的 Entitlements：
      1. `EyeCareLab.app` 与 `Contents/MacOS/eyecare-lab`：**仅 `com.apple.security.device.camera = true`**（允许访问摄像头）。
      2. `Contents/MacOS/EyeCareHelper`：**无任何 entitlement**。
      3. `Contents/Resources/runtime/bin/python3.13`：**仅 `com.apple.security.cs.disable-library-validation = true`**。原因：本地自签名证书无 `TeamIdentifier`（`TeamIdentifier=not set`），开启 hardened runtime 后 `dyld` 加载 Python C 扩展（如 `_datetime.cpython-313-darwin.so`）会报 `mapping process and mapped file (non-platform) have different Team IDs`；仅加在 Python 二进制上后可正常加载（推测第五阶段换用正式 Apple Developer ID 带 Team ID 证书后可移除）。
  - **G4（退出与强杀清理，过关线 < 10 s）**：
    - 正常退出：`0.27 s` 全部 4 个进程消失；
    - `SIGTERM` 外壳：`0.34 s` 全部消失；
    - `kill -9` 外壳：`0.36 s` 全部消失（依靠 stdin EOF 级联退出）。
- **结论**：**行**。

---

## 4. 意外发现及对后续阶段的修改建议

1. **【改第二 & 第四阶段定时器设计】WKWebView 在后台约 50 秒后会把页面自身的 `setTimeout`/`setInterval` 钳位到 1 Hz，但 Web Worker 定时器不受此限**
   - 实测发现：① 任何隐藏/遮挡窗（含 `http://127.0.0.1` 备选）在 WKWebView 里会挂起 `getUserMedia`；② WKWebView 无 `MediaStreamTrackProcessor`，使 `lens.js` 回退到页面 `setTimeout(62)`；③ 即使 `Accessory` 下 `64×48` 小窗可见且 `BackgroundThrottlingPolicy::Disabled`，第 `48 s` 起页面定时器仍被钳位到 **`1.00 fps`（`2000 ms` 合并）**；④ 但复测表明同一页面里的 **Web Worker 定时器（~15 Hz）与外部消息推送（~14 Hz）不会被限流**。
   - **建议**：第二阶段隐藏主界面若出现卡片推送迟到，可优先在 Mac 上改用 Web Worker 定时器驱动轮询；**第四阶段开始前，必须用 Web Worker 定时器开摄像头在全屏前景下重测 20 分钟**（同时评估隐藏窗 `getUserMedia` 挂起如何处理），再决定保留 WKWebView 还是改用原生 `AVFoundation`。
2. **【改第二/五阶段打包与 `lib.rs`】`Contents/MacOS/` 不能放 Python 目录与 `.py` 文件**
   - 现有 `tauri-app/src-tauri/src/lib.rs` 会去可执行文件同目录找 `runtime/bin/python3`（即 `Contents/MacOS/runtime`），但这在 macOS 上无法通过 `codesign --verify --deep --strict`。
   - **建议**：第二阶段改造 `lib.rs`（`#[cfg(target_os = "macos")]`）优先查找 `../Resources/runtime/bin/python3` 与 `../Resources/eyecare`，并将 Swift 助手放在 `Contents/MacOS/`（以保证 TCC 权限归属主 `.app`）。
3. **【改第三阶段采集方案】`SCScreenshotManager` 单帧太慢；`SCStream` 算力开销极低但 1 Hz 节流下端到端延迟未达 50 ms p95**
   - 即使缓存 `SCContentFilter`，`SCScreenshotManager` 在 `2940×1912` 下仍需 `96–100 ms`，超过 50 ms 门槛；持久 1 FPS `SCStream` 纯计算仅需 `5.81 ms` 中位 / `9.14 ms` p95、CPU 中位 `1.0%` 且 10 分钟零内存泄漏，但改用 `displayTime` 实测端到端延迟后，因 1 Hz 投递节流在稀疏更新桌面产生 ~0.6 s 帧龄，`total_ms` 中位 `9.06 ms` / p95 **`638.88 ms`**（未达 50 ms p95）。第三阶段在选用 `SCStream` 时需按 `displayTime` 过滤切窗前的过期帧。
4. **【改第二阶段全屏识别】刘海屏原生全屏坐标与桌面最大化重合，且存在顶部工具栏子窗**
   - 在刘海屏 macOS 26.6.2 上，原生全屏窗口落于 `(0, 33, 1470, 923)` 且保留 layer 24 菜单栏；同时浏览器（Edge）和 AppKit（TextEdit）会在 `layer=0` 顶层挂一个 `68–109 pt` 高的工具栏辅助窗。
   - **建议**：第二阶段取前台 PID **最大面积 `layer=0` 窗口**，并结合 `CGWindowListCopyWindowInfo([.optionOnScreenOnly])` 中 `Finder` 桌面图标层（`layer < -1_000_000`）与 `Dock` 全屏背景层（`-2147483622`）判定全屏空间。
5. **【改第三/四阶段调暗排除】排除整应用会误隐藏自身主窗口**
   - 因 `EyeCareHelper` 归属主 `.app` bundle ID，按应用排除会把主窗口一起排掉；必须用 `SCContentFilter(display:excludingWindows:)` 仅排除调暗覆盖层的 `windowNumber`，并在调暗层重建时调用 `SCStream.updateContentFilter` 热更新。
6. **【改第二阶段卡片样式与事件处理】WKWebView 透明窗阴影裁切与 `tauri-nspanel` 线程安全**
   - 透明卡片需给 `box-shadow` 预留足够内边距并匹配窗口高度，否则在 macOS 上会出现矩形边界或底部裁切；所有 `NSPanel` 级别/显隐调用必须严格切回主线程，避免对 `NSPanel` 调用 `to_window().destroy()`。
7. **【改第二/三阶段输入逻辑】触控板惯性滚动尾拖 1.2–2.6 秒**
   - `counterForEventType` 在手离开触控板后仍会连续 2–4 秒上报大量滚动事件，且无免权限 API 区分惯性阶段；第二/三阶段“空闲判定”与阅读滚动阈值应考虑此特性。

---

## 5. 没测的项目和原因

| 项目 | 原因 |
| --- | --- |
| **B / D / F 外接屏（副屏卡片、副屏窗口识别、插拔外接屏恢复调暗）** | 本机仅有内置 Liquid Retina 屏幕，无外接显示器 |
| **B 全屏游戏** | 测试机未安装全屏游戏 |
| **C4 重启电脑后录屏权限持久性** | 过程未执行系统重启（已实测退出重开、重新编译重签名均持久） |
| **C 录屏权限定期重确认周期** | 短期测试无法测出系统周期；本次完整测试期间未触发定期重确认弹窗 |
| **C6 受保护视频（DRM 流媒体）采集读数** | 无流媒体付费账号（Netflix / Apple TV+ 等） |
| **E6 手柄后台读取（GameController）** | 无外接游戏手柄（代码已接好 `shouldMonitorBackgroundEvents = true` 与状态读取） |
| **F4 屏幕保护程序 & 快速切换用户** | 未实际触发屏保或创建第二用户切换（监听代码已实现） |
| **A3 用 Web Worker 定时器开摄像头在全屏前景下重测 20 分钟** | 第一阶段仅测了页面 `setTimeout` 路径；对照复测确认被限流的是页面定时器而非 Web Worker 定时器，因此改为留待**第四阶段开始前**用 Web Worker 定时器开摄像头补测 20 分钟（本阶段暂不重测） |

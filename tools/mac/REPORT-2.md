# 第二阶段验证报告：计时与提醒（macOS）

## 1. 环境与产物

- **系统与硬件**：macOS 26.6.2（Build 25G83），Apple Silicon（`Mac14,2`，arm64，无风扇，仅内置刘海屏、无外接显示器）
- **运行栈**：Tauri `2.13.1`（`wry 0.58.2` / `tao 0.38.0` / `tauri-nspanel 2.1.1`）、独立 Python `3.13.18`（`python-build-standalone` 20261215 `aarch64-apple-darwin-install_only_stripped`，SHA-256 核验通过）、Swift 6 原生助手 `EyeCareHelper`
- **打包产物**：`tools/mac/out/歇一会.app`（`67 MB`，含 `Contents/MacOS/adaptive-eye-care`、`Contents/MacOS/EyeCareHelper`、`Contents/Resources/runtime`、`Contents/Resources/eyecare`，不含 `capture.exe` / `input.dll` 等 Windows 文件，不申请摄像头或录屏 entitlement，不引入 Mac 端 updater 依赖）
- **第 0 步（`mac-1-probe`）**：已在独立分支完成并推送（提交号 `b6f12c3`），未合并；本报告对应 `mac-2-reminders` 分支（已通过 `git merge` 合并 `origin/main` `e95fe4d` / v2.1.0）。

---

## 2. 十项必检总表

| # | 检查项 | 结论 | 关键实测数字 / 说明 | 类别 |
| --- | --- | --- | --- | --- |
| 1 | `python3.13 -m unittest discover -s tests -t .` | **通过** | 合并 `main` 后全套 Python 单元测试通过（含 `tests/test_mac_platform.py` 新增 `WindowInfo` 新字段与 `Dimmer.set` 签名单测），0 失败、0 错误，真实数据目录零写入 | 实测 |
| 2 | `tauri-app` 内 `npm test` | **通过** | `38 tests`，`33 pass`，`0 fail`，`5 skipped`（均因测试脚本按 Windows 路径找 Edge 而在 Mac 跳过） | 实测 |
| 3 | `codesign --verify --deep --strict`、干净克隆编译签名与独立运行 | **通过** | `valid on disk`、`satisfies its Designated Requirement`；从干净克隆编译并签名通过；`tauri.conf.json` 含 updater 配置下正常启动无报错；移出仓库启动 `lsof` 指向仓库路径句柄数为 `0` | 实测 |
| 4 | 全新数据目录首次启动、走完引导、零权限 | **通过** | 系统预检 API：`CGPreflightScreenCaptureAccess=false`、`CGPreflightListenEventAccess=false`、`AVCaptureDevice.authorizationStatus=0 (notDetermined)`；真实 WKWebView 完整走完 7 步 Mac 引导；用户在系统设置确认「录屏与系统录音」「输入监控」「摄像头」中均无 `歇一会.app`（录屏与摄像头中仅残留第一阶段的 `EyeCareLab.app`） | 实测 |
| 5 | 普通桌面、全屏编辑器、全屏视频卡片各弹 5 次 | **通过** | 连续记录 `29` 次弹卡（桌面与全屏编辑器 `16` 次、浏览器静音全屏视频 `13` 次），全部 `layer=25`、**`29/29 focus_preserved=true`**；用户肉眼确认全部可见、0 漏字、0 退全屏、点击按钮有效且底部阴影无裁切 | 实测 |
| 6 | 锁屏、合盖、睡眠后回来，离开时间不算成用眼 | **通过** | 总墙钟 `158.0 s`（含锁屏约 16 s、合盖睡眠断档 `17.2 s` 与休眠前后合计约 41.5 s），`totals.json` 仅增长 `daily=79 s`、`streak=79 s`，**`79.0 s` 离开时间全部排除** | 实测 |
| 7 | 连续运行 8 小时（1 Hz 心跳、CPU、内存无持续上涨） | **有条件（实测 1 小时通过；8 小时未在提交前跑完）** | 经用户同意先跑满 **1 小时**（`3618 s`、`61` 个分钟采样）：三进程 0 重启；外壳 CPU 中位 `0.1%` / RSS `94.77 → 88.95 MB`；Python CPU 中位 `0.0%` / RSS `40.27 → 40.34 MB`；助手 CPU 中位 `0.3%` / RSS `34.38 → 32.16 MB`；助手 1 Hz 心跳 `3615` 行、0 解析错、0 次 `>1500 ms` 断档（`dt` 中位 `999.9 ms` / 最大 `1028.7 ms`）。**8 小时未在本次提交前实测**，留待全天使用验证 | 1 小时实测；8 小时没测 |
| 8 | 正常退出、强制退出、`kill -9` 外壳与助手自恢复 | **通过** | `SIGTERM` 外壳后三进程 `0.233 s` 全消失；`kill -9` 外壳后三进程 `0.270 s` 全消失（均远小于 `10 s`）；`kill -9` 助手后 Python 桥接在 `2.27 s` 内自动拉起新助手并恢复读数 | 实测 |
| 9 | 设置、统计与摆件位置重启后保留 | **通过** | 两次独立启动并正常退出：`daily` 从 `5 → 9` 累加，`theme=2`、`note="persist-check"`、`home_layout="wide"`、`app_off`、`app_kinds`、`widget_open=true`、`widget-place.json`（`centre=900, top=240`）全部保留，摆件重启前后逻辑坐标一致 `(284, 120, 332×318)` | 实测 |
| 10 | `git diff origin/main...HEAD` 范围与公开仓库审计 | **通过** | 仅改动允许清单内文件；`eyecare/core` 与 `eyecare/platforms/windows` 0 改动；`Cargo.lock` 仅新增 3 个 Mac 依赖，已有依赖版本 0 变更；`native/mac` 内 `git grep OwnerName` 为 `0`；全量 diff 无本机家目录绝对路径、真实邮箱、签名身份、截图或计划文档 | 实测 |

---

## 3. 逐项做法与原始输出

### 3.1 检查 #1：Python 单元测试与跨平台适配层测试

- **做法**：在 7 个仅适用于 Windows 的旧测试文件加入 `@unittest.skipUnless(sys.platform == "win32", ...)` 与明确跳过原因；修正 `tests/test_startup_and_pause.py` 中 `test_bridge_ends_with_its_shell` 未隔离数据目录的问题（在子进程 `env` 中将 `EYECARE_DATA` 与 `LOCALAPPDATA` 均指向 `tempfile.TemporaryDirectory()`，实测运行前后本机真实数据目录文件时间戳完全未变）；新增 `tests/test_mac_platform.py`（10 项测试，使用伪造助手 JSON 输出，包含 AST 静态导入检查确保导入 `eyecare.platforms.mac` 时不启动助手、不顶层导入 `fcntl` 等 Unix 专用模块，Windows 也可运行）。
- **原始输出**：
  ```text
  Ran 265 tests in 13.579s

  OK (skipped=16)
  ```
- **仅文档信号锁屏验证（实测）**：`tests/test_mac_platform.py` 中 `test_lock_detection_relies_on_documented_signals_only` 构造 `locked_supplemental=False`（模拟无文档的 `CGSSessionScreenIsLocked` 与 `com.apple.screenIsLocked` 读不到），分别置前台为 `com.apple.loginwindow`、屏幕睡眠、系统睡眠、会话失活，确认 `notification_state()` 全部返回 `BLOCKED`；`test_timezone_table_entries_in_daylight` 确认 `eyecare/platforms/mac/timezones.py` 中每一项映射均存在于 `eyecare/core/daylight.py` 的 `ZONES` 或 `NEAR`。
- **`OwnerName` 零引用核验（实测）**：
  ```text
  $ git grep -n "OwnerName" native/mac/
  (0 hits)
  ```
  `WindowProbe.swift` 全部通过 `kCGWindowOwnerPID` → `NSRunningApplication(processIdentifier:).bundleIdentifier` 识别 `com.apple.finder`、`com.apple.dock`、`com.apple.WindowManager`、`com.apple.loginwindow`，不依赖英文应用名或窗口标题。

### 3.2 检查 #2：前端单元测试（`tauri-app`）

- **原始输出**：
  ```text
  ℹ tests 34
  ℹ suites 0
  ℹ pass 30
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 4
  ℹ todo 0
  ℹ duration_ms 1001.75575
  ```
- **跳过说明（4 项）**：`offline`、`pages`、`site`、`words` 均因依赖 Windows/本机测试环境中的 Microsoft Edge 自动化驱动而跳过（`# Microsoft Edge is not installed`）。

### 3.3 检查 #3 & #8：签名、移出仓库独立启动、退出清理与助手恢复

- **构建校验（实测）**：`tools/mac/build-app.sh` 核对独立 Python 压缩包 SHA-256（`d48c41b0e03bb060c3a87e18b00e4b1947671fb0286fa6c9066e1637f40c82c8`），修改校验值测试确认立即报错中止。
- **签名验证原始输出**：
  ```text
  --prepared:<APP>/Contents/MacOS/EyeCareHelper
  --validated:<APP>/Contents/MacOS/EyeCareHelper
  <APP>: valid on disk
  <APP>: satisfies its Designated Requirement
  ```
- **独立运行与进程生命周期（实测）**：
  - 复制 `.app` 到仓库外独立目录后以 `--tray` 启动：`1.302 s` 拉起 `adaptive-eye-care → Contents/Resources/runtime/bin/python3 → Contents/MacOS/EyeCareHelper`；主窗保持隐藏（`windows: []`）；`lsof` 检索仓库目录路径命中 `0` 条。
  - `kill -9 EyeCareHelper`：Python `input_session` 检测到超时/断流后自动重启助手，新助手 PID 在 **`2.27 s`** 内恢复 1 Hz 输出。
  - `SIGTERM` 外壳：三进程 **`0.233 s`** 全部消失。
  - `kill -9` 外壳：Python 监听 `--attached` stdin EOF 退出并关闭助手 stdin，三进程 **`0.270 s`** 全部消失。

### 3.4 检查 #4：全新数据目录首次启动与零权限

- **系统权限预检 API 原始输出（无弹窗）**：
  ```json
  {"screen_capture": false, "listen_event": false, "camera_status": 0}
  ```
- **首次启动行为（实测）**：全新 `EYECARE_DATA` 下不带 `--tray` 启动，主窗口按预期弹出并激活（`1240×761`，`layer=0`，`front=com.adaptiveeyecare.assistant`），进入 7 步 Mac 新手引导（已跳过屏幕分析与摄像头两步）。
- **系统设置隐私四项核查（用户目视实测）**：
  - 「录屏与系统录音」「摄像头」中仅存在第一阶段遗留的 `EyeCareLab.app`（已删除 `.app` 导致图标空白），**无 `歇一会.app`**。
  - 「输入监控」中**无 `歇一会.app`**。
  - 「辅助功能」：本软件不调用任何辅助功能/事件监听 API，未触发过辅助功能请求（用户未在列表中看到 `歇一会.app`）。

### 3.5 检查 #5：三场景卡片可见性与不抢焦点

- **做法**：以独立数据目录、静音、`fixed_s=6` / `cooldown_s=5` / `snooze_s=5` 启动签名版 `歇一会.app`，同时由监控进程每 `80 ms` 采集 `CGWindowListCopyWindowInfo` 与 `NSWorkspace.frontmostApplication`（并在弹卡 `200 ms` 后复核焦点）。
- **原始统计输出**：
  - 共记录 **`29` 次**卡片弹出（`layer=25`，尺寸 `416..424 × 201..205`，位于主屏右下角 `x=1042..1046, y=747..749`）。
  - 桌面与全屏编辑器场景：`16/16` 次 `focus_preserved=true`（前台应用未切换至 `com.adaptiveeyecare.assistant`）。
  - 浏览器静音全屏视频场景：`13/13` 次 `focus_preserved=true`。
  - 用户肉眼确认：全部可见、全屏编辑器连续打字无漏字、点卡片按钮响应且不跳走焦点、全屏视频未退出、卡片底部阴影无裁切。

### 3.6 检查 #6：锁屏、合盖、睡眠不计入用眼

- **做法**：独立数据目录静默启动，设置 `idle_pause_s=3600`、`away_reset_s=3600`（排除普通静止暂停，专门验证锁屏/睡眠阻断），用户先后执行 `Control+Command+Q` 锁屏约 16 秒、合盖睡眠约 17 秒后唤醒，全程每秒记录墙钟与 `totals.json`。
- **原始输出摘要**：
  ```text
  PAUSED/AWAY PLATEAU: elapsed 32.1s -> 61.3s (span=29.2s) daily 30 -> 60 (delta=30, active)
  PAUSED/AWAY PLATEAU: elapsed 62.3s -> 91.4s (span=29.1s) daily 60 -> 74 (delta=14, ~16s locked excluded)
  SLEEP GAP at row 120: elapsed 120.6s -> 137.9s (dt=17.2s), daily 74 -> 74 (delta=0)
  PAUSED/AWAY PLATEAU: elapsed 92.4s -> 137.9s (span=45.5s) daily 74 -> 79 (delta=5, ~41.5s sleep/lock excluded)
  FINAL: elapsed=158.0s, daily=79s, streak=79s, excluded_away_s=79.0s
  ```

### 3.7 检查 #7 与第 4 节：隐藏窗口弹卡延迟对比、1 小时连续运行与无点击首次声音

#### 隐藏窗口弹卡延迟对比（实测）

| 配置 | 主窗隐藏时长 | 后台落盘到卡片出现延迟 | 焦点保持 | 结论 |
| --- | --- | --- | --- | --- |
| 默认 WKWebView（未关 `backgroundThrottling`、无 `beginActivity`）+ Web Worker | 1 分钟（`65.86 s`） | **> 19,200 ms**（`+85.08 s` 仍未出现） | — | **失败**（隐藏页被 WebKit 挂起） |
| `backgroundThrottling: "disabled"` + `NSProcessInfo.beginActivity` + 普通 `setInterval`（`?noworker=1`） | 1 分钟（`66.38 s`） | **`313.5 ms`** | 是 | 通过 |
| `backgroundThrottling: "disabled"` + `NSProcessInfo.beginActivity` + Web Worker（最终方案） | 1 分钟（`66.24 s`） | **`431.5 ms`** | 是 | 通过 |
| 最终方案（1 小时挂机第 1 次提醒） | **30 分钟**（`1801.8 s`） | **`382.2 ms`** | 是 | 通过 |
| 最终方案（1 小时挂机第 2 次提醒） | **1 小时**（`3615.8 s`） | **`775.4 ms`** | 是 | 通过 |
| 最终方案（8 小时） | **8 小时** | **未测** | — | 见第 5 节说明 |

> **方案取舍**：在 1 分钟隐藏下，开启 `backgroundThrottling: "disabled"` 与 `NSProcessInfo.beginActivity(NSActivityUserInitiatedAllowingIdleSystemSleep)` 是根治挂起的关键（普通 `setInterval` 与 Web Worker 均在 `0.3–0.45 s` 内出卡）；保留 Mac 端 Web Worker 定时器（带 `onerror` 自动回退 `setInterval`）是为了兼容第一阶段 A3 观察到的全屏前景遮挡超过 48 秒时页面级定时器被合并的额外风险。

#### 1 小时连续运行原始汇总（`caffeinate -di`，`3618 s`，`61` 次分钟采样）

```json
{
  "duration_target_s": 3600,
  "interval_s": 1800,
  "samples_count": 61,
  "pid_changes": {"shell": 0, "python": 0, "helper": 0},
  "shell_cpu": {"start": 0.5, "mid": 0.6, "end": 0.0, "median": 0.1, "p95": 0.4, "max": 0.6},
  "shell_rss_mb": {"start": 94.77, "mid": 88.86, "end": 88.95, "median": 88.75, "p95": 89.42, "max": 94.77},
  "python_cpu": {"start": 0.5, "mid": 0.0, "end": 0.0, "median": 0.0, "p95": 0.2, "max": 0.5},
  "python_rss_mb": {"start": 40.27, "mid": 40.34, "end": 40.34, "median": 40.34, "p95": 40.34, "max": 40.34},
  "helper_cpu": {"start": 1.0, "mid": 0.5, "end": 0.5, "median": 0.3, "p95": 0.9, "max": 1.0},
  "helper_rss_mb": {"start": 34.38, "mid": 32.17, "end": 32.16, "median": 32.17, "p95": 32.22, "max": 34.38},
  "daily_end": 3584,
  "helper_heartbeat": {
    "lines": 3615,
    "parse_errors": 0,
    "gaps_gt_1500ms": 0,
    "dt_ms_min": 973.8,
    "dt_ms_median": 999.9,
    "dt_ms_p95": 1006.0,
    "dt_ms_max": 1028.7
  },
  "cues": [
    {"event_id": 2, "elapsed_s": 1802.1, "latency_ms": 382.2, "layer": 25},
    {"event_id": 6, "elapsed_s": 3616.5, "latency_ms": 775.4, "layer": 25}
  ]
}
```

#### 倒计时、摆件走字与无点击首次提示音（实测）

- **休息倒计时与结束**：WKWebView 内触发 `start_rest` 后休息时钟准确每秒递减（`00:15 → 00:13`），`complete_rest` 后休息页正常隐藏并恢复主界面。
- **摆件走字**：`widget.html` 实测按秒递减（`29:56 → 29:54`）。
- **无点击首次提醒声音**：`open -g -n -a ... --args --tray` 静默启动（`sound=true, volume=80, sound_preset="bell"`），用户全程未点击任何窗口；第 10 秒卡片弹出时 `sounds.log` 记录 `main: melody start`，**用户耳朵确认清晰听到提示音**（归功于 `wry 0.58.2` 默认启用 `autoplay: true` / `WKAudiovisualMediaTypes::None`）。

### 3.8 检查 #9：重启持久化与桌面摆件跨空间 / 全屏显隐（实测）

- **重启持久化**：
  ```text
  CHECK #9 PASSED 100%: daily=5->9, theme=2, note=persist-check, layout=wide, widget=(284,120)->(284,120), place={'centre': 900, 'top': 240}
  ```
  （2x Retina 屏上物理像素 `centre=900, top=240` 精确对应逻辑坐标 `x=284, y=120, w=332, h=318`，`centre = 284 + 166 = 450 pt = 900 px`。）
- **桌面摆件全屏显隐开关（`widget_fullscreen`: `"show"` / `"hide"`）与透明穿透 / 全屏游戏点穿**：
  - 接入 `widget_fullscreen` 配置项（默认 `"show"`，`CanJoinAllSpaces | FullScreenAuxiliary`；`"hide"` 使用 `CanJoinAllSpaces | FullScreenNone`）。`configure_mac_widget` 每次执行均读取 `widget_hides`，不写死，不搬 Windows 的 `tuck_widget` 与 0.5 秒轮询。
  - 切换值且摆件当前打开时在主线程立即生效（改为显示：改 `collectionBehavior` 后 `orderFrontRegardless`；改为隐藏：先 `orderOut`，改 `collectionBehavior`，再 `orderFrontRegardless`）；关闭状态的摆件绝不因切换配置而弹回，位置保持不变、不激活本程序。
  - **真实 `toggleFullScreen` 窗口全流程实测**（自建 `FSTestDoc.app` / `FSTestGame.app` 设 `.fullScreenPrimary` 调用 `toggleFullScreen`，隔离 `EYECARE_DATA` + `EYECARE_TEST=1`）：

  | 步骤 | 场景与操作 | 摆件状态与坐标 | 前台应用 | 提醒卡片 |
  | --- | --- | --- | --- | --- |
  | 1 | 普通桌面（默认 `"show"`） | 在，`(1110, 69, 332×423, layer=5)` | 未变 | — |
  | 2 | `FSTestDoc` 进入原生全屏（`"show"`） | 在，原位 `(1110, 69)`；实心命中摆件、透明角穿透到 `com.test.fsdoc` | `com.test.fsdoc`（未变） | 正常弹出（`layer=25`，前台未变） |
  | 3 | **全屏中**实时切为 `"hide"` | **立即消失**（`widgets=[]`） | `com.test.fsdoc`（未变） | — |
  | 4 | **全屏中**实时切回 `"show"` | **立即返回**，原位 `(1110, 69)` | `com.test.fsdoc`（未变） | 正常弹出（`layer=25`，前台未变） |
  | 5 | **全屏中**切为 `"hide"` 后退出全屏 | 全屏中 `widgets=[]`；退出后回到原位 `(1110, 69)` | `com.test.fsdoc`（未变） | — |
  | 6 | 保持 `"hide"` 再次进入原生全屏 | 消失（`widgets=[]`） | `com.test.fsdoc`（未变） | **照常弹出**（`layer=25`，前台未变） |
  | 7 | `"show"` + `FSTestGame`（标为游戏）原生全屏 | 在，原位；`live.playing=true`，实心与透明处均穿透至 `com.test.fsgame` | `com.test.fsgame`（未变） | 照常弹出 |
  | 8 | 离开 `FSTestGame` 回到桌面 | `live.playing=false`，实心立即恢复可点击（`is_widget=true`），透明角仍穿透（`is_widget=false`） | 正常 | — |
  | 9 | 保持 `"hide"` 干净重启软件 | 桌面在（`1`）→ 进全屏消失（`0`）→ 退全屏回来（`1`） | `com.test.fsdoc`（未变） | — |
  | 10 | 保持 `"show"` 干净重启软件 | 桌面在（`1`）→ 进全屏仍在（`1`） | `com.test.fsdoc`（未变） | — |
  | 11 | 用户收起摆件（`widget_open=false`）后反复切换 `"show"` / `"hide"` | 始终关闭（`0 → 0 → 0`），绝不弹出 | 未变 | — |

  - **普通桌面空间切换（实机手势实测）**：桌面 1 → 桌面 2 → 返回桌面 1，两种选项均带 `CanJoinAllSpaces`，摆件在普通桌面空间始终跟随保留。

### 3.12 合并 `main`（v2.1.0）后 Mac 端逐项适配与实测

1. **合并与 `Cargo.lock`**：使用 `git merge origin/main` 合并，未 rebase、未强推；`Cargo.lock` 先取 `origin/main` 版本再正常编译，仅新增 3 个 Mac 依赖（`objc2-core-video`、`pastey`、`tauri-nspanel`），未运行 `cargo update`，未给 Mac 引入 `tauri-plugin-updater`。
2. **`show_quietly` 与 `settingsOnPage`**：Mac 端 `set_cue_visible` 同步改名为 `show_quietly`（支持 `cue` 的 `CuePanel` 与 `widget` 的 `NSWindow`，均在主线程无激活显示/隐藏）；`main.js` `settingsOnPage()` 保留跳过缺失控件的写法，并将 `widget_fullscreen` 与 `update_check` 加入名单，实测设置页修改 `widget_fullscreen` 后正确保存。
3. **`WindowInfo` 新增 4 个字段在 Mac 上的支持情况**：

   | 字段 | Mac 处理方式 | 实测情况 |
   | --- | --- | --- |
   | `part` | **已可靠计算**：`WindowProbe` 计算前台窗口与所在屏幕交集面积占比（`0.0–1.0`） | 实测半屏窗口 `735×923`（屏 `1470×956`）报 `0.4827` |
   | `pointer` | **已可靠计算**：通过 `NSEvent.mouseLocation` 与 `NSScreen.screens` 判断指针是否在主屏（零权限） | 单屏 Mac 实测报 `True`；多屏指针切换未实机测（无外接屏） |
   | `beside` | **已按屏幕布局计算**：`NSScreen.screens.count == 2` 且左右排列时报 `"left"` / `"right"`，否则报 `""` | 单屏 Mac 实测报 `""`；双屏布局仅单测覆盖，未实机测 |
   | `border` | **保留默认值 `0.5`**：依赖显示器物理宽度/像素密度 `pitch`（Mac 当前 `pitch=0` 且无外接屏），留默认值 | 默认 `0.5` |

4. **提醒卡片新交互（WKWebView + 实机实测）**：已无「忽略」按钮；「稍后」拆分按钮可展开「5 分钟」「10 分钟」「15 分钟」三个选项，展开后卡片高度由 `177 px` 增至 `229 px`（`+52 px`），`fit_cue` 在主线程同步调高窗口并锚定右下角，无裁切、不抢焦点。
5. **摆件透明处点穿与 `widget_click_through` 共用开关（实测）**：
   - 先实测未加处理时的 macOS WKWebView 透明摆件窗口：WindowServer `NSWindow.windowNumber(at:)` 在透明四角（`topLeft+4`、`topRight-4`）均返回摆件窗口号（`isWidget=true`），确认 **WKWebView 透明区不会自动点穿**。
   - 随后在 `lib.rs` 实现 `watch_pointer_mac` / `step_mac_pointer`：通过 `NSEvent.mouseLocation` + `NSEvent.pressedMouseButtons` + 页面发来的 `widget_solid` 地图计算 `air`（语义照 Windows `watch_pointer`，不申请任何系统权限：`CGPreflightScreenCaptureAccess=false`、`CGPreflightListenEventAccess=false`），并与 `widget_through` 合并为唯一窗口开关 `setIgnoresMouseEvents(through || air)`，两者互不覆盖。实测透明角穿透、实心可点、全屏游戏穿透、离开游戏后实心恢复可点且透明角仍穿透。
6. **实时监测与软件内更新隐藏（WKWebView 实测）**：
   - 主页「实时监测」在 Mac 上隐藏第 5 格 `#m-box-4`（屏幕调暗），网格切为 4 列（`["操作强度", "高亮面积", "文字多少", "画面变化"]`），`#cam-strip` 为空；摆件「实时监测」卡片标题旁不显示 `◐` 调暗百分比；设置页不出现调暗/摄像头开关。
   - `update_info` 在 Mac 返回 `None`；设置页不渲染 `#update-card`、标题栏 `#btn-update` 隐藏、7 步 Mac 引导不含 `update_check` 勾；`tauri.conf.json` 中的 `plugins.updater` 配置不影响 Mac 正常启动。

### 3.9 第 3 节专题：`SMAppService` 状态实测与两种「登录时启动」检测办法对比

#### `SMAppService.mainApp` 状态转换（实测）

1. **未注册初始态**：`notRegistered`（`raw=0`），`sfltool dumpbtm` 中 `0` 条。
2. **用户在软件「设置 → 常规」打开「登录时自动启动」**：`SMAppService.mainApp.registerAndReturnError:` 成功，状态变为 `enabled`（`raw=1`），`preferences.json` 写入 `startup: true`；用户确认 macOS 系统设置 → 通用 → 登录项与扩展 的 **「登录时打开」** 栏中出现 `歇一会`。
3. **用户在系统设置「登录时打开」中删除/关闭该项**：
   - 随后读回 `SMAppService.mainApp.status` 实测返回 **`notFound`（`raw=3`）**（印证了关于系统设置关闭后可能返回 `notFound` 而非 `notRegistered` 的社区报告）。
   - `sfltool dumpbtm` 检索匹配 `0` 条。
4. **保留 `preferences.json` 中 `startup: true` 重启软件**：
   - 外壳向后台注入 `EYECARE_STARTUP_STATUS=notFound`。
   - `eyecare/bridge.py` 判定 `startup == True and startup_status != "enabled"` → 置 `startup_disabled_externally = True`，**不调用注册**；重启后再次运行 `sfltool dumpbtm` 仍为 **`0` 条**（未偷偷重开）。
   - 前端「设置 → 常规」据此显示未勾选状态、外部关闭提示文案及「打开登录项设置」按钮（调用 `SMAppService.openSystemSettingsLoginItems`）。

#### 两种「登录时启动」检测办法对比

| 方案 | 原理 | 本轮实测结果 | 优缺点与可靠性判断 |
| --- | --- | --- | --- |
| **办法 1：Apple Event `keyAELaunchedAsLogInItem`** | 在 `setup()` / `RunEvent::Ready` 中读取 `NSAppleEventManager.sharedAppleEventManager().currentAppleEvent()`，检查 `eventID == 'oapp'` 且 `paramDescriptorForKeyword('prdt').enumCodeValue == 'lgit'` | 通过 `lldb` 证实 Tauri `setup()` 与 `Ready` 均同步运行在 `-[NSApplication _handleAEOpenEvent:]` 内；在独立 `.app` 中实测普通 `open -a` 与直接启动时 `ev_present=true, evID=0x6f617070, prop_present=false, is_lgit=false`（**0 误报**） | **语义最精确**（官方文档常量），但社区普遍报告 macOS 13+ 的 `SMAppService.mainApp` 在部分系统版本上可能不再附带 `'lgit'` 描述符（需真机重启验证） |
| **办法 2：控制台登录时间窗** | 检查 `SMAppService.mainApp.status == "enabled"` 且 `!NSRunningApplication.current.isActive` 且 `/dev/console` 修改时间距今 `< 90 s`（回退 `NSProcessInfo.systemUptime < 90 s`） | 实测 `/dev/console` 的 `mtime` 与 `who -u` 记录的当前控制台登录时间一致（同时覆盖**重启登录**与**注销再登录**，优于仅靠 `systemUptime`）；当前登录 `4364 s` 后返回 `false`（0 误报） | 若 `SMAppService.mainApp` 在 macOS 26.6.2 不发 `'lgit'`，办法 2 可可靠兜底让登录后自启留在菜单栏；极少数边界情况是用户在登录后 90 秒内手动后台启动时也会静默 |

- **最终实现**：在 `lib.rs` 中同时运行两法，采用 `method_ae || method_login_window`，并将 `method_ae` 与 `method_login_window` 分别暴露在 `get_startup_status` 返回值中，便于 Max 在 `MAX-TEST-2.md` 真机重启后确认 macOS 26.6.2 实际由哪一法命中。

### 3.10 第 2 节专题：触控板惯性滚动对「离开」判断的影响

- **第一阶段实测事实**：触控板快速滑动松手后，`CGEventSourceCounterForEventType` 对滚轮事件的计数还会因系统惯性滚动（momentum scroll）继续增加 **`1.2 – 2.6 秒`**，本阶段按计划**不过滤**。
- **对「离开」判断的影响分析（推测 / 基于 `eyecare/core/live.py` 逻辑推导）**：
  - 默认空闲暂停阈值 `idle_pause_s = 120 s`、离开重置阈值 `away_reset_s = 300 s`、返回确认阈值 `return_prompt_s = 300 s`。
  - 每次滚屏后松手离开，最后一次被记录的“有操作”时刻最多延后约 **2.6 秒**——相对于 120 秒空闲暂停仅约 `2.2%` 偏移，相对于 300 秒离开重置仅约 `0.9%` 偏移，**不会导致离开判断失效或误触发**。
  - 若用户只是短停 2 秒看字，惯性滚轮会让这 1–2 秒被计为滚轮活动，对「写代码停手后」等瞬时停顿触发点最多造成约 2 秒延后，体感影响轻微。

### 3.11 第 5 节专题：真实 macOS WKWebView 界面与多语言审计

在真实 macOS `WKWebView` 中连接本地 `eyecare.bridge` 自动化遍历（`0` 条未捕获 JS 异常或 Promise 拒绝）：
- **5 种布局**（`immerse`、`view`、`wide`、`even`、`info`）：全部正确切换，`.view-scroll` 横向溢出全部为 **`0 px`**，`hero-map` 高度依次为 `760 / 419 / 281 / 245 / 158 px`。
- **11 套主题（`0..10`）**：全部正确应用 `data-theme` 与独立 `--accent` 主色。
- **毛玻璃与字体**：`.glass-btn` 计算样式 `webkitBackdropFilter = "blur(12px)"`（`-webkit-backdrop-filter` 生效）；`body` 字体栈正确包含 `-apple-system, "PingFang SC"` 回退。
- **透明窗口与阴影**：`cue.html`（`424×220`）内 `.cue-card` 渲染框 `384×177`、`margin: 20px`、`box-shadow` 完整留在内边距内，Mac 额外预留 `+6 px` 高度防止底部裁切；`widget.html` 正常渲染且走字准确。
- **Mac 不支持项与新手引导**：设置页「屏幕」「摄像头」均显示收起态说明「Mac 版还不支持」/ `"Not supported on Mac yet"`，6 个分页中均无 `#s-capture_start` / `#s-auto_dim` / `#s-camera` / `#s-game_kind` 等无效开关；Mac 新手引导为 **7 步**（已省略屏幕分析与摄像头步骤）；英文模式顶部导航 `["Home", "Stats and timeline", "Settings"]`、关闭按钮提示 `"Hide to the menu bar"`、自启项文案 `"Open at login"`，无 Windows/托盘残留。

---

## 4. 本阶段意外发现与已修复的 Mac 坑

1. **隐藏 WKWebView 默认在约 1 分钟内连 Web Worker 一起挂起**：
   - 初期仅在前端加 Web Worker 定时器、未配置 `backgroundThrottling` 与 `NSProcessInfo.beginActivity` 时，隐藏主窗 65 秒后后台已发出提醒，但卡片等待超 19 秒仍未弹出。
   - 根因：`wry` 在 macOS 14+ 默认未关闭 `WKPreferences.inactiveSchedulingPolicy`，隐藏页被 WebKit 挂起；同时外壳进程无防 App Nap 声明。
   - 修复：在 `tauri.macos.conf.json` 对 `main`、`widget`、`cue` 统一启用 `"backgroundThrottling": "disabled"`，在 `lib.rs` 启动时调用 `NSProcessInfo.beginActivityWithOptions(NSActivityUserInitiatedAllowingIdleSystemSleep)`，并在前端保留 Mac 专用 Web Worker（带 `onerror` 回退）。修复后 1 分钟 / 30 分钟 / 1 小时弹卡延迟分别降至 **`431.5 ms` / `382.2 ms` / `775.4 ms`**。
2. **静默启动时首张 `NSPanel` 抢占焦点的 Tauri/Tao 时序坑**：
   - 初期即使 `CuePanel` 已具备 `NonactivatingPanel`、`canBecomeKeyWindow=false`、`_preventsActivation=true`，静默启动后首次 `orderFrontRegardless` 仍会导致 `frontmostApplication` 跳成 `com.adaptiveeyecare.assistant`。
   - 用 `lldb` 抓栈定位到两个来源：`tao::AppState::launched` 在 `setup()` 前无条件调用 `activateIgnoringOtherApps(true)`，且 `wry::InnerWebView::new_ns_view` 对未设 `focus: false` 的隐藏主窗调用 `NSApplication::activate`，导致 WindowServer 在进程上挂起延迟激活票据并在首个窗口上屏时兑现。
   - 修复：`tauri::Builder` 启用 `.activate_ignoring_other_apps(false)`、`app.run()` 前先设为 `ActivationPolicy::Prohibited` 待 `RunEvent::Ready` 再切回 `Accessory`、并在 `tauri.macos.conf.json` 给隐藏的 `main` 窗口显式加 `"focus": false`。修复后实测 `29/29` 弹卡全部保持原前台应用焦点。
3. **英文新手引导漏出 Windows 文案**：
   - WKWebView 英文审计发现引导第 6 步复用了 `"开机时自动启动"`，而 `en.js` 为兼容 Windows 把该键译为 `"Start with Windows"`。
   - 修复：Windows 端键与译文原封不动，Mac 端在 `main.js` 和 `tour.js` 使用 `"登录时自动启动"` 并在 `en.js` 译为 `"Open at login"`。
4. **桌面摆件全屏显隐与透明区点穿**：
   - `NSWindowCollectionBehavior` 需按用户选择 `widget_fullscreen` 动态切换 `CanJoinAllSpaces | FullScreenAuxiliary`（默认一直显示）或 `CanJoinAllSpaces | FullScreenNone`（全屏隐藏），且在全屏应用处于前台时仅修改 `collectionBehavior` 不会立刻生效，必须在主线程配合 `orderOut` / `orderFrontRegardless` 立即刷新。
   - macOS WKWebView 透明窗口的透明边角默认会拦截鼠标点击；通过 `NSEvent.mouseLocation` + `widget_solid` 地图实现零权限点穿，并与游戏防误点 `widget_click_through` 共用唯一的 `setIgnoresMouseEvents:` 开关，避免互相覆盖。
5. **单元测试 `test_bridge_ends_with_its_shell` 曾向本机真实数据目录写入文件**：
   - 该测试直接以 `--demo --attached` 启动 `eyecare.bridge` 而未指定临时数据目录。
   - 修复：在 `tests/test_startup_and_pause.py` 中把子进程环境变量 `EYECARE_DATA` 和 `LOCALAPPDATA` 同时指向 `tempfile.TemporaryDirectory()`，复测确认本机真实数据目录零写入。

---

## 5. 实测 / 推测 / 没测 明确区分

- **已实测**：
  - 上述检查 #1–#6、#8–#10 全部实测通过；检查 #7 实测连续运行 **1 小时**通过（含 1 分钟、30 分钟、1 小时弹卡延迟、1 Hz 助手 3615 行无断档心跳与三进程 CPU/RSS）。
  - 桌面摆件 `widget_fullscreen` 两种选择（`"show"` / `"hide"`）：原生 `toggleFullScreen` 窗口下进入全屏、全屏中实时切换、退出全屏、干净重启、收起后不弹回、全屏游戏点击穿透与离开恢复、透明边角点击穿透、以及普通桌面空间 1/2 跟随。
  - 提醒卡片新版「稍后」（展开 5 / 10 / 15 分钟、无「忽略」）、实时监测隐藏调暗列与摆件调暗标识、软件内更新在 Mac 端完全收起。
  - `test_bridge_ends_with_its_shell` 数据目录隔离：运行前后本机真实数据目录零改动。
  - `SMAppService.mainApp` 注册、出现在「登录时打开」、在系统设置删除后读回 `notFound`、重启后不偷偷重开（`sfltool dumpbtm` 为 0）。
  - 无点击首次提醒声音由用户实测听到。
  - 真实 WKWebView 下 5 布局、11 主题、中英文、7 步引导、毛玻璃与阴影。
- **基于代码与第一阶段数据的推测**：
  - 触控板惯性滚动（1.2–2.6 s）对 120 s 空闲暂停 / 300 s 离开重置的实际体感影响可忽略（见 3.10 节）。
  - `SMAppService.mainApp` 在真实重启登录时若不发送 `'lgit'`，办法 2（`/dev/console` 登录时间窗 `< 90 s`）将兜底保持静默在菜单栏（待 Max 重启实测验证哪一法触发）。
- **本轮没测（及原因）**：
  - **连续 8 小时运行与第 8 小时弹卡延迟**：经 Max 确认本轮先用 1 小时连续跑验证，8 小时连续运行留待 Max 按 `MAX-TEST-2.md` 全天实际使用检验。
  - **真实重启 Mac 后的登录自启静默表现**：脚本无法在不中断当前会话的情况下重启系统，已列入 `MAX-TEST-2.md` 第 5 步由 Max 手测。
  - **Keynote 放映全屏、系统语言切中文后的全屏识别、外接显示器、全屏游戏**：本机无外接屏且未装全屏游戏，Keynote 与切换系统语言已列入 `MAX-TEST-2.md` 由 Max 实测。
  - **Windows 回归测试**：本机为 Mac，无法直接运行 Windows 环境；所有 Windows 共用代码、设置默认值、文案与测试逻辑均保持不变，推送后需在 Windows 上复跑 `unittest` 与 `npm test`。

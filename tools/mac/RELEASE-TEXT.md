# 歇一会（Little Lull）macOS 版发布说明文案

以下中英文文案供发布 2.2.0 时放入 GitHub Release 说明页与 README。

---

## 中文版

### 系统要求与下载

- **系统要求**：搭载 **Apple 芯片（M1 及以上，arm64）** 的 Mac，**macOS 14（Sonoma）及以上**。暂不支持 Intel 芯片的 Mac。
- **下载文件**：在发布页下载 `Little-Lull_2.2.0_arm64.dmg`（约 34 MB）。
  （同页中的 `Little-Lull_2.2.0_arm64.app.tar.gz` 和 `latest.json` 仅供软件内自动更新使用，普通安装无需下载。）

### 第一次怎么打开（为什么会被系统拦住）

「歇一会」是个人开源项目，没有加入每年收费的 Apple 开发者计划，因此没有经过 Apple 公证（Notarization）。macOS 默认会拦截所有未经 Apple 公证的软件，这并不代表软件包含恶意内容，只需手动放行一次：

1. 双击下载好的 `Little-Lull_2.2.0_arm64.dmg`，把里面的 **「歇一会.app」** 拖进旁边的 **「应用程序」（Applications）** 文件夹。（请不要直接从 DMG 或「下载」文件夹里运行，否则软件内自动更新无法工作。）
2. 打开「应用程序」文件夹，双击 **「歇一会.app」**。系统会弹出提示，说明 Apple 无法验证该软件不含恶意软件（英文系统标题为 `“歇一会.app” Not Opened`）。
   - 请点击下面的 **「完成」（Done）**，**注意不要误点蓝色的「移到废纸篓」（Move to Trash）**。
3. 打开 **「系统设置 → 隐私与安全性」**，向下滚动到 **「安全性」** 一栏，在关于「歇一会.app」的提示旁点击 **「仍要打开」（Open Anyway）**。
   - 该按钮大约保留一小时；如果没有看到，从「应用程序」里再双击打开一次就会重新出现。
4. 系统会再次弹出确认框（`Open “歇一会.app”?`），同样不要点「移到废纸篓」，点击中间的 **「仍要打开」（Open Anyway）**，再用触控 ID 或输入本机管理员密码确认。
5. 主窗口出现后即完成首次放行，以后打开不再拦截。

### 权限说明

启动软件时**不会主动请求任何系统权限**，所有权限只在你手动开启对应功能时才会询问：

- **屏幕录制与系统音频录制**（仅在开启「屏幕分析」时请求）：用于在本地计算画面亮度、文字疏密与变化，以识别你正在做的活动，不保存截图、不读文字、不读窗口标题、不上传任何画面。
  - **不给权限会少什么**：无法根据屏幕内容识别活动或按页面明暗自动调暗；定时提醒、键鼠操作估算、番茄钟、待办、随手记与桌面摆件照常使用。
  - macOS 可能会在首次启用或隔一段时间后再次弹出一次系统确认框询问是否继续允许直接访问屏幕，点「允许」即可。
- **摄像头**（仅在开启「摄像头」时请求）：用于在本地估算眨眼频率、离屏距离和是否在座位上，画面只在内存中看一眼即丢弃，不保存、不上传。
  - **不给权限会少什么**：没有眨眼、距离、离座检测和“哪个应用最费眼”统计；其他所有功能照常使用。
  - 如果之前点过拒绝，后续在系统设置里重新打开后，需要**退出并重新打开「歇一会」**才会生效。
- **网络**：默认完全不联网。只有在你手动点「检查」或主动开启「自动检查新版本」（默认关闭）时，才会访问 GitHub 检查并下载更新。

### 更新、卸载与数据位置

- **更新**：将软件放在「应用程序」文件夹里时，可在 **设置 → 通用 → 版本与更新** 里点击 **「检查」**，有新版本时点 **「更新并重启」**。更新包会先通过签名与版本校验再替换旧版，设置、统计、录屏与摄像头权限以及登录项都会保留。如果从磁盘映像、下载目录或无写权限的位置打开，软件会提示先移入「应用程序」或去发布页手动下载。
- **卸载**：
  1. 先在软件的 **设置 → 通用** 里关闭「开机自动启动」（或到 **系统设置 → 通用 → 登录项与扩展** 移除「歇一会」）；
  2. 点击顶部菜单栏里的「歇一会」图标，选择 **「退出歇一会」**；
  3. 打开「应用程序」文件夹，把 **「歇一会.app」** 拖进废纸篓。
- **数据存放位置**：设置、待办、随手记和用眼统计保存在 `~/Library/Application Support/AdaptiveEyeCare`（访达里按 `Shift + Command + G` 可直达）。如果想连同所有本地记录一并清除，把该文件夹和缓存目录 `~/Library/Caches/com.adaptiveeyecare.assistant` 一起删除即可。

### Mac 版与 Windows 版的区别

- **房间亮度**：Mac 笔记本摄像头无法锁定固定曝光，因此不提供房间亮度数值与关灯判断，界面中标注为「Mac 不支持」。
- **副屏分析**：暂不支持副屏画面分析与副屏校准，仅分析主屏内容。
- **自动调暗**：使用半透明黑色叠加层覆盖屏幕（不修改显示器硬件背光或颜色表），与夜览兼容；调暗生效时，系统截图和录屏也会跟着变暗，鼠标指针仍保持原亮度。
- **省电与自动息屏**：在 Mac 上，播放提示音后安静约 20 秒会自动挂起音频设备，避免阻止系统睡眠；摄像头检测到离开座位且无键鼠操作满 5 分钟后，会暂时关闭摄像头让屏幕按系统设置自动息屏，一动键鼠立即恢复。

### 已知限制

- 目前只在一台 **M2 MacBook Air（macOS 26.6.2，单内置屏）** 上完成实测，尚未在其他芯片型号、外接多屏或更早的 macOS 14/15 实机上全面验证。
- 用眼负担与距离、眨眼数字均为估算，**不是医学测量**。

---

## English

### System Requirements & Download

- **Requirements**: **Apple Silicon Mac (M1 or newer, arm64)** running **macOS 14 (Sonoma) or later**. Intel Macs are not supported.
- **What to download**: Download `Little-Lull_2.2.0_arm64.dmg` (~34 MB) from the GitHub Releases page.
  (`Little-Lull_2.2.0_arm64.app.tar.gz` and `latest.json` on the same release page are only for the in-app updater.)

### How to Open for the First Time (Why macOS Blocks It)

Little Lull is a personal open-source project and is not enrolled in the paid Apple Developer Program, so it is not notarised by Apple. macOS blocks all unnotarised apps on first launch by default. This does not mean the app is unsafe — you only need to approve it once:

1. Double-click `Little-Lull_2.2.0_arm64.dmg` and drag **“歇一会.app”** into the **Applications** folder next to it. (Do not run it directly from the DMG or Downloads folder, or in-app updates will not work.)
2. Open **Applications** and double-click **“歇一会.app”**. macOS will show **“歇一会.app” Not Opened** (“Apple could not verify ‘歇一会.app’ is free of malware that may harm your Mac or compromise your privacy.”).
   - Click **Done** at the bottom. **Do not click the blue “Move to Trash” button.**
3. Open **System Settings → Privacy & Security**, scroll down to the **Security** section, and click **Open Anyway** next to the message about “歇一会.app”.
   - This button stays available for about an hour. If you do not see it, try opening the app from Applications once more.
4. macOS will display a second confirmation dialog (**Open “歇一会.app”?**). Again, do not click **Move to Trash** — click **Open Anyway**, then confirm with Touch ID or an administrator password.
5. Once the main window opens, future launches will open normally without warnings.

### Permissions

No system permissions are requested on launch. Each permission is only requested when you explicitly turn on the corresponding feature:

- **Screen & System Audio Recording** (only when you enable **Screen analysis**): Used locally to compute brightness, text density, and motion so the app can recognise your activity. No screenshots are saved, no text or window titles are read, and nothing leaves your Mac.
  - **If not granted**: Screen-content activity detection and page-brightness dimming stay off; timers, break reminders, keyboard/mouse activity estimates, Pomodoro, to-do, notes, and the desktop widget all work normally.
  - macOS may occasionally display a system confirmation asking whether to keep allowing direct screen access; click **Allow** to continue.
- **Camera** (only when you enable **Camera**): Used locally in memory to estimate blink rate, screen distance, and desk presence. Frames are discarded immediately — never saved or uploaded.
  - **If not granted**: Blink rate, distance, seat-presence detection, and per-app eye-strain stats stay off; everything else works normally.
  - If you previously denied Camera access and later re-enable it in System Settings, **quit and reopen the app** for macOS to apply the change.
- **Network**: Completely offline by default. The app only connects to GitHub when you click **Check** or turn on **Check for updates automatically** (off by default).

### Updating, Uninstalling & Data Location

- **Updating**: When installed in **Applications**, go to **Settings → General → Version and updates**, click **Check**, and click **Update and restart** when a new release is available. The update archive is signature- and version-verified before replacing the app and restarting; settings, statistics, Screen Recording / Camera permissions, and your Login Item are preserved. If opened from a DMG, Downloads, or a read-only location, the app will ask you to move it into Applications or update manually from the release page.
- **Uninstalling**:
  1. Turn off **Start when I sign in** in **Settings → General** (or remove the app under **System Settings → General → Login Items & Extensions**).
  2. Click the Little Lull menu bar icon and choose **Quit Little Lull**.
  3. Drag **“歇一会.app”** from **Applications** to the Trash.
- **Where data is stored**: Preferences, to-do items, notes, and eye-strain statistics are stored in `~/Library/Application Support/AdaptiveEyeCare` (press `Shift + Command + G` in Finder to open it). Delete that folder — and optionally the cache folder `~/Library/Caches/com.adaptiveeyecare.assistant` — if you want to remove all local data as well.

### Differences Between Mac and Windows

- **Room light**: Mac laptop cameras do not expose fixed manual exposure, so room-light readings and dark-room alerts are unavailable and shown as **Not on Mac**.
- **Secondary display**: Secondary-screen analysis and dual-screen calibration are not yet supported on Mac; analysis covers the main display only.
- **Screen dimming**: Uses a translucent black overlay instead of monitor hardware backlight/gamma. It works alongside Night Shift; screenshots and screen recordings taken while dimmed will also appear darker, and the mouse cursor keeps its original brightness.
- **Power & sleep**: On Mac, Web Audio suspends after ~20 s of silence so `coreaudiod` does not block idle sleep; when the camera sees you away with no keyboard/mouse input for 5 minutes, it pauses itself so your display can sleep normally and resumes as soon as you move the mouse or press a key.

### Known Limitations

- Tested only on a single **M2 MacBook Air running macOS 26.6.2** (Apple Silicon, built-in display only). Other Apple Silicon chips, external displays, and macOS 14/15 have not been tested on real hardware yet.
- Eye-strain scores, distance, and blink counts are estimates, **not medical measurements**.

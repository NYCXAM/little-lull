# 第五阶段实测报告：打包发布、软件内更新与 2.2.0 发版前修复

- **分支**：`mac-5-release`（基于 `origin/main` `360c219`，第六节起已合并 `1187a05`，版本 `2.2.0`）
- **测试环境**：M2 MacBook Air（`Mac14,2`，Apple Silicon，单内置屏），macOS 26.6.2（`25G83`），`spctl --status` = `assessments enabled`
- **发布签名证书**：自签名代码签名证书 `Little Lull`（`subject=CN=Little Lull, C=US`，有效期 `2026-12-26` 至 `2036-12-23`，无邮箱、无个人姓名，私钥与证书已由 Max 另行备份为 `.p12` 至本机之外）
- **备注**：第一节到第五节是第一轮的结果，第六节是第二轮；本报告中未实测项均明确标为「没测」，估算项标为「推测」。

---

## 一、10 项过关标准汇总

| # | 标准 | 结果 | 实测记录 |
|---|---|---|---|
| 1 | 新建 macOS 用户走完下载、安装、放行、教程、录屏/摄像头授权、开机自启 | **没测** | 需由 Max 新建系统用户按 [MAX-TEST-5.md](MAX-TEST-5.md) 手测。 |
| 2 | 隔离测试版更新到 `99.0.0` 连做 3 次，保留设置/统计/权限/登录项，无拦截、签名有效 | **通过** | 见第三节。3 次均成功更新并通过 `codesign --verify --deep --strict`；第 2 轮发现重启竞态并在 `bbb03ee` 修复后复测通过；采用完整就地更新方案（未触发退路条件）。 |
| 3 | 更新出错 5 种情况（断网、中断、改 1 字节、版本错、磁盘不可写） | **通过** | 前 4 项在 `歇一会 安装测试.app` 上实机测过，旧版均保持可用且提示准确；第 5 项通过 Rust `chmod 555` 真磁盘只读单测 + 前端中英文文案单测覆盖（在 `/Applications` 下改只读后界面点击：**没测**）。 |
| 4 | 新证书编译两版，`codesign -d -r-` 显示的 designated requirement 完全相同 | **通过** | `2.2.0` 与 `99.0.0` 均为 `designated => identifier "com.adaptiveeyecare.installertest" and certificate leaf = H"1b44bab96c97ea5781093d264ad1002dc1784d47"`。 |
| 5 | 运行 10 分钟后退出，`.app` 签名依然有效 | **通过** | 签名后的 `歇一会.app` 连续运行 605 秒后退出，`codesign --verify --deep --strict` 通过，无往 `.app` 内部写文件。 |
| 6 | 卸载后无进程、登录项和数据残留 | **部分实测** | 已验证删除测试版 `.app`、数据目录、缓存和 WebKit 目录后 0 残留进程与文件；因先删了 `.app`，`tccutil reset All` 返回 `-10814`，系统隐私列表与登录项条目需手动点 `−` 删除。新用户完整图形界面卸载流程：**没测**（写入 [MAX-TEST-5.md](MAX-TEST-5.md)）。 |
| 7 | 退出或强行结束主程序后 3 秒内无残留进程、屏幕亮度恢复 | **通过** | 正常退出 **224 ms**、强行 `kill -9` **267 ms** 后全进程树清零（0 残留）。调暗进程随主进程 `kill -9` 在 0.270 s 内恢复亮度已于第四阶段验证（本次未重复调暗强杀）。 |
| 8 | 关闭「自动检查新版本」，运行 5 分钟无外部网络连接 | **通过** | 实际连续运行 **10 分钟**，每 5 秒以 `lsof -n -P -i` 查全进程树共 120 次，**0 次**外部连接（仅 `127.0.0.1` 本地环回）。 |
| 9 | 全部测试通过，从干净克隆能做出 DMG 和更新包 | **通过** | Python **326/326** OK（27 跳过 Windows/HDR 项）；`npm test` **94/94** 通过（0 跳过）；`swift test` **8/8** 通过；`cargo test --lib --locked` **2/2** 通过。从干净克隆 `/tmp/eyecare_clean_clone_5` 全程构建签名并产出 DMG 与 `.app.tar.gz`，双双解包 `codesign` 通过。 |
| 10 | `git diff origin/main` 不改变 Windows 安装、更新、界面和许可清单 | **通过** | `tools/installer/build.py`、`tools/installer/check.mjs`、`site/`、`README*.md`、`tauri.conf.json`、`Cargo.lock` 均 0 行改动；`notices.py --platform windows` 输出与改前基线 `3,502,367` 字节**逐字节完全一致**。 |

---

## 二、界面检查与打包结果

### 2.1 「房间」标注与 `main` 新功能核对
- **「房间」显示「Mac 不支持 / Not on Mac」**（提交 `b135702`）：
  - 主页摄像头读数条、设置里「现在的读数」（含摄像头开启与关闭态）、桌面摆件摄像头卡片均保留该格，在 Mac 上以柔和字号/低对比度样式显示 `Mac 不支持` / `Not on Mac`，不换行挤乱、不被裁切。
  - 设置和引导教程的摄像头动画保留「房间亮不亮」按钮，在 Mac 上文案与 `aria-label` 均标注 `Mac 不支持` / `Not on Mac`。
  - Windows 与产品页保持不变，`tauri-app/test/pages.test.mjs` 与 `words.test.mjs` 均已覆盖双平台。
- **刚进 `main` 的新功能实机核对**（在正式签名 `2.2.0` 包里分别切换中文和英文截屏检查）：
  - 主页用眼强度指针、倒计时下方来源条、「这轮按时休息 / 提前 / 推后」说明显示正常，中英文无裁切、无 `Windows` 字样。
  - 桌面摆件在 `42%`、`70%`、`100%`、`116%` 四个尺寸下均无溢出或裁切（`42%` 最窄档自动收起副文并保持三格强度条完整；英文半宽下副标题 `Extra strain` 按原有 `text-overflow: ellipsis` 正常省略，与 Windows 一致）。
  - 调整后的眨眼与距离权重由 `tests/test_camera.py`（41 项）验证通过。

### 2.2 签名证书更换与本机权限迁移实测
- 新建证书 `Little Lull` 后核验：
  - `subject=CN=Little Lull, C=US`，`notBefore=Dec 26 23:27:54 2026 GMT`，`notAfter=Dec 23 23:27:54 2036 GMT`，无 `subjectAltName` / 邮箱 / 个人姓名。
  - `tools/mac/build-app.sh` 已加入检查：证书 subject 或 SAN 只要包含 `@` 立即中止构建。
- **换证书后本机重授权实测**：
  - Max 本机原先在「系统设置 → 隐私与安全性 → 录屏与系统音频录制」中对旧 `EyeCare Dev` 签名的 `歇一会.app` 授过权。安装用 `Little Lull` 签名的新版 `2.2.0` 后，列表里仍显示 `歇一会.app` 为开启状态，但系统因签名证书变化拒绝了新版访问（软件无法检测屏幕）。
  - **结论**：换证书后**必须**在「录屏与系统音频录制」里选中旧的 `歇一会.app`，点左下角 `−` 删除旧条目，再回到软件重新点击「开启屏幕分析」并重新打开开关（只需做这一次；以后继续用 `Little Lull` 签名更新时权限会自动沿用，见第三节 3 次更新实测）。该步骤已写入 [MAX-TEST-5.md](MAX-TEST-5.md)。

### 2.3 路径脱敏、图标、许可清单与最终产物
- **路径脱敏**：Rust 通过 `--remap-path-prefix` + 去除调试符号，Swift 通过 `-debug-prefix-map` / `-file-prefix-map` 编译并 strip。`build-app.sh` 集成与 `build.py` 同等的 `no_folders` 全包扫描，最终 `.app` 扫描结果 **0 处** `/Users/` 或本机用户名泄漏（改前主程序有 384 处、`EyeCareHelper` 有 15 处）。
- **图标**：新增 `512x512.png`（512×512）、`512x512@2x.png`（1024×1024）与 `icon.icns`（151 KB），在访达和程序坞中清晰不发虚。
- **许可清单**：`.app/Contents/Resources/` 与 DMG 根目录均包含 `LICENSE`、`LICENSE-EXCEPTION.md`、`THIRD-PARTY-NOTICES.txt`。`tools/installer/notices.py` 扩展支持 `--platform macos`（共列出 244 个组件，含独立 Python 3.13、`python-build-standalone`、OpenSSL 3.5.10、`libffi`、`libmpdec / mpdecimal`、`BLAKE2 / libb2`，不列 WebView2 与 NSIS），同时 `--platform windows` 生成结果与改前完全一致（3,502,367 字节，0 字节差异）。
- **最终产物**（第六节的改动之后重新编译，保留于未追踪的 `tools/mac/out/`）：

| 文件 | 大小 | SHA-256 | 解包/挂载 `codesign --verify --deep --strict` |
|---|---|---|---|
| `Little-Lull_2.2.0_arm64.dmg` | `35,625,021` 字节（`35.63 MB` / `33.97 MiB`） | `38f3b3ce62a7ba9f8aab2644e5c390f6b014d9cb0fdc4ab0607b4f91d970e22b` | 通过（含 `歇一会.app`、`Applications` 快捷方式、`第一次打开 - First Open.txt` 及 3 份许可文件） |
| `Little-Lull_2.2.0_arm64.app.tar.gz` | `28,358,537` 字节（`28.36 MB` / `27.04 MiB`） | `4d8bfc8860467e5876ee229db9c4d2512d71a464a8139efd20fae107795220b4` | 通过（最外层直接为 `歇一会.app/`，保留符号链接与执行权限，无 `./` 或 `._` 文件） |

---

## 三、软件内更新实测与方案结论

### 3.1 最终选用的方案及理由
- **选用方案：完整的 macOS 软件内就地更新（`update_info` / `check_update` / `install_update`）**，未采用「仅检查更新并打开下载页」退路。
- **理由**：在 Gatekeeper 开启（`assessments enabled`）的 macOS 26.6.2 上，使用无团队编号的自签名证书 `Little Lull` 连续执行 3 次真实跨版本更新（`2.2.0` → `99.0.0`），三条退路触发条件**均未出现**：
  1. 未弹出 macOS「App 管理」权限拦截提示；
  2. 更新后录屏权限、摄像头权限与开机自启登录项全部保留，无需重新授权；
  3. 更新后重启未触发 Gatekeeper 拦截。
- **可更新位置判断**：仅当软件位于 `/Applications` 且当前用户可写时显示「更新并重启」；位于 DMG（`/Volumes/...`）、`Downloads`、`AppTranslocation` 临时隔离目录时提示先拖入「应用程序」；位于 `/Applications` 但当前账号不可写时提示权限不足并给出发布页下载入口。

### 3.2 3 次隔离更新实测记录（`com.adaptiveeyecare.installertest`）
使用独立应用名 `歇一会 安装测试.app`、独立 bundle ID、独立临时数据目录、临时生成的更新测试密钥、本机 `127.0.0.1:9338` 测试服务（由 `tools/mac/add_to_release.py` 签名并生成 `latest.json`）：

1. **第 1 轮（`2.2.0` → `99.0.0`）**：
   - 更新前写入自定义间隔 `fixed_s=1380`，打开屏幕分析、摄像头并授予权限。
   - 点击「更新并重启」后，自动停止摆件、菜单栏图标、Python 后台与 `EyeCareHelper`，校验签名并替换 `.app`，自动以 `--updated` 重启并弹出主窗口，仅 1 个实例运行，`codesign` 通过；设置与统计保留，摄像头无任何弹窗直接恢复；因刚首次授予录屏权限，macOS 弹了一次 ScreenCaptureKit 确认框（`“歇一会 安装测试” is requesting to bypass the system private window picker...`），点 `Allow` 后屏幕分析恢复，并在第 1 轮后开启开机自启。
2. **第 2 轮（`2.2.0` → `99.0.0`，发现并修复重启竞态）**：
   - 修复前：替换 `.app` 与权限/登录项/设置保留全部正常，但旧进程退出时直接调 `open` 撞上 LaunchServices 注销竞态，未自动拉起新版。
   - 提交 `bbb03ee` 修复：改由独立进程组（`process_group(0)`）的守护子脚本等待旧 PID 退出后再缓冲 `0.6 s`，使用 `open -n "$app" --args --updated` 启动并在 `1.5 s` 未就绪时重试一次。
   - 修复后复测第 2 轮：自动拉起 `99.0.0`（带 `--updated`，主窗口打开，单实例运行），`codesign` 通过，录屏、摄像头、登录项、设置与统计全部保留，**0 个系统弹窗**。
3. **第 3 轮（错误序列结束后 `2.2.0` → `99.0.0`）**：
   - 下载、验签、替换、重启全部成功，`codesign --verify --deep --strict` 通过，0 弹窗。

### 3.3 更新出错场景实测
在 `歇一会 安装测试.app`（`2.2.0`）上依次连接本地故障注入服务验证：

| 场景 | 实测界面提示 | 旧版是否完好可用 |
|---|---|---|
| 断网 / 连接关闭 | `没查到，可能连不上 GitHub。等会儿再试，或去下载页看看` | 是 |
| 下载到 3 MB 中途断开 | `下载没有完成，再试一次，或去下载页手动下载` | 是 |
| 压缩包被篡改 1 字节 | `下载的文件没有通过验证，没有安装。请去下载页看看` | 是 |
| 清单版本（`98.0.0`）与包签名版本（`2.2.0`）不一致 | `下载的文件没有通过验证，没有安装。请去下载页看看` | 是 |
| 磁盘上 `.app` 不可写（`chmod 555`） | 由 Rust `detects_readonly_bundle_on_disk` 返回 `reason="readonly"`，前端映射为 `有新版本 {v}。当前账号无法改写「应用程序」里的软件，请去下载页手动下载安装`（实机在 `/Applications` 下改只读点击：**没测**） | 是（校验在下载/替换前拦下） |

### 3.4 `tools/mac/add_to_release.py` 验证
- 仅依赖 Python 标准库与仓库内置 `tauri` CLI，通过 `LITTLE_LULL_KEY` 读取私钥，无需把 PC 私钥复制到 Mac。
- `tests/test_mac_packaging.py` 使用临时密钥验证：正常签名并合并 `darwin-aarch64`、完整保留 `windows-x86_64`、重复运行幂等、版本不一致/文件缺失/缺少 `windows-x86_64` 时均明确报错退出。

---

## 四、未公证首次打开实测（Gatekeeper 开启）

- 实测前 Max 在「系统设置 → 隐私与安全性」启用了 **「App Store 与已知开发者」**，`spctl --status` 确认为 `assessments enabled`。
- 本机起本地静态服务，由 Max 用 **Safari** 真实下载 `Little-Lull_2.2.0_arm64.dmg`（实测带 `com.apple.quarantine: 0183;6b309749;Safari;...` 隔离标记），拖入 `/Applications/歇一会.app` 后双击，实测弹窗原文与按钮如下：
  1. **首次拦截框**：标题 `“歇一会.app” Not Opened`，正文 `Apple could not verify “歇一会.app” is free of malware that may harm your Mac or compromise your privacy.`，按钮为蓝色主按钮 **`Move to Trash`** 和下方 **`Done`**（未出现“已损坏”）。
  2. **系统设置放行**：进入 **系统设置 → 隐私与安全性 → 安全性**，点击 **`Open Anyway`**。
  3. **二次确认框**：标题 `Open “歇一会.app”?`，正文 `Apple is not able to verify that it is free from malware that could harm your Mac or compromise your privacy. Don’t open this unless you are certain it is from a trustworthy source.`，按钮为蓝色主按钮 **`Move to Trash`**、中间 **`Open Anyway`**、底部 **`Done`**。
  4. **管理员验证框**：标题 `Privacy & Security`，正文 `You are attempting to open an app that may cause harm to your Mac or compromise your privacy / An administrator’s Touch ID or enter an administrator’s password to allow this.`，按钮 **`Use Password…`** / **`Cancel`**。
  5. 验证后主窗口正常打开，后续启动不再拦截。
- **特别提示**：由于 macOS 26.6.2 在两个确认框里都把 **`Move to Trash`** 设成高亮蓝色默认按钮，[FIRST-OPEN.txt](FIRST-OPEN.txt) 和 [RELEASE-TEXT.md](RELEASE-TEXT.md) 均着重提醒用户不要误点。所有用户文档均不含 `xattr`、关闭 Gatekeeper 或任何终端命令。

---

## 五、2.2.0 发版前 6 项修复实测结果

### 5.1 主页及摆件按钮点击丢失（提交 `30d7308`）
- **改动**：在 `tauri-app/src/format.js` 新增 `setText(el, value)`（内容未变不写 `textContent`），应用到 `main.js`（`#btn-pause`、`#btn-toggle-capture` 合并为单次写入、`#btn-toggle-charts`、`#scene-pin`、`#btn-pom-toggle`、`#btn-sound-toggle` 及状态提示）、`modules.js` 摆件番茄钟按钮、`update.js` 更新按钮及其他周期性刷新元素。
- **单测**：`format.test.mjs` 与 `pages.test.mjs` 验证状态不变连续刷新两次文字节点保持同一 DOM 节点，状态和语言切换时正确更新。
- **WKWebView 实测**（真 macOS WKWebView + 真实 `eyecare.bridge` 1 秒刷新，随机按下时刻，每次按住 120 ms）：
  - `#btn-pause`：**80 / 80** 触发 `mousedown`、**80 / 80** 触发 `click`、**80 / 80** 收到 `toggle_pause`（**丢 0 次**）。
  - `#btn-pom-toggle`：**80 / 80** 触发 `mousedown`、**80 / 80** 触发 `click`、**80 / 80** 收到 `desk_pom_toggle`（**丢 0 次**）。

### 5.2 从别的应用点击摆件第一下可能无效（提交 `0e1e6e7`）
- **实测确认**：在真实 AppKit + WKWebView 模拟无边框可激活窗口（对应 Tauri `widget`）上，`acceptsFirstMouse = false` 会吞掉首次点击（`keyBefore=false -> keyAfter=true`，`down: 0, click: 0`）；设为 `true` 后首次点击即触发（`down: 1, click: 1`）。
- **改动与验证**：在 `tauri.macos.conf.json` 中仅为 `widget` 与 `cue` 开启 `"acceptFirstMouse": true`（主窗口 `main` 不改）。Max 在重新编译签名的软件上实测确认：别的应用在前台时点摆件第一下即响应，拖动与透明区域点穿均正常。

### 5.3 提醒卡片点过一次后不再自动收起（提交 `84f862c`）
- **改动**：移除 `hoverPaused`，拆分 `cue-timer.js`（新卡正常计时；悬停移动重置 30 秒；移开后计 7 秒；`dismissCue` 用 `try/finally` 确保 `fade` 报错仍调用 `show_cue(false)`；「现在眼睛累吗」`checkin` 卡不因鼠标移动产生倒计时）。
- **Mac 非激活窗口悬停实测**：验证非 key `CuePanel` 下 WKWebView 平时收不到 `mousemove`（`move: 0`），因此由 Rust 端在提醒卡片显示期间轮询 `NSEvent::mouseLocation()` 向页面发送 `cue-hover` 事件。
- **WKWebView 实测结果**：
  - 点「稍后」隐藏（无 `mouseleave`）后，下一张无人碰的卡片自动收起耗时（3 次）：**14.03 s、14.03 s、14.03 s**；
  - 点「换一个」后，新卡片自动收起耗时（3 次）：**14.02 s、14.02 s、14.02 s**；
  - 点「开始休息」隐藏后，下一张卡片自动收起耗时（3 次）：**14.04 s、14.04 s、14.06 s**；
  - 鼠标在卡片上移动（`cue-hover: true`）保持展开超过 17.5 s，移开后 **7.03 s** 自动收起；
  - `checkin` 卡片悬停并移开后仍保持不自动收起。
- **单测**：`tauri-app/test/cue.test.mjs` 4/4 通过。

### 5.4 放音后长期占用 `coreaudiod` 阻止系统睡眠（提交 `b234e7e`、`327302c`）
- **改动**：在 `tauri-app/src/audio.js` 中，仅在 Mac 上于最后一段音符结束并安静约 20 秒后调用 `ctx.suspend()`，下次发声前自动 `resume()`（主页、摆件、卡片共用；Windows 路径不变）。
- **静音实测**（`volume=0`，`orbit` 1.94 秒旋律，对比开启/关闭 Mac 逻辑）：
  - 对照（未启用 Mac 挂起）：5–60 秒 `AudioContext` 保持 `running`，`t=50 s` 时 `pmset -g assertions` 仍见 `coreaudiod` 持有 `PreventUserIdleSystemSleep`。
  - 修复后（`platform="macos"`）：完整播放 1.94 秒旋律不中途截断，约 `25.9 s`（音频时钟 `21.91 s` = 旋律 + 20 s 静音）进入 `suspended`；**`t=50 s` 时 `pmset -g assertions` 中该进程对应的 `coreaudiod` 断言完全消失**；`t=55 s` 二次触发正常 `resume()` 回到 `running`。
- **单测**：`tauri-app/test/audio.test.mjs` 4/4 通过（保留原有 2 项 `dialStep` 测试）。

### 5.5 摄像头开启且离开后屏幕无法自动熄灭（提交 `b093c02`）
- **改动**：在 `eyecare/bridge.py` 中，Mac 上当摄像头持续判定无人且键鼠无输入满 **5 分钟**后，以独立原因 `hold="idle"` 暂停摄像头并关闭 `eye` 窗口，界面显示非报错说明（`离开较久，摄像头已暂时关闭，操作时自动恢复`），期间保持 `away` 状态不变，不误判“回来了”也不多弹/漏弹“回到电脑”；键鼠一动自动重新打开。
- **验证**：
  - `tests/test_camera.py`（`test_mac_closes_camera_after_five_minutes_away_without_losing_absence`）与 `words.test.mjs` 全部通过；
  - 实机 `pmset -g assertions` 确认摄像头 `eye` 窗口开启时持有 `PreventUserIdleDisplaySleep`（`"com.apple.WebCore: Document doing camera, screen or window capture"`），关闭 `eye` 窗口后该断言立即归零；
  - 排除外部阻眠进程后连续无人静置 5 分钟以上并等待真机屏幕自然黑屏：**没测**（写入 [MAX-TEST-5.md](MAX-TEST-5.md) 供手测）。

### 5.6 降低摄像头耗电（提交 `7f54975`）
在 M2 MacBook Air 上使用真摄像头，每组在相同条件下连续采样 5 分钟（基线关闭 90 秒），通过 `AppleSmartBattery` 的 `SystemLoad` 记录整机功耗与各进程 CPU：

| 方案 | 采样时长 / 样本数 | 整机 `SystemLoad` 中位数 | 整机均值（p10 / p90） | 相对关闭增量（中位数） | WebKit CPU 中位数 | 实际帧率 / 单帧耗时 |
|---|---:|---:|---:|---:|---:|---:|
| 关闭摄像头（基线） | 90 s / 43 | **3.167 W** | 3.535 W（2.997 / 4.828） | — | 0.0% | — |
| 改前 GPU @ 15 fps | 300 s / 143 | **4.926 W** | 5.258 W（4.557 / 5.180） | +1.759 W | 34.2% | 15.0 fps / 19.6 ms |
| CPU 代理 @ 15 fps | 300 s / 143 | **5.434 W** | 5.386 W（5.303 / 5.862） | +2.267 W | 34.9% | 15.0 fps / 17.9 ms |
| GPU 降频 @ 5 fps | 300 s / 143 | **4.565 W** | 4.614 W（4.178 / 4.846） | +1.398 W | 20.2% | 5.0 fps / 11.4 ms |

- **结论与采用方案**：
  1. GPU 代理中位数功耗比 CPU 低约 **0.51 W**，因此保留 GPU 代理，不改为 CPU。
  2. 降频到 5 fps 后整机功耗中位数下降 **0.361 W**（均值下降 **0.644 W**），WebKit CPU 中位数由 **34.2%** 降至 **20.2%**（下降 **41%**）。因此仅在 Mac 上启用自适应降频（`eye-core.js` `adaptivePace`）：连续超过 1.5 秒无人脸或转头不计眨眼时自动降到约 5 fps，正脸一回到画面立即恢复 15 fps；不改任何识别门槛，Windows 行为完全不变。已补充单测（`camera-worker.test.mjs` 5/5 通过）。

---

## 六、合并 `main`、主窗口发热和左右分屏（第二轮，2026-12-27）

### 6.1 合并 `main`（`1187a05`）
- 番茄钟自动轮换、切换窗口时亮度不乱跳等都进来了；`eyecare/platforms/windows`、`native/capture.cpp` 和 `eyecare/core` 与 `main` 完全一致。
- `setText` 只留一个，只翻译一次；提醒卡片保留自己的计时器，番茄钟卡片由后台收回。
- Mac 仍然只用暗色层，所有屏幕一起变暗；加了测试，确认界面不会建议改成“屏幕调光”。

### 6.2 主窗口和桌面摆件的耗电
原因：主页一直有 117 个循环动画。把播放速度设成 0 仍算“在播放”，WebKit 每秒照样重画整个窗口 60 次。

做法（只改 Mac）：
1. 每一步之间真正暂停动画，由定时器推着走；画出来的风景每秒最多 30 步，桌面摆件每秒 15 步（鼠标在上面时 30 步）。
2. 主窗口不是当前窗口满 10 秒，或者 60 秒没人碰，风景停住；点它或鼠标在它露出来的部分上移动，立刻从原处继续。全屏看风景和休息时，不因为没人碰而停。
3. 桌面摆件在 60 秒没有键鼠操作后停住，休息时不停。倒计时和数字一直照常更新。
4. 主页的文字只在变了的时候才重写；用眼强度指针不再每秒引起一次重新排版。

M2 MacBook Air，正式页面装在单独的窗口里，主题 4，主窗口 1240×761，摆件 300×420，每项 6 到 9 秒，占一个核心的百分比：

| 场景 | 画面进程 CPU 改前 → 改后 | GPU 改前 → 改后 |
|---|---:|---:|
| 主窗口在前面 | 53% → 32% | 50% → 27% |
| 主窗口露在别的窗口后面 | 53% → 3% | 50% → 1% |
| 桌面摆件 | 32% → 12% | 11% → 2% |
| 桌面摆件，动画停住时 | 32% → 2% | 11% → 0% |

恢复时从停住的位置继续，没有跳动（自动测试 `on a Mac the landscape is paused between its steps…`）。

### 6.3 左右分屏一亮一暗
- `EyeCareHelper --capture` 在 46 个数后面多输出三个，含义和 `native/features.h` 一样：窗口以外的亮度、窗口占屏幕的比例、整块屏的亮度。前 46 个数的算法没有改，14 组对照图全部在允许误差内。
- “不检测”的应用有普通窗口露在屏幕上时，和以前一样完全不读数；它的菜单栏图标或弹出菜单不能确定已经从画面里去掉时，三个数输出 -1、1、-1。自己的调暗层不算进去。
- 每次分析从 6.7 毫秒变成 7.0 毫秒，每秒最多一次，CPU 增加约 0.03 个百分点。
- 左边全白、右边深色，来回切换 20 次，用助手程序对测试图的读数推算：改前调暗目标在 0 和 0.167 之间来回跳，改后不变。

### 6.4 测试和产物
- Python 373 项通过（跳过 33 项），网页 100 项通过，Swift 9 项通过，Rust 2 项通过。
- 产物已重新编译并用 `Little Lull` 证书签名：App、DMG 和更新包都在 `tools/mac/out`。
- 番茄钟用打包好的后台程序实跑一轮（专注 5 分钟、休息 1 分钟，没开窗口，没人碰 Mac）：301 秒时弹出休息卡片，316 秒时开始算休息，361 秒时休息结束并等人回来。

**没测的：**
- 装好的 App 在真实桌面上的整机功耗（改前改后各 5 分钟）、鼠标移到后面的主窗口上时恢复动画。
- 真实屏幕上的左右分屏、“不检测”应用占着另一半的情况。
- 锁屏时番茄钟停住，以及休息结束后回来操作自动开始下一轮。
- 第五节里原来写“没测”的项目。

---

## 七、发布时产品页（`site/`）待修改清单

本次未修改 `site/`，正式发布 2.2.0 Mac 版时需调整以下位置：

1. **`site/words.js`（中文）**：
   - 第 4 行 `about`：`Windows 桌面护眼助手…` → 补充支持 macOS（Apple 芯片）
   - 第 8 行 `lead`：`放在 Windows 桌面上的护眼助手…` → 改为桌面护眼助手或同时写明 Windows 与 Mac
   - 第 10 行 `goGet`：`下载 Windows 版` → 改为 `下载安装包` / `下载 Windows / Mac 版`（或拆分为双按钮）
   - 第 122 行 `screenWith`：当前仅写 Windows Direct3D 11，可补充 Mac 版使用 ScreenCaptureKit
   - 第 143 行 `foot`：`在 Windows 11 上开发和测试…` → 补充 macOS（Apple 芯片）测试说明
2. **`site/words.js`（English）**：
   - 第 146 行 `about`：`An eye-care companion for the Windows desktop…`
   - 第 150 行 `lead`：`An eye-care companion for your Windows desktop…`
   - 第 152 行 `goGet`：`Download for Windows`
   - 第 264 行 `screenWith`：当前仅写 Direct3D 11 on Windows，可补充 ScreenCaptureKit on macOS
   - 第 285 行 `foot`：`Built and tested on Windows 11…`
   - （注：第 278 行 `"Windows, tray and updates"` 指应用窗口而非操作系统，可保留或按需改为 `"App windows, tray and updates"`。）
3. **`site/template.js`**：
   - 第 64 行 `<a class="main" href="${REPO}/releases/latest">${w.goGet}</a>`：链接本身已指向 GitHub Latest Release 页，如只改文案更新 `words.js` 即可；若希望在首页提供 Windows / Mac 两个直链或平台说明，需同步调整此行。

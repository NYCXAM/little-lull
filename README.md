<div align="center">

# Little Lull

**English** · [简体中文](README.zh-CN.md)

**Break reminders that adapt to what you’re doing.**

[Try the demo](https://little-lull.maxcai.dev/en/?ref=github) · [Download for Windows or Mac](https://github.com/NYCXAM/little-lull/releases/latest)

[![The reminder waits until a meeting ends. In a game, the card appears after 10 seconds of inactivity. Selecting Start a break starts the countdown.](docs/images/demo-en.gif)](https://little-lull.maxcai.dev/en/?ref=github)

<sub>Click the animation to try the app with sample data. No installation needed.</sub>

</div>

Little Lull is a free, open-source break reminder for Mac and Windows that adapts to what you’re doing. Breaks come sooner when your eyes are working hard and later when they are not. When one is due, it looks for a good moment: it waits until your meeting is over, and tries to catch a pause in your work, video or game. Then a small card appears in the corner. On a Mac it lives in the menu bar.

**Screen analysis and camera access are off by default.** If you enable them, images are processed on your device and never saved or uploaded. The app’s estimate of eye strain is [not a medical measurement](#disclaimer).

[Features](#features) · [Screenshots](#screenshots) · [Install](#install) · [First setup](#first-setup) · [Camera](#the-camera-is-optional) · [How it works](#how-it-works) · [Privacy](#privacy) · [Known limits](#known-limits) · [Build from source](#build-from-source)

## Features

**Adapts to what you're doing**
- The time between breaks follows your eyes. Small text, a bright screen and busy input make it shorter, light use makes it longer. Set it to 30 minutes and a round lasts about 20 to 35.
- No reminders in meetings: while another app uses the microphone or camera, the card waits until it is done. Discord voice often runs for hours, so it does not count as one.
- During a game it waits until your hands have been still for 10 seconds, for 3 minutes at most.
- If you pause a video shortly before a break is due, Little Lull may remind you a little early. If you keep watching, it still reminds you when the break is due.
- While you type it waits for you to stop, for 3 minutes at most.
- The card appears in a corner. It never takes the keyboard, and it leaves by itself if you ignore it. It comes back after 2 minutes, then after longer and longer waits.
- If you lock the screen for 5 minutes or more, that counts as a break. After a shorter absence it asks.
- For each app you can turn off reminders, screen analysis, dimming or the camera.

[![After 10 idle seconds in a game, a reminder appears in the corner. Timer sped up.](docs/images/en/game.webp)](docs/images/en/card.webp)

**Optional screen analysis**
- With screen analysis on, it recognises coding, chatting, spreadsheets, long reads, videos and games. Correct it once and it remembers.
- It can slowly dim a screen that is too bright for the evening, never beyond the limit you set. On Windows, the optional camera can also estimate room brightness for daytime dimming.

![The screen dims gradually on a white webpage and brightens again in the dark editor.](docs/images/en/dimming.webp)

**Themes and desktop companions**
- Twelve themes, each with its own landscape, animal, sounds and desktop widget. The light follows sunrise and sunset where you are.
- During a break you can close your eyes and listen: rain on the window, waves, a stream, each theme has its own, and you can also let it play all the time, or turn it off without losing the other sounds. A sound tells you when the break is over. Some of it is made by code while it plays, the rest was made with OpenAI Sound.
- The desktop widget shows the time left. Hang other cards below it: focus timer, to-do list, notes, live readings, today's totals.
- Five layouts for the home page, from a full-window landscape to all the numbers at once.

[![The landscape, animal and desktop widget change together as you switch themes.](docs/images/en/companions.webp)](docs/images/en/widget.webp)

**Tools and statistics**
- A focus timer that switches between focus and breaks by itself (25 and 5 minutes to start with, both can be changed), a to-do list and quick notes.
- Screen time by the hour, a timeline of the day, and which kind of reminder you tend to accept.
- A picture of your week with the landscape of your theme, to save or copy and share yourself. It is drawn on your computer and not uploaded.
- English and Chinese. Switching takes effect at once.

[![The focus timer and to-do list sit side by side on the home page.](docs/images/en/focus.webp)](docs/images/en/main.webp)

## Screenshots

![The home screen, immersive layout and statistics page with sample data.](docs/images/en/tour.webp)

Full-size screenshots with sample data · [Home](docs/images/en/main.webp) · [Immersive layout](docs/images/en/immerse.webp) · [Statistics](docs/images/en/stats.webp) · [Widget](docs/images/en/widget.webp)

## Install

Everything is on the page of the [latest release](https://github.com/NYCXAM/little-lull/releases/latest). Please do not use files from anywhere else.

| Your computer | What it needs | Which file |
| --- | --- | --- |
| Windows | Windows 11, 64-bit. Windows 10 has not been tested | The installer ending in `-setup.exe`, or `-portable.zip`, which needs no installing |
| Mac | Apple silicon (M1 or newer) and macOS 14 or newer. Intel Macs are not supported | The file ending in `.dmg` |

### Windows

1. Download the file ending in `-setup.exe` from the [latest release](https://github.com/NYCXAM/little-lull/releases/latest). It is about 28 MB.
2. Run it. The installer is **not code-signed**, so Windows will probably say "Windows protected your PC". Click **More info**, check the file name, then click **Run anyway**.
3. Follow the installer. It installs for your user account only, needs no administrator rights, and needs no Python or other tools.

If Windows does not offer **Run anyway**:
- **Smart App Control** is probably on. It blocks unsigned apps and has [no exception for a single app](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions). Turning it off lowers the protection of the whole computer, so I do not recommend doing that just for this app.
- On a work or school computer, the administrator may have blocked unsigned apps.

To check your copy, compare its SHA-256 with the one on the release page:

```powershell
Get-FileHash .\*-setup.exe
```

**If you would rather not install anything,** download the file ending in `-portable.zip`, extract all of it, then open `adaptive-eye-care.exe` in the `Little-Lull` folder. It is not code-signed either, so Windows may warn you too. Settings and statistics are in `%LOCALAPPDATA%\AdaptiveEyeCare`, shared with the installed version, not in the extracted folder.

The interface runs on Microsoft Edge WebView2, which is part of Windows 11. If it is missing, the installer downloads it from Microsoft; the zip version only tells you where to get it.

### Mac

The app is called 歇一会 in Finder.

1. Open the DMG, drag 歇一会 into Applications next to it, and open it from there. Run straight from the DMG, it cannot update itself.
2. The app is not in Apple's paid developer programme and **not notarised by Apple**, so macOS stops it the first time. Click **Done**, not the blue **Move to Trash**.
3. Open **System Settings → Privacy & Security**, scroll down to Security and click **Open Anyway**. The button stays for about an hour. If it is not there, open the app once more.
4. Click **Open Anyway** again in the window that follows, and confirm with Touch ID or an administrator password. From then on it opens normally.

To check your copy, compare its SHA-256 with the one on the release page:

```bash
shasum -a 256 ~/Downloads/Little-Lull_*_arm64.dmg
```

It asks for no permission when it starts, only when something needs it:
- **Screen recording,** when you turn on screen analysis. Without it the app cannot tell what you are doing or dim the screen by itself; everything else works. macOS may ask again from time to time.
- **Camera,** when you turn on the camera. If you refuse at first and allow it later in System Settings, quit the app and open it again.

**Different from Windows**
- The camera cannot judge how bright the room is, so the screen is dimmed in the evening only.
- Screen analysis covers the main screen only and does not follow you to a second one.
- The screen can only be dimmed by software, and screenshots and recordings get darker with it.
- When the camera has seen nobody and nothing was touched for 5 minutes, it turns off so that the screen can go to sleep. It comes back as soon as you do something.

### Updating and uninstalling

**Updating:** go to **Settings → General → Version and updates** and click **Check**, then **Update and restart** if there is a new version. "Look for new versions by itself" does the asking for you; it is off by default. A download is installed only if its signature is right, and your settings and statistics stay. Version 2.0.0 cannot do this yet: download the newer installer once and run it. The zip version only tells you that there is a new version: download the new zip, quit the app from the tray, and replace the old folder with the new one.

**Uninstalling on Windows:** use Windows Settings → Apps. Your settings and statistics are kept unless you tick the box that deletes the app's data. For the zip version, turn off starting with Windows in the settings, quit the app from the tray and delete the folder; settings and statistics are deleted separately, in the place named above.

**Uninstalling on a Mac:** turn off starting at sign-in in the settings, quit the app from the menu bar and drag 歇一会 from Applications to the Trash. Your settings and statistics are in `~/Library/Application Support/AdaptiveEyeCare`; delete that folder too if you no longer want them.

## First setup

A tour of about a minute opens the first time. Every choice takes effect at once, and you can leave it at any point.

1. **Language and theme.**
2. **How often to rest.** Choose 20 to 60 minutes between breaks, and how long a break may be.
3. **Screen analysis.** Off until you turn it on. Without it, the app uses only time, keyboard and mouse activity.
4. **Camera.** Off until you turn it on. See [below](#the-camera-is-optional).
5. **Focus timer, to-do list, desktop widget, sounds.** You can also choose to start Little Lull when you sign in.

After that:
- Closing the window keeps the app in the tray. Left-click the icon to open it, right-click to show the widget or quit. On a Mac it stays in the menu bar, and a click on the icon shows all of these.
- Rested already? Click **Just rested**. After 60 seconds or more the time starts over, and 30 seconds take about 80% off. That is to make a quick break worth taking, not a medical rule.
- It got wrong what you are doing? Pick the right one under **Wrong?**.
- Reminders are unwelcome in one app? Go to **Settings → Apps**.
- The tour can be opened again from **Settings → Take the tour**.

Click the animal in any theme to see it react. Here’s the space cat settling down for a nap.

![The space cat reacts to a click, yawns and falls asleep.](docs/images/en/pet.webp)

## The camera is optional

Everything else works without it. With the camera on, the reminders have more to go by:

| | Without the camera | With the camera |
| --- | --- | --- |
| When to suggest a break | Time, keyboard and mouse, and the screen if you allow it | Also blinks, distance and room light, which make up 40% at most |
| Leaving your seat | Counts only after a while without input | The timer pauses after about 20 seconds, and it asks when you come back |
| Reading without touching anything | May be taken for being away | It sees you and keeps timing |
| A second screen | Only the screen you are working on is analysed | It follows the screen you are looking at, if screen analysis is on |
| Automatic dimming | Only in the evening, by how bright the picture and the monitor are | By how far the screen outshines the room, by day too when the room is dark |
| Too close, text too small, room too dark | Cannot tell | Can tell you |

[![Illustration of viewing distance and blinking. Click to view the camera settings.](docs/images/en/camera-demo.webp)](docs/images/en/camera.webp)

The Mac version does not have room light and the second screen yet.

Calibrate it once after turning it on, which takes about a minute. Distance, room light and the second screen are unreliable before that. Each camera keeps its own calibration.

## How it works

Neither screen analysis nor the camera uses a large language model or any online service. Pictures become numbers on your own computer, and everything after that works with the numbers only.

**Screen analysis: how it can tell that you are coding**

![A grid of 96 samples measures brightness, text density and contrast.](docs/images/en/sampling.webp)

1. About once a second it takes the window you are using. The graphics card reads 96 small patches spread evenly over it and works out brightness, contrast, how dense the text is, the height of a line and how much has changed. If the window does not fill the screen, the whole screen is read once more, only for the average brightness of the rest, which counts for dimming. This is a C++ program written for the app, on top of DXGI and Direct3D 11, which are part of Windows. It uses no ready-made recognition library. On a Mac a Swift program does the same sums and gets the picture from ScreenCaptureKit, which is part of macOS.
2. A very small neural network takes 38 numbers and says which of nine kinds the page looks like: code, a document, a chat, a spreadsheet and so on. It was trained for this app and has fewer than 700 parameters. The [weights](eyecare/core/scene_weights.json) and the [training scripts](tools/scenes) are in this repository.
3. From the picture alone it is right about two times in three on websites it has never seen. So the app you are in, the rhythm of your typing and scrolling, and your earlier corrections count as well.

**Camera: how it measures distance and blinks**

![As you lean closer, the iris appears wider in the camera image.](docs/images/en/distance.webp)

1. The Face Landmarker model of [MediaPipe](https://github.com/google-ai-edge/mediapipe) looks at about 15 pictures a second. It marks 478 points on the face and tells how far the lids are closed and which way the head is turned.
2. **Distance:** an iris is about 11.7 mm wide in nearly everyone. The wider it is in the picture, the closer you sit. The calibration measures this once, because every camera has a different lens.
3. **Blinks:** lids that drop below their usual level and open again quickly count as one. When there are too few pictures to count reliably, it does not count.
4. **Somebody there:** when no face is in view, or a face has not blinked for a long time, a second model, EfficientDet-Lite0, looks for a person in the seat.
5. **Room light:** about once a minute, if the camera allows it, the exposure is held fixed to see how bright the picture is.

These numbers, your screen time and your keyboard and mouse activity together decide how long a round lasts. That part is plain rules in the code, mostly in [`engine.py`](eyecare/core/engine.py), [`vision.py`](eyecare/core/vision.py) and [`camera.py`](eyecare/core/camera.py).

**Open-source projects it is built on**

| Project | What it does here | Licence |
| --- | --- | --- |
| [MediaPipe](https://github.com/google-ai-edge/mediapipe) | Runs the two models below on your computer | Apache-2.0 |
| [Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker), [EfficientDet-Lite0](https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector) | Find the face, and a person in the seat. The models ship with the app | Apache-2.0 |
| [Tauri](https://github.com/tauri-apps/tauri) | Windows, tray and updates, written in Rust | MIT or Apache-2.0 |
| [Python](https://www.python.org/) | Timing and estimates in the background, standard library only | PSF-2.0 |
| [Vite](https://github.com/vitejs/vite) | Bundles the interface and the product page | MIT |
| [NSIS](https://nsis.sourceforge.io/) | Makes the installer | zlib |

These are the main ones. The full list with the licence texts is in `THIRD-PARTY-NOTICES.txt` in the installation folder.

## Privacy

![Screen analysis and the camera start off. You can enable either one. Images stay on your device.](docs/images/en/privacy.webp)


- **Nothing is uploaded.** The app sends nothing of yours and has no account, no ads and no usage statistics. It goes online for updates only: when you click **Check**, or have turned on "Look for new versions by itself" (off by default), it asks GitHub for the latest version, and it downloads only when you click update. GitHub sees your IP address, as it does when you open a web page.
- **Screen analysis is off by default.** When on, pictures of the screen are turned into numbers in memory, such as brightness and amount of text, and dropped at once. No screenshots are saved, no text is recognised and no window titles are read.
- **The camera is off by default.** Pictures are analysed in memory and dropped. Distance and blinks are not recorded. Only the calibration is saved. If you separately turn on "Which app is hardest on your eyes", totals for each app are saved too, and you can clear them at any time.
- **Keyboard and mouse:** it counts how often they are used and which kind of key, never which key.
- **The microphone** is never opened. To stay quiet in meetings, the app asks the system whether another app is using the microphone or camera, and does not save the answer. You can turn this off in the settings.
- **What is saved** stays in `%LOCALAPPDATA%\AdaptiveEyeCare` (on a Mac `~/Library/Application Support/AdaptiveEyeCare`): your settings, to-do list, notes and usage totals.

For those who want to check: [MediaPipe](#how-it-works), which the camera uses, would normally send usage statistics, without pictures, to Google. The camera window may only reach your own computer, so they never leave, and [a test](tauri-app/test/offline.test.mjs) watches for this. WebView2 is held to your own computer in the same way, in [`tauri.conf.json`](tauri-app/src-tauri/tauri.conf.json). The code that looks for updates is in [`update.rs`](tauri-app/src-tauri/src/update.rs).

## Known limits

- Developed and tested on one Windows 11 computer and one M2 MacBook Air (macOS 26, built-in screen only). It has not been tried on a freshly installed computer yet.
- Eye strain is an estimate from time, input, screen and camera. Two people with the same numbers may feel quite different.
- Blinks are undercounted when you look down at the keyboard or sit in front of a bright window. They are not counted while you look at a second screen.
- Built-in cameras have not been tested on a real Windows laptop.
- Dimming darkens the picture on all screens together. Some screenshots and recordings get darker too, and pictures may appear about 0.01 s later, so it stays off in games unless you allow it. You can choose to lower the brightness of the monitors instead, each by its own picture, if all of them support it. A screen you are not using is adjusted to a new picture only when you use it again. All monitors count as equally bright, so set them to look alike first. Some monitors save every brightness change, and after very many they may no longer keep their settings, though the screen itself is not harmed. So each one is changed by at most 192 small steps a day, 72 on average; after that its brightness stays put for a few hours.

Found a problem? Please [open an issue](https://github.com/NYCXAM/little-lull/issues) and say which version of Windows or macOS you use. Check screenshots for private content first.

## Disclaimer

Little Lull is not a medical device. It does not diagnose, treat or prevent any condition, and its numbers are not medical measurements. If your eyes hurt, your sight changes or discomfort does not go away, see an eye doctor.

The software is provided as is, without warranty of any kind, and you use it at your own risk. It has no signature that Microsoft or Apple recognises, so your system cannot confirm who published it. If you would rather not run it, you can read the code and [build it yourself](#build-from-source).

## Build from source

### On Windows

You need Windows 11, [Python 3.13 from python.org](https://www.python.org/downloads/), [Visual Studio Build Tools](https://visualstudio.microsoft.com/downloads/) with C++, [Rust](https://rustup.rs/) and [Node.js](https://nodejs.org/). The backend uses Python's standard library only.

```powershell
git clone https://github.com/NYCXAM/little-lull.git
cd little-lull
py -3.13 -m venv .venv
.\native\build.cmd
cd tauri-app
npm install
npm run tauri build
```

Then double-click `启动Tauri版.cmd` ("start the Tauri version") in the main folder. Quit a running copy from the tray before you build again.

### On a Mac

You need an Apple silicon Mac with macOS 14 or newer, the Xcode command line tools (`xcode-select --install`), [Python 3.13](https://www.python.org/downloads/), [Rust](https://rustup.rs/) and [Node.js](https://nodejs.org/), and also:
- **A code signing certificate** in your login keychain. A self-signed one will do: in Keychain Access, choose **Certificate Assistant → Create a Certificate**, with the type **Code Signing**. Its name and details must not contain an email address, or the script stops.
- **The Python that goes into the app:** `cpython-3.13.18+20261215-aarch64-apple-darwin-install_only_stripped.tar.gz` from [python-build-standalone](https://github.com/astral-sh/python-build-standalone/releases/tag/20261215). The script checks its SHA-256.

```bash
git clone https://github.com/NYCXAM/little-lull.git
cd little-lull
SIGN_IDENTITY="name of your certificate" \
PYTHON_STANDALONE_TAR="$HOME/Downloads/cpython-3.13.18+20261215-aarch64-apple-darwin-install_only_stripped.tar.gz" \
tools/mac/build-app.sh
```

The app and the DMG are then in `tools/mac/out`. The other settings are listed at the top of [`build-app.sh`](tools/mac/build-app.sh).

### Tests and installer

These are the commands for Windows.

**Tests.** The interface tests open a hidden Edge and close it when they are done.

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -t .
cd tauri-app
npm test
```

**Installer.** The results are in `local/installer/release/out`: the installer, the zip and `latest.json`. All three go into the release, because the copies in use learn about the new version from the last. A release build is signed with the private update key, which is not in the repository. With `--test` it builds a copy with another name that needs no such key and can be installed next to the real one.

```powershell
py -3.13 tools/installer/build.py
```

<details>
<summary>Where things are</summary>

| Folder | What it holds |
| --- | --- |
| `eyecare/core` | Timing, estimate, activity recognition, suggestions and statistics. Does not depend on Windows |
| `eyecare/platforms/windows` | Foreground window, input, screen, brightness, dimming, start with Windows |
| `eyecare/platforms/mac` | The same for the Mac |
| `eyecare/bridge.py` | The background process. Serves the interface on 127.0.0.1 only |
| `native` | Three C++ helpers: `capture.exe` turns the screen into numbers, `input.dll` counts input, `media.dll` asks Windows who uses the microphone and camera |
| `native/mac` | The Swift program that reads the screen, counts input and dims on a Mac |
| `tauri-app/src` | Interface, desktop widget and reminder card. Landscapes and animals are in `scenes` |
| `tauri-app/src/en.js` | The English texts. The code is written with Chinese texts, which are replaced when shown; `test/words.test.mjs` finds missing ones |
| `tauri-app/src/brand.js` | The product's name and the address of this repository |
| `tauri-app/src-tauri` | Windows, tray, starting the background process |
| `site` | The product page. In `tauri-app`: `npm run site` builds it, `npm run site:view` shows it. Every push to main publishes it at [little-lull.maxcai.dev](https://little-lull.maxcai.dev/?ref=github) |
| `tools/installer` | Makes the installer, the zip and the list of third-party licences |
| `tools/mac` | Builds the Mac version and adds it to `latest.json` |
| `tools/readme` | Takes the pictures on this page, with sample data |
| `tests`, `tauri-app/test` | Tests |

A file named `STOP` in the `native` folder stops screen analysis at once.

</details>

## License

[GPL-3.0](LICENSE), version 3 only, with [an extra permission](LICENSE-EXCEPTION.md) for two Microsoft components that are linked in. You may use, change and share it; if you distribute a changed version, its source has to be available under the same licence. The licences of the components it contains are listed in `THIRD-PARTY-NOTICES.txt` in the installation folder.

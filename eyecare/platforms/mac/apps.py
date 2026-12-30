"""macOS bundle identifier mapping, fullscreen work-app exceptions, and display names."""
from eyecare.core.scenes import APP_SCENE

OWN_BUNDLE_ID = "com.adaptiveeyecare.assistant"
OWN_EXE = "adaptive-eye-care.exe"

# Common macOS bundle identifiers mapped to the canonical names already recognised by
# eyecare/core/scenes.py and eyecare/settings.json, so core rules stay untouched.
BUNDLE_TO_CANONICAL: dict[str, str] = {
    OWN_BUNDLE_ID: OWN_EXE,
    # Desktop
    "com.apple.finder": "explorer.exe",
    # Browsers (Safari stays com.apple.safari and is listed in BROWSERS)
    "com.google.chrome": "chrome.exe",
    "com.google.chrome.canary": "chrome.exe",
    "com.microsoft.edgemac": "msedge.exe",
    "org.mozilla.firefox": "firefox.exe",
    "com.brave.browser": "brave.exe",
    "com.vivaldi.vivaldi": "vivaldi.exe",
    "com.operasoftware.opera": "opera.exe",
    "company.thebrowser.browser": "arc.exe",
    "app.zen-browser.zen": "zen.exe",
    # Code & terminals
    "com.microsoft.vscode": "code.exe",
    "com.microsoft.vscodeinsiders": "code.exe",
    "com.todesktop.230313mzl4w4u92": "cursor.exe",
    "com.exafunction.windsurf": "windsurf.exe",
    "dev.zed.zed": "zed.exe",
    "com.jetbrains.intellij": "idea64.exe",
    "com.jetbrains.intellij.ce": "idea64.exe",
    "com.jetbrains.pycharm": "pycharm64.exe",
    "com.jetbrains.pycharm.ce": "pycharm64.exe",
    "com.jetbrains.webstorm": "webstorm64.exe",
    "com.jetbrains.clion": "clion64.exe",
    "com.jetbrains.rider": "rider64.exe",
    "com.jetbrains.goland": "goland64.exe",
    "com.google.android.studio": "studio64.exe",
    "com.sublimetext.4": "sublime_text.exe",
    "com.sublimetext.3": "sublime_text.exe",
    "com.apple.terminal": "windowsterminal.exe",
    "com.github.wez.wezterm": "wezterm-gui.exe",
    "org.alacritty": "alacritty.exe",
    "com.mathworks.matlab": "matlab.exe",
    "com.rstudio.desktop": "rstudio.exe",
    # Writing & notes
    "com.microsoft.word": "winword.exe",
    "com.kingsoft.wpsoffice.mac": "wps.exe",
    "notion.id": "notion.exe",
    "md.obsidian": "obsidian.exe",
    "abnerworks.typora": "typora.exe",
    "com.microsoft.onenote.mac": "onenote.exe",
    "com.electron.logseq": "logseq.exe",
    "com.apple.textedit": "notepad.exe",
    "com.literatureandlatte.scrivener3": "scrivener.exe",
    # Chat
    "com.tencent.xinwechat": "wechat.exe",
    "com.tencent.qq": "qq.exe",
    "com.tinyspeck.slackmacgap": "slack.exe",
    "com.hnc.discord": "discord.exe",
    "ru.keepcoder.telegram": "telegram.exe",
    "org.telegram.desktop": "telegram.exe",
    "com.microsoft.teams2": "ms-teams.exe",
    "com.microsoft.teams": "ms-teams.exe",
    "com.alibaba.dingtalkmac": "dingtalk.exe",
    "com.electron.lark": "feishu.exe",
    "com.bytedance.feishu": "feishu.exe",
    "net.whatsapp.whatsapp": "whatsapp.exe",
    "org.whispersystems.signal-desktop": "signal.exe",
    "com.facebook.archon": "messenger.exe",
    # AI
    "com.anthropic.claudefordesktop": "claude.exe",
    "com.openai.chat": "chatgpt.exe",
    "ai.perplexity.mac": "perplexity.exe",
    "ai.elementlabs.lmstudio": "lmstudio.exe",
    "com.electron.ollama": "ollama.exe",
    # Spreadsheets & slides
    "com.microsoft.excel": "excel.exe",
    "com.microsoft.powerpoint": "powerpnt.exe",
    # Reading
    "com.adobe.reader": "acrord32.exe",
    "com.adobe.acrobat.pro": "acrobat.exe",
    "com.foxit-software.foxit pdf reader": "foxitpdfreader.exe",
    "com.amazon.kindle": "kindle.exe",
    "com.amazon.lwa": "kindle.exe",
    "net.kovidgoyal.calibre": "calibre-ebook-viewer.exe",
    "org.zotero.zotero": "zotero.exe",
    # Video (keep true fullscreen)
    "org.videolan.vlc": "vlc.exe",
    "io.mpv": "mpv.exe",
    "com.colliderli.iina": "iina.exe",
    # Design
    "com.adobe.photoshop": "photoshop.exe",
    "com.adobe.illustrator": "illustrator.exe",
    "com.adobe.lightroomcc": "lightroom.exe",
    "com.adobe.lightroomclassiccc7": "lightroom.exe",
    "com.figma.desktop": "figma.exe",
    "org.blenderfoundation.blender": "blender.exe",
    "org.gimp.gimp-2.10": "gimp-2.10.exe",
    "org.krita": "krita.exe",
    "org.inkscape.inkscape": "inkscape.exe",
    "com.adobe.aftereffects": "afterfx.exe",
}

BROWSERS: set[str] = {
    "chrome.exe",
    "msedge.exe",
    "firefox.exe",
    "brave.exe",
    "vivaldi.exe",
    "opera.exe",
    "arc.exe",
    "zen.exe",
    "com.apple.safari",
}

# Productivity scenes where macOS native fullscreen should NOT be treated as a game or film.
WORK_SCENES: frozenset[str] = frozenset({"写代码", "写文档", "聊天", "填表格", "读长文"})

# Mac-native work apps kept under their own lowercase bundle IDs (not remapped to a Windows .exe).
MAC_WORK_BUNDLES: frozenset[str] = frozenset({
    "com.apple.dt.xcode",
    "com.googlecode.iterm2",
    "com.mitchellh.ghostty",
    "net.kovidgoyal.kitty",
    "com.google.antigravity",
    "com.apple.notes",
    "com.apple.iwork.pages",
    "com.apple.iwork.numbers",
    "com.apple.mail",
    "com.apple.mobilesms",
    "com.apple.preview",
    "com.apple.ibooksx",
})

# System listeners for "Hey Siri", dictation and speech recognition; never count as a call.
SYSTEM_MIC_BUNDLES: frozenset[str] = frozenset({
    "com.apple.corespeech",
    "com.apple.corespeechd",
    "com.apple.siri",
    "com.apple.assistantd",
    "com.apple.siri.embeddedspeech",
    "com.apple.localspeechrecognition",
    "com.apple.speech.speechrecognitionserver",
})

# Shared macOS media daemons serve many apps, so they count for the mic but stay unnamed in apps.
SHARED_MIC_BUNDLES: frozenset[str] = frozenset({
    "com.apple.webkit.gpu",
    "com.apple.avconferenced",
})

# Friendly names shown in the macOS UI when an app is not currently open.
DEFAULT_DISPLAY_NAMES: dict[str, str] = {
    "explorer.exe": "Finder",
    "chrome.exe": "Google Chrome",
    "msedge.exe": "Microsoft Edge",
    "firefox.exe": "Firefox",
    "brave.exe": "Brave Browser",
    "vivaldi.exe": "Vivaldi",
    "opera.exe": "Opera",
    "arc.exe": "Arc",
    "zen.exe": "Zen Browser",
    "com.apple.safari": "Safari",
    "code.exe": "Visual Studio Code",
    "cursor.exe": "Cursor",
    "windsurf.exe": "Windsurf",
    "zed.exe": "Zed",
    "idea64.exe": "IntelliJ IDEA",
    "pycharm64.exe": "PyCharm",
    "webstorm64.exe": "WebStorm",
    "clion64.exe": "CLion",
    "rider64.exe": "Rider",
    "goland64.exe": "GoLand",
    "studio64.exe": "Android Studio",
    "sublime_text.exe": "Sublime Text",
    "windowsterminal.exe": "Terminal",
    "wezterm-gui.exe": "WezTerm",
    "alacritty.exe": "Alacritty",
    "matlab.exe": "MATLAB",
    "rstudio.exe": "RStudio",
    "winword.exe": "Microsoft Word",
    "wps.exe": "WPS Office",
    "notion.exe": "Notion",
    "obsidian.exe": "Obsidian",
    "typora.exe": "Typora",
    "onenote.exe": "Microsoft OneNote",
    "logseq.exe": "Logseq",
    "notepad.exe": "TextEdit",
    "scrivener.exe": "Scrivener",
    "wechat.exe": "WeChat",
    "qq.exe": "QQ",
    "slack.exe": "Slack",
    "discord.exe": "Discord",
    "telegram.exe": "Telegram",
    "ms-teams.exe": "Microsoft Teams",
    "dingtalk.exe": "DingTalk",
    "feishu.exe": "Feishu / Lark",
    "whatsapp.exe": "WhatsApp",
    "signal.exe": "Signal",
    "messenger.exe": "Messenger",
    "claude.exe": "Claude",
    "chatgpt.exe": "ChatGPT",
    "perplexity.exe": "Perplexity",
    "lmstudio.exe": "LM Studio",
    "ollama.exe": "Ollama",
    "excel.exe": "Microsoft Excel",
    "powerpnt.exe": "Microsoft PowerPoint",
    "acrord32.exe": "Adobe Acrobat Reader",
    "acrobat.exe": "Adobe Acrobat",
    "foxitpdfreader.exe": "Foxit PDF Reader",
    "kindle.exe": "Kindle",
    "calibre-ebook-viewer.exe": "Calibre",
    "zotero.exe": "Zotero",
    "vlc.exe": "VLC",
    "mpv.exe": "mpv",
    "iina.exe": "IINA",
    "photoshop.exe": "Adobe Photoshop",
    "illustrator.exe": "Adobe Illustrator",
    "lightroom.exe": "Adobe Lightroom",
    "figma.exe": "Figma",
    "blender.exe": "Blender",
    "gimp-2.10.exe": "GIMP",
    "krita.exe": "Krita",
    "inkscape.exe": "Inkscape",
    "afterfx.exe": "Adobe After Effects",
    "com.apple.dt.xcode": "Xcode",
    "com.googlecode.iterm2": "iTerm2",
    "com.mitchellh.ghostty": "Ghostty",
    "net.kovidgoyal.kitty": "kitty",
    "com.google.antigravity": "Antigravity",
    "com.apple.notes": "Notes",
    "com.apple.iwork.pages": "Pages",
    "com.apple.iwork.numbers": "Numbers",
    "com.apple.iwork.keynote": "Keynote",
    "com.apple.mail": "Mail",
    "com.apple.mobilesms": "Messages",
    "com.apple.preview": "Preview",
    "com.apple.ibooksx": "Books",
}


def strip_helper_bundle(bundle_id: str) -> str:
    """Drop a trailing '.helper' and anything after it so helper processes map to their app."""
    key = str(bundle_id or "").strip().casefold()
    if not key:
        return ""
    parts = key.split(".")
    for i in range(2, len(parts)):
        if parts[i] == "helper":
            return ".".join(parts[:i])
    return key


def canonical_app_id(bundle_id: str) -> str:
    """Map a macOS bundle identifier to the lowercase app ID expected by eyecare.core."""
    key = str(bundle_id or "").strip().casefold()
    if not key:
        return ""
    return BUNDLE_TO_CANONICAL.get(key, key)


CANONICAL_TO_BUNDLES: dict[str, set[str]] = {}
for _bid, _cid in BUNDLE_TO_CANONICAL.items():
    CANONICAL_TO_BUNDLES.setdefault(_cid, set()).add(_bid)


def bundle_ids_for_canonical(app_id: str) -> set[str]:
    """Expand a canonical app ID (e.g. 'code.exe') back to all matching lowercase macOS bundle IDs."""
    key = str(app_id or "").strip().casefold()
    if not key:
        return set()
    mapped = CANONICAL_TO_BUNDLES.get(key)
    if mapped:
        return set(mapped)
    # Also accept a bundle ID passed directly (or mapped via canonical_app_id)
    canon = BUNDLE_TO_CANONICAL.get(key)
    if canon and canon in CANONICAL_TO_BUNDLES:
        return set(CANONICAL_TO_BUNDLES[canon]) | {key}
    return {key}


def suppress_fullscreen(app_id: str) -> bool:
    """Whether macOS native fullscreen for this app should report full=False to core."""
    key = canonical_app_id(app_id)
    if not key:
        return False
    if key in MAC_WORK_BUNDLES:
        return True
    stem = key.removesuffix(".exe")
    return APP_SCENE.get(stem) in WORK_SCENES

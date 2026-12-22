"""Only a foreground executable basename is used, transiently, for classification."""

LABEL = dict(fps="FPS", fight="格斗", pdf="PDF 阅读器", code="编辑器",
             desktop="桌面 / 资源管理器", unknown="未识别前台", locked="锁屏",
             sleep="睡眠", missing="数据缺失", rest="已确认离屏")


def classify(exe, apps):
    name = exe.casefold()
    return next((k for k, names in apps.items()
                 if name in map(str.casefold, names)), "unknown")

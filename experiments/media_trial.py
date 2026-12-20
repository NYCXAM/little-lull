"""Controlled test surfaces only. No camera, microphone, network, or screen sampling."""
import argparse
import sys
from PySide6.QtCore import QBuffer,QIODevice,QUrl,QTimer,Qt
from PySide6.QtGui import QPainter,QColor,QImage
from PySide6.QtWidgets import QApplication,QWidget,QVBoxLayout,QGridLayout,QLabel
from PySide6.QtMultimedia import QMediaPlayer
from PySide6.QtMultimediaWidgets import QVideoWidget
from experiments.cue_trial import Trial,fg,foreground_exe,STYLE


def clip():
    # Synthetic Motion JPEG stream, kept entirely in RAM.
    data=QBuffer()
    data.open(QIODevice.ReadWrite)
    image=QImage(640,360,QImage.Format_RGB32)
    for i in range(350):
        image.fill(QColor("#193e45"))
        p=QPainter(image)
        for j in range(12):
            p.fillRect(28+50*j,100,35,65+int(90*abs((j*13+i)%100-50)/50),
                       QColor.fromHsv(145+j*3,104,190))
        p.fillRect(28,300,584,4,QColor("#376066"))
        p.fillRect(28,300,584*i//350,4,QColor("#cfeda4"))
        p.end()
        if not image.save(data,"JPEG",75):raise RuntimeError("jpeg unavailable")
    data.seek(0)
    return data


class LocalTrial(Trial):
    def __init__(self,app,window,player):
        self.host=window
        self.player=player
        self.first=None
        self.valid_frames=0
        self.largest_gap=0
        self.last_frame=None
        super().__init__(app,foreground_exe(),120,False)
        self.target=None

    def frame(self,frame):
        import time
        if frame.isValid() and self.shown and time.monotonic()-self.shown<3:
            now=time.monotonic()
            if self.last_frame:self.largest_gap=max(self.largest_gap,now-self.last_frame)
            self.last_frame=now
            self.valid_frames+=1

    def poll(self):
        if self.target is None and fg()==int(self.host.winId()):
            self.target=foreground_exe()
            if self.player:self.player.play()
        if self.shown is None and fg()!=int(self.host.winId()):
            self.target=None
        if self.player and self.target and not self.shown and self.player.error()!=QMediaPlayer.NoError:
            return self.finish("decoder_error")
        super().poll()

    def finish(self,reason):
        if self.player:
            print("frames during cue",self.valid_frames,"peak callback gap ms",round(self.largest_gap*1000,2))
            if self.shown and self.valid_frames<45:reason="playback_unverified"
            self.player.stop()
        super().finish(reason)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--scene",choices=["video","meeting"],required=True)
    args=parser.parse_args()
    if foreground_exe() in ("cs2.exe","streetfighter6.exe","valorant-win64-shipping.exe","overwatch.exe"):
        raise SystemExit("game in foreground")
    app=QApplication([])
    app.setStyleSheet(STYLE)
    window=QWidget()
    window.setWindowTitle("歇一会 · 本地验证")
    window.resize(820,510)
    layout=QVBoxLayout(window)
    player=None
    if args.scene!="meeting":
        layout.addWidget(QLabel("本地视频播放测试    /    无声"))
        view=QVideoWidget()
        layout.addWidget(view)
        data=clip()
        player=QMediaPlayer(window)
        player.setVideoOutput(view)
        player.setSourceDevice(data,QUrl("file:///generated.mjpeg"))
    def meeting():
        layout.addWidget(QLabel("本地模拟会议    /    未连接网络、摄像头或麦克风"))
        grid=QGridLayout()
        for i,name in enumerate(("A","B","C","D")):
            tile=QLabel(name)
            tile.setAlignment(Qt.AlignCenter)
            tile.setStyleSheet("background:#1c4144;color:#ccedda;font-size:36px;border-radius:12px")
            grid.addWidget(tile,i//2,i%2)
        layout.addLayout(grid,1)
        layout.addWidget(QLabel("麦克风已关闭　　　　摄像头已关闭　　　　未共享屏幕"))
    if args.scene=="meeting":meeting()
    window.show()
    trial=LocalTrial(app,window,player)
    if player:view.videoSink().videoFrameChanged.connect(trial.frame)
    app.exec()
    return 0 if trial.result and trial.result["status"]=="observed_stable" else 2

if __name__=="__main__":sys.exit(main())

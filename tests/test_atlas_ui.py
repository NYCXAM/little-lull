"""Native UI checks. No real capture, hotkeys, system sounds or preferences."""
import sys
import unittest
from unittest.mock import patch


@unittest.skipUnless(sys.platform=="win32","Windows desktop host")
class AtlasTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from eyecare.ui.desktop import QApplication,STYLE
        cls.app=QApplication.instance() or QApplication([])
        cls.app.setStyleSheet(STYLE)

    def setUp(self):
        from eyecare.ui.desktop import Window,Qt
        self.w=Window(testing=True)
        self.w.setAttribute(Qt.WA_DontShowOnScreen)
        self.w.live.c["sound"]=False
        self.ui=self.w.atlas
        self.w.show()
        self.app.processEvents()

    def tearDown(self):
        self.w.shutdown()
        self.w.close()
        self.w.deleteLater()
        self.app.processEvents()

    def test_maps_and_slots(self):
        from eyecare.ui.companion import Editor
        from eyecare.core.workspace import PARTS
        from PySide6.QtCore import Qt
        from PySide6.QtTest import QTest
        for i in range(4):
            self.ui.picker.setCurrentIndex(i)
            self.app.processEvents()
            self.assertFalse(self.w.grab().isNull())
            dlg=Editor(self.ui)
            for size in range(3):
                dlg.select(size)
                for level in range(3):
                    dlg.preset(level)
                    self.assertFalse(dlg.preview.grab().isNull())
                    self.assertEqual(len(dlg.preview.targets),[2,4,6][level])
                dlg.draft["parts"][size]=list(PARTS)
                dlg.preview.configure()
                dlg.preview.grab()
                self.assertEqual(len(dlg.preview.targets),9)
            dlg.reject()
            self.assertEqual(self.ui.desk.data["size"],1)
            self.w.mini.grab()
            with patch.object(self.w,"toggle") as toggle:
                QTest.mouseClick(self.w.mini,Qt.LeftButton,pos=self.w.mini.targets[0][0].center().toPoint())
                toggle.assert_called_once()

    def test_dial_and_rest(self):
        from PySide6.QtCore import Qt,QPoint
        from PySide6.QtTest import QTest
        self.ui.open_desk()
        b=self.ui.bench
        b.entry.setText("画图")
        b.add()
        self.assertEqual(self.ui.desk.task["text"],"画图")
        QTest.mousePress(b.dial,Qt.LeftButton,pos=QPoint(91,12))
        QTest.mouseMove(b.dial,QPoint(170,91))
        QTest.mouseRelease(b.dial,Qt.LeftButton,pos=QPoint(170,91))
        self.assertEqual(self.ui.desk.left,900)
        self.ui.toggle_timer()
        self.w.act("start")
        self.assertTrue(self.ui.desk.auto_paused)
        self.w.act("interrupt")
        self.assertIsNotNone(self.ui.desk.deadline)
        self.w.resize(1250,860)
        self.app.processEvents()
        self.assertTrue(b.isVisible() and self.ui.home.isVisible())

    def test_dialog_pages(self):
        from eyecare.ui.desktop import Preferences,QTabWidget,Qt
        dlg=Preferences(self.w,self.w.live.c)
        dlg.setAttribute(Qt.WA_DontShowOnScreen)
        tabs=dlg.findChild(QTabWidget)
        dlg.show()
        self.app.processEvents()
        self.assertTrue(dlg.property("mapped"))
        self.assertEqual(tabs.currentIndex(),0)
        for i in range(tabs.count()):
            tabs.setCurrentIndex(i)
            self.assertFalse(dlg.grab().isNull())
        dlg.reject()

    def test_queue_and_empty_states(self):
        from PySide6.QtCore import Qt,QPoint
        from PySide6.QtTest import QTest
        self.ui.open_desk(True)
        b=self.ui.bench
        for i in range(4):
            self.ui.picker.setCurrentIndex(i)
            self.app.processEvents()
            self.assertFalse(b.list.grab().isNull())
            QTest.mouseClick(b.list.viewport(),Qt.LeftButton,pos=QPoint(55,45))
            for task in ("读书","写作","散步"):
                b.entry.setText(task)
                QTest.keyClick(b.entry,Qt.Key_Return)
            self.assertEqual(b.list.count(),3)
            QTest.mouseClick(b.list.viewport(),Qt.LeftButton,pos=QPoint(18,24))
            self.assertTrue(b.tasks[0]["done"])
            self.assertEqual(self.ui.desk.task["text"],"写作")
            b.list.setCurrentRow(1)
            b.remove()
            self.assertEqual(self.ui.desk.task["text"],"散步")
            b.undo()
            self.assertEqual(self.ui.desk.task["text"],"写作")
            b.tasks.clear()
            b.populate()
            self.assertTrue(b.tools[0].isHidden())

    def test_landmarks_and_draft(self):
        from eyecare.ui.companion import Editor
        from PySide6.QtCore import Qt,QPoint
        from PySide6.QtTest import QTest
        for i in range(4):
            self.ui.picker.setCurrentIndex(i)
            self.ui.hero.grab()
            x,y=self.ui.hero.spots[0]
            QTest.mouseClick(self.ui.hero,Qt.LeftButton,pos=QPoint(round(x),round(y)))
            self.assertIsNotNone(self.ui.desk.deadline)
            self.ui.toggle_timer()
        dlg=Editor(self.ui)
        dlg.select(2)
        dlg.preset(0)
        self.assertEqual(self.ui.desk.data["size"],1)
        dlg.accept()
        self.assertEqual(self.ui.desk.data["size"],2)
        self.assertEqual(self.ui.desk.data["parts"][2],[])

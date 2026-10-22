"""Offline tests for English/Arabic UI and the Enter/done navigation regression.

The Qt widget calls are stubbed so this test runs on any Python machine, even
where Qt and the Raspberry Pi screen are unavailable.
"""
from __future__ import annotations
import importlib
import sys
import types
import unittest
from unittest.mock import patch

import i18n


def _install_qt_stubs():
    qt = types.ModuleType("PyQt5")
    core = types.ModuleType("PyQt5.QtCore")
    gui = types.ModuleType("PyQt5.QtGui")
    widgets = types.ModuleType("PyQt5.QtWidgets")

    class Qt:
        AlignLeft = 1
        AlignRight = 2
        AlignHCenter = 4
        AlignCenter = 4 | 128
        AlignTop = 32
        AlignVCenter = 128
        AlignHorizontal_Mask = 7
        Key_Return = 16777220
        Key_Enter = 16777221
        Key_Escape = 16777216
        Key_Backspace = 16777219
        OtherFocusReason = 7

    core.Qt = Qt
    class Stub:
        def __init__(self,*args,**kwargs): pass
    core.QThread = Stub
    core.pyqtSignal = lambda *args: Stub()
    core.QRectF = Stub
    core.QPointF = Stub
    core.QTimer = Stub
    for name in ('QColor','QConicalGradient','QFont','QFontMetrics','QImage','QLinearGradient',
                 'QPainter','QPainterPath','QPen','QPixmap','QRadialGradient'):
        setattr(gui, name, Stub)
    widgets.QApplication = Stub
    widgets.QWidget = Stub
    return {'PyQt5':qt, 'PyQt5.QtCore':core,'PyQt5.QtGui':gui,'PyQt5.QtWidgets':widgets}


class KeyboardLanguageTests(unittest.TestCase):
    def test_translation_and_original_backend_options(self):
        self.assertEqual(i18n.tr("Who is this gift for?", "ar"), "لمن نختار هذا العطر؟")
        self.assertEqual(i18n.tr("CONTINUE · OPTIONAL", "ar"), "متابعة دون اختيار")
        self.assertEqual(i18n.tr("Birthday", "en"), "Birthday")
        self.assertEqual(i18n.tr("Birthday", "ar"), "عيد ميلاد")
        self.assertEqual(i18n.tr("2 selected   ·   page 1 / 3", "ar"), "المحدّد 2، الصفحة 1 من 3")

    def test_return_closes_editor_without_exiting_or_submitting(self):
        with patch.dict(sys.modules, _install_qt_stubs()):
            sys.modules.pop('app',None)
            app=importlib.import_module('app')
            widget=app.Atelier.__new__(app.Atelier)
            widget.editor='age'
            widget.stage='recipient'
            widget.language='ar'
            widget.values={'age':'23','name':'نور'}
            widget.busy=False
            widget.original_edit_value=''
            widget.setFocus=lambda *args:None
            widget.update=lambda:None
            widget.next=lambda : (_ for _ in ()).throw(AssertionError('Next must not run'))
            widget.close=lambda : (_ for _ in ()).throw(AssertionError('Close must not run'))
            class Event:
                def key(self):return app.Qt.Key_Return
                def accept(self):pass
            widget.keyPressEvent(Event())
            self.assertIsNone(widget.editor)
            self.assertEqual(widget.stage,'recipient')
            self.assertEqual(widget.values['age'],'23')
            widget.keyPressEvent(Event())
            self.assertEqual(widget.stage,'recipient')
            widget.error=''
            widget.click('toggle_language')
            self.assertEqual(widget.language,'en')
            sys.modules.pop('app',None)

    def test_open_editor_preserves_value_for_cancel(self):
        with patch.dict(sys.modules,_install_qt_stubs()):
            sys.modules.pop('app',None)
            app=importlib.import_module('app')
            widget=app.Atelier.__new__(app.Atelier)
            widget.language='ar'
            widget.editor=None
            widget.busy=False
            widget.values={'name':'ليلى','age':''}
            widget.last_activity=0
            widget.update=lambda:None
            widget.setFocus=lambda *args:None
            widget.click('edit:name')
            self.assertEqual(widget.original_edit_value,'ليلى')
            self.assertEqual(widget.keyboard_lang,'ar')
            widget.append_key('س')
            widget.keyboard_click('kb:cancel')
            self.assertIsNone(widget.editor)
            self.assertEqual(widget.values['name'],'ليلى')
            sys.modules.pop('app',None)


if __name__ == '__main__':
    unittest.main()

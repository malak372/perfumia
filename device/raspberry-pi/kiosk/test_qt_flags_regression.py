"""Regression: PyQt5 TextFlag / Alignment enum types are incompatible on the Pi."""
import importlib
import sys
import unittest
from unittest.mock import patch

from test_language_keyboard import _install_qt_stubs


class SeparateTextFlag:
    def __int__(self):
        return 4096

    def __or__(self, other):
        raise TypeError("TextFlag and Alignment cannot be OR'ed")


class Rectangle:
    def width(self):
        return 250
    def height(self):
        return 65


class Painter:
    def __init__(self):
        self.calls = []

    def setFont(self, *args):
        pass

    def setPen(self, *args):
        pass

    def drawText(self, *args):
        self.calls.append(args)


class Bounds:
    def height(self):
        return 22


class Metrics:
    def __init__(self, *args):
        pass

    def boundingRect(self, *args):
        return Bounds()


class RenderFlagsRegression(unittest.TestCase):
    def test_multiline_and_fit_wrap_with_incompatible_enums(self):
        with patch.dict(sys.modules, _install_qt_stubs()):
            sys.modules.pop('app', None)
            app = importlib.import_module('app')
            app.Qt.TextWordWrap = SeparateTextFlag()
            app.i18n.LANG = 'ar'
            p = Painter()
            with patch.object(app, 'font', return_value=object()), patch.object(app, 'QFontMetrics', Metrics):
                app.Atelier.multiline(None, p, (0, 0, 250, 60), 'هذه جملة عربية من سطرين', size=16)
                app.Atelier.fit_wrap(None, p, Rectangle(), 'هذه بطاقة بمناسبة مميزة',
                                     size=16, align=app.Qt.AlignRight | app.Qt.AlignTop)
            self.assertEqual(len(p.calls), 2)
            self.assertTrue(all(isinstance(args[1], int) for args in p.calls))
            self.assertTrue(all(args[1] & 4096 for args in p.calls))
            sys.modules.pop('app', None)

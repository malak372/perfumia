"""Hardware-independent Qt GUI smoke test; run on Raspberry Pi with offscreen Qt.

    QT_QPA_PLATFORM=offscreen /usr/bin/python3 -m unittest -v test_qt_render

It renders every stage in EN and AR. Neither API calls nor order creation occur.
"""
from __future__ import annotations
import os
import unittest
from unittest.mock import patch

try:
    from PyQt5.QtWidgets import QApplication
    from PyQt5.QtGui import QPixmap
    QT_AVAILABLE = True
except ImportError:
    QT_AVAILABLE = False


@unittest.skipUnless(QT_AVAILABLE, 'Requires python3-pyqt5 on Raspberry Pi')
class KioskOffscreenSmokeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.qapp = QApplication.instance() or QApplication([])

    def test_every_stage_and_keyboard_renders_in_both_languages(self):
        import app
        with patch.object(app.Atelier, 'fetch_catalog', lambda self: None):
            w = app.Atelier(windowed=True)
        w.frame.stop()
        w.catalog_state = 'ready'
        w.catalog = [
            {'fragranceFamily': 'Floral', 'notes': ['Rose', 'Jasmine'], 'price': 80,
             'name': 'Sample', 'id': 'abc'},
        ]
        w.values['name'] = 'ليلى'
        w.values['age'] = '25'
        w.values['taste'] = 'know'
        w.values['message'] = 'Happy birthday'
        w.result = {
            'recommendations': [
                {'perfume': {'id': 'abc', 'name': 'Rose', 'brand': 'Perfumia',
                             'fragranceFamily': 'Floral', 'notes': ['Rose'], 'price': 80},
                 'reason': 'A wonderful floral perfume'}
            ]
        }
        w.selected_id = 'abc'
        w.order = {'orderNumber': 'PERF-TEST'}
        target = QPixmap(1000, 600)
        for language in ('en', 'ar'):
            w.language = language
            for stage in ('welcome','catalog','recipient','occasion','budget','taste','families',
                          'notes','personality','style','details','results','checkout',
                          'message','success'):
                with self.subTest(language=language, stage=stage):
                    w.stage = stage
                    w.editor = None
                    w._paint_failure = ''
                    w.render(target)
                    self.assertFalse(w._paint_failure, f'{stage}: {w._paint_failure}')
                    targets = {action: rect for rect, action in w.hitboxes}
                    if stage == 'welcome':
                        self.assertEqual(targets['begin'].x() > 500, language == 'ar')
                        self.assertEqual(targets['open_catalog'].x() > 500, language == 'ar')
                    if stage == 'recipient':
                        self.assertEqual(targets['back'].x() > 800, language == 'ar')
                        self.assertEqual(targets['next'].x() < 500, language == 'ar')
                    if stage == 'occasion':
                        birthday = targets['choose:occasion:Birthday'].x()
                        anniversary = targets['choose:occasion:Anniversary'].x()
                        self.assertEqual(birthday > anniversary, language == 'ar')
            w.stage = 'recipient'
            w.editor = 'name'
            w.keyboard_lang = language
            w.keyboard_symbols = False
            w._paint_failure = ''
            w.render(target)
            self.assertFalse(w._paint_failure)
            if language == 'ar':
                hits = {action: rect for rect, action in w.hitboxes}
                self.assertIn('kb:key:ض', hits)
                self.assertIn('kb:key:د', hits)
                self.assertIn('kb:key:ئ', hits)
                self.assertIn('kb:key:لا', hits)
                self.assertGreater(hits['kb:key:ض'].x(), hits['kb:key:د'].x())
                self.assertIn('kb:ar_comma', hits)
                self.assertIn('kb:ar_question', hits)
        w.close()

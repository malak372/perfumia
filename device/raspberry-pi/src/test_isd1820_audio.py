"""Offline ISD1820/Pi voice commands: does not open the serial port or place orders."""
import importlib.util
import socket
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('hardware_agent_audio', HERE / 'hardware_agent.py')
agent = importlib.util.module_from_spec(spec)
spec.loader.exec_module(agent)

class FakeMega:
    def __init__(self):
        self.commands=[]
        self.lock=threading.RLock()
    def command_response(self, cmd, prefixes, timeout=3.5):
        self.commands.append(cmd)
        if cmd == 'VOICE|STATUS':
            return 'VOICE|STATUS|EMPTY'
        if cmd == 'VOICE|REC_START':
            return 'VOICE|ACK|REC_STARTED'
        if cmd == 'VOICE|REC_STOP':
            return 'VOICE|ACK|REC_STOPPED'
        if cmd == 'VOICE|PLAY':
            return 'VOICE|ACK|PLAYING'
        raise AssertionError(cmd)

class AudioServerTests(unittest.TestCase):
    def test_only_allowlisted_commands_reach_arduino(self):
        mega=FakeMega()
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'mega.sock'
            with agent.AudioControlServer(mega, path=path) as server:
                thread=threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    self.assertEqual(path.stat().st_mode & 0o777, 0o600)
                    for sent, prefix in [('record','OK|VOICE|ACK|REC_STARTED'),
                                         ('stop','OK|VOICE|ACK|REC_STOPPED'),
                                         ('play','OK|VOICE|ACK|PLAYING'),
                                         ('status','OK|VOICE|STATUS|EMPTY')]:
                        with socket.socket(socket.AF_UNIX) as sock:
                            sock.settimeout(2)
                            sock.connect(str(path))
                            sock.sendall((sent+'\n').encode())
                            self.assertIn(prefix, sock.recv(200).decode())
                    for sent in ['START|bad|1|2', 'clear', 'random']:
                        with socket.socket(socket.AF_UNIX) as sock:
                            sock.settimeout(2)
                            sock.connect(str(path))
                            sock.sendall((sent+'\n').encode())
                            self.assertIn('ERROR|UNSUPPORTED',sock.recv(200).decode())
                    self.assertEqual(mega.commands,['VOICE|REC_START','VOICE|REC_STOP','VOICE|PLAY','VOICE|STATUS'])
                finally:
                    server.shutdown()
                    thread.join(2)

if __name__=='__main__':
    unittest.main()

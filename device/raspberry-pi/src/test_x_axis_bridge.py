"""Offline regression tests for the paid job -> X-only Arduino contract."""
import unittest
from unittest.mock import Mock
from uuid import uuid4

from hardware_agent import HardwareBridgeError, handle_axis_event, start_command

JOB = str(uuid4())


class XAxisBridgeTests(unittest.TestCase):
    def test_x_target_only_logs_and_never_calls_backend_stages(self):
        backend, mega = Mock(), Mock()
        self.assertFalse(handle_axis_event(f"AXIS|{JOB}|X_AT_TARGET|4", JOB, backend, mega))
        backend.mark_stage.assert_not_called()
        backend.report_error.assert_not_called()

    def test_x_fault_reports_to_backend_then_acknowledges(self):
        backend, mega = Mock(), Mock()
        self.assertTrue(handle_axis_event(f"FAULT|{JOB}|X_FAR_LIMIT_OPEN", JOB, backend, mega))
        backend.report_error.assert_called_once_with(
            JOB, "X_FAR_LIMIT_OPEN", "Arduino X axis safety interlock: X_FAR_LIMIT_OPEN")
        mega.send.assert_called_once_with(f"FAULT_OK|{JOB}|X_FAR_LIMIT_OPEN")
        backend.mark_stage.assert_not_called()

    def test_backend_error_does_not_ack_fault(self):
        backend, mega = Mock(), Mock()
        backend.report_error.side_effect = HardwareBridgeError("Network down")
        with self.assertRaises(HardwareBridgeError):
            handle_axis_event(f"FAULT|{JOB}|X_TIMEOUT", JOB, backend, mega)
        mega.send.assert_not_called()

    def test_unknown_fault_rejected(self):
        backend, mega = Mock(), Mock()
        with self.assertRaises(HardwareBridgeError):
            handle_axis_event(f"FAULT|{JOB}|BAD;DELETE", JOB, backend, mega)
        backend.report_error.assert_not_called()

    def test_axis_event_for_other_job_rejected(self):
        with self.assertRaises(HardwareBridgeError):
            handle_axis_event(f"AXIS|{uuid4()}|X_AT_TARGET|2", JOB, Mock(), Mock())

    def test_row_column_contract_maps_to_backend_position(self):
        p = {"job": {"id": JOB, "status": "PICKING", "targetLocation": {"row": 4, "column": 1}},
             "order": {"status": "PROCESSING"}, "personalization": {"type": "TEXT"}}
        self.assertEqual(start_command(p), f"START|{JOB}|4|1")

if __name__ == "__main__":
    unittest.main()

import unittest
from unittest.mock import Mock, patch
from uuid import uuid4

from hardware_agent import (
    Backend,
    HardwareBridgeError,
    MegaSerial,
    checked_job_id,
    handle_event,
    start_command,
    verify_job,
    run_forever,
)

JOB_ID = str(uuid4())
JOB2 = str(uuid4())


def payload(job_id=JOB_ID, status="PICKING", order_status="PROCESSING", row=2, col=3, voice=True):
    return {
        "job": {"id": job_id, "status": status, "targetLocation": {"row": row, "column": col}},
        "order": {"status": order_status, "orderNumber": "PF-TEST"},
        "personalization": {"type": "VOICE" if voice else "TEXT", "voiceReady": True},
    }


class ProtocolTests(unittest.TestCase):
    def test_start_accepts_legitimate_claimed_paid_job(self):
        self.assertEqual(start_command(payload()), f"START|{JOB_ID}|2|3")

    def test_unpaid_order_cannot_start(self):
        with self.assertRaises(HardwareBridgeError):
            start_command(payload(order_status="PENDING_PAYMENT"))

    def test_unclaimed_order_cannot_start(self):
        with self.assertRaises(HardwareBridgeError):
            start_command(payload(status="WAITING"))

    def test_invalid_rack_is_rejected(self):
        for row in (0, 5, "1", True):
            with self.subTest(row=row), self.assertRaises(HardwareBridgeError):
                start_command(payload(row=row))

    def test_stale_job_id_rejected(self):
        with self.assertRaises(HardwareBridgeError):
            checked_job_id("; curl attacker")

    def test_voice_required_for_voice_orders(self):
        p = payload()
        p["personalization"]["voiceReady"] = False
        with self.assertRaises(HardwareBridgeError):
            start_command(p)

    def test_picking_can_resume_without_restart(self):
        p = payload(status="WAXING")
        self.assertEqual(verify_job(p, allow_in_progress=True)[0], JOB_ID)
        with self.assertRaises(HardwareBridgeError):
            start_command(p)

    def test_cannot_skip_to_unexpected_stage(self):
        backend = Mock()
        with self.assertRaises(HardwareBridgeError):
            handle_event(f"STAGE|{JOB_ID}|WAXING", JOB_ID, backend)
        backend.mark_stage.assert_not_called()

    def test_actual_stage_reports_to_server(self):
        backend = Mock()
        self.assertFalse(handle_event(f"STAGE|{JOB_ID}|PLACING", JOB_ID, backend))
        backend.mark_stage.assert_called_once_with(JOB_ID, "PLACING")

    def test_qr_must_be_actual_scan(self):
        backend = Mock()
        self.assertFalse(handle_event(f"QR|{JOB_ID}|gift://real-scanned-token", JOB_ID, backend))
        backend.associate_qr.assert_called_once_with(JOB_ID, "gift://real-scanned-token")

    def test_event_for_another_job_rejected(self):
        with self.assertRaises(HardwareBridgeError):
            handle_event(f"STAGE|{JOB2}|DONE", JOB_ID, Mock())

    def test_done_requires_backend_confirmation(self):
        backend = Mock()
        self.assertTrue(handle_event(f"STAGE|{JOB_ID}|DONE", JOB_ID, backend))
        backend.mark_stage.assert_called_once_with(JOB_ID, "DONE")

    def test_backend_only_https(self):
        with self.assertRaises(HardwareBridgeError):
            Backend("http://perfumia.test", "key")

    def test_no_key_not_allowed(self):
        with self.assertRaises(HardwareBridgeError):
            Backend("https://perfumia.test", "")

    def test_claim_preserves_full_execution_payload(self):
        backend = Backend("https://perfumia.test", "not-secret-test-key")
        backend.request = Mock(return_value=payload())
        self.assertEqual(backend.claim(), payload())
        backend.request.assert_called_once_with("POST", "/system/hardware/jobs/next")

    def test_empty_queue_does_not_trigger_hardware(self):
        backend = Backend("https://perfumia.test", "not-secret-test-key")
        backend.request = Mock(return_value={"job": None})
        self.assertIsNone(backend.claim())


class PortTests(unittest.TestCase):
    def test_start_ack_matches_claimed_job(self):
        mega = MegaSerial.__new__(MegaSerial)
        mega.command_response = Mock(return_value=f"ACK|{JOB_ID}|STARTED")
        self.assertEqual(mega.start(payload()), JOB_ID)

    def test_wrong_ack_cannot_claim_as_success(self):
        mega = MegaSerial.__new__(MegaSerial)
        mega.command_response = Mock(return_value=f"ACK|{JOB2}|STARTED")
        with self.assertRaises(HardwareBridgeError):
            mega.start(payload())

    def test_complete_clears_only_matching_job(self):
        mega = MegaSerial.__new__(MegaSerial)
        mega.command_response = Mock(return_value=f"ACK|{JOB_ID}|CLEARED")
        mega.clear(JOB_ID)
        mega.command_response.assert_called_once()

    def test_successful_claim_turns_on_led_but_never_reports_done(self):
        backend = Mock()
        backend.active.return_value = None
        backend.claim.return_value = payload()
        port = Mock()
        port.status.return_value = None
        port.start.return_value = JOB_ID
        port.read_line.side_effect = KeyboardInterrupt()
        with self.assertRaises(KeyboardInterrupt):
            run_forever(backend, port, .01)
        port.start.assert_called_once()
        backend.mark_stage.assert_not_called()

    def test_unresolved_claim_is_not_replayed_on_restart(self):
        backend = Mock()
        backend.active.return_value = payload()
        port = Mock()
        port.status.return_value = None
        with patch("hardware_agent.time.sleep", side_effect=KeyboardInterrupt):
            with self.assertRaises(KeyboardInterrupt):
                run_forever(backend, port, .01)
        port.start.assert_not_called()
        backend.claim.assert_not_called()

    def test_recovery_does_not_restart_actuators(self):
        backend = Mock()
        backend.active.return_value = payload(status="PLACING")
        port = Mock()
        port.status.return_value = JOB_ID
        port.read_line.side_effect = KeyboardInterrupt()
        with self.assertRaises(KeyboardInterrupt):
            run_forever(backend, port, .01)
        port.start.assert_not_called()
        backend.claim.assert_not_called()


if __name__ == '__main__':
    unittest.main()

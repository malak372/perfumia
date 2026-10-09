// @ts-nocheck
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

export function ConfirmDialog({ open, onClose, onConfirm, title = 'Confirm action', message, confirmText = 'Confirm', danger = false, busy = false }) {
  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title={title}
      footer={(
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmText}</Button>
        </>
      )}
    >
      <p className="dialog-message">{message}</p>
    </Modal>
  );
}

import Modal from './Modal';

export default function ConfirmModal({ title = 'Are you sure?', message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = true, onConfirm, onClose, busy }) {
  return (
    <Modal title={title} onClose={onClose} width={420}>
      <p className="modal-text">{message}</p>
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{cancelLabel}</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

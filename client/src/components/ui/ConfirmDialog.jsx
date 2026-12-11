import { Modal } from './Modal';
import { Button } from './Button';

/**
 * Confirmation for destructive or irreversible actions. Built on Modal.
 * The cancel button gets initial focus so Enter never confirms by accident.
 *
 * @param {boolean} open
 * @param {string} title
 * @param {ReactNode} description
 * @param {string} confirmLabel
 * @param {'danger'|'primary'} tone
 * @param {boolean} loading  disables dismissal and shows a spinner on confirm
 * @param {() => void} onConfirm
 * @param {() => void} onCancel
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
  children,
}) {
  return (
    <Modal open={open} onClose={onCancel} size="sm" role="alertdialog" dismissible={!loading}>
      <Modal.Header title={title} description={description} hideClose />
      {children && <Modal.Body>{children}</Modal.Body>}
      <Modal.Footer>
        <Button variant="ghost" onClick={onCancel} disabled={loading} data-autofocus>
          {cancelLabel}
        </Button>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

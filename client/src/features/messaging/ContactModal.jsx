import { useState } from 'react';
import { Plus, Trash2, UserRound } from 'lucide-react';
import { Button, Input, Modal } from '@/components/ui';

const blank = () => ({ name: '', phone: '' });
const PHONE = /^\+?[\d\s()-]{5,20}$/;

/** Share one or more contact cards (name + phone), like WhatsApp's "Contact" attachment. */
export function ContactModal({ open, onClose, onSend }) {
  const [rows, setRows] = useState([blank()]);
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);

  const close = () => {
    setRows([blank()]);
    setTouched(false);
    onClose();
  };

  const update = (i, patch) => setRows((r) => r.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));
  const problems = rows.map((r) => ({
    name: r.name.trim() ? null : 'Required',
    phone: PHONE.test(r.phone.trim()) ? null : 'Enter a number with country code',
  }));
  const ok = problems.every((p) => !p.name && !p.phone);

  const send = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!ok) return;
    setSending(true);
    try {
      await onSend(rows.map((r) => ({ name: r.name.trim(), phone: r.phone.trim() })));
      close();
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal open={open} onClose={close} size="md" dismissible={!sending}>
      <form onSubmit={send} noValidate className="flex min-h-0 flex-col">
        <Modal.Header title="Send contact" description="The customer can save the contact or message it in one tap." />
        <Modal.Body className="flex flex-col gap-3">
          {rows.map((row, i) => (
            <div key={i} className="flex items-start gap-3 rounded-card border border-line p-3">
              <div className="mt-6 flex size-9 shrink-0 items-center justify-center rounded-full bg-[#009de2]/10 text-[#009de2]">
                <UserRound aria-hidden="true" className="size-5" strokeWidth={1.75} />
              </div>
              <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Name"
                  value={row.name}
                  onChange={(e) => update(i, { name: e.target.value })}
                  error={touched ? problems[i].name : undefined}
                  maxLength={120}
                  data-autofocus={i === 0 || undefined}
                />
                <Input
                  label="Phone"
                  inputMode="tel"
                  placeholder="+91 98765 43210"
                  value={row.phone}
                  onChange={(e) => update(i, { phone: e.target.value })}
                  error={touched ? problems[i].phone : undefined}
                />
              </div>
              {rows.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  icon={Trash2}
                  aria-label="Remove contact"
                  onClick={() => setRows((r) => r.filter((_, idx) => idx !== i))}
                  className="mt-6"
                />
              )}
            </div>
          ))}
          {rows.length < 5 && (
            <Button variant="ghost" size="sm" icon={Plus} onClick={() => setRows((r) => [...r, blank()])} className="self-start">
              Add another contact
            </Button>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={close} disabled={sending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={sending}>
            Send {rows.length > 1 ? `${rows.length} contacts` : 'contact'}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

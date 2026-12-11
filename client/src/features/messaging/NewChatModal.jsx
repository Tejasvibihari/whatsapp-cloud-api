import { useState } from 'react';
import { Phone } from 'lucide-react';
import { Button, Input, Modal } from '@/components/ui';
import { conversationService } from '@/services/conversationService';

const digitsOf = (value) => value.replace(/[\s\-().+]/g, '').replace(/^00/, '');

/** Start a chat with any WhatsApp number. The first message must be a template. */
export function NewChatModal({ open, onClose, onCreated }) {
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const close = () => {
    if (saving) return;
    setPhone('');
    setName('');
    setError(null);
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!/^[1-9]\d{7,14}$/.test(digitsOf(phone))) {
      setError('Enter the full number with country code, e.g. 91 98765 43210');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const conversation = await conversationService.start({ phone: digitsOf(phone), name: name.trim() });
      setPhone('');
      setName('');
      onCreated(conversation);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={close} size="sm" dismissible={!saving}>
      <form onSubmit={submit} noValidate>
        <Modal.Header title="New chat" description="Message any WhatsApp number. The first message has to be an approved template." />
        <Modal.Body className="flex flex-col gap-4">
          <Input
            label="WhatsApp number"
            icon={Phone}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="91 98765 43210"
            hint="Include the country code."
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={error ?? undefined}
            required
            autoFocus
          />
          <Input label="Name (optional)" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            Open chat
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

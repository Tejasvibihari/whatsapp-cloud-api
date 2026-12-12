import { useState } from 'react';
import { Building2, Check } from 'lucide-react';
import { Alert, Button, Checkbox, Modal, useToast } from '@/components/ui';
import { useAccounts } from '@/hooks/useAccounts';
import { PURPOSES } from '@/services/accountService';
import { flowService } from '@/services/flowService';
import { cn } from '@/utils/cn';

/** Copies (or moves) a flow to a number of another Meta account. */
export function CopyFlowModal({ flow, onClose, onDone }) {
  const toast = useToast();
  const { metas, activeMetaId } = useAccounts();
  // Other Meta accounts; moving within this account is the "Runs on" picker.
  const groups = metas.filter((m) => m.id !== activeMetaId && m.numbers.length > 0);
  const [target, setTarget] = useState(() => {
    const first = groups[0];
    return (first?.numbers.find((n) => n.isDefault) ?? first?.numbers[0])?.id ?? null;
  });
  const [move, setMove] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      const res = await flowService.copy(flow.id, { accountId: target, move });
      toast.success(move ? 'Flow moved' : 'Flow copied', {
        description: `${res.flow.name} is now a draft on ${res.account.name}. Switch to that Meta account to turn it on.`,
      });
      onDone(res);
    } catch (err) {
      toast.error(move ? 'Not moved' : 'Not copied', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} size="md" dismissible={!saving}>
      <Modal.Header title={`Copy “${flow.name}” to another Meta account`} description="Pick the number it should run on. The copy arrives as a draft with every step, setting and translation." />
      <Modal.Body className="flex flex-col gap-4">
        {groups.length === 0 ? (
          <Alert variant="info">Connect another Meta account in Settings to copy flows between accounts. To use this flow on another number of this account, change “Runs on” in the flow list.</Alert>
        ) : (
          <div role="radiogroup" aria-label="Target number" className="flex flex-col gap-4">
            {groups.map((m) => (
              <div key={m.id}>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink-2">
                  <Building2 aria-hidden="true" className="size-3.5 text-ink-3" />
                  {m.name}
                </p>
                <div className="flex flex-col gap-1.5">
                  {m.numbers.map((n) => {
                    const p = PURPOSES[n.purpose] ?? PURPOSES.general;
                    const selected = n.id === target;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setTarget(n.id)}
                        className={cn(
                          'flex items-center gap-3 rounded-card border px-3 py-2 text-left transition-colors',
                          selected ? 'border-accent bg-accent-soft/50' : 'border-line hover:border-line-strong',
                        )}
                      >
                        <span aria-hidden="true" className={cn('size-2 rounded-full', p.dot)} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-mono text-sm text-ink tabular">{n.displayNumber || `ID ${n.phoneNumberId}`}</span>
                          <span className="block text-xs text-ink-3">{[n.name, p.label].filter(Boolean).join(' · ')}</span>
                        </span>
                        {selected && <Check aria-hidden="true" className="size-4 text-accent" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        {groups.length > 0 && (
          <Checkbox
            label="Move instead of copy"
            description="Deletes the flow from this Meta account after copying. Use it when the flow was built on the wrong account."
            checked={move}
            onChange={(e) => setMove(e.target.checked)}
          />
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="primary" onClick={submit} loading={saving} disabled={!target}>
          {move ? 'Move flow' : 'Copy flow'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}


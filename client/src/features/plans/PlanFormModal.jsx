import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, Input, Modal, Select, useToast } from '@/components/ui';
import { planService } from '@/services/planService';

const CYCLE_OPTIONS = [
  { value: 'monthly', label: 'Monthly (30 days)' },
  { value: 'half_yearly', label: 'Half-Yearly (180 days)' },
  { value: 'yearly', label: 'Yearly (365 days)' },
  { value: 'custom', label: 'Custom' },
];

const EMPTY = {
  name: '',
  billingCycle: 'monthly',
  durationDays: '30',
  price: '',
  currency: 'INR',
  pricePerMonthDisplay: '',
  badge: '',
  description: '',
  features: ['All platform features', 'Unlimited numbers & bots'],
  isActive: true,
};

export function PlanFormModal({ open, plan, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(plan);
  const [form, setForm] = useState(EMPTY);
  const [newFeature, setNewFeature] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (plan) {
      setForm({
        name: plan.name || '',
        billingCycle: plan.billingCycle || 'custom',
        durationDays: String(plan.durationDays ?? 30),
        price: String(plan.price ?? ''),
        currency: plan.currency || 'INR',
        pricePerMonthDisplay: plan.pricePerMonthDisplay || '',
        badge: plan.badge || '',
        description: plan.description || '',
        features: Array.isArray(plan.features) ? [...plan.features] : [],
        isActive: plan.isActive !== false,
      });
    } else {
      setForm(EMPTY);
    }
    setNewFeature('');
    setErrors({});
  }, [open, plan]);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleCycleChange = (e) => {
    const cycle = e.target.value;
    const daysMap = { monthly: '30', half_yearly: '180', yearly: '365' };
    setForm((f) => ({
      ...f,
      billingCycle: cycle,
      durationDays: daysMap[cycle] || f.durationDays,
    }));
  };

  const addFeature = () => {
    const trimmed = newFeature.trim();
    if (!trimmed) return;
    setForm((f) => ({ ...f, features: [...f.features, trimmed] }));
    setNewFeature('');
  };

  const removeFeature = (idx) => {
    setForm((f) => ({ ...f, features: f.features.filter((_, i) => i !== idx) }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.name.trim()) found.name = 'Plan name is required';
    const price = Number(form.price);
    if (form.price === '' || !Number.isFinite(price) || price < 0) {
      found.price = 'Enter a valid non-negative price';
    }
    const days = Number(form.durationDays);
    if (!Number.isInteger(days) || days < 1) {
      found.durationDays = 'Duration must be at least 1 day';
    }

    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        billingCycle: form.billingCycle,
        durationDays: days,
        price,
        currency: form.currency.trim().toUpperCase() || 'INR',
        pricePerMonthDisplay: form.pricePerMonthDisplay.trim(),
        badge: form.badge.trim(),
        description: form.description.trim(),
        features: form.features.map((f) => f.trim()).filter(Boolean),
        isActive: form.isActive,
      };
      const saved = isEdit
        ? await planService.update(plan._id, payload)
        : await planService.create(payload);
      toast.success(isEdit ? 'Plan updated' : 'Plan created', {
        description: `${saved.name} (${saved.currency} ${saved.price})`,
      });
      onSaved(saved);
      onClose();
    } catch (err) {
      toast.error('Could not save plan', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} dismissible={!saving} size="lg">
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
        <Modal.Header
          title={isEdit ? `Edit plan: ${plan.name}` : 'Create subscription plan'}
          description="Configure pricing, duration, and features. You can add or update features anytime."
        />
        <Modal.Body className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Plan name"
              placeholder="Quarterly"
              value={form.name}
              onChange={setField('name')}
              error={errors.name}
              disabled={saving}
              required
            />
            <Select
              label="Billing cycle"
              options={CYCLE_OPTIONS}
              value={form.billingCycle}
              onChange={handleCycleChange}
              disabled={saving}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Price"
              type="number"
              min={0}
              placeholder="2000"
              value={form.price}
              onChange={setField('price')}
              error={errors.price}
              disabled={saving}
              required
            />
            <Input
              label="Currency"
              placeholder="INR"
              value={form.currency}
              onChange={setField('currency')}
              disabled={saving}
            />
            <Input
              label="Duration (days)"
              type="number"
              min={1}
              value={form.durationDays}
              onChange={setField('durationDays')}
              error={errors.durationDays}
              disabled={saving}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Badge (optional)"
              placeholder="SAVE ₹2,000"
              value={form.badge}
              onChange={setField('badge')}
              disabled={saving}
            />
            <Input
              label="Monthly rate text (optional)"
              placeholder="Just ₹1,667 / month"
              value={form.pricePerMonthDisplay}
              onChange={setField('pricePerMonthDisplay')}
              disabled={saving}
            />
          </div>

          <Input
            label="Description (optional)"
            placeholder="Billed every 6 months"
            value={form.description}
            onChange={setField('description')}
            disabled={saving}
          />

          <div className="flex flex-col gap-2 rounded-card border border-line bg-surface-2/40 p-4">
            <span className="text-sm font-medium text-ink">Plan features</span>
            <div className="flex gap-2">
              <Input
                label="Add feature"
                hideLabel
                placeholder="e.g. Priority + dedicated manager"
                value={newFeature}
                onChange={(e) => setNewFeature(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addFeature();
                  }
                }}
                disabled={saving}
              />
              <Button
                type="button"
                variant="ghost"
                icon={Plus}
                onClick={addFeature}
                disabled={saving || !newFeature.trim()}
              >
                Add
              </Button>
            </div>

            {form.features.length > 0 && (
              <ul className="mt-1 flex flex-col gap-1.5">
                {form.features.map((feat, idx) => (
                  <li
                    key={`${feat}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-control border border-line bg-surface px-3 py-1.5 text-sm text-ink"
                  >
                    <span>{feat}</span>
                    <button
                      type="button"
                      onClick={() => removeFeature(idx)}
                      className="text-ink-3 hover:text-danger transition cursor-pointer"
                      aria-label={`Remove ${feat}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              disabled={saving}
              className="size-4 rounded border-line accent-accent"
            />
            Active (available to assign to admins)
          </label>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            {isEdit ? 'Save changes' : 'Create plan'}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

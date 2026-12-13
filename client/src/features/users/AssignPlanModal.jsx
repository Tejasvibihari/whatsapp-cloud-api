import { useEffect, useState } from 'react';
import { Button, Input, Modal, Select, useToast } from '@/components/ui';
import { planService } from '@/services/planService';
import { userService } from '@/services/userService';

function toDateInput(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function addDays(dateStr, days) {
  const d = new Date(dateStr || Date.now());
  d.setDate(d.getDate() + Number(days || 30));
  return d.toISOString().slice(0, 10);
}

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'trial', label: 'Trial' },
  { value: 'expired', label: 'Expired' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'none', label: 'No Plan (Restrict access)' },
];

export function AssignPlanModal({ open, user, onClose, onUpdated }) {
  const toast = useToast();
  const [plans, setPlans] = useState([]);
  const [planId, setPlanId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [subscriptionStatus, setSubscriptionStatus] = useState('active');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    planService
      .listAll()
      .then((list) => setPlans(list || []))
      .catch(() => setPlans([]));
  }, [open]);

  useEffect(() => {
    if (!open || !user) return;
    const currentPlanId = user.plan?._id || user.plan || '';
    const today = new Date().toISOString().slice(0, 10);
    setPlanId(currentPlanId);
    setStartDate(toDateInput(user.planStartDate) || today);
    setEndDate(toDateInput(user.planEndDate) || addDays(today, 30));
    setSubscriptionStatus(
      user.subscriptionStatus && user.subscriptionStatus !== 'none'
        ? user.subscriptionStatus
        : 'active'
    );
  }, [open, user]);

  const handlePlanChange = (e) => {
    const nextId = e.target.value;
    setPlanId(nextId);
    const selected = plans.find((p) => p._id === nextId);
    if (selected) {
      const baseStart = startDate || new Date().toISOString().slice(0, 10);
      setStartDate(baseStart);
      setEndDate(addDays(baseStart, selected.durationDays));
      if (subscriptionStatus === 'none' || subscriptionStatus === 'cancelled') {
        setSubscriptionStatus('active');
      }
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (subscriptionStatus !== 'none' && subscriptionStatus !== 'cancelled' && !planId) {
      toast.error('Select a plan');
      return;
    }
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      toast.error('End date must be on or after the start date');
      return;
    }

    setSaving(true);
    try {
      const updated = await userService.assignPlan(user.id, {
        planId: planId || null,
        planStartDate: startDate ? new Date(`${startDate}T00:00:00`).toISOString() : null,
        planEndDate: endDate ? new Date(`${endDate}T23:59:59`).toISOString() : null,
        subscriptionStatus,
      });
      toast.success('Admin plan updated', {
        description: `${updated.name} — ${updated.plan?.name || 'No plan'}`,
      });
      onUpdated(updated);
      onClose();
    } catch (err) {
      toast.error('Could not update plan', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const planOptions = plans.map((p) => ({
    value: p._id,
    label: `${p.name} (${p.currency === 'INR' ? '₹' : p.currency}${p.price} / ${p.durationDays}d)`,
  }));

  return (
    <Modal open={open} onClose={onClose} dismissible={!saving}>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
        <Modal.Header
          title="Manage plan & validity"
          description={user ? `Configure subscription plan and active dates for ${user.name}.` : ''}
        />
        <Modal.Body className="flex flex-col gap-4">
          <Select
            label="Plan"
            placeholder="Select a plan"
            options={planOptions}
            value={planId}
            onChange={handlePlanChange}
            disabled={saving}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Plan start date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              disabled={saving}
            />
            <Input
              label="Plan end date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              disabled={saving}
            />
          </div>
          <Select
            label="Subscription status"
            options={STATUS_OPTIONS}
            value={subscriptionStatus}
            onChange={(e) => setSubscriptionStatus(e.target.value)}
            disabled={saving}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            Save plan
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

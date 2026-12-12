import { useState } from 'react';
import { Button, Modal, Select, SkeletonText, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { StepIndicator } from '@/components/common/StepIndicator';
import { useAsync } from '@/hooks/useAsync';
import { useAccounts } from '@/hooks/useAccounts';
import { numberLabel } from '@/services/accountService';
import { campaignService } from '@/services/campaignService';
import { templateService } from '@/services/templateService';
import { formatNumber } from '@/utils/format';
import { AudienceStep, ReviewStep, ScheduleStep, TemplateStep } from './CampaignSteps';
import { CONTACT_WINDOWS, EMPTY_PICK, describeAudience, pickCount, pickPayload } from './audienceSelection';

const STEPS = ['Template', 'Audience', 'Schedule', 'Review'];
const EMPTY = {
  name: '',
  templateId: null,
  variables: [],
  company: EMPTY_PICK,
  companyLeads: EMPTY_PICK,
  leads: EMPTY_PICK,
  contactDays: null, // null = inbox contacts not included
  sendNow: true,
  scheduledAt: '',
};

function validate(step, form, estimate) {
  const e = {};
  if (step === 0) {
    if (!form.templateId) e.templateId = 'Choose a template to continue.';
    const missing = form.variables.findIndex((v) => !v.value.trim());
    if (missing >= 0) {
      e.variables =
        form.variables[missing].kind === 'text'
          ? `Fill in {{${missing + 1}}}.`
          : `Add a fallback for {{${missing + 1}}}, used when a customer has no name.`;
    }
  }
  if (step === 1 && estimate === 0) {
    e.audience = 'Pick at least one customer, lead or inbox contact.';
  }
  if (step === 2) {
    if (!form.name.trim()) e.name = 'Give the campaign a name';
    if (!form.sendNow) {
      if (!form.scheduledAt) e.scheduledAt = 'Pick a date and time';
      else if (new Date(form.scheduledAt) <= new Date(Date.now() + 5 * 60000)) e.scheduledAt = 'Pick a time at least 5 minutes from now';
    }
  }
  return e;
}

/** Four-step wizard: template → audience → schedule → review. Mounted only while open. */
export function CreateCampaignModal({ onClose, onCreated }) {
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const { activeMeta, activeNumberId } = useAccounts();
  // "Send from": any number of the selected Meta account (templates belong to the Meta account).
  const numbers = (activeMeta?.numbers ?? []).filter((n) => n.onMeta !== false);
  const [fromId, setFromId] = useState(activeNumberId);
  const from = numbers.find((n) => n.id === fromId);
  const fromLabel = from ? [from.displayNumber, from.name].filter(Boolean).join(' · ') : '';

  const templates = useAsync(() => templateService.list({ status: 'approved' }), []);
  const contacts = useAsync(() => campaignService.contactAudiences(fromId), [fromId]);

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const template = templates.data?.find((t) => t.id === form.templateId);
  const contactKey = CONTACT_WINDOWS.find((w) => w.days === form.contactDays)?.key;
  const contactCount = form.contactDays == null ? 0 : contacts.data?.[contactKey] ?? 0;
  // Upper bound: a number in more than one list is only messaged once.
  const estimate = pickCount(form.company) + pickCount(form.companyLeads) + pickCount(form.leads) + contactCount;

  const pickTemplate = (id) => {
    const t = templates.data.find((x) => x.id === id);
    setForm((f) => ({ ...f, templateId: id, variables: Array.from({ length: t?.variableCount ?? 0 }, () => ({ kind: 'text', value: '' })) }));
  };

  const next = () => {
    const found = validate(step, form, estimate);
    setErrors(found);
    if (Object.keys(found).length === 0) setStep((s) => s + 1);
  };

  const submit = async () => {
    setSaving(true);
    try {
      const selection = {
        company: pickPayload(form.company, 'userIds'),
        companyLeads: pickPayload(form.companyLeads, 'ids'),
        leads: pickPayload(form.leads, 'ids'),
        contacts: form.contactDays == null ? null : { days: form.contactDays },
      };
      const audience = { label: describeAudience(form), selection };
      const created = await campaignService.create({
        fromAccountId: fromId,
        name: form.name.trim(),
        templateId: form.templateId,
        variables: form.variables,
        audience,
        sendNow: form.sendNow,
        scheduledAt: form.sendNow ? null : new Date(form.scheduledAt).toISOString(),
      });
      if (created.status === 'failed') {
        toast.error('Broadcast didn’t start', { description: created.failureReason });
      } else {
        toast.success(form.sendNow ? 'Broadcast is sending' : 'Broadcast scheduled', {
          description: `${created.name} · ${formatNumber(created.recipients)} recipients`,
        });
      }
      onCreated(created);
      onClose();
    } catch (err) {
      toast.error('Broadcast not created', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const body = () => {
    if (step === 0) {
      if (templates.error) return <ErrorState error={templates.error} onRetry={templates.reload} what="templates" />;
      if (!templates.data) return <SkeletonText lines={6} label="Loading templates from WhatsApp" />;
      return (
        <div className="flex flex-col gap-5">
          <Select
            label="Send from"
            options={numbers.map((n) => ({ value: n.id, label: [n.displayNumber || `ID ${n.phoneNumberId}`, n.name].filter(Boolean).join(' · ') }))}
            value={fromId ?? ''}
            onChange={(e) => setFromId(e.target.value)}
            hint={`Numbers of ${activeMeta?.name ?? 'this Meta account'}. Replies come back to this number’s inbox.`}
            className="max-w-sm"
          />
          <TemplateStep templates={templates.data} form={form} setField={setField} onPickTemplate={pickTemplate} errors={errors} />
        </div>
      );
    }
    if (step === 1) return <AudienceStep form={form} setField={setField} error={errors.audience} contacts={contacts} estimate={estimate} />;
    if (step === 2) return <ScheduleStep form={form} setField={setField} errors={errors} />;
    return <ReviewStep form={form} template={template} estimate={estimate} fromLabel={fromLabel} />;
  };

  return (
    <Modal open onClose={onClose} size="xl" dismissible={!saving}>
      <Modal.Header
        title="New broadcast"
        description={`From ${numberLabel(from) || 'the selected number'} on ${activeMeta?.name ?? 'this Meta account'}. Send an approved template to customers, Repairo Moto leads, your leads and inbox contacts.`}
      />
      <div className="border-b border-line px-5 py-3">
        <StepIndicator steps={STEPS} current={step} />
      </div>
      <Modal.Body className="min-h-80">{body()}</Modal.Body>
      <Modal.Footer className="justify-between">
        <Button variant="ghost" onClick={step === 0 ? onClose : () => setStep((s) => s - 1)} disabled={saving}>
          {step === 0 ? 'Cancel' : 'Back'}
        </Button>
        {step < STEPS.length - 1 ? (
          <Button variant="primary" onClick={next} disabled={step === 0 && !templates.data?.some((t) => t.sendable)}>
            Continue
          </Button>
        ) : (
          <Button variant="primary" onClick={submit} loading={saving}>
            {form.sendNow ? `Send to ${formatNumber(estimate)}` : 'Schedule broadcast'}
          </Button>
        )}
      </Modal.Footer>
    </Modal>
  );
}

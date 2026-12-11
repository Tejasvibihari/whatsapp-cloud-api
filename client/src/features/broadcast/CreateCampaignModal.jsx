import { useState } from 'react';
import { useAccess } from '@/hooks/useAccess';
import { Button, Modal, SkeletonText, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { StepIndicator } from '@/components/common/StepIndicator';
import { useAsync } from '@/hooks/useAsync';
import { campaignService } from '@/services/campaignService';
import { templateService } from '@/services/templateService';
import { formatNumber } from '@/utils/format';
import { AudienceStep, ReviewStep, ScheduleStep, TemplateStep } from './CampaignSteps';
import { EMPTY_COMPANY_AUDIENCE, companyAudienceCount, companySelection, describeCompanyAudience } from './audienceSelection';

const STEPS = ['Template', 'Audience', 'Schedule', 'Review'];
const EMPTY = { name: '', templateId: null, audienceSource: 'tags', audience: [], company: EMPTY_COMPANY_AUDIENCE, sendNow: true, scheduledAt: '' };

function validate(step, form) {
  const e = {};
  if (step === 0 && !form.templateId) e.templateId = 'Choose a template to continue.';
  if (step === 1 && form.audienceSource === 'tags' && form.audience.length === 0) e.audience = 'Choose at least one tag to build the audience.';
  if (step === 1 && form.audienceSource === 'company' && companyAudienceCount(form.company) === 0) e.audience = 'Pick at least one customer, or select all.';
  if (step === 2) {
    if (!form.name.trim()) e.name = 'Give the campaign a name';
    if (!form.sendNow) {
      if (!form.scheduledAt) e.scheduledAt = 'Pick a date and time';
      else if (new Date(form.scheduledAt) <= new Date(Date.now() + 5 * 60000)) e.scheduledAt = 'Pick a time at least 5 minutes from now';
    }
  }
  return e;
}

/** Four-step wizard: template → audience → schedule → review. */
export function CreateCampaignModal({ open, onClose, onCreated }) {
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const templates = useAsync(() => (open ? templateService.list({ status: 'approved' }) : Promise.resolve(null)), [open]);
  const audiences = useAsync(() => (open ? campaignService.audiences() : Promise.resolve(null)), [open]);

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleTag = (tag) => setField('audience', form.audience.includes(tag) ? form.audience.filter((t) => t !== tag) : [...form.audience, tag]);
  const { can } = useAccess();
  const estimate = form.audienceSource === 'company' ? companyAudienceCount(form.company) : campaignService.estimateRecipients(form.audience);
  const template = templates.data?.find((t) => t.id === form.templateId);

  const close = () => {
    onClose();
    setStep(0);
    setForm(EMPTY);
    setErrors({});
  };

  const next = () => {
    const found = validate(step, form);
    setErrors(found);
    if (Object.keys(found).length === 0) setStep((s) => s + 1);
  };

  const submit = async () => {
    setSaving(true);
    try {
      const company =
        form.audienceSource === 'company'
          ? { recipients: estimate, audienceLabel: describeCompanyAudience(form.company), companySelection: companySelection(form.company) }
          : {};
      const created = await campaignService.create({ ...form, ...company, scheduledAt: form.sendNow ? null : new Date(form.scheduledAt).toISOString() });
      toast.success(form.sendNow ? 'Campaign is sending' : 'Campaign scheduled', { description: `${created.name} · ${formatNumber(created.recipients)} recipients` });
      onCreated(created);
      close();
    } catch (err) {
      toast.error('Campaign not created', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const body = () => {
    if (step === 0) {
      if (templates.error) return <ErrorState error={templates.error} onRetry={templates.reload} what="templates" />;
      if (!templates.data) return <SkeletonText lines={6} label="Loading templates" />;
      return <TemplateStep templates={templates.data} form={form} setField={setField} error={errors.templateId} />;
    }
    if (step === 1)
      return <AudienceStep audiences={audiences.data} loading={audiences.loading} loadError={audiences.error} onRetry={audiences.reload} form={form} setField={setField} toggleTag={toggleTag} estimate={estimate} error={errors.audience} companyAllowed={can('company.read')} />;
    if (step === 2) return <ScheduleStep form={form} setField={setField} errors={errors} />;
    return <ReviewStep form={form} template={template} estimate={estimate} />;
  };

  return (
    <Modal open={open} onClose={close} size="xl" dismissible={!saving}>
      <Modal.Header title="New broadcast" description="Send an approved template to tagged contacts or to customers from your company database." />
      <div className="border-b border-line px-5 py-3">
        <StepIndicator steps={STEPS} current={step} />
      </div>
      <Modal.Body className="min-h-80">{body()}</Modal.Body>
      <Modal.Footer className="justify-between">
        <Button variant="ghost" onClick={step === 0 ? close : () => setStep((s) => s - 1)} disabled={saving}>
          {step === 0 ? 'Cancel' : 'Back'}
        </Button>
        {step < STEPS.length - 1 ? (
          <Button variant="primary" onClick={next}>
            Continue
          </Button>
        ) : (
          <Button variant="primary" onClick={submit} loading={saving}>
            {form.sendNow ? `Send to ${formatNumber(estimate)}` : 'Schedule campaign'}
          </Button>
        )}
      </Modal.Footer>
    </Modal>
  );
}

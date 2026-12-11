import { Alert, Checkbox, Input, SkeletonText } from '@/components/ui';
import { cn } from '@/utils/cn';
import { CompanyAudience } from './CompanyAudience';
import { describeCompanyAudience } from './audienceSelection';
import { ErrorState } from '@/components/common/ErrorState';
import { formatDateTime, formatNumber } from '@/utils/format';
import { TemplateOptions } from '@/features/templates/TemplateOptions';
import { TemplatePreview } from '@/features/templates/TemplatePreview';

export function TemplateStep({ templates, form, setField, error }) {
  const selected = templates.find((t) => t.id === form.templateId);
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div>
        {error && <Alert variant="error" className="mb-3">{error}</Alert>}
        <TemplateOptions templates={templates} value={form.templateId} onChange={(id) => setField('templateId', id)} name="campaign-template" />
      </div>
      <div>
        <p className="mb-2 text-xs text-ink-3">Preview with sample values</p>
        {selected ? <TemplatePreview template={selected} /> : <p className="rounded-card bg-sunken p-6 text-center text-[13px] text-ink-3">Choose a template to preview it</p>}
      </div>
    </div>
  );
}

const SOURCES = [
  { id: 'tags', label: 'Contact tags', hint: 'Opted-in contacts in this platform' },
  { id: 'company', label: 'Company customers', hint: 'Users registered in your app / website' },
];

export function AudienceStep({ form, setField, error, companyAllowed, ...tagProps }) {
  const source = companyAllowed ? form.audienceSource : 'tags';
  return (
    <div className="flex flex-col gap-4">
      {companyAllowed && (
        <div role="radiogroup" aria-label="Audience source" className="grid gap-2 sm:grid-cols-2">
          {SOURCES.map((s) => (
            <label
              key={s.id}
              className={cn(
                'flex cursor-pointer flex-col rounded-control border px-3 py-2.5 transition-colors',
                source === s.id ? 'border-accent bg-accent-soft/50' : 'border-line hover:border-line-strong',
              )}
            >
              <input type="radio" name="audience-source" className="sr-only" checked={source === s.id} onChange={() => setField('audienceSource', s.id)} />
              <span className="text-sm text-ink">{s.label}</span>
              <span className="text-xs text-ink-3">{s.hint}</span>
            </label>
          ))}
        </div>
      )}
      {error && <Alert variant="error">{error}</Alert>}
      {source === 'company' ? (
        <CompanyAudience value={form.company} onChange={(v) => setField('company', v)} />
      ) : (
        <TagAudience form={form} {...tagProps} />
      )}
    </div>
  );
}

function TagAudience({ audiences, loading, loadError, onRetry, form, toggleTag, estimate }) {
  if (loadError) return <ErrorState error={loadError} onRetry={onRetry} what="audience segments" />;
  if (loading || !audiences) return <SkeletonText lines={6} label="Loading segments" />;
  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-3 text-[13px] text-ink-2">Send to opted-in contacts with any of these tags</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {audiences.tags.map(({ tag, count }) => (
            <div key={tag} className="flex items-center justify-between rounded-control border border-line px-3 py-2">
              <Checkbox label={tag} checked={form.audience.includes(tag)} onChange={() => toggleTag(tag)} />
              <span className="font-mono text-xs text-ink-3 tabular">{formatNumber(count)}</span>
            </div>
          ))}
        </div>
      </fieldset>
      <p className="flex items-baseline justify-between border-t border-line pt-3 text-[13px] text-ink-2" aria-live="polite">
        Estimated recipients
        <span className="font-mono text-base text-ink tabular">{formatNumber(estimate)}</span>
      </p>
      <p className="text-xs text-ink-3">Contacts in more than one tag are counted once. Contacts who opted out are always excluded.</p>
    </div>
  );
}

export function ScheduleStep({ form, setField, errors }) {
  return (
    <div className="flex max-w-md flex-col gap-5">
      <Input label="Campaign name" value={form.name} onChange={(e) => setField('name', e.target.value)} error={errors.name} hint="Only your team sees this" required />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-medium text-ink">When to send</legend>
        {[
          { value: true, label: 'Send now', hint: 'Starts within a minute of creating the campaign' },
          { value: false, label: 'Schedule', hint: 'Times are in India Standard Time (IST)' },
        ].map((o) => (
          <label key={o.label} className="flex cursor-pointer items-start gap-3 rounded-control border border-line px-3 py-2.5 has-checked:border-accent has-checked:bg-accent-soft/50">
            <input type="radio" name="send-when" checked={form.sendNow === o.value} onChange={() => setField('sendNow', o.value)} className="mt-1 size-3.5 accent-[var(--color-accent)]" />
            <span>
              <span className="block text-sm text-ink">{o.label}</span>
              <span className="block text-xs text-ink-3">{o.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {!form.sendNow && (
        <Input type="datetime-local" label="Send at" value={form.scheduledAt} onChange={(e) => setField('scheduledAt', e.target.value)} error={errors.scheduledAt} required />
      )}
    </div>
  );
}

export function ReviewStep({ form, template, estimate }) {
  const rows = [
    ['Campaign', form.name],
    ['Template', <span key="t" className="font-mono">{template?.name}</span>],
    ['Audience', form.audienceSource === 'company' ? describeCompanyAudience(form.company) : form.audience.join(', ')],
    ['Recipients', <span key="r" className="font-mono tabular">{formatNumber(estimate)}</span>],
    ['Send', form.sendNow ? 'Immediately' : formatDateTime(new Date(form.scheduledAt).toISOString())],
  ];
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <dl className="divide-y divide-line text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex gap-4 py-2.5">
            <dt className="w-28 shrink-0 text-ink-3">{k}</dt>
            <dd className="min-w-0 text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      {template && <TemplatePreview template={template} />}
      {template?.category === 'marketing' && (
        <Alert variant="info" className="md:col-span-2">
          Marketing templates are billed per delivered message, and Meta may limit how many marketing messages one person receives.
        </Alert>
      )}
    </div>
  );
}

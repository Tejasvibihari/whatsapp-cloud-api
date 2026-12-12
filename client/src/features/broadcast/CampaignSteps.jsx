import { useState } from 'react';
import { FileText } from 'lucide-react';
import { Alert, Badge, EmptyState, Input, Select, SkeletonText } from '@/components/ui';
import { cn } from '@/utils/cn';
import { useAsync } from '@/hooks/useAsync';
import { companyService } from '@/services/companyService';
import { leadService } from '@/services/leadService';
import { PeoplePicker } from './PeoplePicker';
import { humanize, statusLabel, vehicleText } from '@/features/companyLeads/leadStatus';
import { CONTACT_WINDOWS, describeAudience, pickCount, previewValues } from './audienceSelection';
import { ErrorState } from '@/components/common/ErrorState';
import { formatDateTime, formatNumber } from '@/utils/format';
import { TemplateOptions } from '@/features/templates/TemplateOptions';
import { TemplatePreview } from '@/features/templates/TemplatePreview';

const VARIABLE_KINDS = [
  { value: 'text', label: 'Same text for everyone' },
  { value: 'name', label: 'Customer’s full name' },
  { value: 'first_name', label: 'Customer’s first name' },
];

export function TemplateStep({ templates, form, setField, onPickTemplate, errors }) {
  const sendable = templates.filter((t) => t.sendable);
  const blocked = templates.length - sendable.length;
  const selected = sendable.find((t) => t.id === form.templateId);

  if (sendable.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No approved templates to send"
        description={
          blocked
            ? `${blocked} approved template${blocked === 1 ? '' : 's'} use features broadcasts don’t support yet (media headers, OTP, dynamic links). Create a text template in Meta WhatsApp Manager.`
            : 'Create a template in Meta WhatsApp Manager. It appears here once Meta approves it.'
        }
      />
    );
  }

  const setVar = (i, patch) => setField('variables', form.variables.map((v, j) => (j === i ? { ...v, ...patch } : v)));

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div>
        {errors.templateId && <Alert variant="error" className="mb-3">{errors.templateId}</Alert>}
        <TemplateOptions templates={sendable} value={form.templateId} onChange={onPickTemplate} name="campaign-template" />
        {blocked > 0 && (
          <p className="mt-3 text-xs text-ink-3">
            {blocked} approved template{blocked === 1 ? ' is' : 's are'} hidden because {blocked === 1 ? 'it uses' : 'they use'} media headers, OTP or dynamic links.
          </p>
        )}
      </div>
      <div className="flex flex-col gap-4">
        <div>
          <p className="mb-2 text-xs text-ink-3">Preview</p>
          {selected ? (
            <TemplatePreview template={selected} values={previewValues(selected, form.variables)} />
          ) : (
            <p className="rounded-card bg-sunken p-6 text-center text-[13px] text-ink-3">Choose a template to preview it</p>
          )}
        </div>
        {selected?.variableCount > 0 && (
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-[13px] font-medium text-ink">Fill in the variables</legend>
            {errors.variables && <Alert variant="error">{errors.variables}</Alert>}
            {form.variables.map((v, i) => (
              <div key={i} className="grid gap-2 rounded-control border border-line p-3 sm:grid-cols-[auto_1fr]">
                <span className="pt-2 font-mono text-xs text-ink-2">{`{{${i + 1}}}`}</span>
                <div className="flex flex-col gap-2">
                  <Select label={`Variable ${i + 1} value`} hideLabel options={VARIABLE_KINDS} value={v.kind} onChange={(e) => setVar(i, { kind: e.target.value })} />
                  <Input
                    label={v.kind === 'text' ? `Text for {{${i + 1}}}` : 'If the customer has no name'}
                    hideLabel={v.kind === 'text'}
                    placeholder={v.kind === 'text' ? selected.sample[i] || 'Text' : 'Customer'}
                    value={v.value}
                    onChange={(e) => setVar(i, { value: e.target.value })}
                  />
                </div>
              </div>
            ))}
          </fieldset>
        )}
      </div>
    </div>
  );
}

const TABS = [
  { id: 'company', label: 'Company customers', hint: 'Registered in your app' },
  { id: 'companyLeads', label: 'Repairo Moto leads', hint: 'From the company admin panel' },
  { id: 'leads', label: 'Your leads', hint: 'Imported or added here' },
  { id: 'contacts', label: 'Inbox contacts', hint: 'Messaged your number' },
];

/**
 * Recipients can come from any mix of the three lists. Each tab keeps its own
 * selection; the total adds them up (a number in two lists gets one message).
 */
export function AudienceStep({ form, setField, error, contacts, estimate }) {
  const [tab, setTab] = useState('company');
  const counts = {
    company: pickCount(form.company),
    companyLeads: pickCount(form.companyLeads),
    leads: pickCount(form.leads),
    contacts: form.contactDays == null ? 0 : contacts.data?.[CONTACT_WINDOWS.find((w) => w.days === form.contactDays)?.key] ?? 0,
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Audience source" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-start justify-between gap-2 rounded-control border px-3 py-2.5 text-left transition-colors',
              tab === t.id ? 'border-accent bg-accent-soft/50' : 'border-line hover:border-line-strong',
            )}
          >
            <span>
              <span className="block text-sm text-ink">{t.label}</span>
              <span className="block text-xs text-ink-3">{t.hint}</span>
            </span>
            {counts[t.id] > 0 && <Badge tone="accent">{formatNumber(counts[t.id])}</Badge>}
          </button>
        ))}
      </div>
      {error && <Alert variant="error">{error}</Alert>}

      <div role="tabpanel">
        {tab === 'company' && <CompanyPanel value={form.company} onChange={(v) => setField('company', v)} />}
        {tab === 'companyLeads' && <CompanyLeadsPanel value={form.companyLeads} onChange={(v) => setField('companyLeads', v)} />}
        {tab === 'leads' && <LeadsPanel value={form.leads} onChange={(v) => setField('leads', v)} />}
        {tab === 'contacts' && <ContactAudience {...contacts} days={form.contactDays} onChange={(d) => setField('contactDays', d)} />}
      </div>

      <p className="flex items-baseline justify-between border-t border-line pt-3 text-[13px] text-ink-2" aria-live="polite">
        <span>
          Total recipients
          {Object.values(counts).filter(Boolean).length > 1 && <span className="ml-1 text-xs text-ink-3">(numbers in more than one list get one message)</span>}
        </span>
        <span className="font-mono text-base text-ink tabular">{formatNumber(estimate)}</span>
      </p>
      <p className="text-xs text-ink-3">Numbers saved without a country code get +91. Only message people who agreed to hear from you on WhatsApp.</p>
    </div>
  );
}

function CompanyPanel({ value, onChange }) {
  const status = useAsync(() => companyService.status(), []);
  const cities = useAsync(() => companyService.cities().catch(() => []), []);
  if (status.data && !status.data.connected) {
    return (
      <Alert variant="warning" title="Company database not connected">
        Set EXTERNAL_DB_URI on the server to send broadcasts to your app’s customers. {status.data.error}
      </Alert>
    );
  }
  return (
    <PeoplePicker
      noun="customers"
      value={value}
      onChange={onChange}
      fetchPage={({ search, city, page, limit }) => companyService.users({ search, city, page, limit })}
      filters={[{ key: 'city', label: 'City', placeholder: 'All cities', options: (cities.data ?? []).map((c) => ({ value: c, label: c })) }]}
      columns={[{ header: 'City', className: 'hidden sm:table-cell', render: (u) => u.city || '—' }]}
      unavailable={(u) => (u.waId ? null : 'No valid number')}
    />
  );
}

function CompanyLeadsPanel({ value, onChange }) {
  const status = useAsync(() => companyService.status(), []);
  const facets = useAsync(() => companyService.leadFacets().catch(() => null), []);
  if (status.data && !status.data.connected) {
    return (
      <Alert variant="warning" title="Company database not connected">
        Set EXTERNAL_DB_URI on the server to send broadcasts to Repairo Moto leads. {status.data.error}
      </Alert>
    );
  }
  const opts = (list, label = (x) => x) => (list ?? []).map((x) => ({ value: x, label: label(x) }));
  return (
    <PeoplePicker
      noun="Repairo Moto leads"
      searchPlaceholder="Name, mobile, bike or city"
      value={value}
      onChange={onChange}
      fetchPage={({ search, status: s, city, source, page, limit }) => companyService.leads({ search, status: s, city, source, page, limit })}
      filters={[
        { key: 'status', label: 'Status', placeholder: 'Any status', options: opts(facets.data?.statuses, statusLabel) },
        { key: 'city', label: 'City', placeholder: 'All cities', options: opts(facets.data?.cities) },
        { key: 'source', label: 'Source', placeholder: 'Any source', options: opts(facets.data?.sources, humanize) },
      ]}
      columns={[
        { header: 'Bike', className: 'hidden md:table-cell', render: (l) => vehicleText(l.vehicle) || '—' },
        { header: 'Status', className: 'hidden sm:table-cell', render: (l) => statusLabel(l.status) },
      ]}
      unavailable={(l) => (l.waId ? null : 'No valid number')}
    />
  );
}

function LeadsPanel({ value, onChange }) {
  const facets = useAsync(() => leadService.facets(), []);
  if (facets.data && facets.data.total === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No leads yet"
        description="Import leads from Excel or add them on the Leads page, then pick them here."
      />
    );
  }
  return (
    <PeoplePicker
      noun="leads"
      searchPlaceholder="Name, number, email or city"
      value={value}
      onChange={onChange}
      fetchPage={({ search, tag, city, page, limit }) => leadService.list({ search, tag, city, page, limit, optedOut: false })}
      filters={[
        { key: 'tag', label: 'Tag', placeholder: 'All tags', options: (facets.data?.tags ?? []).map((t) => ({ value: t, label: t })) },
        { key: 'city', label: 'City', placeholder: 'All cities', options: (facets.data?.cities ?? []).map((c) => ({ value: c, label: c })) },
      ]}
      columns={[
        { header: 'Tags', className: 'hidden md:table-cell', render: (l) => (l.tags.length ? l.tags.join(', ') : '—') },
        { header: 'City', className: 'hidden sm:table-cell', render: (l) => l.city || '—' },
      ]}
    />
  );
}

function ContactAudience({ data, error, reload, days, onChange }) {
  if (error) return <ErrorState error={error} onRetry={reload} what="inbox contacts" />;
  if (!data) return <SkeletonText lines={4} label="Counting contacts" />;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-[13px] text-ink-2">Also send to people in your inbox</legend>
      <label className="flex cursor-pointer items-center gap-3 rounded-control border border-line px-3 py-2.5 has-checked:border-accent has-checked:bg-accent-soft/50">
        <input type="radio" name="contact-window" checked={days == null} onChange={() => onChange(null)} className="size-3.5 accent-[var(--color-accent)]" />
        <span className="text-sm text-ink">Don’t include inbox contacts</span>
      </label>
      {CONTACT_WINDOWS.map((w) => (
        <label key={w.key} className="flex cursor-pointer items-center justify-between gap-3 rounded-control border border-line px-3 py-2.5 has-checked:border-accent has-checked:bg-accent-soft/50">
          <span className="flex items-center gap-3">
            <input type="radio" name="contact-window" checked={days === w.days} onChange={() => onChange(w.days)} className="size-3.5 accent-[var(--color-accent)]" />
            <span className="text-sm text-ink">{w.label}</span>
          </span>
          <span className="font-mono text-xs text-ink-3 tabular">{formatNumber(data[w.key] ?? 0)}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function ScheduleStep({ form, setField, errors }) {
  return (
    <div className="flex max-w-md flex-col gap-5">
      <Input label="Campaign name" value={form.name} onChange={(e) => setField('name', e.target.value)} error={errors.name} hint="Only your team sees this" required />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-medium text-ink">When to send</legend>
        {[
          { value: true, label: 'Send now', hint: 'Messages start going out as soon as you confirm' },
          { value: false, label: 'Schedule', hint: 'Uses this computer’s time zone' },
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

export function ReviewStep({ form, template, estimate, fromLabel }) {
  const rows = [
    ['Campaign', form.name],
    ...(fromLabel ? [['Send from', <span key="f" className="font-mono tabular">{fromLabel}</span>]] : []),
    ['Template', <span key="t" className="font-mono">{template?.name}</span>],
    ['Audience', describeAudience(form)],
    ['Recipients', <span key="r" className="font-mono tabular">up to {formatNumber(estimate)}</span>],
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
      {template && <TemplatePreview template={template} values={previewValues(template, form.variables)} />}
      <p className="text-xs text-ink-3 md:col-span-2">
        Numbers without a valid format and opted-out leads are skipped. Each number gets the message once, even if it is in more than one list.
      </p>
      {template?.category === 'marketing' && (
        <Alert variant="info" className="md:col-span-2">
          Marketing templates are billed per delivered message, and Meta may limit how many marketing messages one person receives.
        </Alert>
      )}
    </div>
  );
}

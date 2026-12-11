import { MousePointerClick } from 'lucide-react';
import { EmptyState, Input, Select, Textarea } from '@/components/ui';
import { STEP_META, TRIGGER_EVENTS } from './stepMeta';

const UNITS = ['minutes', 'hours', 'days'].map((u) => ({ value: u, label: u[0].toUpperCase() + u.slice(1) }));
const TEAMS = ['Support', 'Sales', 'Wholesale'].map((t) => ({ value: t, label: t }));

/** Right-hand panel: edit the selected step's config. */
export function StepEditor({ step, templates, tags, onChange }) {
  if (!step) {
    return <EmptyState icon={MousePointerClick} title="Select a step" description="Choose a step on the left to edit what it does." className="py-10" />;
  }
  const c = step.config;
  const set = (patch) => onChange({ ...c, ...patch });
  const Icon = STEP_META[step.type].icon;

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-2 text-sm font-medium text-ink">
        <Icon aria-hidden="true" className="size-4 text-ink-3" strokeWidth={1.75} />
        {STEP_META[step.type].label}
      </p>

      {step.type === 'trigger' && (
        <>
          <Select label="Start this flow when" options={TRIGGER_EVENTS} value={c.event} onChange={(e) => set({ event: e.target.value, keyword: undefined, tag: undefined })} />
          {c.event === 'message.keyword' && <Input label="Keyword" value={c.keyword ?? ''} onChange={(e) => set({ keyword: e.target.value })} hint="Case-insensitive, matches anywhere in the message" />}
          {c.event === 'contact.tagged' && <Select label="Tag" placeholder="Choose a tag" options={tags} value={c.tag ?? ''} onChange={(e) => set({ tag: e.target.value })} />}
        </>
      )}

      {step.type === 'message' && (
        <Textarea
          label="Message text"
          rows={5}
          maxLength={1024}
          value={c.text}
          onChange={(e) => set({ text: e.target.value })}
          error={!c.text.trim() ? 'Write the message this step sends' : undefined}
          hint="Free-form text only sends inside the 24-hour window. Use a template step otherwise."
        />
      )}

      {step.type === 'template' && (
        <Select label="Template" placeholder="Choose an approved template" options={templates} value={c.templateName} onChange={(e) => set({ templateName: e.target.value })} error={!c.templateName ? 'Choose a template' : undefined} />
      )}

      {step.type === 'wait' && (
        <div className="grid grid-cols-2 gap-3">
          <Input label="Wait for" type="number" min={1} value={c.amount} onChange={(e) => set({ amount: Math.max(1, Number(e.target.value) || 1) })} />
          <Select label="Unit" options={UNITS} value={c.unit} onChange={(e) => set({ unit: e.target.value })} />
        </div>
      )}

      {step.type === 'condition' && (
        <Input label="Continue only if" value={c.rule} onChange={(e) => set({ rule: e.target.value })} placeholder="Order status is delivered" error={!c.rule.trim() ? 'Describe the rule' : undefined} hint="Contacts who don’t match leave the flow here" />
      )}

      {step.type === 'tag' && <Select label="Tag to add" placeholder="Choose a tag" options={tags} value={c.tag} onChange={(e) => set({ tag: e.target.value })} error={!c.tag ? 'Choose a tag' : undefined} />}

      {step.type === 'handoff' && <Select label="Assign to team" options={TEAMS} value={c.team} onChange={(e) => set({ team: e.target.value })} hint="The flow stops and the conversation appears in that team’s inbox" />}
    </div>
  );
}

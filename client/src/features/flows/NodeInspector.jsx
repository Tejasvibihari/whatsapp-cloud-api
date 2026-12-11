import { useId, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Braces, CircleAlert, Copy, Plus, Trash2, TriangleAlert, X } from 'lucide-react';
import { Alert, Button, Dropdown, Input, Select, Textarea } from '@/components/ui';
import { cn } from '@/utils/cn';
import {
  CHOICE_SOURCES,
  INPUT_TYPES,
  LANGUAGE_NAMES,
  LIMITS,
  NODE_TYPES,
  OPERATORS,
  ORDER_FIELDS,
  ORDER_SCOPES,
  TONES,
  uid,
} from './nodeCatalog';

/* ------------------------------------------------------------ small parts */

function Section({ title, children, className }) {
  return (
    <section className={cn('flex flex-col gap-4 border-t border-line px-4 py-4 first:border-t-0', className)}>
      {title && <h3 className="-mb-1 text-xs font-medium text-ink-3">{title}</h3>}
      {children}
    </section>
  );
}

/** Button that inserts {{variable}} into the field it belongs to. */
function VariableInsert({ variables, onInsert }) {
  return (
    <Dropdown
      placement="bottom-end"
      label="Insert a variable"
      panelClassName="max-h-72 w-72 overflow-y-auto"
      items={[
        { heading: 'Insert a variable' },
        ...variables.map((v) => ({
          id: v.name,
          label: (
            <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2" title={v.label}>
              <span className="truncate font-mono text-xs">{v.name}</span>
              <span className="truncate text-[11px] text-ink-3">{v.label}</span>
            </span>
          ),
          onSelect: () => onInsert(`{{${v.name}}}`),
        })),
      ]}
      trigger={({ triggerProps }) => (
        <button {...triggerProps} type="button" className="inline-flex items-center gap-1 rounded-tag px-1.5 py-0.5 text-xs text-ink-3 hover:bg-raised hover:text-ink">
          <Braces aria-hidden="true" className="size-3.5" />
          Variable
        </button>
      )}
    />
  );
}

/** Textarea with a variable inserter that puts the variable at the cursor. */
function TextWithVariables({ label, value, onChange, variables, placeholder, rows = 4, maxLength, hint, error }) {
  const ref = useRef(null);
  const insert = (token) => {
    const el = ref.current;
    const text = value || '';
    const at = el && document.activeElement === el ? el.selectionStart : text.length;
    const next = text.slice(0, at) + token + text.slice(at);
    onChange(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + token.length, at + token.length);
    });
  };
  return (
    <div className="relative">
      <div className="absolute top-0 right-0 z-10">
        <VariableInsert variables={variables} onInsert={insert} />
      </div>
      <Textarea ref={ref} label={label} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} hint={hint} error={error} />
    </div>
  );
}

function KeywordsInput({ value = [], onChange }) {
  const [draft, setDraft] = useState('');
  const id = useId();
  const add = (raw) => {
    const words = raw
      .split(',')
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean);
    if (words.length) onChange([...new Set([...value, ...words])]);
    setDraft('');
  };
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-ink">
        Keywords
      </label>
      <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-control border border-line-strong bg-surface px-2 py-1.5 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
        {value.map((k) => (
          <span key={k} className="inline-flex h-6 items-center gap-1 rounded-tag bg-accent-soft pr-1 pl-2 text-xs text-accent-ink">
            {k}
            <button type="button" aria-label={`Remove ${k}`} onClick={() => onChange(value.filter((x) => x !== k))} className="rounded-tag p-0.5 hover:bg-accent/15">
              <X aria-hidden="true" className="size-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value) : setDraft(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(draft);
            } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={() => draft && add(draft)}
          placeholder={value.length ? '' : 'hi, hello, menu'}
          className="min-w-24 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-3"
        />
      </div>
      <p className="text-xs text-ink-3">Press Enter or comma to add. Matching ignores capital letters and punctuation.</p>
    </div>
  );
}

function OptionsEditor({ options, onChange, kind, translating, tr, setTr }) {
  const isList = kind === 'list';
  const max = isList ? LIMITS.listRows : LIMITS.buttons;
  const titleMax = isList ? LIMITS.rowTitle : LIMITS.buttonTitle;
  const update = (i, patch) => onChange(options.map((o, k) => (k === i ? { ...o, ...patch } : o)));
  const move = (i, d) => {
    const next = [...options];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] font-medium text-ink">
        {isList ? 'Rows' : 'Buttons'} <span className="font-normal text-ink-3">· each gets its own path on the canvas</span>
      </p>
      <ol className="flex flex-col gap-2">
        {options.map((o, i) => {
          const title = translating ? tr(o.id) : o.title;
          return (
            <li key={o.id} className="rounded-control border border-line bg-raised/40 p-2">
              <div className="flex items-start gap-1.5">
                <span className="mt-2 w-4 shrink-0 text-center font-mono text-[11px] text-ink-3 tabular">{i + 1}</span>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Input
                    label={`${isList ? 'Row' : 'Button'} ${i + 1} title`}
                    hideLabel
                    value={title ?? ''}
                    placeholder={translating ? o.title : 'Title'}
                    maxLength={titleMax}
                    onChange={(e) => (translating ? setTr(o.id, e.target.value) : update(i, { title: e.target.value }))}
                    error={!translating && !String(o.title || '').trim() ? 'Add a title' : undefined}
                    inputClassName="h-8"
                  />
                  {isList && !translating && (
                    <Input
                      label={`Row ${i + 1} description`}
                      hideLabel
                      value={o.description ?? ''}
                      placeholder="Description (optional)"
                      maxLength={LIMITS.rowDescription}
                      onChange={(e) => update(i, { description: e.target.value })}
                      inputClassName="h-8 text-[13px]"
                    />
                  )}
                </div>
                {!translating && (
                  <div className="flex shrink-0 flex-col">
                    <Button variant="ghost" size="sm" iconOnly icon={ArrowUp} aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="size-6" />
                    <Button variant="ghost" size="sm" iconOnly icon={ArrowDown} aria-label="Move down" disabled={i === options.length - 1} onClick={() => move(i, 1)} className="size-6" />
                    <Button variant="ghost" size="sm" iconOnly icon={Trash2} aria-label={`Remove ${o.title || 'option'}`} disabled={options.length <= 1} onClick={() => onChange(options.filter((_, k) => k !== i))} className="size-6" />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {!translating && (
        <Button size="sm" icon={Plus} disabled={options.length >= max} onClick={() => onChange([...options, { id: uid('o'), title: `Option ${options.length + 1}` }])} className="self-start">
          Add {isList ? 'row' : 'button'} {options.length >= max && `(max ${max})`}
        </Button>
      )}
      <p className="text-xs text-ink-3">
        Titles up to {titleMax} characters. {isList ? 'WhatsApp shows up to 10 rows.' : 'Need more than 3? Use a Menu list.'}
      </p>
    </div>
  );
}

function VarInput({ label, value, onChange, hint, listId, required, placeholder = 'e.g. brand' }) {
  return (
    <Input
      label={label}
      value={value ?? ''}
      list={listId}
      required={required}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value.replace(/^\{\{\s*|\s*\}\}$/g, '').replace(/[^\w.]/g, '_'))}
      hint={hint}
      inputClassName="font-mono text-[13px]"
    />
  );
}

/* ------------------------------------------------------------------ main */

/**
 * Settings panel for the selected step. Text fields edit the chosen language:
 * the first flow language is the base text, others are translations stored in data.i18n.
 */
export function NodeInspector({ node, languages, variables, companyStatus, issues = [], onChange, onDuplicate, onDelete, onClose }) {
  const [lang, setLang] = useState(languages[0]);
  const listId = useId();
  if (!node) return null;

  const meta = NODE_TYPES[node.type];
  const Icon = meta.icon;
  const d = node.data || {};
  const baseLang = languages[0];
  const activeLang = languages.includes(lang) ? lang : baseLang;
  const translating = activeLang !== baseLang;

  const set = (patch) => onChange({ ...d, ...patch });
  const tv = (key) => (translating ? (d.i18n?.[activeLang]?.[key] ?? '') : (d[key] ?? ''));
  const setT = (key, value) =>
    translating ? set({ i18n: { ...d.i18n, [activeLang]: { ...d.i18n?.[activeLang], [key]: value } } }) : set({ [key]: value });
  const optTr = (optId) => d.i18n?.[activeLang]?.options?.[optId] ?? '';
  const setOptTr = (optId, value) =>
    set({ i18n: { ...d.i18n, [activeLang]: { ...d.i18n?.[activeLang], options: { ...d.i18n?.[activeLang]?.options, [optId]: value } } } });
  const ph = (key) => (translating ? d[key] || '' : undefined);

  const text = (key, label, opts = {}) => (
    <TextWithVariables label={label} value={tv(key)} onChange={(v) => setT(key, v)} variables={variables} placeholder={ph(key) ?? opts.placeholder} rows={opts.rows} maxLength={opts.maxLength} hint={opts.hint} />
  );
  const line = (key, label, opts = {}) => (
    <Input label={label} value={tv(key)} onChange={(e) => setT(key, e.target.value)} placeholder={ph(key) ?? opts.placeholder} maxLength={opts.maxLength} hint={opts.hint} />
  );

  const shared = !translating; // fields that are the same in every language
  const companyAlert =
    meta.category === 'company' && companyStatus && !companyStatus.connected ? (
      <Alert variant="warning">The company database is not connected, so this step cannot run. Check EXTERNAL_DB_URI on the server.</Alert>
    ) : null;
  const errors = issues.filter((i) => i.level === 'error');
  const warnings = issues.filter((i) => i.level !== 'error');

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-2.5 border-b border-line px-4 py-3">
        <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-control', TONES[meta.category].chip)}>
          <Icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-medium text-ink">{meta.label}</h2>
          <p className="truncate text-xs text-ink-3">{meta.description}</p>
        </div>
        <Button variant="ghost" size="sm" iconOnly icon={X} aria-label="Close step settings" onClick={onClose} />
      </header>

      {languages.length > 1 && (
        <div className="flex items-center gap-1 border-b border-line bg-raised/50 px-4 py-2" role="group" aria-label="Language to edit">
          <span className="mr-1 text-xs text-ink-3">Text in</span>
          {languages.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={l === activeLang}
              onClick={() => setLang(l)}
              className={cn('h-7 rounded-tag px-2.5 text-xs font-medium transition-colors', l === activeLang ? 'bg-surface text-ink shadow-hairline ring-1 ring-line-strong' : 'text-ink-2 hover:bg-surface/70')}
            >
              {LANGUAGE_NAMES[l] || l}
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        <datalist id={listId}>
          {variables.map((v) => (
            <option key={v.name} value={v.name}>
              {v.label}
            </option>
          ))}
        </datalist>

        {(errors.length > 0 || warnings.length > 0) && (
          <ul className="flex flex-col gap-1.5 border-b border-line px-4 py-3">
            {[...errors, ...warnings].map((i, k) => (
              <li key={k} className={cn('flex items-start gap-2 text-xs', i.level === 'error' ? 'text-danger-ink' : 'text-warning-ink')}>
                {i.level === 'error' ? <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" /> : <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />}
                {i.message}
              </li>
            ))}
          </ul>
        )}

        {translating && (
          <p className="border-b border-line bg-info-soft/60 px-4 py-2.5 text-xs text-info-ink">
            Editing the {LANGUAGE_NAMES[activeLang] || activeLang} text. Empty fields fall back to {LANGUAGE_NAMES[baseLang] || baseLang}. Other settings are shared by all languages.
          </p>
        )}

        {shared && (
          <Section>
            <Input label="Step name" value={d.label ?? ''} placeholder={meta.label} onChange={(e) => set({ label: e.target.value })} hint="Only shown on the canvas" maxLength={40} />
          </Section>
        )}

        {companyAlert && <div className="px-4 pt-4">{companyAlert}</div>}

        {node.type === 'start' && (
          <Section title="Trigger">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-[13px] font-medium text-ink">Start this flow when a customer sends</legend>
              {[
                { value: 'keyword', label: 'A keyword', hint: 'e.g. hi, menu, book' },
                { value: 'any', label: 'Any message', hint: 'Only when no other flow matches and no flow is running' },
              ].map((o) => (
                <label key={o.value} className="flex cursor-pointer items-start gap-3 rounded-control border border-line px-3 py-2 has-checked:border-accent has-checked:bg-accent-soft/50">
                  <input type="radio" name={`trigger-${node.id}`} checked={(d.triggerType || 'keyword') === o.value} onChange={() => set({ triggerType: o.value })} className="mt-1 size-3.5 accent-[var(--color-accent)]" />
                  <span>
                    <span className="block text-sm text-ink">{o.label}</span>
                    <span className="block text-xs text-ink-3">{o.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {d.triggerType !== 'any' && (
              <>
                <KeywordsInput value={d.keywords || []} onChange={(keywords) => set({ keywords })} />
                <Select
                  label="Match"
                  value={d.match || 'exact'}
                  onChange={(e) => set({ match: e.target.value })}
                  options={[
                    { value: 'exact', label: 'Whole message is the keyword' },
                    { value: 'contains', label: 'Keyword appears anywhere in the message' },
                  ]}
                  hint="An exact keyword restarts the flow even mid-conversation, so customers can type “menu” to start over."
                />
              </>
            )}
          </Section>
        )}

        {node.type === 'message' && <Section>{text('text', 'Message', { rows: 6, maxLength: 4096, placeholder: 'Hi {{customer.firstName}}, …' })}</Section>}

        {(node.type === 'buttons' || node.type === 'list') && (
          <>
            <Section title="Message">
              {line('header', 'Header (optional)', { maxLength: LIMITS.header })}
              {text('text', 'Body', { rows: 4, maxLength: LIMITS.body })}
              {line('footer', 'Footer (optional)', { maxLength: LIMITS.footer })}
              {node.type === 'list' && line('buttonText', 'Menu button text', { maxLength: LIMITS.listButton, placeholder: 'Menu' })}
            </Section>
            <Section title={node.type === 'list' ? 'Rows' : 'Buttons'}>
              <OptionsEditor options={d.options || []} onChange={(options) => set({ options })} kind={node.type} translating={translating} tr={optTr} setTr={setOptTr} />
            </Section>
            <Section title="If the reply doesn't match">
              {line('errorText', 'Reply with', { placeholder: 'Please choose one of the options above.' })}
              {shared && <VarInput label="Save the choice as (optional)" value={d.saveAs} onChange={(v) => set({ saveAs: v })} listId={listId} hint="Use it later as {{name}}" />}
            </Section>
          </>
        )}

        {node.type === 'question' && (
          <Section>
            {text('text', 'Question', { rows: 4 })}
            {shared && (
              <>
                <Select label="Expected answer" options={INPUT_TYPES} value={d.inputType || 'text'} onChange={(e) => set({ inputType: e.target.value })} />
                <VarInput label="Save the answer as" required value={d.saveAs} onChange={(v) => set({ saveAs: v })} listId={listId} placeholder="e.g. address" />
              </>
            )}
            {line('errorText', 'If the answer is not valid, reply', { placeholder: 'Please send a valid answer.' })}
          </Section>
        )}

        {node.type === 'language' && (
          <Section>
            {text('text', 'Question', { rows: 3, hint: 'Write it in every language, since the customer has not chosen yet.' })}
            <div className="flex flex-col gap-2">
              <p className="text-[13px] font-medium text-ink">Button labels</p>
              {languages.map((l) => (
                <Input key={l} label={LANGUAGE_NAMES[l] || l} value={d.labels?.[l] ?? ''} placeholder={LANGUAGE_NAMES[l] || l} onChange={(e) => set({ labels: { ...d.labels, [l]: e.target.value } })} maxLength={20} />
              ))}
              <p className="text-xs text-ink-3">Add or remove languages in Flow settings. Saved as {'{{language}}'}.</p>
            </div>
          </Section>
        )}

        {node.type === 'condition' && shared && (
          <Section>
            <VarInput label="Variable" required value={d.variable} onChange={(v) => set({ variable: v })} listId={listId} placeholder="e.g. language" />
            <Select label="Rule" options={OPERATORS} value={d.operator || 'equals'} onChange={(e) => set({ operator: e.target.value })} />
            {!['exists', 'not_exists'].includes(d.operator) && <Input label="Value" value={d.value ?? ''} onChange={(e) => set({ value: e.target.value })} hint="Not case-sensitive. Variables allowed." />}
          </Section>
        )}

        {node.type === 'set_variable' && shared && (
          <Section>
            <VarInput label="Variable" required value={d.variable} onChange={(v) => set({ variable: v })} listId={listId} />
            <TextWithVariables label="Value" rows={2} value={d.value ?? ''} onChange={(value) => set({ value })} variables={variables} />
          </Section>
        )}

        {node.type === 'verify_customer' && (
          <Section>
            <p className="text-[13px] leading-5 text-ink-2">
              Looks up the WhatsApp number this message came from in the company’s customer list. Only that number counts: what the customer types is never used to find an account.
            </p>
            <ul className="flex flex-col gap-1.5 text-[13px] text-ink-2">
              <li>
                <span className="font-medium text-ink">Registered</span>: makes {'{{customer.name}}'}, {'{{customer.city}}'} and the other customer variables available.
              </li>
              <li>
                <span className="font-medium text-ink">Not registered</span>: connect a message asking them to write from the number they log in with.
              </li>
            </ul>
          </Section>
        )}

        {node.type === 'show_orders' && (
          <Section>
            {shared && (
              <div className="grid grid-cols-[1fr_88px] gap-3">
                <Select label="Which orders" options={ORDER_SCOPES} value={d.scope || 'recent'} onChange={(e) => set({ scope: e.target.value })} />
                <Input label="Up to" type="number" min={1} max={10} value={d.limit ?? 5} onChange={(e) => set({ limit: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} />
              </div>
            )}
            {text('text', 'Heading', { rows: 2 })}
            {text('emptyText', 'If there are none, send (optional)', { rows: 2 })}
            {text('itemTemplate', 'Each order looks like (optional)', {
              rows: 3,
              placeholder: '*{{orderId}}* · {{status}}\n{{brand}} {{model}}\n{{date}} {{time}}',
              hint: 'Order fields: {{orderId}} {{status}} {{brand}} {{model}} {{services}} {{date}} {{time}} {{estimate}} {{total}} {{payment}}',
            })}
            <p className="text-xs text-ink-3">Only orders of the customer registered with this WhatsApp number are shown.</p>
          </Section>
        )}

        {node.type === 'company_choice' && (
          <>
            {shared && (
              <Section title="Options come from">
                <Select label="Source" options={CHOICE_SOURCES} value={d.source || 'brands'} onChange={(e) => set({ source: e.target.value })} />
                {['models', 'services'].includes(d.source) && <VarInput label="Brand variable" required={d.source === 'models'} value={d.brandVar} onChange={(v) => set({ brandVar: v })} listId={listId} />}
                {d.source === 'services' && <VarInput label="Model variable" value={d.modelVar} onChange={(v) => set({ modelVar: v })} listId={listId} placeholder="e.g. model" />}
                {d.source === 'slots' && <VarInput label="Date variable" required value={d.dateVar} onChange={(v) => set({ dateVar: v })} listId={listId} placeholder="e.g. date" hint="Full slots and slots already over today are hidden" />}
                {d.source === 'dates' && (
                  <div className="grid grid-cols-2 gap-3">
                    <Input label="Days to offer" type="number" min={1} max={30} value={d.days ?? 7} onChange={(e) => set({ days: Number(e.target.value) || 7 })} />
                    <Select label="Starting" options={[{ value: '', label: 'Today' }, { value: '1', label: 'Tomorrow' }]} value={d.skipToday ? '1' : ''} onChange={(e) => set({ skipToday: Boolean(e.target.value) })} />
                  </div>
                )}
                {d.source === 'orders' && <Select label="Which orders" options={ORDER_SCOPES} value={d.orderScope || 'cancellable'} onChange={(e) => set({ orderScope: e.target.value })} />}
                <VarInput label="Save the choice as" required value={d.saveAs} onChange={(v) => set({ saveAs: v })} listId={listId} />
              </Section>
            )}
            <Section title="Message">
              {text('text', 'Body', { rows: 3, maxLength: LIMITS.body })}
              {line('buttonText', 'List button text', { maxLength: LIMITS.listButton, placeholder: 'Choose' })}
              {text('emptyText', 'If there is nothing to choose, send (optional)', { rows: 2 })}
              <p className="text-xs text-ink-3">More than 10 options are split into pages with a “More options” row.</p>
            </Section>
          </>
        )}

        {node.type === 'create_order' && shared && (
          <>
            {companyStatus?.connected && !companyStatus.writesEnabled && (
              <div className="px-4 pt-4">
                <Alert variant="warning">Writing to the company database is turned off, so bookings will take the “Failed” path. Set EXTERNAL_DB_WRITES_ENABLED=true on the server.</Alert>
              </div>
            )}
            <Section title="Booking fields">
              <p className="-mt-1 text-xs text-ink-3">Fill each field from a variable collected earlier. Name, phone and email come from the registered customer.</p>
              {ORDER_FIELDS.map((f) => (
                <Input
                  key={f.key}
                  label={f.label}
                  required={f.required}
                  value={d.mapping?.[f.key] ?? ''}
                  placeholder={f.placeholder}
                  hint={f.hint}
                  list={listId}
                  onChange={(e) => set({ mapping: { ...d.mapping, [f.key]: e.target.value } })}
                  inputClassName="font-mono text-[13px]"
                />
              ))}
              <Select
                label="Service type"
                options={[
                  { value: 'Schedule Repair', label: 'Schedule Repair' },
                  { value: 'Emergency Repair', label: 'Emergency Repair' },
                ]}
                value={d.mapping?.serviceType || 'Schedule Repair'}
                onChange={(e) => set({ mapping: { ...d.mapping, serviceType: e.target.value } })}
              />
              <VarInput label="Save the new order as" value={d.saveAs || 'order'} onChange={(v) => set({ saveAs: v })} listId={listId} hint="e.g. {{order.orderId}} in the confirmation message. On failure the reason is in {{error}}." />
            </Section>
          </>
        )}

        {node.type === 'cancel_order' && shared && (
          <Section>
            <VarInput label="Order to cancel" required value={d.orderVar} onChange={(v) => set({ orderVar: v })} listId={listId} hint="Usually saved by a “Pick from company data → customer’s orders” step" placeholder="e.g. cancel_order" />
            <Input label="Cancellation reason" value={d.reason ?? ''} onChange={(e) => set({ reason: e.target.value })} />
            <p className="text-xs text-ink-3">Only the customer’s own orders that are Pending or Mechanic Assigned can be cancelled. The reason for a failure is in {'{{error}}'}.</p>
          </Section>
        )}

        {node.type === 'handoff' && (
          <Section>
            {text('text', 'Message to the customer', { rows: 3 })}
            {shared && (
              <div className="grid grid-cols-[1fr_110px] gap-3">
                <Input label="Team" value={d.team ?? ''} onChange={(e) => set({ team: e.target.value })} />
                <Input label="Pause bot (hours)" type="number" min={1} max={168} value={d.pauseHours ?? 24} onChange={(e) => set({ pauseHours: Number(e.target.value) || 24 })} />
              </div>
            )}
            <p className="text-xs text-ink-3">The chat is marked for your team in Messages and the bot stays quiet until the pause ends or someone resumes it.</p>
          </Section>
        )}

        {node.type === 'end' && <Section>{text('text', 'Goodbye message (optional)', { rows: 3 })}</Section>}
      </div>

      {node.type !== 'start' && (
        <footer className="flex items-center justify-between gap-2 border-t border-line px-4 py-3">
          <Button size="sm" icon={Copy} onClick={onDuplicate}>
            Duplicate
          </Button>
          <Button size="sm" variant="ghost" icon={Trash2} onClick={onDelete} className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink">
            Delete step
          </Button>
        </footer>
      )}
    </div>
  );
}

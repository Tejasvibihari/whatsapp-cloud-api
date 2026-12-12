import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCheck,
  CheckCircle2,
  Copy,
  CornerDownLeft,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Phone,
  Plus,
  RefreshCw,
  Trash2,
  Type,
  UploadCloud,
  Video,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Input,
  Modal,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import { templateService } from '@/services/templateService';
import { formatBytes } from '@/features/messaging/media';
import { cn } from '@/utils/cn';
import { MediaHeader } from './TemplatePreview';

const CATEGORY_OPTIONS = [
  { value: 'UTILITY', label: 'Utility (order, booking & account updates)' },
  { value: 'MARKETING', label: 'Marketing / Promotion (offers & announcements)' },
  { value: 'AUTHENTICATION', label: 'Authentication (OTP & verification codes)' },
];

const LANGUAGE_OPTIONS = [
  { value: 'en_US', label: 'English (US) — en_US' },
  { value: 'en', label: 'English — en' },
  { value: 'hi', label: 'Hindi — hi' },
  { value: 'es', label: 'Spanish — es' },
  { value: 'fr', label: 'French — fr' },
  { value: 'pt_BR', label: 'Portuguese (BR) — pt_BR' },
  { value: 'ar', label: 'Arabic — ar' },
];

const BUTTON_TYPES = [
  { value: 'QUICK_REPLY', label: 'Quick reply' },
  { value: 'URL', label: 'Visit website (URL)' },
  { value: 'PHONE_NUMBER', label: 'Call phone number' },
];

const NAME_PATTERN = /^[a-z0-9_]+$/;

const HEADER_TYPES = [
  { value: 'NONE', label: 'None', icon: Ban },
  { value: 'TEXT', label: 'Text', icon: Type },
  { value: 'IMAGE', label: 'Image', icon: ImageIcon },
  { value: 'VIDEO', label: 'Video', icon: Video },
  { value: 'DOCUMENT', label: 'Document', icon: FileText },
];

// What Meta accepts as a header sample.
const HEADER_FILES = {
  IMAGE: { accept: 'image/jpeg,image/png', mimes: ['image/jpeg', 'image/png'], maxBytes: 5 * 1024 * 1024, hint: 'JPG or PNG · max 5 MB' },
  VIDEO: { accept: 'video/mp4', mimes: ['video/mp4'], maxBytes: 16 * 1024 * 1024, hint: 'MP4 · max 16 MB' },
  DOCUMENT: { accept: 'application/pdf', mimes: ['application/pdf'], maxBytes: 100 * 1024 * 1024, hint: 'PDF · max 100 MB' },
};

const isMediaHeader = (format) => format in HEADER_FILES;

function headerFileProblem(format, file) {
  const rules = HEADER_FILES[format];
  const mime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
  if (!rules.mimes.includes(mime)) return `Choose a ${rules.hint.split(' · ')[0]} file.`;
  if (file.size > rules.maxBytes) return `This file is ${formatBytes(file.size)}; the limit is ${formatBytes(rules.maxBytes)}.`;
  return null;
}

/**
 * Header type picker (Meta's None / Text / Image / Video / Document) plus the
 * sample upload. The file is uploaded to Meta as soon as it is chosen, so the
 * handle is ready when the template is submitted.
 */
function HeaderSection({ form, setForm, errors, disabled }) {
  const input = useRef(null);
  const media = form.headerMedia;
  const rules = HEADER_FILES[form.headerFormat];
  const [dragOver, setDragOver] = useState(false);

  const setFormat = (format) => {
    if (format === form.headerFormat) return;
    if (media?.url) URL.revokeObjectURL(media.url);
    setForm((prev) => ({ ...prev, headerFormat: format, headerMedia: null }));
  };

  const upload = async (file) => {
    const format = form.headerFormat;
    const problem = headerFileProblem(format, file);
    if (media?.url) URL.revokeObjectURL(media.url);
    const url = format === 'DOCUMENT' ? null : URL.createObjectURL(file);
    const base = { file, url, handle: null, progress: 0, uploading: !problem, error: problem };
    setForm((prev) => ({ ...prev, headerMedia: base }));
    if (problem) return;

    const patch = (p) =>
      setForm((prev) => (prev.headerMedia?.file === file ? { ...prev, headerMedia: { ...prev.headerMedia, ...p } } : prev));
    try {
      const res = await templateService.uploadHeaderMedia(file, format, (progress) => patch({ progress }));
      patch({ handle: res.handle, uploading: false, progress: 100 });
    } catch (err) {
      patch({ uploading: false, error: err.message });
    }
  };

  const pickFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) upload(file);
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <span className="text-sm font-medium text-ink">Header</span>
        <span className="ml-1.5 text-xs text-ink-3">Optional</span>
        <p className="mt-0.5 text-xs text-ink-3">
          Add a title, or an image, video or PDF that shows above the message. Promotional templates with an image get far more taps.
        </p>
      </div>

      <div role="radiogroup" aria-label="Header type" className="grid grid-cols-5 gap-2">
        {HEADER_TYPES.map((t) => {
          const active = form.headerFormat === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => setFormat(t.value)}
              className={cn(
                'flex flex-col items-center gap-1.5 rounded-card border px-1 py-2.5 text-xs transition-colors duration-150 disabled:opacity-50',
                active ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line text-ink-2 hover:border-line-strong hover:text-ink',
              )}
            >
              <t.icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {t.label}
            </button>
          );
        })}
      </div>

      {form.headerFormat === 'TEXT' && (
        <Input
          label="Header text"
          hideLabel
          placeholder="Diwali offer: 30% off all services"
          value={form.header}
          onChange={(e) => setForm((prev) => ({ ...prev, header: e.target.value }))}
          error={errors.header}
          hint="Max 60 characters"
          maxLength={60}
          disabled={disabled}
        />
      )}

      {rules && (
        <>
          <input ref={input} type="file" hidden accept={rules.accept} onChange={pickFile} />
          {!media ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => input.current.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) upload(file);
              }}
              className={cn(
                'flex h-32 flex-col items-center justify-center gap-1.5 rounded-card border-2 border-dashed text-ink-3 transition-colors duration-150',
                dragOver ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line-strong hover:border-accent hover:text-accent-ink',
                errors.headerMedia && 'border-danger',
              )}
            >
              <UploadCloud aria-hidden="true" className="size-6" strokeWidth={1.5} />
              <span className="text-sm font-medium">Upload sample {form.headerFormat.toLowerCase()}</span>
              <span className="text-xs">Drag & drop or click · {rules.hint}</span>
            </button>
          ) : (
            <div className={cn('flex items-center gap-3 rounded-card border p-2.5', media.error ? 'border-danger/50 bg-danger-soft/40' : 'border-line')}>
              <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-control bg-sunken">
                {form.headerFormat === 'IMAGE' && media.url ? (
                  <img src={media.url} alt="" className="size-full object-cover" />
                ) : form.headerFormat === 'VIDEO' && media.url ? (
                  <video src={media.url} muted className="size-full object-cover" />
                ) : (
                  <FileText aria-hidden="true" className="size-6 text-[#e5252a]" strokeWidth={1.5} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-ink">{media.file.name}</p>
                {media.uploading ? (
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-sunken">
                      <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${media.progress}%` }} />
                    </div>
                    <span className="font-mono text-[11px] text-ink-3 tabular">{media.progress}%</span>
                  </div>
                ) : media.error ? (
                  <p className="mt-0.5 flex items-start gap-1 text-xs text-danger-ink">
                    <AlertCircle aria-hidden="true" className="mt-px size-3.5 shrink-0" />
                    {media.error}
                  </p>
                ) : (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-accent-ink">
                    <CheckCircle2 aria-hidden="true" className="size-3.5" />
                    Uploaded to Meta · {formatBytes(media.file.size)}
                  </p>
                )}
              </div>
              {media.error && !headerFileProblem(form.headerFormat, media.file) && (
                <Button type="button" variant="ghost" size="sm" iconOnly icon={RefreshCw} aria-label="Retry upload" onClick={() => upload(media.file)} disabled={disabled} />
              )}
              <Button type="button" variant="ghost" size="sm" onClick={() => input.current.click()} disabled={disabled || media.uploading}>
                Replace
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                iconOnly
                icon={Trash2}
                aria-label="Remove file"
                disabled={disabled || media.uploading}
                onClick={() => {
                  if (media.url) URL.revokeObjectURL(media.url);
                  setForm((prev) => ({ ...prev, headerMedia: null }));
                }}
              />
            </div>
          )}
          {errors.headerMedia && !media && <p className="text-xs text-danger">{errors.headerMedia}</p>}
          <p className="text-[11px] leading-4 text-ink-3">
            This is the sample Meta reviews. When you send the template you can attach a different {form.headerFormat.toLowerCase()} each time.
          </p>
        </>
      )}
    </div>
  );
}

const EMPTY_FORM = {
  name: '',
  category: 'UTILITY',
  language: 'en_US',
  headerFormat: 'NONE',
  header: '',
  headerMedia: null,
  body: '',
  footer: '',
  sample: [],
  buttons: [],
  addSecurityRecommendation: true,
  codeExpirationMinutes: '10',
  otpButtonText: 'Copy code',
};

function renderPreviewBody(bodyText, placeholders, samples) {
  if (!bodyText.trim()) {
    return (
      <span className="italic text-ink-3">
        Your message body will appear here as you type…
      </span>
    );
  }

  let resolved = bodyText;
  placeholders.forEach((token, idx) => {
    const sampleVal = String(samples[idx] ?? '').trim();
    if (sampleVal) {
      resolved = resolved.split(token).join(sampleVal);
    }
  });
  return resolved;
}

function MetaLivePreview({ form, placeholders }) {
  const isAuth = form.category === 'AUTHENTICATION';

  const authBody = [
    '123456 is your verification code.',
    form.addSecurityRecommendation
      ? 'For your security, do not share this code.'
      : null,
  ]
    .filter(Boolean)
    .join(' ');

  const authFooter =
    form.codeExpirationMinutes && Number(form.codeExpirationMinutes) > 0
      ? `This code expires in ${form.codeExpirationMinutes} minutes.`
      : '';

  const previewButtons = isAuth
    ? [{ type: 'OTP', text: form.otpButtonText.trim() || 'Copy code' }]
    : form.buttons.filter((b) => b.text.trim() || b.type);

  const buttonIcon = (type) => {
    if (type === 'URL') return ExternalLink;
    if (type === 'PHONE_NUMBER') return Phone;
    if (type === 'OTP') return Copy;
    return CornerDownLeft;
  };

  return (
    <div className="flex flex-col gap-3 rounded-panel border border-line bg-sunken p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-ink-3">
          Message preview
        </span>
        <div className="flex items-center gap-1.5">
          <Badge tone="neutral">{form.category}</Badge>
          <Badge tone="outline">{form.language}</Badge>
        </div>
      </div>

      {/* Phone-style WhatsApp chat frame */}
      <div className="overflow-hidden rounded-panel border border-line bg-[#efeae2] shadow-hairline dark:bg-slate-900">
        {/* Top WhatsApp header */}
        <div className="flex items-center gap-2.5 bg-[#075e54] px-3.5 py-2.5 text-white">
          <div className="flex size-7 items-center justify-center rounded-full bg-white/20 text-xs font-semibold">
            WA
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold leading-tight">
              WhatsApp Business
            </p>
            <p className="text-[10px] text-white/75">Official Business Account</p>
          </div>
        </div>

        {/* Chat canvas */}
        <div className="flex min-h-64 flex-col gap-3 p-3.5">
          <div className="mx-auto rounded-full bg-white/80 px-2.5 py-0.5 text-[10px] font-medium text-slate-600 shadow-xs dark:bg-slate-800 dark:text-slate-300">
            Today
          </div>

          <div className="max-w-[90%] rounded-card rounded-tl-tag bg-surface shadow-hairline">
            {!isAuth && isMediaHeader(form.headerFormat) && (
              <div className="p-1 pb-0">
                <MediaHeader format={form.headerFormat} url={form.headerMedia?.url} filename={form.headerMedia?.file?.name} />
              </div>
            )}
            <div className="px-3 pt-2.5 pb-2">
              {!isAuth && form.headerFormat === 'TEXT' && form.header.trim() && (
                <p className="mb-1 text-sm font-semibold text-ink">
                  {form.header.trim()}
                </p>
              )}

              <p
                className="text-sm leading-5 whitespace-pre-line text-ink"
                lang={form.language}
              >
                {isAuth
                  ? authBody
                  : renderPreviewBody(form.body, placeholders, form.sample)}
              </p>

              {(isAuth ? authFooter : form.footer.trim()) && (
                <p className="mt-1.5 text-xs text-ink-3">
                  {isAuth ? authFooter : form.footer.trim()}
                </p>
              )}

              <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-ink-3">
                <span>12:00 PM</span>
                <CheckCheck aria-hidden="true" className="size-3 text-info" />
              </div>
            </div>

            {previewButtons.length > 0 && (
              <ul className="border-t border-line">
                {previewButtons.map((b, idx) => {
                  const Icon = buttonIcon(b.type);
                  return (
                    <li
                      key={`${b.type}-${idx}`}
                      className="flex h-9 items-center justify-center gap-1.5 border-b border-line px-3 text-[13px] font-medium text-info last:border-0"
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-3.5 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span className="truncate">
                        {b.text.trim() || `Button ${idx + 1}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      <p className="text-[11px] leading-4 text-ink-3">
        Preview approximates how Meta renders this template on a customer’s device.
      </p>
    </div>
  );
}

export function CreateTemplateModal({ open, onClose, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const placeholders = useMemo(
    () => [...new Set(form.body.match(/\{\{\d+\}\}/g) || [])],
    [form.body]
  );

  const close = () => {
    if (form.headerMedia?.url) URL.revokeObjectURL(form.headerMedia.url);
    setForm(EMPTY_FORM);
    setErrors({});
    onClose();
  };

  const setField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const updateSample = (index, value) => {
    setForm((prev) => {
      const next = [...prev.sample];
      next[index] = value;
      return { ...prev, sample: next };
    });
  };

  const addButton = () => {
    if (form.buttons.length >= 3) return;
    setForm((prev) => ({
      ...prev,
      buttons: [
        ...prev.buttons,
        { type: 'QUICK_REPLY', text: '', url: '', phone_number: '' },
      ],
    }));
  };

  const updateButton = (index, patch) => {
    setForm((prev) => ({
      ...prev,
      buttons: prev.buttons.map((b, i) => (i === index ? { ...b, ...patch } : b)),
    }));
  };

  const removeButton = (index) => {
    setForm((prev) => ({
      ...prev,
      buttons: prev.buttons.filter((_, i) => i !== index),
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    const name = form.name.trim().toLowerCase();

    if (!name || !NAME_PATTERN.test(name)) {
      found.name =
        'Use lowercase letters, numbers, and underscores only (e.g. order_update)';
    }

    if (form.category === 'AUTHENTICATION') {
      if (form.codeExpirationMinutes !== '') {
        const mins = Number(form.codeExpirationMinutes);
        if (!Number.isInteger(mins) || mins < 1 || mins > 90) {
          found.codeExpirationMinutes = 'Enter a whole number between 1 and 90';
        }
      }
      if (!form.otpButtonText.trim()) {
        found.otpButtonText = 'Enter the OTP button label';
      }
    } else {
      if (form.headerFormat === 'TEXT') {
        if (!form.header.trim()) found.header = 'Enter the header text, or pick “None”';
        else if (form.header.trim().length > 60) found.header = 'Header cannot exceed 60 characters';
      }
      if (isMediaHeader(form.headerFormat)) {
        const m = form.headerMedia;
        if (!m) found.headerMedia = `Upload a sample ${form.headerFormat.toLowerCase()} for the header`;
        else if (m.uploading) found.headerMedia = 'Wait for the upload to finish';
        else if (!m.handle) found.headerMedia = m.error || 'Upload the header file again';
      }
      if (!form.body.trim()) {
        found.body = 'Body text is required';
      } else if (form.body.trim().length > 1024) {
        found.body = 'Body cannot exceed 1024 characters';
      }
      if (form.footer.trim().length > 60) {
        found.footer = 'Footer cannot exceed 60 characters';
      }
      if (placeholders.length > 0) {
        const missingSample = placeholders.some(
          (_, i) => !String(form.sample[i] ?? '').trim()
        );
        if (missingSample) {
          found.sample = 'Provide a sample value for each {{n}} placeholder';
        }
      }
      for (const b of form.buttons) {
        if (!b.text.trim()) {
          found.buttons = 'Every button needs label text';
          break;
        }
        if (b.type === 'URL' && !/^https?:\/\//i.test(b.url.trim())) {
          found.buttons = 'URL buttons must start with http:// or https://';
          break;
        }
        if (b.type === 'PHONE_NUMBER' && !b.phone_number.trim()) {
          found.buttons = 'Phone buttons require a phone number';
          break;
        }
      }
    }

    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const payload =
        form.category === 'AUTHENTICATION'
          ? {
              name,
              category: form.category,
              language: form.language,
              addSecurityRecommendation: form.addSecurityRecommendation,
              codeExpirationMinutes: form.codeExpirationMinutes
                ? Number(form.codeExpirationMinutes)
                : undefined,
              otpButtonText: form.otpButtonText.trim(),
            }
          : {
              name,
              category: form.category,
              language: form.language,
              headerFormat: form.headerFormat,
              header: form.headerFormat === 'TEXT' ? form.header.trim() : undefined,
              headerHandle: isMediaHeader(form.headerFormat) ? form.headerMedia?.handle : undefined,
              body: form.body.trim(),
              footer: form.footer.trim() || undefined,
              sample: placeholders.map((_, i) =>
                String(form.sample[i] ?? '').trim()
              ),
              buttons: form.buttons.map((b) => ({
                type: b.type,
                text: b.text.trim(),
                ...(b.type === 'URL' && { url: b.url.trim() }),
                ...(b.type === 'PHONE_NUMBER' && {
                  phone_number: b.phone_number.trim(),
                }),
              })),
            };

      const created = await templateService.create(payload);
      toast.success('Template submitted to Meta', {
        description: `${created.name} (${created.status})`,
      });
      onCreated(created);
      close();
    } catch (err) {
      toast.error('Template creation failed', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const isAuth = form.category === 'AUTHENTICATION';

  return (
    <Modal
      open={open}
      onClose={close}
      dismissible={!saving}
      size="xl"
      className="sm:max-w-5xl"
    >
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
        <Modal.Header
          title="Create WhatsApp template"
          description="Submitted directly to your WhatsApp Business Account on Meta for approval."
        />
        <Modal.Body className="grid gap-6 lg:grid-cols-[1fr_340px]">
          {/* Left: Form builder */}
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Template name"
                placeholder="service_reminder"
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    name: e.target.value.toLowerCase().replace(/\s+/g, '_'),
                  }))
                }
                error={errors.name}
                hint="Lowercase letters, numbers, and underscores only"
                disabled={saving}
                data-autofocus
                required
              />
              <Select
                label="Language"
                options={LANGUAGE_OPTIONS}
                value={form.language}
                onChange={setField('language')}
                disabled={saving}
              />
            </div>

            <Select
              label="Category"
              options={CATEGORY_OPTIONS}
              value={form.category}
              onChange={setField('category')}
              disabled={saving}
            />

            {isAuth ? (
              <div className="flex flex-col gap-4 rounded-card border border-line bg-surface-2/40 p-4">
                <Alert variant="info" title="Authentication (OTP) format">
                  Meta generates the localized verification message automatically with a one-tap copy code button.
                </Alert>

                <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.addSecurityRecommendation}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        addSecurityRecommendation: e.target.checked,
                      }))
                    }
                    disabled={saving}
                    className="size-4 rounded border-line accent-accent"
                  />
                  Include security recommendation (“Do not share this code”)
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Code expiration (minutes)"
                    type="number"
                    min={1}
                    max={90}
                    value={form.codeExpirationMinutes}
                    onChange={setField('codeExpirationMinutes')}
                    error={errors.codeExpirationMinutes}
                    hint="Optional (1–90 minutes)"
                    disabled={saving}
                  />
                  <Input
                    label="OTP button label"
                    value={form.otpButtonText}
                    onChange={setField('otpButtonText')}
                    error={errors.otpButtonText}
                    disabled={saving}
                  />
                </div>
              </div>
            ) : (
              <>
                <HeaderSection form={form} setForm={setForm} errors={errors} disabled={saving} />

                <Textarea
                  label="Body"
                  rows={4}
                  placeholder="Hi {{1}}, your service for {{2}} is scheduled for tomorrow."
                  value={form.body}
                  onChange={setField('body')}
                  error={errors.body}
                  hint="Use {{1}}, {{2}} for dynamic variables (max 1024 characters)"
                  disabled={saving}
                  required
                />

                {placeholders.length > 0 && (
                  <div className="flex flex-col gap-3 rounded-card border border-line bg-surface-2/40 p-4">
                    <p className="text-xs font-medium text-ink-2">
                      Sample values for Meta review
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {placeholders.map((token, idx) => (
                        <Input
                          key={token}
                          label={`Sample for ${token}`}
                          placeholder={`Example value ${idx + 1}`}
                          value={form.sample[idx] ?? ''}
                          onChange={(e) => updateSample(idx, e.target.value)}
                          disabled={saving}
                        />
                      ))}
                    </div>
                    {errors.sample && (
                      <p className="text-xs text-danger">{errors.sample}</p>
                    )}
                  </div>
                )}

                <Input
                  label="Footer (optional)"
                  placeholder="Repairo Moto"
                  value={form.footer}
                  onChange={setField('footer')}
                  error={errors.footer}
                  hint="Max 60 characters"
                  disabled={saving}
                />

                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-ink">
                      Buttons (optional, max 3)
                    </span>
                    {form.buttons.length < 3 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        icon={Plus}
                        onClick={addButton}
                        disabled={saving}
                      >
                        Add button
                      </Button>
                    )}
                  </div>

                  {form.buttons.map((btn, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 rounded-card border border-line p-3 sm:grid-cols-[150px_1fr_auto]"
                    >
                      <Select
                        label="Type"
                        hideLabel
                        options={BUTTON_TYPES}
                        value={btn.type}
                        onChange={(e) => updateButton(idx, { type: e.target.value })}
                        disabled={saving}
                      />
                      <div className="flex flex-col gap-2">
                        <Input
                          label="Button label"
                          hideLabel
                          placeholder="Button label (max 25 chars)"
                          value={btn.text}
                          onChange={(e) => updateButton(idx, { text: e.target.value })}
                          disabled={saving}
                        />
                        {btn.type === 'URL' && (
                          <Input
                            label="URL"
                            hideLabel
                            placeholder="https://example.com"
                            value={btn.url}
                            onChange={(e) => updateButton(idx, { url: e.target.value })}
                            disabled={saving}
                          />
                        )}
                        {btn.type === 'PHONE_NUMBER' && (
                          <Input
                            label="Phone number"
                            hideLabel
                            placeholder="+919876543210"
                            value={btn.phone_number}
                            onChange={(e) =>
                              updateButton(idx, { phone_number: e.target.value })
                            }
                            disabled={saving}
                          />
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        iconOnly
                        icon={Trash2}
                        aria-label="Remove button"
                        onClick={() => removeButton(idx)}
                        disabled={saving}
                      />
                    </div>
                  ))}
                  {errors.buttons && (
                    <p className="text-xs text-danger">{errors.buttons}</p>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right: Sticky Meta-style WhatsApp preview */}
          <div className="lg:sticky lg:top-0 lg:self-start">
            <MetaLivePreview form={form} placeholders={placeholders} />
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving} disabled={Boolean(form.headerMedia?.uploading)}>
            Submit to Meta
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}

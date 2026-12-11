import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Alert, Button, Card, Input, Select, SkeletonText, useToast } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { useAsync } from '@/hooks/useAsync';
import { whatsappService } from '@/services/whatsappService';

const ID_PATTERN = /^\d{5,25}$/;
const VERSION_PATTERN = /^v\d+\.\d+$/;
const PRESET_VERSIONS = ['v22.0', 'v21.0', 'v20.0', 'v19.0', 'v18.0'];
const CUSTOM_OPTION = 'custom';

/** Lets an admin enter the Phone Number ID, Graph API version and Cloud API access token. */
export function WhatsAppCredentialsForm({ onSaved }) {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => whatsappService.getCredentials(), []);

  if (error) return <ErrorState error={error} onRetry={reload} what="WhatsApp credentials" />;
  if (loading) return <Card><SkeletonText lines={5} label="Loading WhatsApp credentials" /></Card>;

  return <CredentialsFields key={data.updatedAt} saved={data} onSaved={reload} toast={toast} />;
}

function CredentialsFields({ saved, onSaved, toast }) {
  const savedVersion = saved.whatsappGraphApiVersion || 'v21.0';
  const isSavedPreset = PRESET_VERSIONS.includes(savedVersion);

  const [form, setForm] = useState({
    whatsappPhoneNumberId: saved.whatsappPhoneNumberId || '',
    whatsappBusinessAccountId: saved.whatsappBusinessAccountId || '',
    versionChoice: isSavedPreset ? savedVersion : CUSTOM_OPTION,
    customVersion: isSavedPreset ? '' : savedVersion,
    metaAccessToken: '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(null);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const resolvedVersion =
    form.versionChoice === CUSTOM_OPTION
      ? form.customVersion.trim()
      : form.versionChoice;

  const dirty =
    form.whatsappPhoneNumberId !== (saved.whatsappPhoneNumberId || '') ||
    form.whatsappBusinessAccountId !== (saved.whatsappBusinessAccountId || '') ||
    resolvedVersion !== savedVersion ||
    form.metaAccessToken !== '';

  const versionOptions = [
    ...PRESET_VERSIONS.map((v) => ({ value: v, label: v === 'v21.0' ? `${v} (Default)` : v })),
    { value: CUSTOM_OPTION, label: 'Custom version...' },
  ];

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    const phoneId = form.whatsappPhoneNumberId.trim();
    const wabaId = form.whatsappBusinessAccountId.trim();
    if (!ID_PATTERN.test(phoneId)) found.whatsappPhoneNumberId = 'Enter the numeric Phone Number ID from Meta';
    if (wabaId && !ID_PATTERN.test(wabaId)) found.whatsappBusinessAccountId = 'Business Account ID is numeric';
    if (!VERSION_PATTERN.test(resolvedVersion)) {
      found.whatsappGraphApiVersion = 'Enter a valid Graph API version like v21.0';
    }
    if (!saved.hasMetaAccessToken && !form.metaAccessToken.trim()) found.metaAccessToken = 'Paste your access token';
    if (/\s/.test(form.metaAccessToken.trim())) found.metaAccessToken = 'The token cannot contain spaces';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await whatsappService.saveCredentials({
        whatsappPhoneNumberId: phoneId,
        whatsappBusinessAccountId: wabaId,
        whatsappGraphApiVersion: resolvedVersion,
        metaAccessToken: form.metaAccessToken.trim(),
      });
      toast.success('WhatsApp credentials saved');
      onSaved?.();
      setVerified(null);
      onSaved();
    } catch (err) {
      toast.error('Credentials not saved', { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const verify = async () => {
    setVerifying(true);
    try {
      setVerified(await whatsappService.verify());
    } catch (err) {
      setVerified(null);
      toast.error('Connection check failed', { description: err.message });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Card title="Cloud API credentials" description="Used by the server to send broadcasts, replies and bot messages from your WhatsApp number.">
      <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4">
        <Input
          label="Phone Number ID"
          value={form.whatsappPhoneNumberId}
          onChange={set('whatsappPhoneNumberId')}
          error={errors.whatsappPhoneNumberId}
          hint="Meta for Developers → WhatsApp → API Setup"
          inputMode="numeric"
          autoComplete="off"
        />
        <Input
          label="WhatsApp Business Account ID"
          value={form.whatsappBusinessAccountId}
          onChange={set('whatsappBusinessAccountId')}
          error={errors.whatsappBusinessAccountId}
          hint="Optional for now. Needed later for templates."
          inputMode="numeric"
          autoComplete="off"
        />
        <Select
          label="Graph API version"
          options={versionOptions}
          value={form.versionChoice}
          onChange={(e) => setForm({ ...form, versionChoice: e.target.value })}
          error={form.versionChoice !== CUSTOM_OPTION ? errors.whatsappGraphApiVersion : undefined}
          hint="Select the Meta Graph API version configured for your app."
        />
        {form.versionChoice === CUSTOM_OPTION && (
          <Input
            label="Custom Graph API version"
            placeholder="v23.0"
            value={form.customVersion}
            onChange={set('customVersion')}
            error={errors.whatsappGraphApiVersion}
            hint="Format: v<major>.<minor> (e.g. v21.0)"
            autoCapitalize="none"
            autoComplete="off"
          />
        )}
        <Input
          label="Access token"
          type="password"
          value={form.metaAccessToken}
          onChange={set('metaAccessToken')}
          error={errors.metaAccessToken}
          placeholder={saved.hasMetaAccessToken ? `Saved (ends in ${saved.metaAccessTokenLast4}). Paste a new one to replace it.` : 'Paste a permanent system-user token'}
          hint="Stored encrypted on the server and never shown again."
          autoComplete="off"
        />

        {verified && (
          <Alert variant="success" title="Connected to WhatsApp">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {verified.verifiedName || 'Business'} · {verified.displayPhoneNumber}
              {verified.qualityRating ? ` · quality ${verified.qualityRating.toLowerCase()}` : ''}
            </span>
          </Alert>
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" loading={saving} disabled={!dirty}>
            Save credentials
          </Button>
          <Button type="button" variant="ghost" loading={verifying} disabled={dirty || !saved.hasMetaAccessToken || !saved.whatsappPhoneNumberId} onClick={verify}>
            Test connection
          </Button>
        </div>
      </form>
    </Card>
  );
}

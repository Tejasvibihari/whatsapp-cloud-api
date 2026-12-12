import { useSearchParams } from 'react-router-dom';
import { PageHeader, Tabs } from '@/components/ui';
import { ProfileForm } from '@/features/settings/ProfileForm';
import { PasswordForm } from '@/features/settings/PasswordForm';
import { ExternalDbPanel } from '@/features/settings/ExternalDbPanel';
import { AccountsManager } from '@/features/settings/AccountsManager';
import { useAccess } from '@/hooks/useAccess';

const ALL_TABS = [
  { id: 'profile', label: 'Profile' },
  { id: 'whatsapp', label: 'Meta accounts & numbers', permission: 'whatsapp.credentials' },
];

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const { can } = useAccess();
  // The WhatsApp connection belongs to an admin's own account.
  const TABS = ALL_TABS.filter((t) => !t.permission || can(t.permission));
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'profile';

  return (
    <>
      <PageHeader description="Your profile, and the WhatsApp numbers this dashboard sends from." />
      <Tabs items={TABS} value={tab} onChange={(id) => setParams({ tab: id }, { replace: true })} label="Settings sections">
        {tab === 'profile' ? (
          <div className="grid gap-4 sm:gap-6 xl:grid-cols-2">
            <ProfileForm />
            <PasswordForm />
          </div>
        ) : (
          <div className="flex flex-col gap-4 sm:gap-6">
            <AccountsManager />
            <ExternalDbPanel />
          </div>
        )}
      </Tabs>
    </>
  );
}

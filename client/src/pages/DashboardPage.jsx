import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Megaphone, Settings } from 'lucide-react';
import { Badge, Button, Card, DataTable, EmptyState, PageHeader, Skeleton, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { PRODUCT_NAME } from '@/config/app';
import { ROLES } from '@/config/navigation';
import { ROUTES } from '@/constants/routes';
import { useAsync } from '@/hooks/useAsync';
import { useAuth } from '@/hooks/useAuth';
import { dashboardService } from '@/services/dashboardService';
import { StatCards } from '@/features/dashboard/StatCards';
import { DeliveryChart } from '@/features/dashboard/DeliveryChart';
import { FailureReasons } from '@/features/dashboard/FailureReasons';
import { campaignColumns as col } from '@/features/broadcast/campaignColumns';
import { formatDate, formatNumber, formatRelative } from '@/utils/format';

const recentColumns = [col.name, col.status, col.recipients, col.delivered, col.read, col.scheduledAt];

const adminColumns = [
  {
    key: 'name',
    header: 'Business',
    sortable: true,
    render: (a) => (
      <div className="min-w-44">
        <p className="font-medium text-ink">{a.businessName || a.name}</p>
        <p className="text-xs text-ink-3">{a.businessName ? a.name : a.email}</p>
      </div>
    ),
  },
  { key: 'isActive', header: 'Status', render: (a) => (a.isActive ? <Badge tone="accent" dot>Active</Badge> : <Badge tone="neutral" dot>Suspended</Badge>) },
  { key: 'sent7d', header: 'Sent, 7 days', align: 'right', sortable: true, render: (a) => <span className="font-mono tabular">{formatNumber(a.sent7d)}</span> },
  { key: 'failed7d', header: 'Failed', align: 'right', sortable: true, hideBelow: 'sm', render: (a) => <span className="font-mono text-ink-2 tabular">{formatNumber(a.failed7d)}</span> },
  {
    key: 'lastLoginAt',
    header: 'Last sign-in',
    sortable: true,
    hideBelow: 'md',
    sortValue: (a) => (a.lastLoginAt ? new Date(a.lastLoginAt).getTime() : 0),
    render: (a) => <span className="text-[13px] text-ink-2">{a.lastLoginAt ? formatRelative(a.lastLoginAt) : 'Never'}</span>,
  },
];

/** Smaller numbers under the message cards: conversations, leads, bots. */
function ActivityStrip({ items, loading }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-3 xl:grid-cols-6">
      {items.map((it) => (
        <div key={it.label} className="bg-surface px-4 py-3">
          <dt className="text-xs text-ink-3">{it.label}</dt>
          <dd className="mt-1 font-mono text-lg text-ink tabular">{loading ? <Skeleton className="h-5 w-12" /> : formatNumber(it.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const isSuper = user.role === ROLES.SUPER_ADMIN;
  const { data, loading, error, reload } = useAsync(() => dashboardService.getOverview(user.role), [user.role]);
  const series = data?.dailyVolume ?? [];
  const a = data?.activity ?? {};

  const activity = isSuper
    ? [
        { label: 'Businesses', value: a.admins },
        { label: 'Active businesses', value: a.activeAdmins },
        { label: 'Messages received, 7 days', value: a.received },
        { label: 'New chats, 7 days', value: a.newChats },
        { label: 'Chats open now (24 h)', value: a.openChats },
        { label: 'Broadcasts, 7 days', value: a.campaigns },
      ]
    : [
        { label: 'Messages received, 7 days', value: a.received },
        { label: 'New chats, 7 days', value: a.newChats },
        { label: 'Chats open now (24 h)', value: a.openChats },
        { label: 'All chats', value: a.totalChats },
        { label: 'Chatbot runs, 7 days', value: a.botRuns },
        { label: 'Saved leads', value: a.leads },
      ];

  return (
    <>
      <PageHeader
        description={isSuper ? `WhatsApp messages sent by every business on ${PRODUCT_NAME}.` : 'Messages sent from your WhatsApp number: broadcasts, chat replies and chatbot messages.'}
        meta={series.length > 0 && <span className="font-mono tabular">{`${formatDate(series[7].date)} – ${formatDate(series[13].date)}`}</span>}
        actions={
          !isSuper && (
            <Button as={Link} to={ROUTES.BROADCASTS} variant="primary" icon={Megaphone}>
              New broadcast
            </Button>
          )
        }
      />

      {error ? (
        <ErrorState error={error} onRetry={reload} what="message stats" />
      ) : (
        <div className="flex flex-col gap-4 sm:gap-6">
          {!isSuper && data && !data.hasData && <GettingStarted />}

          <StatCards summary={data?.summary} loading={loading && !data} />
          <ActivityStrip items={activity} loading={loading && !data} />

          <div className="grid gap-4 sm:gap-6 xl:grid-cols-3">
            <Card title="Delivered and read per day" description="Last 14 days, India time" className="xl:col-span-2">
              {!data ? <div className="h-[310px] animate-loading rounded-control bg-raised" /> : <DeliveryChart data={series} />}
            </Card>
            <Card title="Why messages failed" description="WhatsApp error codes, last 7 days">
              {!data ? (
                <SkeletonText lines={8} />
              ) : data.failureReasons.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-10 text-center">
                  <CheckCircle2 aria-hidden="true" className="size-6 text-accent" strokeWidth={1.5} />
                  <p className="text-[13px] text-ink-2">No failed messages in the last 7 days</p>
                </div>
              ) : (
                <FailureReasons reasons={data.failureReasons} />
              )}
            </Card>
          </div>

          {isSuper ? (
            <Card
              title="Businesses"
              flush
              actions={
                <Button as={Link} to={ROUTES.USERS} variant="ghost" size="sm">
                  Manage
                  <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
                </Button>
              }
            >
              <DataTable
                caption="Businesses"
                columns={adminColumns}
                data={data?.admins ?? []}
                loading={!data}
                pageSize={10}
                initialSort={{ key: 'sent7d', dir: 'desc' }}
                emptyState={<EmptyState title="No businesses yet" description="Create an admin account for each business on the Users page." />}
              />
            </Card>
          ) : (
            <Card
              title="Recent broadcasts"
              flush
              actions={
                <Button as={Link} to={ROUTES.BROADCASTS} variant="ghost" size="sm">
                  All broadcasts
                  <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
                </Button>
              }
            >
              <DataTable
                caption="Recent broadcasts"
                columns={recentColumns}
                data={data?.recentCampaigns ?? []}
                loading={!data}
                pageSize={0}
                emptyState={<EmptyState icon={Megaphone} title="No broadcasts sent yet" description="Broadcasts you send or schedule show up here." />}
              />
            </Card>
          )}
        </div>
      )}
    </>
  );
}

/** Shown until the account has any WhatsApp traffic. */
function GettingStarted() {
  return (
    <Card title="Get your WhatsApp number working" description="The dashboard fills in as messages are sent and received.">
      <ol className="grid gap-3 text-[13px] sm:grid-cols-3">
        {[
          ['Connect WhatsApp', 'Add your Phone Number ID, Business Account ID and access token.', `${ROUTES.SETTINGS}?tab=whatsapp`],
          ['Set up the webhook', 'Paste the callback URL and verify token in Meta, and subscribe the account.', `${ROUTES.SETTINGS}?tab=whatsapp`],
          ['Send something', 'Start a chatbot flow or send your first broadcast.', ROUTES.FLOWS],
        ].map(([title, text, to], i) => (
          <li key={title} className="flex gap-3 rounded-control border border-line p-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-xs text-accent-ink">{i + 1}</span>
            <span className="min-w-0">
              <Link to={to} className="font-medium text-ink hover:underline">{title}</Link>
              <span className="mt-0.5 block text-ink-3">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-3">
        <Settings aria-hidden="true" className="size-3.5" /> All of this is under Settings → WhatsApp connection.
      </p>
    </Card>
  );
}

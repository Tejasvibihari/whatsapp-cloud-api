import { Link } from 'react-router-dom';
import { ArrowRight, Megaphone } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, PageHeader, SkeletonText } from '@/components/ui';
import { ErrorState } from '@/components/common/ErrorState';
import { ROUTES } from '@/constants/routes';
import { useAsync } from '@/hooks/useAsync';
import { dashboardService } from '@/services/dashboardService';
import { StatCards } from '@/features/dashboard/StatCards';
import { DeliveryChart } from '@/features/dashboard/DeliveryChart';
import { FailureReasons } from '@/features/dashboard/FailureReasons';
import { campaignColumns as col } from '@/features/broadcast/campaignColumns';
import { formatDate } from '@/utils/format';

const recentColumns = [col.name, col.status, col.recipients, col.delivered, col.read, col.scheduledAt];

export default function DashboardPage() {
  const { data, loading, error, reload } = useAsync(() => dashboardService.getOverview(), []);
  const series = data?.dailyVolume ?? [];

  return (
    <>
      <PageHeader
        description="Outbound messages from all numbers on this business account."
        meta={series.length > 0 && <span className="font-mono tabular">{`${formatDate(series[7].date)} – ${formatDate(series[13].date)}`}</span>}
        actions={
          <Button as={Link} to={ROUTES.BROADCASTS} variant="primary" icon={Megaphone}>
            New broadcast
          </Button>
        }
      />

      {error ? (
        <ErrorState error={error} onRetry={reload} what="message stats" />
      ) : (
        <div className="flex flex-col gap-4 sm:gap-6">
          <StatCards summary={data?.summary} loading={loading} />

          <div className="grid gap-4 sm:gap-6 xl:grid-cols-3">
            <Card title="Delivered and read per day" description="Last 14 days" className="xl:col-span-2">
              {loading ? <div className="h-[310px] animate-loading rounded-control bg-raised" /> : <DeliveryChart data={series} />}
            </Card>
            <Card title="Why messages failed" description="Cloud API error codes, last 7 days">
              {loading ? <SkeletonText lines={8} /> : <FailureReasons reasons={data.failureReasons} />}
            </Card>
          </div>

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
              loading={loading}
              pageSize={0}
              emptyState={<EmptyState icon={Megaphone} title="No broadcasts sent yet" description="Campaigns you send or schedule show up here." />}
            />
          </Card>
        </div>
      )}
    </>
  );
}

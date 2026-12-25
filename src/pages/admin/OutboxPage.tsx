import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Play, RefreshCw, RotateCcw } from 'lucide-react';
import { outboxApi } from '@/api/outbox.api';
import { ActionBar } from '@/components/ui/ActionBar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui/Table';
import {
  formatDateTime,
  formatOutboxEventType,
  formatStatusLabel,
  outboxStatusTone,
} from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import type {
  OutboxEventResponse,
  OutboxEventStatus,
  OutboxEventType,
} from '@/types/outbox';

export function OutboxPage() {
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<OutboxEventStatus | ''>('');
  const [eventType, setEventType] = useState<OutboxEventType | ''>('');
  const [aggregateType, setAggregateType] = useState('');
  const [page, setPage] = useState(0);
  const [relaying, setRelaying] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] =
    useState<OutboxEventResponse | null>(null);

  const statsQuery = useQuery({
    queryKey: ['outbox', 'stats'],
    queryFn: () => outboxApi.getStats(),
  });

  const eventsQuery = useQuery({
    queryKey: ['outbox', 'events', status, eventType, aggregateType, page],
    queryFn: () =>
      outboxApi.searchEvents({
        status,
        eventType,
        aggregateType: aggregateType.trim() || undefined,
        page,
        size: 15,
        sortBy: 'createdAt',
        sortDir: 'DESC',
      }),
  });

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['outbox'] });
  };

  const handleRelayNow = async () => {
    setRelaying(true);
    try {
      const result = await outboxApi.relayNow();
      toast.success('Đã chạy Outbox Relay', {
        detail: Object.entries(result)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' · '),
      });
      await refreshAll();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setRelaying(false);
    }
  };

  const handleRetry = async (event: OutboxEventResponse) => {
    setRetryingId(event.id);
    try {
      await outboxApi.retryEvent(event.id);
      toast.success('Đã đưa sự kiện vào hàng đợi');
      await refreshAll();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">Outbox</h1>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            icon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
            onClick={() => refreshAll()}
          >
            Làm mới
          </Button>
          <Button
            variant="primary"
            loading={relaying}
            icon={<Play className="h-4 w-4" strokeWidth={1.75} />}
            onClick={handleRelayNow}
          >
            Chạy Relay ngay
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Chờ xử lý', value: statsQuery.data?.pending ?? 0 },
          { label: 'Đang xử lý', value: statsQuery.data?.processing ?? 0 },
          { label: 'Đã xử lý', value: statsQuery.data?.processed ?? 0 },
          { label: 'Lỗi (Dead)', value: statsQuery.data?.dead ?? 0 },
        ].map((stat) => (
          <Card key={stat.label} className="p-4">
            <div className="text-[12px] font-medium text-[#5F6368]">
              {stat.label}
            </div>
            <div className="mt-1.5 text-[22px] font-semibold tabular-nums text-[#202124]">
              {statsQuery.isLoading ? (
                <Skeleton className="h-7 w-14" />
              ) : (
                stat.value
              )}
            </div>
          </Card>
        ))}
      </div>

      <SearchFilterBar
        value={aggregateType}
        onChange={(val) => {
          setAggregateType(val);
          setPage(0);
        }}
        placeholder="Lọc theo Aggregate Type (VD: OCR_JOB)..."
        filterCount={[status, eventType].filter(Boolean).length}
        onResetFilters={() => {
          setStatus('');
          setEventType('');
          setPage(0);
        }}
        filters={
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as OutboxEventStatus | '');
                setPage(0);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PENDING">Chờ xử lý</option>
              <option value="PROCESSING">Đang xử lý</option>
              <option value="PROCESSED">Đã xử lý</option>
              <option value="DEAD">Lỗi (Dead)</option>
            </Select>

            <Select
              value={eventType}
              onChange={(e) => {
                setEventType(e.target.value as OutboxEventType | '');
                setPage(0);
              }}
            >
              <option value="">Tất cả loại sự kiện</option>
              <option value="OCR_JOB_DISPATCH">Gửi tác vụ OCR</option>
              <option value="STORAGE_DELETE_OBJECT">Xóa tệp Object Store</option>
            </Select>
          </div>
        }
      />

      <Card className="overflow-hidden">
        {eventsQuery.isLoading ? (
          <div className="p-4 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : eventsQuery.isError ? (
          <QueryErrorState
            error={eventsQuery.error}
            onRetry={() => void eventsQuery.refetch()}
          />
        ) : !eventsQuery.data || eventsQuery.data.items.length === 0 ? (
          <EmptyState title="Không có sự kiện Outbox" />
        ) : (
          <>
            <TableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>Sự kiện</TableHeaderCell>
                  <TableHeaderCell>Đối tượng</TableHeaderCell>
                  <TableHeaderCell>Trạng thái</TableHeaderCell>
                  <TableHeaderCell>Thử lại</TableHeaderCell>
                  <TableHeaderCell>Lỗi cuối</TableHeaderCell>
                  <TableHeaderCell>Tạo lúc</TableHeaderCell>
                  <TableHeaderCell className="text-right">Thao tác</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {eventsQuery.data.items.map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="font-medium">
                      {formatOutboxEventType(ev.eventType)}
                    </TableCell>
                    <TableCell>
                      <div className="text-[12px] font-medium text-[#202124]">
                        {ev.aggregateType}
                      </div>
                      <div className="font-mono text-[11px] text-[#5F6368] truncate max-w-[180px]">
                        {ev.aggregateId}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge tone={outboxStatusTone(ev.status)}>
                        {formatStatusLabel(ev.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {ev.retryCount}/{ev.maxRetries}
                    </TableCell>
                    <TableCell className="max-w-[240px] truncate text-[12px] text-[#C5221F]">
                      {ev.lastError || '—'}
                    </TableCell>
                    <TableCell className="text-[#5F6368] whitespace-nowrap">
                      {formatDateTime(ev.createdAt)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <ActionBar
                        actions={[
                          {
                            id: 'detail',
                            label: 'Chi tiết sự kiện',
                            icon: <Eye className="h-4 w-4" strokeWidth={1.75} />,
                            onClick: () => setSelectedEvent(ev),
                            tone: 'primary',
                          },
                          {
                            id: 'retry',
                            label: 'Thử lại',
                            icon: <RotateCcw className="h-4 w-4" strokeWidth={1.75} />,
                            onClick: () => void handleRetry(ev),
                            loading: retryingId === ev.id,
                            hidden: ev.status !== 'DEAD' && ev.status !== 'PENDING',
                          },
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </TableContainer>
            <Pagination
              page={eventsQuery.data.page}
              totalPages={eventsQuery.data.totalPages}
              totalElements={eventsQuery.data.totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title="Chi tiết sự kiện Outbox"
        className="max-w-[640px]"
      >
        {selectedEvent && (
          <div className="space-y-3 text-[13px]">
            <div className="grid grid-cols-2 gap-2 rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3">
              <div>
                <span className="text-[#5F6368]">ID:</span>{' '}
                <span className="font-mono text-[12px]">{selectedEvent.id}</span>
              </div>
              <div>
                <span className="text-[#5F6368]">Trạng thái:</span>{' '}
                <Badge tone={outboxStatusTone(selectedEvent.status)}>
                  {formatStatusLabel(selectedEvent.status)}
                </Badge>
              </div>
              <div>
                <span className="text-[#5F6368]">Aggregate:</span>{' '}
                {selectedEvent.aggregateType}
              </div>
              <div>
                <span className="text-[#5F6368]">Processed:</span>{' '}
                {formatDateTime(selectedEvent.processedAt)}
              </div>
            </div>
            {selectedEvent.lastError && (
              <div className="rounded-[6px] border border-[#FCE8E6] bg-[#FCE8E6] p-3 text-[#C5221F]">
                {selectedEvent.lastError}
              </div>
            )}
            <div>
              <div className="mb-1 text-[12px] font-medium text-[#5F6368]">
                Payload
              </div>
              <pre className="max-h-[300px] overflow-auto rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 font-mono text-[12px]">
                {JSON.stringify(selectedEvent.payload, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

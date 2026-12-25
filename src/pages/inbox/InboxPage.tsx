import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Eye, MessageSquare } from 'lucide-react';
import { commentsApi } from '@/api/comments.api';
import { questionsApi } from '@/api/questions.api';
import { QuestionCommentsPanel } from '@/components/comments/QuestionCommentsPanel';
import { QuestionRenderer } from '@/components/content/QuestionRenderer';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDateTime, formatInitials, formatRoleLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import type { CommentInboxItemResponse } from '@/types/comment';
import type { QuestionResponse } from '@/types/question';

export function InboxPage() {
  const queryClient = useQueryClient();

  const [resolvedFilter, setResolvedFilter] = useState<'pending' | 'resolved' | 'all'>('pending');
  const [page, setPage] = useState(0);

  const [activeItem, setActiveItem] = useState<CommentInboxItemResponse | null>(
    null,
  );
  const [questionDetail, setQuestionDetail] = useState<QuestionResponse | null>(
    null,
  );
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const drawerReqIdRef = useRef(0);

  const inboxQuery = useQuery({
    queryKey: ['inbox', resolvedFilter, page],
    queryFn: () =>
      commentsApi.listInbox({
        resolved:
          resolvedFilter === 'pending'
            ? false
            : resolvedFilter === 'resolved'
              ? true
              : undefined,
        page,
        size: 15,
        sortDir: 'DESC',
      }),
  });

  const openThreadDrawer = async (item: CommentInboxItemResponse) => {
    const reqId = ++drawerReqIdRef.current;
    setActiveItem(item);
    setQuestionDetail(null);
    setLoadingQuestion(true);
    try {
      const q = await questionsApi.getQuestion(item.questionId, true);
      if (reqId !== drawerReqIdRef.current) return;
      setQuestionDetail(q);
    } catch (err) {
      if (reqId !== drawerReqIdRef.current) return;
      toast.error(toAppApiError(err).message);
    } finally {
      if (reqId === drawerReqIdRef.current) {
        setLoadingQuestion(false);
      }
    }
  };

  const handleToggleResolve = async (item: CommentInboxItemResponse) => {
    if (togglingId === item.id) return;
    setTogglingId(item.id);
    try {
      await commentsApi.toggleResolve(item.questionId, item.id, !item.resolved);
      if (
        resolvedFilter !== 'all' &&
        page > 0 &&
        inboxQuery.data &&
        inboxQuery.data.items.length === 1
      ) {
        setPage((p) => Math.max(0, p - 1));
      }
      toast.success(
        item.resolved ? 'Đã mở lại thắc mắc' : 'Đã đánh dấu giải đáp',
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['inbox'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">
          Hộp thư hỏi đáp
        </h1>
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'pending', label: 'Chưa giải đáp' },
              { id: 'resolved', label: 'Đã giải đáp' },
              { id: 'all', label: 'Tất cả' },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.id}
              size="sm"
              variant={resolvedFilter === tab.id ? 'soft' : 'secondary'}
              onClick={() => {
                setResolvedFilter(tab.id);
                setPage(0);
              }}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {inboxQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : inboxQuery.isError ? (
        <Card className="p-4">
          <QueryErrorState
            error={inboxQuery.error}
            onRetry={() => void inboxQuery.refetch()}
          />
        </Card>
      ) : !inboxQuery.data || inboxQuery.data.items.length === 0 ? (
        <Card>
          <EmptyState
            title="Không có thắc mắc"
            icon={<MessageSquare className="h-7 w-7" strokeWidth={1.5} />}
          />
          {inboxQuery.data && page > 0 && inboxQuery.data.totalElements > 0 && (
            <Pagination
              page={inboxQuery.data.page}
              totalPages={inboxQuery.data.totalPages}
              totalElements={inboxQuery.data.totalElements}
              onPageChange={setPage}
            />
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {inboxQuery.data.items.map((item) => (
            <Card key={item.id} className="p-4 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[12px] font-semibold text-[#1A73E8]">
                    {formatInitials(item.author.fullName)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[13px] font-medium text-[#202124]">
                        {item.author.fullName}
                      </span>
                      <Badge
                        tone={
                          item.author.role === 'STUDENT' ? 'neutral' : 'blue'
                        }
                      >
                        {formatRoleLabel(item.author.role)}
                      </Badge>
                      {item.questionNumericId && (
                        <Badge tone="neutral" className="font-mono">
                          Câu ID {item.questionNumericId}
                        </Badge>
                      )}
                      {item.topicFullPath && (
                        <Badge tone="neutral">{item.topicFullPath}</Badge>
                      )}
                      <Badge tone={item.resolved ? 'success' : 'warning'}>
                        {item.resolved ? 'Đã giải đáp' : 'Chưa giải đáp'}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-[#5F6368]">
                      {formatDateTime(item.createdAt)} · {item.replyCount} phản hồi
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={togglingId === item.id}
                    icon={<CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                    onClick={() => handleToggleResolve(item)}
                  >
                    {item.resolved ? 'Mở lại' : 'Giải đáp'}
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    icon={<Eye className="h-3.5 w-3.5" strokeWidth={1.75} />}
                    onClick={() => openThreadDrawer(item)}
                  >
                    Trả lời
                  </Button>
                </div>
              </div>

              <p className="text-[14px] text-[#202124] whitespace-pre-wrap">
                {item.content}
              </p>

              {item.questionPreview && (
                <div className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] px-3 py-2 text-[12px] text-[#5F6368] truncate">
                  {item.questionPreview}
                </div>
              )}

              {item.attachments && item.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {item.attachments.map((att, idx) =>
                    att.type === 'image' && (att.resolvedUrl || att.src) ? (
                      <img
                        key={idx}
                        src={att.resolvedUrl || att.src || undefined}
                        alt={att.alt || 'Đính kèm'}
                        className="h-20 w-auto rounded-[6px] border border-[#DADCE0] object-cover"
                      />
                    ) : null,
                  )}
                </div>
              )}
            </Card>
          ))}

          <Card>
            <Pagination
              page={inboxQuery.data.page}
              totalPages={inboxQuery.data.totalPages}
              totalElements={inboxQuery.data.totalElements}
              onPageChange={setPage}
            />
          </Card>
        </div>
      )}

      <Drawer
        open={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={
          activeItem?.questionNumericId
            ? `Hỏi đáp Câu ID ${activeItem.questionNumericId}`
            : 'Hỏi đáp Câu hỏi'
        }
        size="lg"
      >
        {activeItem && (
          <div className="space-y-5">
            {loadingQuestion ? (
              <Skeleton className="h-28 w-full" />
            ) : (
              questionDetail && (
                <div className="rounded-[8px] border border-[#DADCE0] bg-[#F8F9FA] p-4">
                  <QuestionRenderer question={questionDetail} />
                </div>
              )
            )}

            <QuestionCommentsPanel
              questionId={activeItem.questionId}
              questionOwnerId={questionDetail?.ownerId}
            />
          </div>
        )}
      </Drawer>
    </div>
  );
}

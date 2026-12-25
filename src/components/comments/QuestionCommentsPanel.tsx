import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ImagePlus,
  MessageSquare,
  Pencil,
  Pin,
  Reply,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { commentsApi } from '@/api/comments.api';
import { filesApi } from '@/api/files.api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Textarea';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { formatDateTime, formatRoleLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ImageBlock } from '@/types/content';
import type { QuestionCommentResponse } from '@/types/comment';

interface QuestionCommentsPanelProps {
  questionId: string;
  questionOwnerId?: string;
}

type CommentFilter = 'all' | 'unresolved' | 'resolved' | 'official';

export function QuestionCommentsPanel({
  questionId,
  questionOwnerId,
}: QuestionCommentsPanelProps) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'ADMIN';
  const isStaff = user?.role === 'ADMIN' || user?.role === 'TEACHER';
  const isQuestionOwner = Boolean(
    user?.id && questionOwnerId && user.id === questionOwnerId,
  );

  const [filter, setFilter] = useState<CommentFilter>('all');
  const [page, setPage] = useState(0);

  // Composer for new root comment
  const [newContent, setNewContent] = useState('');
  const [newAttachments, setNewAttachments] = useState<ImageBlock[]>([]);
  const [uploadingRootImg, setUploadingRootImg] = useState(false);
  const [submittingRoot, setSubmittingRoot] = useState(false);
  const rootFileRef = useRef<HTMLInputElement | null>(null);

  // Reply composer
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<ImageBlock[]>([]);
  const [uploadingReplyImg, setUploadingReplyImg] = useState(false);
  const [submittingReply, setSubmittingReply] = useState(false);
  const replyFileRef = useRef<HTMLInputElement | null>(null);

  // Edit comment
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editAttachments, setEditAttachments] = useState<ImageBlock[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  // Expanded replies
  const [expandedReplies, setExpandedReplies] = useState<
    Record<string, QuestionCommentResponse[]>
  >({});

  // Delete dialog
  const [deletingComment, setDeletingComment] =
    useState<QuestionCommentResponse | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  useEffect(() => {
    setFilter('all');
    setPage(0);
    setNewContent('');
    setNewAttachments([]);
    setReplyingToId(null);
    setReplyContent('');
    setReplyAttachments([]);
    setEditingId(null);
    setEditContent('');
    setEditAttachments([]);
    setExpandedReplies({});
    setDeletingComment(null);
  }, [questionId]);

  const commentsQuery = useQuery({
    queryKey: ['comments', questionId, filter, page],
    queryFn: () =>
      commentsApi.listQuestionComments(questionId, {
        resolved:
          filter === 'unresolved'
            ? false
            : filter === 'resolved'
              ? true
              : undefined,
        onlyOfficial: filter === 'official' ? true : undefined,
        previewReplyLimit: 3,
        page,
        size: 10,
        sortDir: 'DESC',
      }),
    enabled: Boolean(questionId),
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['comments', questionId] }),
      queryClient.invalidateQueries({ queryKey: ['inbox'] }),
      queryClient.invalidateQueries({ queryKey: ['overview'] }),
    ]);
  };

  const handleUploadImage = async (
    file: File,
    currentList: ImageBlock[],
    setList: React.Dispatch<React.SetStateAction<ImageBlock[]>>,
    setBusy: (busy: boolean) => void,
  ) => {
    if (currentList.length >= 5) {
      toast.warning('Tối đa 5 ảnh đính kèm');
      return;
    }
    setBusy(true);
    try {
      const uploaded = await filesApi.uploadFile(
        file,
        'COMMENT_ATTACHMENT',
        'PRIVATE',
      );
      const presigned = await filesApi.getPresignedDownload(uploaded.id, true);
      setList((prev) =>
        prev.length >= 5
          ? prev
          : [
              ...prev,
              {
                type: 'image',
                fileId: uploaded.id,
                resolvedUrl: presigned.downloadUrl,
                alt: uploaded.originalFilename,
              },
            ],
      );
      toast.success('Đã đính kèm ảnh');
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRoot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) {
      toast.warning('Vui lòng nhập nội dung thắc mắc');
      return;
    }
    setSubmittingRoot(true);
    try {
      await commentsApi.createComment(questionId, {
        content: newContent.trim(),
        attachments: newAttachments.map((img) => ({
          type: 'image',
          fileId: img.fileId,
          alt: img.alt,
        })),
      });
      setNewContent('');
      setNewAttachments([]);
      toast.success('Đã gửi thắc mắc');
      await invalidateAll();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSubmittingRoot(false);
    }
  };

  const handleSubmitReply = async (rootCommentId: string) => {
    if (!replyContent.trim()) {
      toast.warning('Vui lòng nhập nội dung trả lời');
      return;
    }
    setSubmittingReply(true);
    try {
      await commentsApi.createComment(questionId, {
        parentId: rootCommentId,
        content: replyContent.trim(),
        attachments: replyAttachments.map((img) => ({
          type: 'image',
          fileId: img.fileId,
          alt: img.alt,
        })),
        officialAnswer: isStaff ? true : undefined,
        markResolved: isStaff ? true : undefined,
      });
      setReplyContent('');
      setReplyAttachments([]);
      setReplyingToId(null);
      if (expandedReplies[rootCommentId]) {
        const res = await commentsApi.listReplies(questionId, rootCommentId);
        setExpandedReplies((prev) => ({ ...prev, [rootCommentId]: res.items }));
      }
      toast.success('Đã gửi phản hồi');
      await invalidateAll();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleSaveEdit = async (comment: QuestionCommentResponse) => {
    if (!editContent.trim()) {
      toast.warning('Nội dung không được trống');
      return;
    }
    setSavingEdit(true);
    try {
      await commentsApi.updateComment(questionId, comment.id, {
        content: editContent.trim(),
        attachments: editAttachments.map((img) => ({
          type: 'image',
          fileId: img.fileId,
          alt: img.alt,
        })),
      });
      setEditingId(null);
      if (comment.parentId && expandedReplies[comment.parentId]) {
        const res = await commentsApi.listReplies(questionId, comment.parentId);
        setExpandedReplies((prev) => ({
          ...prev,
          [comment.parentId!]: res.items,
        }));
      }
      toast.success('Đã cập nhật bình luận');
      await invalidateAll();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingComment) return;
    setDeletingBusy(true);
    try {
      await commentsApi.deleteComment(questionId, deletingComment.id);
      if (
        deletingComment.parentId &&
        expandedReplies[deletingComment.parentId]
      ) {
        const res = await commentsApi.listReplies(
          questionId,
          deletingComment.parentId,
        );
        setExpandedReplies((prev) => ({
          ...prev,
          [deletingComment.parentId!]: res.items,
        }));
      }
      setDeletingComment(null);
      if (
        !deletingComment.parentId &&
        page > 0 &&
        commentsQuery.data &&
        commentsQuery.data.items.length === 1
      ) {
        setPage((p) => Math.max(0, p - 1));
      }
      toast.success('Đã xóa bình luận');
      await invalidateAll();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleLoadMoreReplies = async (rootCommentId: string) => {
    try {
      const res = await commentsApi.listReplies(questionId, rootCommentId, 0, 50);
      setExpandedReplies((prev) => ({ ...prev, [rootCommentId]: res.items }));
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const handleFlagToggle = async (
    kind: 'pin' | 'resolve' | 'official',
    comment: QuestionCommentResponse,
    nextValue: boolean,
  ) => {
    try {
      if (kind === 'pin') {
        await commentsApi.togglePin(questionId, comment.id, nextValue);
      } else if (kind === 'resolve') {
        await commentsApi.toggleResolve(questionId, comment.id, nextValue);
      } else {
        await commentsApi.toggleOfficial(questionId, comment.id, nextValue);
      }
      if (kind === 'official' && comment.parentId && expandedReplies[comment.parentId]) {
        const res = await commentsApi.listReplies(questionId, comment.parentId);
        setExpandedReplies((prev) => ({
          ...prev,
          [comment.parentId!]: res.items,
        }));
      }
      toast.success('Đã cập nhật trạng thái');
      await invalidateAll();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const renderCommentNode = (comment: QuestionCommentResponse, isReply = false) => {
    const canEdit = comment.author.id === user?.id || isAdmin;
    const canDelete = canEdit || isQuestionOwner;
    const canPin = !isReply && (isAdmin || isQuestionOwner);
    const canResolve =
      !isReply && (comment.author.id === user?.id || isAdmin || isQuestionOwner);
    const canMarkOfficial =
      isReply &&
      (isAdmin || isQuestionOwner || (isStaff && comment.author.id === user?.id));
    const isEditing = editingId === comment.id;

    return (
      <div
        key={comment.id}
        className={
          isReply
            ? 'rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 space-y-2'
            : 'rounded-[8px] border border-[#DADCE0] bg-white p-3.5 space-y-2.5'
        }
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <UserAvatar
              src={comment.author.avatarUrl}
              name={comment.author.fullName}
              size="sm"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[13px] font-medium text-[#202124] truncate">
                  {comment.author.fullName}
                </span>
                <Badge
                  tone={comment.author.role === 'STUDENT' ? 'neutral' : 'blue'}
                >
                  {formatRoleLabel(comment.author.role)}
                </Badge>
                {comment.pinned && <Badge tone="warning">Đã ghim</Badge>}
                {comment.resolved && !isReply && (
                  <Badge tone="success">Đã giải đáp</Badge>
                )}
                {comment.officialAnswer && (
                  <Badge tone="success">Chính thức</Badge>
                )}
              </div>
              <div className="text-[11px] text-[#5F6368]">
                {formatDateTime(comment.createdAt)}
                {comment.editedAt ? ' · Đã sửa' : ''}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {canPin && (
              <Button
                size="sm"
                variant={comment.pinned ? 'soft' : 'ghost'}
                icon={<Pin className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => handleFlagToggle('pin', comment, !comment.pinned)}
              >
                {comment.pinned ? 'Bỏ ghim' : 'Ghim'}
              </Button>
            )}
            {canResolve && (
              <Button
                size="sm"
                variant={comment.resolved ? 'soft' : 'ghost'}
                icon={<CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() =>
                  handleFlagToggle('resolve', comment, !comment.resolved)
                }
              >
                {comment.resolved ? 'Mở lại' : 'Giải đáp'}
              </Button>
            )}
            {canMarkOfficial && (
              <Button
                size="sm"
                variant={comment.officialAnswer ? 'soft' : 'ghost'}
                icon={<ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() =>
                  handleFlagToggle('official', comment, !comment.officialAnswer)
                }
              >
                Chính thức
              </Button>
            )}
            {!isReply && (
              <Button
                size="sm"
                variant="ghost"
                icon={<Reply className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => {
                  setReplyingToId(
                    replyingToId === comment.id ? null : comment.id,
                  );
                  setReplyContent('');
                  setReplyAttachments([]);
                }}
              >
                Trả lời
              </Button>
            )}
            {canEdit && (
              <button
                type="button"
                aria-label="Sửa"
                onClick={() => {
                  setEditingId(comment.id);
                  setEditContent(comment.content);
                  setEditAttachments(
                    (comment.attachments ?? []).filter(
                      (b): b is ImageBlock => b.type === 'image',
                    ),
                  );
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                aria-label="Xóa"
                onClick={() => setDeletingComment(comment)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {isEditing ? (
          <div className="space-y-2">
            <Textarea
              rows={2}
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setEditingId(null)}
              >
                Hủy
              </Button>
              <Button
                size="sm"
                variant="primary"
                loading={savingEdit}
                onClick={() => handleSaveEdit(comment)}
              >
                Lưu
              </Button>
            </div>
          </div>
        ) : (
          <p className="whitespace-pre-wrap text-[14px] text-[#202124] leading-relaxed">
            {comment.content}
          </p>
        )}

        {comment.attachments && comment.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {comment.attachments.map((att, idx) =>
              att.type === 'image' && (att.resolvedUrl || att.src) ? (
                <a
                  key={idx}
                  href={att.resolvedUrl || att.src || undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="block overflow-hidden rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA]"
                >
                  <img
                    src={att.resolvedUrl || att.src || undefined}
                    alt={att.alt || 'Đính kèm'}
                    className="h-24 w-auto object-cover"
                  />
                </a>
              ) : null,
            )}
          </div>
        )}

        {!isReply && replyingToId === comment.id && (
          <div className="mt-2 rounded-[6px] border border-[#AECBFA] bg-[#F8F9FA] p-3 space-y-2">
            <Textarea
              rows={2}
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              placeholder="Nội dung trả lời"
            />
            {replyAttachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {replyAttachments.map((img, i) => (
                  <div key={i} className="relative">
                    <img
                      src={img.resolvedUrl || undefined}
                      alt={img.alt || ''}
                      className="h-14 w-14 rounded-[4px] border border-[#DADCE0] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setReplyAttachments(
                          replyAttachments.filter((_, idx) => idx !== i),
                        )
                      }
                      className="absolute -right-1.5 -top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#DADCE0] bg-white text-[#C5221F] cursor-pointer"
                    >
                      <X className="h-3 w-3" strokeWidth={1.75} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <div>
                <input
                  ref={replyFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void handleUploadImage(
                        file,
                        replyAttachments,
                        setReplyAttachments,
                        setUploadingReplyImg,
                      );
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  loading={uploadingReplyImg}
                  icon={<ImagePlus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                  onClick={() => replyFileRef.current?.click()}
                >
                  Đính kèm ảnh
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setReplyingToId(null)}
                >
                  Hủy
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  loading={submittingReply}
                  icon={<Send className="h-3.5 w-3.5" strokeWidth={1.75} />}
                  onClick={() => handleSubmitReply(comment.id)}
                >
                  Gửi
                </Button>
              </div>
            </div>
          </div>
        )}

        {!isReply &&
          (expandedReplies[comment.id] || comment.previewReplies.length > 0) && (
            <div className="mt-2 space-y-2 pl-4 border-l border-[#DADCE0]">
              {(expandedReplies[comment.id] ?? comment.previewReplies).map(
                (reply) => renderCommentNode(reply, true),
              )}
              {!expandedReplies[comment.id] &&
                comment.replyCount > comment.previewReplies.length && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleLoadMoreReplies(comment.id)}
                  >
                    Xem tất cả {comment.replyCount} phản hồi
                  </Button>
                )}
            </div>
          )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmitRoot}
        className="rounded-[8px] border border-[#DADCE0] bg-[#F8F9FA] p-3.5 space-y-2.5"
      >
        <Textarea
          rows={2}
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Đặt câu hỏi hoặc thắc mắc về câu này"
        />

        {newAttachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {newAttachments.map((img, i) => (
              <div key={i} className="relative">
                <img
                  src={img.resolvedUrl || undefined}
                  alt={img.alt || ''}
                  className="h-16 w-16 rounded-[4px] border border-[#DADCE0] object-cover"
                />
                <button
                  type="button"
                  onClick={() =>
                    setNewAttachments(
                      newAttachments.filter((_, idx) => idx !== i),
                    )
                  }
                  className="absolute -right-1.5 -top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#DADCE0] bg-white text-[#C5221F] cursor-pointer"
                >
                  <X className="h-3 w-3" strokeWidth={1.75} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <input
              ref={rootFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleUploadImage(
                    file,
                    newAttachments,
                    setNewAttachments,
                    setUploadingRootImg,
                  );
                }
                e.target.value = '';
              }}
              className="hidden"
            />
            <Button
              size="sm"
              variant="secondary"
              loading={uploadingRootImg}
              icon={<ImagePlus className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => rootFileRef.current?.click()}
            >
              Đính kèm ảnh ({newAttachments.length}/5)
            </Button>
          </div>
          <Button
            type="submit"
            size="sm"
            variant="primary"
            loading={submittingRoot}
            icon={<Send className="h-3.5 w-3.5" strokeWidth={1.75} />}
          >
            Gửi thắc mắc
          </Button>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'all', label: 'Tất cả' },
            { id: 'unresolved', label: 'Chưa giải đáp' },
            { id: 'resolved', label: 'Đã giải đáp' },
            { id: 'official', label: 'Chính thức' },
          ] as const
        ).map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={filter === tab.id ? 'soft' : 'secondary'}
            onClick={() => {
              setFilter(tab.id);
              setPage(0);
            }}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {commentsQuery.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : commentsQuery.isError ? (
        <QueryErrorState
          error={commentsQuery.error}
          onRetry={() => void commentsQuery.refetch()}
          compact
        />
      ) : !commentsQuery.data || commentsQuery.data.items.length === 0 ? (
        <>
          <EmptyState
            title="Chưa có thắc mắc"
            icon={<MessageSquare className="h-7 w-7" strokeWidth={1.5} />}
          />
          {commentsQuery.data && page > 0 && commentsQuery.data.totalElements > 0 && (
            <Pagination
              page={commentsQuery.data.page}
              totalPages={commentsQuery.data.totalPages}
              totalElements={commentsQuery.data.totalElements}
              onPageChange={setPage}
            />
          )}
        </>
      ) : (
        <div className="space-y-3">
          {commentsQuery.data.items.map((item) => renderCommentNode(item, false))}
          <Pagination
            page={commentsQuery.data.page}
            totalPages={commentsQuery.data.totalPages}
            totalElements={commentsQuery.data.totalElements}
            onPageChange={setPage}
          />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingComment)}
        onClose={() => setDeletingComment(null)}
        onConfirm={handleDeleteConfirm}
        title="Xóa bình luận"
        message="Bình luận này sẽ bị xóa khỏi luồng hỏi đáp."
        confirmLabel="Xóa"
        loading={deletingBusy}
      />
    </div>
  );
}

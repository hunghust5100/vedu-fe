import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  MessageCircle,
  Pin,
  Send,
  X,
} from 'lucide-react';
import { commentsApi } from '@/api/comments.api';
import { filesApi } from '@/api/files.api';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Pagination } from '@/components/ui/Pagination';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { cn } from '@/lib/cn';
import { formatDateTime, formatRoleLabel } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import type { ImageBlock } from '@/types/content';
import type { QuestionCommentResponse } from '@/types/comment';

interface QuestionCommentsPanelProps {
  questionId: string;
  questionOwnerId?: string;
  allowCreateThread?: boolean;
}

type CommentFilter = 'all' | 'unresolved' | 'resolved' | 'official';

export function QuestionCommentsPanel({
  questionId,
  questionOwnerId,
  allowCreateThread,
}: QuestionCommentsPanelProps) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'ADMIN';
  const isStaff = user?.role === 'ADMIN' || user?.role === 'TEACHER';
  const isQuestionOwner = Boolean(
    user?.id && questionOwnerId && user.id === questionOwnerId,
  );
  const showRootComposer = allowCreateThread ?? true;

  const [filter, setFilter] = useState<CommentFilter>('all');
  const [page, setPage] = useState(0);

  // Composer for new root comment (only when showRootComposer)
  const [newContent, setNewContent] = useState('');
  const [newAttachments, setNewAttachments] = useState<ImageBlock[]>([]);
  const [uploadingRootImg, setUploadingRootImg] = useState(false);
  const [submittingRoot, setSubmittingRoot] = useState(false);
  const rootFileRef = useRef<HTMLInputElement | null>(null);

  // Inline Facebook-style reply composer
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<ImageBlock[]>([]);
  const [uploadingReplyImg, setUploadingReplyImg] = useState(false);
  const [submittingReply, setSubmittingReply] = useState(false);
  const replyFileRef = useRef<HTMLInputElement | null>(null);
  const replyInputRef = useRef<HTMLTextAreaElement | null>(null);

  // Edit comment inline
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

  useEffect(() => {
    if (replyingToId) {
      requestAnimationFrame(() => replyInputRef.current?.focus());
    }
  }, [replyingToId]);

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
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handlePasteImage = (
    e: React.ClipboardEvent<HTMLTextAreaElement>,
    currentList: ImageBlock[],
    setList: React.Dispatch<React.SetStateAction<ImageBlock[]>>,
    setBusy: (busy: boolean) => void,
  ) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void handleUploadImage(file, currentList, setList, setBusy);
        }
        break;
      }
    }
  };

  const handleSubmitRoot = async () => {
    if (!newContent.trim()) return;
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
      toast.success('Đã gửi bình luận');
      await invalidateAll();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSubmittingRoot(false);
    }
  };

  const handleSubmitReply = async (rootCommentId: string) => {
    if (!replyContent.trim() || submittingReply) return;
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
      await invalidateAll();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleSaveEdit = async (comment: QuestionCommentResponse) => {
    if (!editContent.trim() || savingEdit) return;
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
      if (
        kind === 'official' &&
        comment.parentId &&
        expandedReplies[comment.parentId]
      ) {
        const res = await commentsApi.listReplies(questionId, comment.parentId);
        setExpandedReplies((prev) => ({
          ...prev,
          [comment.parentId!]: res.items,
        }));
      }
      await invalidateAll();
    } catch (err) {
      toast.error(toAppApiError(err).message);
    }
  };

  const renderCommentNode = (
    comment: QuestionCommentResponse,
    isReply = false,
  ) => {
    const canEdit = comment.author.id === user?.id || isAdmin;
    const canDelete = canEdit || isQuestionOwner;
    const canPin = !isReply && (isAdmin || isQuestionOwner);
    const canResolve =
      !isReply &&
      (comment.author.id === user?.id || isAdmin || isQuestionOwner);
    const canMarkOfficial =
      isReply &&
      (isAdmin ||
        isQuestionOwner ||
        (isStaff && comment.author.id === user?.id));
    const isEditing = editingId === comment.id;
    const isAuthorStaff =
      comment.author.role === 'TEACHER' || comment.author.role === 'ADMIN';

    return (
      <div key={comment.id} className="flex items-start gap-2">
        <UserAvatar
          src={comment.author.avatarUrl}
          name={comment.author.fullName}
          size="sm"
          className={cn('shrink-0 mt-0.5', isReply && 'h-7 w-7 text-[11px]')}
        />

        <div className="min-w-0 flex-1">
          {isEditing ? (
            <div className="rounded-[16px] border border-[#AECBFA] bg-[#F0F2F5] px-3.5 py-2 space-y-2">
              <textarea
                rows={2}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSaveEdit(comment);
                  } else if (e.key === 'Escape') {
                    e.stopPropagation();
                    setEditingId(null);
                  }
                }}
                className="w-full resize-none bg-transparent text-[14px] text-[#050505] outline-none"
                autoFocus
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="text-[12px] font-semibold text-[#65676B] hover:underline cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={savingEdit || !editContent.trim()}
                  onClick={() => void handleSaveEdit(comment)}
                  className="text-[12px] font-semibold text-[#1D5CE5] hover:underline disabled:opacity-40 cursor-pointer"
                >
                  {savingEdit ? 'Đang lưu...' : 'Lưu'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start">
              <div
                className={cn(
                  'inline-block max-w-full rounded-[18px] px-3.5 py-2',
                  comment.officialAnswer
                    ? 'bg-[#EAF5ED]'
                    : 'bg-[#F0F2F5]',
                )}
              >
                <div className="flex flex-wrap items-center gap-1.5 leading-tight">
                  <span className="text-[13px] font-semibold text-[#050505]">
                    {comment.author.fullName}
                  </span>
                  {isAuthorStaff && (
                    <span className="rounded-full bg-[#EBF2FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D5CE5]">
                      {formatRoleLabel(comment.author.role)}
                    </span>
                  )}
                  {comment.officialAnswer && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#CEEAD6] px-1.5 py-0.5 text-[10px] font-semibold text-[#137333]">
                      <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                      Chính thức
                    </span>
                  )}
                  {comment.pinned && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#B06000]">
                      <Pin className="h-3 w-3" strokeWidth={2} />
                      Đã ghim
                    </span>
                  )}
                  {comment.resolved && !isReply && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#137333]">
                      <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                      Đã giải đáp
                    </span>
                  )}
                </div>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px] leading-snug text-[#050505]">
                  {comment.content}
                </p>
              </div>

              {comment.attachments && comment.attachments.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {comment.attachments.map((att, idx) =>
                    att.type === 'image' && (att.resolvedUrl || att.src) ? (
                      <a
                        key={idx}
                        href={att.resolvedUrl || att.src || undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="block overflow-hidden rounded-[12px] border border-[#DADCE0] bg-[#F8F9FA]"
                      >
                        <img
                          src={att.resolvedUrl || att.src || undefined}
                          alt={att.alt || 'Đính kèm'}
                          className="h-28 w-auto object-cover"
                        />
                      </a>
                    ) : null,
                  )}
                </div>
              )}

              {/* Facebook-style inline action strip */}
              <div className="mt-1 ml-3 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-[#65676B]">
                <span>
                  {formatDateTime(comment.createdAt)}
                  {comment.editedAt ? ' · Đã sửa' : ''}
                </span>
                {!isReply && (
                  <button
                    type="button"
                    onClick={() => {
                      setReplyingToId(
                        replyingToId === comment.id ? null : comment.id,
                      );
                      setReplyContent('');
                      setReplyAttachments([]);
                    }}
                    className="font-semibold hover:underline cursor-pointer"
                  >
                    Trả lời
                  </button>
                )}
                {canResolve && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleFlagToggle(
                        'resolve',
                        comment,
                        !comment.resolved,
                      )
                    }
                    className={cn(
                      'font-semibold hover:underline cursor-pointer',
                      comment.resolved && 'text-[#137333]',
                    )}
                  >
                    {comment.resolved ? 'Mở lại' : 'Đã giải đáp'}
                  </button>
                )}
                {canPin && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleFlagToggle('pin', comment, !comment.pinned)
                    }
                    className={cn(
                      'font-semibold hover:underline cursor-pointer',
                      comment.pinned && 'text-[#B06000]',
                    )}
                  >
                    {comment.pinned ? 'Bỏ ghim' : 'Ghim'}
                  </button>
                )}
                {canMarkOfficial && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleFlagToggle(
                        'official',
                        comment,
                        !comment.officialAnswer,
                      )
                    }
                    className={cn(
                      'font-semibold hover:underline cursor-pointer',
                      comment.officialAnswer && 'text-[#137333]',
                    )}
                  >
                    {comment.officialAnswer ? 'Bỏ chính thức' : 'Chính thức'}
                  </button>
                )}
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(comment.id);
                      setEditContent(comment.content);
                      setEditAttachments(
                        (comment.attachments ?? []).filter(
                          (b): b is ImageBlock => b.type === 'image',
                        ),
                      );
                    }}
                    className="font-semibold hover:underline cursor-pointer"
                  >
                    Sửa
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => setDeletingComment(comment)}
                    className="font-semibold hover:text-[#C5221F] hover:underline cursor-pointer"
                  >
                    Xóa
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Nested Facebook-style replies */}
          {!isReply &&
            (expandedReplies[comment.id] ||
              comment.previewReplies.length > 0 ||
              replyingToId === comment.id) && (
              <div className="mt-2 ml-2 space-y-2 border-l-2 border-[#E4E6EB] pl-3">
                {(expandedReplies[comment.id] ?? comment.previewReplies).map(
                  (reply) => renderCommentNode(reply, true),
                )}

                {!expandedReplies[comment.id] &&
                  comment.replyCount > comment.previewReplies.length && (
                    <button
                      type="button"
                      onClick={() => void handleLoadMoreReplies(comment.id)}
                      className="text-[13px] font-semibold text-[#65676B] hover:underline cursor-pointer pl-1"
                    >
                      Xem thêm {comment.replyCount - comment.previewReplies.length}{' '}
                      phản hồi
                    </button>
                  )}

                {replyingToId === comment.id && (
                  <div className="flex items-start gap-2 pt-0.5">
                    <UserAvatar
                      src={user?.avatarUrl}
                      name={user?.fullName || user?.username}
                      size="sm"
                      className="h-7 w-7 shrink-0 text-[11px] mt-0.5"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      {replyAttachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {replyAttachments.map((img, i) => (
                            <div key={i} className="relative">
                              <img
                                src={img.resolvedUrl || undefined}
                                alt={img.alt || ''}
                                className="h-14 w-14 rounded-[8px] border border-[#DADCE0] object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setReplyAttachments(
                                    replyAttachments.filter(
                                      (_, idx) => idx !== i,
                                    ),
                                  )
                                }
                                className="absolute -right-1.5 -top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#DADCE0] bg-white text-[#C5221F] cursor-pointer"
                              >
                                <X className="h-2.5 w-2.5" strokeWidth={2} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex items-end gap-1.5 rounded-[18px] bg-[#F0F2F5] px-3 py-1.5">
                        <textarea
                          ref={replyInputRef}
                          rows={1}
                          value={replyContent}
                          onChange={(e) => {
                            setReplyContent(e.target.value);
                            e.target.style.height = 'auto';
                            e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              void handleSubmitReply(comment.id);
                            } else if (e.key === 'Escape') {
                              e.stopPropagation();
                              setReplyingToId(null);
                            }
                          }}
                          onPaste={(e) =>
                            handlePasteImage(
                              e,
                              replyAttachments,
                              setReplyAttachments,
                              setUploadingReplyImg,
                            )
                          }
                          placeholder="Viết phản hồi... (Enter để gửi, Ctrl+V dán ảnh)"
                          className="min-h-[24px] flex-1 resize-none bg-transparent py-0.5 text-[14px] text-[#050505] placeholder:text-[#65676B] outline-none"
                        />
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
                        <button
                          type="button"
                          title="Đính kèm ảnh"
                          disabled={uploadingReplyImg}
                          onClick={() => replyFileRef.current?.click()}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#65676B] hover:bg-[#E4E6EB] cursor-pointer"
                        >
                          {uploadingReplyImg ? (
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              strokeWidth={1.75}
                            />
                          ) : (
                            <ImagePlus className="h-4 w-4" strokeWidth={1.75} />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Gửi phản hồi"
                          disabled={submittingReply || !replyContent.trim()}
                          onClick={() => void handleSubmitReply(comment.id)}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#1D5CE5] hover:bg-[#E4E6EB] disabled:text-[#BCC0C4] cursor-pointer"
                        >
                          {submittingReply ? (
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              strokeWidth={1.75}
                            />
                          ) : (
                            <Send className="h-4 w-4" strokeWidth={1.75} />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3.5">
      {showRootComposer && (
        <div className="flex items-start gap-2">
          <UserAvatar
            src={user?.avatarUrl}
            name={user?.fullName || user?.username}
            size="sm"
            className="shrink-0 mt-0.5"
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            {newAttachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {newAttachments.map((img, i) => (
                  <div key={i} className="relative">
                    <img
                      src={img.resolvedUrl || undefined}
                      alt={img.alt || ''}
                      className="h-14 w-14 rounded-[8px] border border-[#DADCE0] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setNewAttachments(
                          newAttachments.filter((_, idx) => idx !== i),
                        )
                      }
                      className="absolute -right-1.5 -top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#DADCE0] bg-white text-[#C5221F] cursor-pointer"
                    >
                      <X className="h-2.5 w-2.5" strokeWidth={2} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-end gap-1.5 rounded-[18px] bg-[#F0F2F5] px-3.5 py-2">
              <textarea
                rows={1}
                value={newContent}
                onChange={(e) => {
                  setNewContent(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSubmitRoot();
                  }
                }}
                onPaste={(e) =>
                  handlePasteImage(
                    e,
                    newAttachments,
                    setNewAttachments,
                    setUploadingRootImg,
                  )
                }
                placeholder="Viết bình luận... (Enter để gửi, Ctrl+V dán ảnh)"
                className="min-h-[24px] flex-1 resize-none bg-transparent py-0.5 text-[14px] text-[#050505] placeholder:text-[#65676B] outline-none"
              />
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
              <button
                type="button"
                title="Đính kèm ảnh"
                disabled={uploadingRootImg}
                onClick={() => rootFileRef.current?.click()}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#65676B] hover:bg-[#E4E6EB] cursor-pointer"
              >
                {uploadingRootImg ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                ) : (
                  <ImagePlus className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
              <button
                type="button"
                title="Gửi bình luận"
                disabled={submittingRoot || !newContent.trim()}
                onClick={() => void handleSubmitRoot()}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#1D5CE5] hover:bg-[#E4E6EB] disabled:text-[#BCC0C4] cursor-pointer"
              >
                {submittingRoot ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                ) : (
                  <Send className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'all', label: 'Tất cả' },
            { id: 'unresolved', label: 'Chưa giải đáp' },
            { id: 'resolved', label: 'Đã giải đáp' },
            { id: 'official', label: 'Chính thức' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setFilter(tab.id);
              setPage(0);
            }}
            className={cn(
              'rounded-full px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer',
              filter === tab.id
                ? 'bg-[#EBF2FF] text-[#1D5CE5]'
                : 'bg-[#F0F2F5] text-[#65676B] hover:bg-[#E4E6EB]',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {commentsQuery.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full rounded-[14px]" />
          <Skeleton className="h-14 w-4/5 rounded-[14px]" />
        </div>
      ) : commentsQuery.isError ? (
        <QueryErrorState
          error={commentsQuery.error}
          onRetry={() => void commentsQuery.refetch()}
          compact
        />
      ) : !commentsQuery.data || commentsQuery.data.items.length === 0 ? (
        <div className="flex items-center justify-center gap-2 rounded-[10px] bg-[#F8F9FA] py-6 text-[13px] text-[#65676B]">
          <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
          <span>Chưa có hỏi đáp nào cho câu hỏi này</span>
          {page > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setPage(0)}>
              Về trang đầu
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {commentsQuery.data.items.map((item) =>
            renderCommentNode(item, false),
          )}
          {commentsQuery.data.totalPages > 1 && (
            <Pagination
              page={commentsQuery.data.page}
              totalPages={commentsQuery.data.totalPages}
              totalElements={commentsQuery.data.totalElements}
              onPageChange={setPage}
            />
          )}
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

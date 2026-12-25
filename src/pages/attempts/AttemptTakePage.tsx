import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Flag,
  Save,
  Send,
} from 'lucide-react';
import { attemptsApi } from '@/api/attempts.api';
import { InteractiveQuestionCard } from '@/components/attempts/InteractiveQuestionCard';
import { ContentBlocksRenderer } from '@/components/content/ContentBlocksRenderer';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { isResponseAnswered } from '@/lib/attemptFormat';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import type {
  AttemptEventType,
  AttemptPaperQuestion,
  AttemptResultResponse,
  CheckPracticeAnswerResponse,
  StudentResponse,
} from '@/types/attempt';

interface FlatQuestionEntry {
  question: AttemptPaperQuestion;
  displayPrefix: string;
  sectionLabel?: string | null;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function AttemptTakePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const paperQuery = useQuery({
    queryKey: ['attempt-paper', id],
    queryFn: () => attemptsApi.getAttemptPaperWithMeta(id),
    enabled: Boolean(id),
    staleTime: 0,
  });

  const paper = paperQuery.data?.paper;
  const serverOffsetMsRef = useRef<number>(0);

  useEffect(() => {
    const serverTimeMs = paperQuery.data?.serverTimeMs;
    if (typeof serverTimeMs === 'number' && Number.isFinite(serverTimeMs)) {
      serverOffsetMsRef.current = serverTimeMs - Date.now();
    }
  }, [paperQuery.data?.serverTimeMs]);

  const [answers, setAnswers] = useState<Record<string, StudentResponse | null>>(
    {},
  );
  const [attachments, setAttachments] = useState<Record<string, string[]>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [hydratedId, setHydratedId] = useState<string | null>(null);

  const [saveState, setSaveState] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<AttemptResultResponse | null>(null);
  const [checkingQId, setCheckingQId] = useState<string | null>(null);
  const [checkResults, setCheckResults] = useState<
    Record<string, CheckPracticeAnswerResponse>
  >({});

  const [remainingMs, setRemainingMs] = useState<number | null>(null);

  const dirtyRef = useRef<Set<string>>(new Set());
  const answersRef = useRef(answers);
  const attachmentsRef = useRef(attachments);
  const flaggedRef = useRef(flagged);
  const debounceTimerRef = useRef<number | null>(null);
  const saveChainRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const submittingRef = useRef(false);
  const autoSubmittedRef = useRef(false);
  const autoSubmitRetriesRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const lastEventTimeRef = useRef<Record<string, number>>({});
  const attemptIdRef = useRef(id);

  answersRef.current = answers;
  attachmentsRef.current = attachments;
  flaggedRef.current = flagged;
  attemptIdRef.current = id;

  // Reset state & refs when route param :id changes
  useEffect(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    dirtyRef.current.clear();
    saveChainRef.current = Promise.resolve(true);
    submittingRef.current = false;
    autoSubmittedRef.current = false;
    autoSubmitRetriesRef.current = 0;
    lastEventTimeRef.current = {};
    serverOffsetMsRef.current = 0;
    setAnswers({});
    setAttachments({});
    setFlagged({});
    setHydratedId(null);
    setSaveState('idle');
    setLastSavedAt(null);
    setSubmitOpen(false);
    setSubmitting(false);
    setReceipt(null);
    setCheckingQId(null);
    setCheckResults({});
    setRemainingMs(null);
  }, [id]);

  // Hydrate initial saved state
  useEffect(() => {
    if (!paper || hydratedId === paper.id) return;
    if (paper.status !== 'IN_PROGRESS') {
      navigate(`/attempts/${paper.id}/result`, { replace: true });
      return;
    }
    const nextAns: Record<string, StudentResponse | null> = {};
    const nextAtt: Record<string, string[]> = {};
    const nextFlag: Record<string, boolean> = {};
    for (const saved of paper.savedAnswers ?? []) {
      nextAns[saved.questionId] = saved.response ?? null;
      nextAtt[saved.questionId] = saved.attachmentFileIds ?? [];
      nextFlag[saved.questionId] = Boolean(saved.flagged);
    }
    setAnswers(nextAns);
    setAttachments(nextAtt);
    setFlagged(nextFlag);
    setHydratedId(paper.id);
  }, [paper, hydratedId, navigate]);

  const flatQuestions = useMemo<FlatQuestionEntry[]>(() => {
    if (!paper) return [];
    const list: FlatQuestionEntry[] = [];
    for (const sec of paper.sections ?? []) {
      for (const item of sec.items ?? []) {
        if (item.question) {
          list.push({
            question: item.question,
            displayPrefix:
              item.displayLabel ||
              (item.displayNumber ? `Câu ${item.displayNumber}` : `Câu ${item.question.questionOrder}`),
            sectionLabel: sec.label || sec.title,
          });
        } else if (item.questionGroup) {
          for (const child of item.questionGroup.children ?? []) {
            list.push({
              question: child,
              displayPrefix: `Câu ${child.questionOrder}`,
              sectionLabel: sec.label || sec.title,
            });
          }
        }
      }
    }
    return list;
  }, [paper]);

  const flushDirtyAnswers = useCallback((): Promise<boolean> => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const targetId = attemptIdRef.current;
    if (!targetId) return Promise.resolve(true);

    const runSave = async (): Promise<boolean> => {
      let ok = true;
      while (dirtyRef.current.size > 0 && attemptIdRef.current === targetId) {
        const qIds = Array.from(dirtyRef.current);
        dirtyRef.current.clear();
        setSaveState('saving');
        try {
          await attemptsApi.saveAnswers(targetId, {
            answers: qIds.map((qId) => ({
              questionId: qId,
              response: answersRef.current[qId] ?? null,
              attachmentFileIds: attachmentsRef.current[qId] ?? [],
              flagged: Boolean(flaggedRef.current[qId]),
            })),
          });
          if (dirtyRef.current.size === 0) {
            setSaveState('saved');
            setLastSavedAt(
              new Date().toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }),
            );
          }
        } catch {
          qIds.forEach((qId) => dirtyRef.current.add(qId));
          setSaveState('error');
          ok = false;
          break;
        }
      }
      return ok;
    };

    const nextChain = saveChainRef.current.then(runSave, runSave);
    saveChainRef.current = nextChain;
    return nextChain;
  }, []);

  // Warn before closing/reloading tab with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (
        paper?.status === 'IN_PROGRESS' &&
        !receipt &&
        (dirtyRef.current.size > 0 || saveState === 'saving' || saveState === 'error')
      ) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [paper?.status, receipt, saveState]);

  // Flush pending dirty answers on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (dirtyRef.current.size > 0 && !submittingRef.current) {
        void flushDirtyAnswers();
      }
    };
  }, [flushDirtyAnswers]);

  const scheduleAutosave = useCallback(
    (questionId: string) => {
      dirtyRef.current.add(questionId);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        void flushDirtyAnswers();
      }, 1200);
    },
    [flushDirtyAnswers],
  );

  const handleSubmit = useCallback(
    async (isAuto = false) => {
      if (!id || submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      try {
        const flushed = await flushDirtyAnswers();
        if (!flushed && !isAuto) {
          toast.error(
            'Không thể lưu các thay đổi cuối cùng trước khi nộp. Vui lòng kiểm tra mạng và thử lại.',
          );
          return;
        }
        const result = await attemptsApi.submitAttempt(id);
        dirtyRef.current.clear();
        setSubmitOpen(false);
        await queryClient.invalidateQueries({ queryKey: ['attempt-paper', id] });
        await queryClient.invalidateQueries({ queryKey: ['my-attempts'] });
        if (result.scoreVisible || (result.answers && result.answers.length > 0)) {
          toast.success(
            isAuto ? 'Đã hết giờ — hệ thống đã tự nộp bài' : 'Đã nộp bài thành công',
          );
          navigate(`/attempts/${id}/result`, { replace: true });
        } else {
          setReceipt(result);
        }
      } catch (err) {
        toast.error(toAppApiError(err).message);
        if (isAuto && autoSubmitRetriesRef.current < 3) {
          autoSubmitRetriesRef.current += 1;
          retryTimerRef.current = window.setTimeout(() => {
            autoSubmittedRef.current = false;
          }, 5000);
        }
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [id, flushDirtyAnswers, navigate, queryClient],
  );

  // Countdown timer synced to server expiresAt with server clock offset
  useEffect(() => {
    if (!paper || paper.status !== 'IN_PROGRESS' || !paper.expiresAt || receipt) {
      setRemainingMs(null);
      return;
    }
    const target = new Date(paper.expiresAt).getTime();
    const tick = () => {
      const nowServer = Date.now() + serverOffsetMsRef.current;
      const diff = target - nowServer;
      setRemainingMs(Math.max(0, diff));
      if (diff <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void handleSubmit(true);
      }
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [paper?.id, paper?.status, paper?.expiresAt, receipt, handleSubmit]);

  // Lightweight proctoring events for EXAM_SESSION
  useEffect(() => {
    if (!paper || paper.mode !== 'EXAM_SESSION' || receipt) return;
    const emit = (eventType: AttemptEventType) => {
      const now = Date.now();
      const prev = lastEventTimeRef.current[eventType] ?? 0;
      if (now - prev < 3000) return;
      lastEventTimeRef.current[eventType] = now;
      void attemptsApi.logEvent(paper.id, { eventType }).catch(() => {});
    };
    const onVisibility = () => {
      if (document.hidden) emit('TAB_SWITCH');
    };
    const onBlur = () => emit('BLUR');
    const onOnline = () => emit('RECONNECT');

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('online', onOnline);
    };
  }, [paper, receipt]);

  const handleCheckInstant = async (questionId: string) => {
    setCheckingQId(questionId);
    try {
      await flushDirtyAnswers();
      const res = await attemptsApi.checkPracticeAnswer(id, questionId, {
        response: answersRef.current[questionId] ?? null,
        attachmentFileIds: attachmentsRef.current[questionId] ?? [],
      });
      setCheckResults((prev) => ({ ...prev, [questionId]: res }));
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setCheckingQId(null);
    }
  };

  if (paperQuery.isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] p-6 space-y-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (paperQuery.isError) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
        <Card className="max-w-[460px] w-full p-4">
          <QueryErrorState
            error={paperQuery.error}
            onRetry={() => void paperQuery.refetch()}
          />
          <div className="flex justify-center pb-2">
            <Button variant="ghost" size="sm" onClick={() => navigate('/my-attempts')}>
              Về lịch sử làm bài
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!paper) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
        <Card className="p-8 text-center space-y-3">
          <p className="text-[15px] font-medium">Không tìm thấy bài làm</p>
          <Button variant="secondary" onClick={() => navigate('/my-attempts')}>
            Về lịch sử làm bài
          </Button>
        </Card>
      </div>
    );
  }

  // Receipt screen when score is hidden by ResultVisibilityPolicy
  if (receipt) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
        <Card className="max-w-[520px] w-full p-8 text-center space-y-4">
          <CheckCircle2
            className="mx-auto h-12 w-12 text-[#137333]"
            strokeWidth={1.75}
          />
          <h1 className="text-[20px] font-semibold text-[#202124]">
            Nộp bài thành công!
          </h1>
          <p className="text-[13px] text-[#5F6368]">
            Bài làm cho <strong>{receipt.title}</strong> (Lượt #
            {receipt.attemptNumber}) đã được ghi nhận lúc{' '}
            {formatDateTime(receipt.submittedAt)}. Kết quả hiện chưa được công bố
            theo chính sách của kỳ thi.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Button variant="primary" onClick={() => navigate('/my-attempts')}>
              Xem lịch sử làm bài
            </Button>
            {receipt.examSessionId && (
              <Button
                variant="secondary"
                onClick={() => navigate(`/exam-sessions/${receipt.examSessionId}`)}
              >
                Quay lại kỳ thi
              </Button>
            )}
          </div>
        </Card>
      </div>
    );
  }

  const answeredCount = flatQuestions.filter((entry) =>
    isResponseAnswered(
      answers[entry.question.questionId],
      attachments[entry.question.questionId],
    ),
  ).length;
  const flaggedCount = flatQuestions.filter(
    (entry) => flagged[entry.question.questionId],
  ).length;
  const canInstantCheck =
    paper.mode === 'PRACTICE' && Boolean(paper.practiceConfig?.instantFeedback);

  const timerTone =
    remainingMs === null
      ? 'text-[#5F6368]'
      : remainingMs <= 60_000
        ? 'text-[#C5221F] bg-[#FCE8E6] border-[#FAD2CF]'
        : remainingMs <= 5 * 60_000
          ? 'text-[#B06000] bg-[#FEF7E0] border-[#FDE293]'
          : 'text-[#202124] bg-[#F8F9FA] border-[#DADCE0]';

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#DADCE0] bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Badge tone={paper.mode === 'PRACTICE' ? 'blue' : 'warning'}>
              {paper.mode === 'PRACTICE' ? 'Luyện tập' : 'Thi chính thức'}
            </Badge>
            <h1 className="text-[15px] font-semibold text-[#202124] truncate">
              {paper.title}
            </h1>
          </div>
          <div className="text-[11px] text-[#5F6368]">
            Lượt {paper.attemptNumber} · Đã làm {answeredCount}/
            {flatQuestions.length} câu
            {saveState === 'saving' && ' · Đang lưu...'}
            {saveState === 'saved' && lastSavedAt && ` · Đã lưu ${lastSavedAt}`}
            {saveState === 'error' && (
              <span className="text-[#C5221F]"> · Lỗi lưu tạm</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {remainingMs !== null && (
            <div
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 font-mono text-[14px] font-semibold tabular-nums',
                timerTone,
              )}
            >
              <Clock className="h-4 w-4" strokeWidth={1.75} />
              {formatCountdown(remainingMs)}
            </div>
          )}
          <Button
            size="sm"
            variant="secondary"
            icon={<Save className="h-3.5 w-3.5" strokeWidth={1.75} />}
            onClick={() => void flushDirtyAnswers()}
            loading={saveState === 'saving'}
          >
            Lưu nháp
          </Button>
          <Button
            size="sm"
            variant="primary"
            icon={<Send className="h-3.5 w-3.5" strokeWidth={1.75} />}
            onClick={() => setSubmitOpen(true)}
          >
            Nộp bài
          </Button>
        </div>
      </header>

      {/* Main Content + Question Navigator */}
      <div className="mx-auto w-full max-w-[1280px] flex-1 p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          {paper.instructions && paper.instructions.length > 0 && (
            <Card className="p-4 bg-[#E8F0FE]/30 border-[#AECBFA]">
              <ContentBlocksRenderer blocks={paper.instructions} compact />
            </Card>
          )}

          {paper.sections.map((sec, sIdx) => (
            <div key={sec.sectionId} className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-[16px] font-semibold text-[#202124]">
                  {sec.label ? `${sec.label}: ` : ''}
                  {sec.title || `Phần ${sIdx + 1}`}
                </h2>
                {sec.introduction && sec.introduction.length > 0 && (
                  <ContentBlocksRenderer blocks={sec.introduction} compact />
                )}
              </div>

              {sec.items.map((item) => {
                if (item.question) {
                  const q = item.question;
                  const prefix =
                    item.displayLabel ||
                    (item.displayNumber
                      ? `Câu ${item.displayNumber}`
                      : `Câu ${q.questionOrder}`);
                  return (
                    <div key={q.questionId} id={`q-${q.questionId}`} className="scroll-mt-20">
                      <InteractiveQuestionCard
                        question={q}
                        displayPrefix={prefix}
                        response={answers[q.questionId] ?? null}
                        attachmentFileIds={attachments[q.questionId] ?? []}
                        flagged={Boolean(flagged[q.questionId])}
                        disabled={submitting}
                        onChange={(nextResp, nextAtt) => {
                          setAnswers((prev) => ({
                            ...prev,
                            [q.questionId]: nextResp,
                          }));
                          setAttachments((prev) => ({
                            ...prev,
                            [q.questionId]: nextAtt,
                          }));
                          setCheckResults((prev) => {
                            if (!(q.questionId in prev)) return prev;
                            const next = { ...prev };
                            delete next[q.questionId];
                            return next;
                          });
                          scheduleAutosave(q.questionId);
                        }}
                        onToggleFlag={() => {
                          setFlagged((prev) => ({
                            ...prev,
                            [q.questionId]: !prev[q.questionId],
                          }));
                          scheduleAutosave(q.questionId);
                        }}
                        onCheck={
                          canInstantCheck
                            ? () => void handleCheckInstant(q.questionId)
                            : undefined
                        }
                        checking={checkingQId === q.questionId}
                        checkResult={checkResults[q.questionId] ?? null}
                      />
                    </div>
                  );
                }

                if (item.questionGroup) {
                  const g = item.questionGroup;
                  return (
                    <div key={g.groupId} className="space-y-3">
                      <Card className="p-4 bg-white border-[#AECBFA] space-y-2">
                        <div className="text-[14px] font-semibold text-[#1A73E8]">
                          {g.label ? `${g.label} · ` : ''}
                          {g.title || `Nhóm câu hỏi ID ${g.numericId}`}
                        </div>
                        {g.introduction && g.introduction.length > 0 && (
                          <ContentBlocksRenderer blocks={g.introduction} />
                        )}
                      </Card>
                      {g.children.map((q) => (
                        <div
                          key={q.questionId}
                          id={`q-${q.questionId}`}
                          className="scroll-mt-20 pl-2 sm:pl-4 border-l-2 border-[#AECBFA]"
                        >
                          <InteractiveQuestionCard
                            question={q}
                            displayPrefix={`Câu ${q.questionOrder}`}
                            response={answers[q.questionId] ?? null}
                            attachmentFileIds={attachments[q.questionId] ?? []}
                            flagged={Boolean(flagged[q.questionId])}
                            disabled={submitting}
                            onChange={(nextResp, nextAtt) => {
                              setAnswers((prev) => ({
                                ...prev,
                                [q.questionId]: nextResp,
                              }));
                              setAttachments((prev) => ({
                                ...prev,
                                [q.questionId]: nextAtt,
                              }));
                              setCheckResults((prev) => {
                                if (!(q.questionId in prev)) return prev;
                                const next = { ...prev };
                                delete next[q.questionId];
                                return next;
                              });
                              scheduleAutosave(q.questionId);
                            }}
                            onToggleFlag={() => {
                              setFlagged((prev) => ({
                                ...prev,
                                [q.questionId]: !prev[q.questionId],
                              }));
                              scheduleAutosave(q.questionId);
                            }}
                            onCheck={
                              canInstantCheck
                                ? () => void handleCheckInstant(q.questionId)
                                : undefined
                            }
                            checking={checkingQId === q.questionId}
                            checkResult={checkResults[q.questionId] ?? null}
                          />
                        </div>
                      ))}
                    </div>
                  );
                }

                return null;
              })}
            </div>
          ))}
        </div>

        {/* Question Navigator Sidebar */}
        <Card className="p-4 lg:sticky lg:top-[76px] space-y-3">
          <div className="flex items-center justify-between text-[13px] font-semibold text-[#202124]">
            <span>Danh sách câu hỏi</span>
            <span className="tabular-nums text-[#5F6368]">
              {answeredCount}/{flatQuestions.length}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {flatQuestions.map((entry, idx) => {
              const qId = entry.question.questionId;
              const isDone = isResponseAnswered(answers[qId], attachments[qId]);
              const isFlag = Boolean(flagged[qId]);
              return (
                <button
                  key={qId}
                  type="button"
                  onClick={() => {
                    document
                      .getElementById(`q-${qId}`)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={cn(
                    'relative h-9 rounded-[6px] border text-[12px] font-semibold cursor-pointer transition-colors',
                    isDone
                      ? 'border-[#1A73E8] bg-[#E8F0FE] text-[#1A73E8]'
                      : 'border-[#DADCE0] bg-white text-[#5F6368] hover:bg-[#F1F3F4]',
                  )}
                >
                  {idx + 1}
                  {isFlag && (
                    <Flag className="absolute right-0.5 top-0.5 h-2.5 w-2.5 fill-[#B06000] text-[#B06000]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#5F6368] pt-1 border-t border-[#DADCE0]">
            <span>Đã trả lời: {answeredCount}</span>
            <span>Chưa làm: {flatQuestions.length - answeredCount}</span>
            {flaggedCount > 0 && (
              <span className="text-[#B06000]">Đánh dấu: {flaggedCount}</span>
            )}
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        onConfirm={() => void handleSubmit(false)}
        title="Xác nhận nộp bài"
        message={`Bạn đã trả lời ${answeredCount}/${flatQuestions.length} câu${flaggedCount > 0 ? ` (có ${flaggedCount} câu đang đánh dấu xem lại)` : ''}. Bạn chắc chắn muốn nộp bài ngay?`}
        confirmLabel="Nộp bài"
        danger={false}
        loading={submitting}
      />
    </div>
  );
}

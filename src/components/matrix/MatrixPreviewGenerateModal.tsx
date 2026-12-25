import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Dices, Eye, Play, RefreshCw } from 'lucide-react';
import { examMatricesApi } from '@/api/examMatrices.api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import {
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui/Table';
import { formatDifficultyLabel, formatQuestionType } from '@/lib/format';
import { toAppApiError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import type { ContentBlock, ContentVisibility } from '@/types/content';
import type {
  MatrixAvailabilityResponse,
  MatrixPreviewResponse,
  MatrixSectionDefinition,
  MatrixShortagePolicy,
  MatrixVisibilityScope,
} from '@/types/examMatrix';

interface InlineMatrixSource {
  title: string;
  subject?: string | null;
  grade?: string | null;
  examType?: string | null;
  schoolYear?: string | null;
  organization?: string | null;
  language?: string | null;
  durationMinutes?: number | null;
  totalPoints?: number | null;
  instructions?: ContentBlock[] | null;
  closing?: ContentBlock[] | null;
  sections: MatrixSectionDefinition[];
  visibility?: ContentVisibility | null;
}

interface MatrixPreviewGenerateModalProps {
  open: boolean;
  onClose: () => void;
  savedMatrixId?: string;
  savedMatrixTitle?: string;
  savedMatrixDefaults?: {
    examType?: string | null;
    schoolYear?: string | null;
    durationMinutes?: number | null;
    totalPoints?: number | null;
    visibility?: ContentVisibility | null;
  };
  inlineSource?: InlineMatrixSource;
}

export function MatrixPreviewGenerateModal({
  open,
  onClose,
  savedMatrixId,
  savedMatrixTitle,
  savedMatrixDefaults,
  inlineSource,
}: MatrixPreviewGenerateModalProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const isSavedMode = Boolean(savedMatrixId);

  const [title, setTitle] = useState('');
  const [examCode, setExamCode] = useState('');
  const [schoolYear, setSchoolYear] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [totalPoints, setTotalPoints] = useState('');
  const [visibility, setVisibility] = useState<ContentVisibility>('PRIVATE');
  const [visibilityScope, setVisibilityScope] =
    useState<MatrixVisibilityScope>('ALL_ACCESSIBLE');
  const [shortagePolicy, setShortagePolicy] =
    useState<MatrixShortagePolicy>('STRICT');
  const [seedInput, setSeedInput] = useState('');

  const [checking, setChecking] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [availability, setAvailability] =
    useState<MatrixAvailabilityResponse | null>(null);
  const [preview, setPreview] = useState<MatrixPreviewResponse | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setAvailability(null);
      setPreview(null);
      setSeedInput('');
      setShortagePolicy('STRICT');
      setVisibilityScope('ALL_ACCESSIBLE');
      setExamCode('');

      if (isSavedMode) {
        setTitle(savedMatrixTitle ? `${savedMatrixTitle} (Bản sinh)` : '');
        setSchoolYear(savedMatrixDefaults?.schoolYear ?? '');
        setDurationMinutes(
          savedMatrixDefaults?.durationMinutes
            ? String(savedMatrixDefaults.durationMinutes)
            : '',
        );
        setTotalPoints(
          savedMatrixDefaults?.totalPoints !== null &&
            savedMatrixDefaults?.totalPoints !== undefined
            ? String(savedMatrixDefaults.totalPoints)
            : '',
        );
        setVisibility(savedMatrixDefaults?.visibility ?? 'PRIVATE');
      } else if (inlineSource) {
        setTitle(inlineSource.title || 'Đề thi từ ma trận');
        setSchoolYear(inlineSource.schoolYear ?? '');
        setDurationMinutes(
          inlineSource.durationMinutes ? String(inlineSource.durationMinutes) : '',
        );
        setTotalPoints(
          inlineSource.totalPoints !== null &&
            inlineSource.totalPoints !== undefined
            ? String(inlineSource.totalPoints)
            : '',
        );
        setVisibility(inlineSource.visibility ?? 'PRIVATE');
      }
    }
    wasOpenRef.current = open;
  }, [open, isSavedMode, savedMatrixTitle, savedMatrixDefaults, inlineSource]);

  const parsedSeed: string | null = (() => {
    const trimmed = seedInput.trim();
    if (!trimmed) return null;
    return /^-?\d+$/.test(trimmed) ? trimmed : null;
  })();

  const handleCheckAvailability = async () => {
    setChecking(true);
    try {
      const res =
        isSavedMode && savedMatrixId
          ? await examMatricesApi.checkSavedAvailability(
              savedMatrixId,
              visibilityScope,
            )
          : inlineSource
            ? await examMatricesApi.checkInlineAvailability({
                subject: inlineSource.subject || null,
                grade: inlineSource.grade || null,
                sections: inlineSource.sections,
                visibilityScope,
                seed: parsedSeed,
              })
            : null;
      if (res) {
        setAvailability(res);
      }
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setChecking(false);
    }
  };

  const handlePreview = async (overrideSeed?: string | null) => {
    setPreviewing(true);
    try {
      const effectiveSeed =
        overrideSeed !== undefined ? overrideSeed : parsedSeed;
      const res =
        isSavedMode && savedMatrixId
          ? await examMatricesApi.previewSavedMatrix(savedMatrixId, {
              seed: effectiveSeed,
              visibilityScope,
              shortagePolicy,
            })
          : inlineSource
            ? await examMatricesApi.previewInlineMatrix({
                subject: inlineSource.subject || null,
                grade: inlineSource.grade || null,
                sections: inlineSource.sections,
                visibilityScope,
                seed: effectiveSeed,
              })
            : null;
      if (res) {
        setPreview(res);
        setSeedInput(String(res.seed));
        setAvailability({
          feasible: res.feasible,
          totalRequestedItems: res.cellReports.reduce(
            (sum, c) => sum + c.requestedCount,
            0,
          ),
          totalAllocatedItems: res.cellReports.reduce(
            (sum, c) => sum + c.allocatedCount,
            0,
          ),
          totalShortageItems: res.cellReports.reduce(
            (sum, c) => sum + c.shortageCount,
            0,
          ),
          estimatedTotalQuestions: res.totalQuestions,
          warnings: res.warnings,
          cellReports: res.cellReports,
        });
      }
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setPreviewing(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res =
        isSavedMode && savedMatrixId
          ? await examMatricesApi.generateFromSavedMatrix(savedMatrixId, {
              title: title.trim() || null,
              examCode: examCode.trim() || null,
              schoolYear: schoolYear.trim() || null,
              durationMinutes: durationMinutes ? Number(durationMinutes) : null,
              totalPoints: totalPoints ? Number(totalPoints) : null,
              seed: parsedSeed,
              shortagePolicy,
              visibilityScope,
              visibility,
            })
          : inlineSource
            ? await examMatricesApi.generateFromInlineMatrix({
                title: title.trim() || inlineSource.title || 'Đề thi từ ma trận',
                subject: inlineSource.subject || null,
                grade: inlineSource.grade || null,
                examType: inlineSource.examType || null,
                examCode: examCode.trim() || null,
                schoolYear: schoolYear.trim() || null,
                organization: inlineSource.organization || null,
                language: inlineSource.language || null,
                durationMinutes: durationMinutes
                  ? Number(durationMinutes)
                  : null,
                totalPoints: totalPoints ? Number(totalPoints) : null,
                instructions: inlineSource.instructions ?? null,
                closing: inlineSource.closing ?? null,
                sections: inlineSource.sections,
                seed: parsedSeed,
                shortagePolicy,
                visibilityScope,
                visibility,
              })
            : null;
      if (!res) return;
      toast.success(`Đã sinh đề thi nháp ID ${res.exam.numericId}`);
      if (res.warnings?.length) {
        toast.warning(`Có ${res.warnings.length} cảnh báo khi sinh đề`);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['exams'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
      onClose();
      navigate(`/exams/${res.exam.id}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setGenerating(false);
    }
  };

  const warnings = preview?.warnings ?? availability?.warnings ?? [];
  const reports = preview?.cellReports ?? availability?.cellReports ?? [];
  const isFeasible = preview?.feasible ?? availability?.feasible;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        isSavedMode
          ? `Sinh đề từ mẫu: ${savedMatrixTitle || ''}`
          : 'Sinh thử & Tạo đề từ ma trận'
      }
      className="max-w-[920px]"
    >
      <form onSubmit={handleGenerate} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="sm:col-span-2 lg:col-span-2">
            <Input
              label="Tiêu đề đề thi mới"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Đề kiểm tra giữa kỳ 1 - Mã 101"
              required={!isSavedMode}
            />
          </div>
          <Input
            label="Mã đề"
            value={examCode}
            onChange={(e) => setExamCode(e.target.value)}
            placeholder="101"
          />
          <Input
            label="Năm học"
            value={schoolYear}
            onChange={(e) => setSchoolYear(e.target.value)}
            placeholder="2026-2027"
          />
          <Input
            label="Thời lượng (phút)"
            type="number"
            min="1"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
          />
          <Input
            label="Tổng điểm"
            type="number"
            min="0"
            step="0.25"
            value={totalPoints}
            onChange={(e) => setTotalPoints(e.target.value)}
          />
          <Select
            label="Phạm vi lấy câu hỏi"
            value={visibilityScope}
            onChange={(e) =>
              setVisibilityScope(e.target.value as MatrixVisibilityScope)
            }
          >
            <option value="ALL_ACCESSIBLE">Tất cả câu truy cập được</option>
            <option value="OWN_ONLY">Chỉ câu hỏi của tôi</option>
            <option value="PUBLIC_ONLY">Chỉ ngân hàng công khai</option>
          </Select>
          <Select
            label="Khi thiếu câu hỏi"
            value={shortagePolicy}
            onChange={(e) =>
              setShortagePolicy(e.target.value as MatrixShortagePolicy)
            }
          >
            <option value="STRICT">Nghiêm ngặt (báo lỗi nếu thiếu)</option>
            <option value="BEST_EFFORT">Tốt nhất có thể (lấy tối đa)</option>
          </Select>
          <Select
            label="Hiển thị đề thi"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as ContentVisibility)}
          >
            <option value="PRIVATE">Riêng tư</option>
            <option value="PUBLIC">Công khai</option>
          </Select>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 rounded-[8px] border border-[#DADCE0] bg-[#F8F9FA] p-3">
          <div className="flex items-end gap-2">
            <Input
              label="Seed xác định (tùy chọn)"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
              placeholder="Tự sinh ngẫu nhiên"
              containerClassName="w-48"
            />
            <Button
              type="button"
              variant="secondary"
              size="md"
              title="Sinh ngẫu nhiên bộ đề khác"
              icon={<Dices className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => handlePreview(null)}
              loading={previewing}
            >
              Đổi seed
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              icon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
              onClick={handleCheckAvailability}
              loading={checking}
            >
              Kiểm tra kho
            </Button>
            <Button
              type="button"
              variant="soft"
              icon={<Eye className="h-4 w-4" strokeWidth={1.75} />}
              onClick={() => handlePreview()}
              loading={previewing}
            >
              Sinh thử (Preview)
            </Button>
            <Button
              type="submit"
              variant="primary"
              icon={<Play className="h-4 w-4" strokeWidth={1.75} />}
              loading={generating}
            >
              Sinh đề thi DRAFT
            </Button>
          </div>
        </div>

        {(availability || preview) && (
          <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
            <div className="flex flex-wrap items-center gap-2">
              {isFeasible ? (
                <Badge tone="success" className="gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                  Đủ câu hỏi đáp ứng ma trận
                </Badge>
              ) : (
                <Badge tone="danger" className="gap-1">
                  <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} />
                  Thiếu câu hỏi trong ngân hàng
                </Badge>
              )}
              {availability && (
                <>
                  <Badge tone="neutral">
                    Phân bổ: {availability.totalAllocatedItems} /{' '}
                    {availability.totalRequestedItems} mục
                  </Badge>
                  <Badge tone="blue">
                    Tổng dự kiến: {availability.estimatedTotalQuestions} câu
                  </Badge>
                </>
              )}
              {preview && (
                <Badge tone="neutral" className="font-mono">
                  Seed: {preview.seed}
                </Badge>
              )}
            </div>

            {warnings.length > 0 && (
              <div className="rounded-[6px] border border-[#FEF7E0] bg-[#FEF7E0] p-3 text-[12px] text-[#B06000] space-y-1">
                {warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            {reports.length > 0 && (
              <Card className="overflow-hidden">
                <CardHeader title="Báo cáo phân bổ từng ô ma trận" />
                <TableContainer>
                  <TableHead>
                    <tr>
                      <TableHeaderCell>Phần / Ô</TableHeaderCell>
                      <TableHeaderCell>Loại</TableHeaderCell>
                      <TableHeaderCell>Chủ đề / Độ khó</TableHeaderCell>
                      <TableHeaderCell className="text-right">Yêu cầu</TableHeaderCell>
                      <TableHeaderCell className="text-right">Khả dụng</TableHeaderCell>
                      <TableHeaderCell className="text-right">Lấy</TableHeaderCell>
                      <TableHeaderCell className="text-right">Thiếu</TableHeaderCell>
                    </tr>
                  </TableHead>
                  <tbody>
                    {reports.map((cell, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="whitespace-nowrap text-[12px]">
                          P{cell.sectionIndex + 1} · Ô {cell.cellIndex + 1}
                          {cell.label ? ` (${cell.label})` : ''}
                        </TableCell>
                        <TableCell>
                          <Badge tone={cell.itemKind === 'QUESTION_GROUP' ? 'blue' : 'neutral'}>
                            {cell.itemKind === 'QUESTION_GROUP' ? 'Nhóm' : 'Câu đơn'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[12px]">
                          <div className="truncate max-w-[220px]">
                            {cell.topicMissing ? (
                              <span className="text-[#B06000]">Topic đã bị xóa</span>
                            ) : (
                              cell.topicFullPath || 'Tất cả topic'
                            )}
                          </div>
                          {cell.difficultyLevel && (
                            <div className="text-[11px] text-[#5F6368]">
                              {formatDifficultyLabel(cell.difficulty, cell.difficultyLevel)}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-[12px]">
                          {cell.requestedCount}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-[12px]">
                          {cell.availableCount}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-[12px] font-medium">
                          {cell.allocatedCount}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-[12px]">
                          {cell.shortageCount > 0 ? (
                            <Badge tone="danger">{cell.shortageCount}</Badge>
                          ) : (
                            <span className="text-[#137333]">0</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </tbody>
                </TableContainer>
              </Card>
            )}

            {preview && preview.sections.length > 0 && (
              <div className="space-y-3">
                {preview.sections.map((sec) => (
                  <Card key={sec.orderIndex} className="overflow-hidden">
                    <CardHeader
                      title={`${sec.label ? `${sec.label}: ` : ''}${sec.title || `Phần ${sec.orderIndex + 1}`}`}
                      action={
                        <Badge tone="neutral">
                          {sec.items.length} mục
                          {sec.points !== null ? ` · ${sec.points}đ` : ''}
                        </Badge>
                      }
                    />
                    <div className="divide-y divide-[#DADCE0]">
                      {sec.items.map((item) => (
                        <div
                          key={item.orderIndex}
                          className="flex items-start justify-between gap-3 px-4 py-2.5 text-[13px]"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#202124]">
                                {item.displayLabel || item.displayNumber || `${item.orderIndex + 1}`}
                              </span>
                              {item.itemKind === 'QUESTION_GROUP' && item.questionGroup ? (
                                <>
                                  <Badge tone="blue" className="font-mono">
                                    Nhóm ID {item.questionGroup.numericId}
                                  </Badge>
                                  <Badge tone="neutral">
                                    {item.questionGroup.childCount} câu con
                                  </Badge>
                                  {item.questionGroup.computedDifficultyLevel && (
                                    <Badge tone="neutral">
                                      {formatDifficultyLabel(
                                        null,
                                        item.questionGroup.computedDifficultyLevel,
                                      )}
                                    </Badge>
                                  )}
                                </>
                              ) : item.question ? (
                                <>
                                  <Badge tone="neutral" className="font-mono">
                                    ID {item.question.numericId}
                                  </Badge>
                                  <Badge tone="blue">
                                    {formatQuestionType(item.question.type)}
                                  </Badge>
                                  {item.question.difficultyLevel && (
                                    <Badge tone="neutral">
                                      {formatDifficultyLabel(
                                        item.question.difficulty,
                                        item.question.difficultyLevel,
                                      )}
                                    </Badge>
                                  )}
                                </>
                              ) : null}
                            </div>
                            <p className="truncate text-[12px] text-[#5F6368]">
                              {item.itemKind === 'QUESTION_GROUP'
                                ? item.questionGroup?.title ||
                                  item.questionGroup?.plainTextPreview ||
                                  '—'
                                : item.question?.plainTextPreview || '—'}
                            </p>
                          </div>
                          {item.pointsOverride !== null && (
                            <span className="shrink-0 text-[12px] tabular-nums text-[#5F6368]">
                              {item.pointsOverride}đ
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}

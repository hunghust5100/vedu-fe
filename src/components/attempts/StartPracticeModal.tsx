import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play } from 'lucide-react';
import { attemptsApi } from '@/api/attempts.api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { toAppApiError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import type { PracticeItemConfig } from '@/types/course';
import type {
  MultipleChoiceGradingMode,
  TrueFalseMultiGradingMode,
} from '@/types/examSession';

interface StartPracticeModalProps {
  open: boolean;
  onClose: () => void;
  examId: string;
  examTitle?: string;
  classroomId?: string | null;
  courseId?: string | null;
  lessonId?: string | null;
  defaultConfig?: PracticeItemConfig | null;
  retryWrongFromAttemptId?: string | null;
  sections?: Array<{ id: string; label?: string | null; title?: string | null }>;
}

export function StartPracticeModal({
  open,
  onClose,
  examId,
  examTitle,
  classroomId,
  courseId,
  lessonId,
  defaultConfig,
  retryWrongFromAttemptId,
  sections,
}: StartPracticeModalProps) {
  const navigate = useNavigate();

  const [durationMinutes, setDurationMinutes] = useState('');
  const [instantFeedback, setInstantFeedback] = useState(true);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [selectedSectionIds, setSelectedSectionIds] = useState<string[]>([]);
  const [tfMode, setTfMode] = useState<TrueFalseMultiGradingMode>('MOET_2025');
  const [mcMode, setMcMode] = useState<MultipleChoiceGradingMode>('EXACT_MATCH');
  const [starting, setStarting] = useState(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDurationMinutes(
        defaultConfig?.durationMinutes ? String(defaultConfig.durationMinutes) : '',
      );
      setInstantFeedback(defaultConfig?.instantFeedback ?? true);
      setShuffleQuestions(defaultConfig?.shuffleQuestions ?? false);
      setShuffleOptions(defaultConfig?.shuffleOptions ?? false);
      setSelectedSectionIds([]);
      setTfMode('MOET_2025');
      setMcMode('EXACT_MATCH');
    }
    wasOpenRef.current = open;
  }, [open, defaultConfig]);

  const toggleSection = (secId: string) => {
    setSelectedSectionIds((prev) =>
      prev.includes(secId) ? prev.filter((id) => id !== secId) : [...prev, secId],
    );
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setStarting(true);
    try {
      const attempt = await attemptsApi.startPracticeAttempt(examId, {
        classroomId: classroomId || null,
        courseId: courseId || null,
        lessonId: lessonId || null,
        config: {
          durationMinutes: durationMinutes ? Number(durationMinutes) : null,
          instantFeedback,
          shuffleQuestions,
          shuffleOptions,
          sectionIds:
            selectedSectionIds.length > 0 ? selectedSectionIds : null,
          retryWrongFromAttemptId: retryWrongFromAttemptId || null,
          gradingPolicy: {
            multipleChoiceMode: mcMode,
            trueFalseMultiMode: tfMode,
            dragAndDropMode: 'EXACT_MATCH',
          },
        },
      });
      onClose();
      navigate(`/attempts/${attempt.id}/take`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setStarting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        retryWrongFromAttemptId
          ? 'Làm lại các câu sai'
          : `Luyện tập đề thi${examTitle ? `: ${examTitle}` : ''}`
      }
      className="max-w-[560px]"
    >
      <form onSubmit={handleStart} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Thời gian làm bài (phút)"
            type="number"
            min="1"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
            placeholder="Để trống = không giới hạn"
          />
          <Select
            label="Chấm Đúng/Sai nhiều ý"
            value={tfMode}
            onChange={(e) =>
              setTfMode(e.target.value as TrueFalseMultiGradingMode)
            }
          >
            <option value="MOET_2025">Theo thang MOET 2025</option>
            <option value="EQUAL_SPLIT">Chia đều các ý</option>
          </Select>
          <Select
            label="Chấm Trắc nghiệm nhiều lựa chọn"
            value={mcMode}
            onChange={(e) =>
              setMcMode(e.target.value as MultipleChoiceGradingMode)
            }
          >
            <option value="EXACT_MATCH">Đúng tuyệt đối</option>
            <option value="PARTIAL_PENALTY">Tính điểm từng phần</option>
          </Select>
        </div>

        {sections && sections.length > 0 && !retryWrongFromAttemptId && (
          <div className="space-y-1.5">
            <span className="block text-[13px] font-medium text-[#202124]">
              Chọn phần thi (để trống = toàn bộ đề)
            </span>
            <div className="flex flex-wrap gap-2">
              {sections.map((s, idx) => {
                const selected = selectedSectionIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSection(s.id)}
                    className={`rounded-[6px] border px-2.5 py-1 text-[12px] cursor-pointer ${
                      selected
                        ? 'border-[#1A73E8] bg-[#E8F0FE] text-[#1A73E8] font-medium'
                        : 'border-[#DADCE0] bg-white text-[#5F6368] hover:bg-[#F1F3F4]'
                    }`}
                  >
                    {s.label || `Phần ${idx + 1}`}
                    {s.title ? `: ${s.title}` : ''}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 text-[13px] text-[#202124]">
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={instantFeedback}
              onChange={(e) => setInstantFeedback(e.target.checked)}
            />
            Bật kiểm tra đáp án tức thì từng câu
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={shuffleQuestions}
              onChange={(e) => setShuffleQuestions(e.target.checked)}
            />
            Trộn thứ tự câu hỏi
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
            />
            Trộn thứ tự phương án lựa chọn
          </label>
        </div>

        <div className="flex justify-end gap-2 border-t border-[#DADCE0] pt-3">
          <Button variant="secondary" onClick={onClose} disabled={starting}>
            Hủy
          </Button>
          <Button
            type="submit"
            variant="primary"
            icon={<Play className="h-4 w-4" strokeWidth={1.75} />}
            loading={starting}
          >
            Bắt đầu luyện tập
          </Button>
        </div>
      </form>
    </Modal>
  );
}

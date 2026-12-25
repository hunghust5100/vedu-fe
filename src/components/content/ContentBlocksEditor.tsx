import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Film,
  ImagePlus,
  Loader2,
  Pencil,
  Sigma,
  Table2,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { filesApi } from '@/api/files.api';
import { cn } from '@/lib/cn';
import { toAppApiError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import type {
  AudioBlock,
  ContentBlock,
  ImageBlock,
  TableBlock,
  TableCell,
  VideoBlock,
} from '@/types/content';
import { ContentBlocksRenderer } from './ContentBlocksRenderer';

interface ContentBlocksEditorProps {
  label?: string;
  value: ContentBlock[];
  onChange: (next: ContentBlock[]) => void;
  blankKeys?: string[];
  compact?: boolean;
  visibility?: 'PRIVATE' | 'PUBLIC';
  placeholder?: string;
}

const MATH_STRUCTURES = [
  { label: 'a/b', title: 'Phân số', tex: '\\frac{a}{b}' },
  { label: '√x', title: 'Căn bậc 2', tex: '\\sqrt{x}' },
  { label: 'ⁿ√x', title: 'Căn bậc n', tex: '\\sqrt[n]{x}' },
  { label: 'x²', title: 'Lũy thừa', tex: 'x^{2}' },
  { label: 'x₁', title: 'Chỉ số dưới', tex: 'x_{1}' },
  { label: '∫', title: 'Tích phân', tex: '\\int_{a}^{b} f(x)\\,dx' },
  { label: 'lim', title: 'Giới hạn', tex: '\\lim_{x \\to 0}' },
  { label: '∑', title: 'Tổng sigma', tex: '\\sum_{i=1}^{n}' },
  { label: 'a⃗', title: 'Vectơ', tex: '\\vec{a}' },
  {
    label: '{ hệ',
    title: 'Hệ phương trình',
    tex: '\\begin{cases} x + y = 1 \\\\ x - y = 0 \\end{cases}',
  },
];

const MATH_SYMBOLS = [
  { label: '≤', tex: '\\le' },
  { label: '≥', tex: '\\ge' },
  { label: '≠', tex: '\\ne' },
  { label: '±', tex: '\\pm' },
  { label: '∞', tex: '\\infty' },
  { label: '∈', tex: '\\in' },
  { label: '⊂', tex: '\\subset' },
  { label: '∀', tex: '\\forall' },
  { label: '∃', tex: '\\exists' },
  { label: 'π', tex: '\\pi' },
  { label: 'α', tex: '\\alpha' },
  { label: 'β', tex: '\\beta' },
  { label: 'Δ', tex: '\\Delta' },
  { label: '⇒', tex: '\\Rightarrow' },
  { label: '⇔', tex: '\\Leftrightarrow' },
  { label: '°', tex: '^\\circ' },
];

export function sanitizeContentBlocks(
  blocks: ContentBlock[],
  options?: { keepResolvedUrls?: boolean },
): ContentBlock[] {
  const keepUrls = Boolean(options?.keepResolvedUrls);
  const result: ContentBlock[] = [];
  for (const block of blocks) {
    if (block.type === 'text') {
      if (block.text.trim().length > 0) {
        result.push({ type: 'text', text: block.text });
      }
      continue;
    }
    if (block.type === 'math') {
      if (block.latex.trim().length > 0) {
        result.push({ type: 'math', latex: block.latex.trim() });
      }
      continue;
    }
    if (block.type === 'image') {
      if (block.fileId || block.src?.trim() || (keepUrls && block.resolvedUrl)) {
        result.push({
          type: 'image',
          fileId: block.fileId || undefined,
          src: block.src?.trim() || undefined,
          alt: block.alt?.trim() || undefined,
          caption: block.caption?.trim() || undefined,
          kind: block.kind || undefined,
          source: block.source ?? undefined,
          ...(keepUrls ? { resolvedUrl: block.resolvedUrl } : {}),
        });
      }
      continue;
    }
    if (block.type === 'audio') {
      if (
        block.fileId ||
        block.src?.trim() ||
        block.label?.trim() ||
        block.transcript?.trim() ||
        (keepUrls && block.resolvedUrl)
      ) {
        result.push({
          type: 'audio',
          fileId: block.fileId || undefined,
          src: block.src?.trim() || undefined,
          label: block.label?.trim() || undefined,
          transcript: block.transcript?.trim() || undefined,
          durationSeconds: block.durationSeconds ?? undefined,
          ...(keepUrls ? { resolvedUrl: block.resolvedUrl } : {}),
        });
      }
      continue;
    }
    if (block.type === 'video') {
      if (block.fileId || block.src?.trim() || (keepUrls && block.resolvedUrl)) {
        result.push({
          type: 'video',
          fileId: block.fileId || undefined,
          src: block.src?.trim() || undefined,
          label: block.label?.trim() || undefined,
          caption: block.caption?.trim() || undefined,
          posterFileId: block.posterFileId || undefined,
          durationSeconds: block.durationSeconds ?? undefined,
          ...(keepUrls
            ? {
                resolvedUrl: block.resolvedUrl,
                posterResolvedUrl: block.posterResolvedUrl,
              }
            : {}),
        });
      }
      continue;
    }
    if (block.type === 'table') {
      if (block.rows.length > 0) {
        result.push({
          ...block,
          rows: block.rows.map((row) =>
            row.map((cell) => ({
              ...cell,
              content: sanitizeContentBlocks(cell.content || [], options),
            })),
          ),
        });
      }
    }
  }
  return result;
}

type AttachmentBlock = ImageBlock | AudioBlock | VideoBlock | TableBlock;

function splitBlocks(blocks: ContentBlock[]): {
  textValue: string;
  attachments: AttachmentBlock[];
} {
  const textParts: string[] = [];
  const attachments: AttachmentBlock[] = [];
  for (const block of blocks) {
    if (block.type === 'text') {
      textParts.push(block.text);
    } else if (block.type === 'math') {
      textParts.push(`$$${block.latex}$$`);
    } else {
      attachments.push(block);
    }
  }
  return {
    textValue: textParts.join(textParts.length > 1 ? '\n' : ''),
    attachments,
  };
}

function mergeBlocks(
  textValue: string,
  attachments: AttachmentBlock[],
): ContentBlock[] {
  const result: ContentBlock[] = [];
  if (textValue.length > 0 || attachments.length === 0) {
    result.push({ type: 'text', text: textValue });
  }
  result.push(...attachments);
  return result;
}

function isInsideMath(text: string, pos: number): boolean {
  const before = text.slice(0, pos);
  const count = (before.match(/(?<!\\)\$/g) ?? []).length;
  return count % 2 === 1;
}

export function ContentBlocksEditor({
  label,
  value,
  onChange,
  blankKeys,
  compact = false,
  visibility = 'PRIVATE',
  placeholder,
}: ContentBlocksEditorProps) {
  const { textValue, attachments } = splitBlocks(value);
  const [editing, setEditing] = useState(false);
  const [mathOpen, setMathOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const mathBtnRef = useRef<HTMLButtonElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const hasContent = textValue.trim().length > 0 || attachments.length > 0;

  // Auto-focus textarea when entering edit mode
  useEffect(() => {
    if (!editing) return;
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    });
  }, [editing]);

  // Auto-resize textarea height
  useEffect(() => {
    if (!editing) return;
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const minH = compact ? 34 : 84;
    el.style.height = `${Math.max(el.scrollHeight, minH)}px`;
  }, [textValue, compact, editing]);

  // Exit edit mode on outside click (while not uploading)
  useEffect(() => {
    if (!editing) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (uploading) return;
      const target = e.target as Node;
      if (containerRef.current?.contains(target)) return;
      setMathOpen(false);
      setEditing(false);
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [editing, uploading]);

  // Escape closes formula popover first, then exits edit mode (without closing parent Modal)
  useEffect(() => {
    if (!editing) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (mathOpen) {
        e.stopPropagation();
        e.preventDefault();
        setMathOpen(false);
      } else {
        e.stopPropagation();
        e.preventDefault();
        setEditing(false);
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [editing, mathOpen]);

  // Close formula popover on outside click inside container
  useEffect(() => {
    if (!mathOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        mathBtnRef.current?.contains(target)
      ) {
        return;
      }
      setMathOpen(false);
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [mathOpen]);

  const setTextValue = (nextText: string) => {
    onChange(mergeBlocks(nextText, attachments));
  };

  const insertAtCursor = (snippet: string, isLatex = false) => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : textValue.length;
    const end = el ? el.selectionEnd : textValue.length;
    const wrapped =
      isLatex && !isInsideMath(textValue, start) ? `$${snippet}$` : snippet;
    const nextText =
      textValue.slice(0, start) + wrapped + textValue.slice(end);
    onChange(mergeBlocks(nextText, attachments));
    setMathOpen(false);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const cursor = start + wrapped.length;
        textareaRef.current.setSelectionRange(cursor, cursor);
      }
    });
  };

  const uploadMediaFile = async (
    file: File,
    kind: 'image' | 'audio' | 'video',
  ) => {
    const category =
      kind === 'image'
        ? 'MEDIA_IMAGE'
        : kind === 'audio'
          ? 'MEDIA_AUDIO'
          : 'MEDIA_VIDEO';
    setUploading(true);
    try {
      const uploaded = await filesApi.uploadFile(file, category, visibility);
      const presigned = await filesApi.getPresignedDownload(uploaded.id, true);
      const latest = splitBlocks(valueRef.current);
      const nextBlock: AttachmentBlock =
        kind === 'image'
          ? {
              type: 'image',
              fileId: uploaded.id,
              resolvedUrl: presigned.downloadUrl,
              alt: uploaded.originalFilename,
            }
          : kind === 'audio'
            ? {
                type: 'audio',
                fileId: uploaded.id,
                resolvedUrl: presigned.downloadUrl,
                label: uploaded.originalFilename,
              }
            : {
                type: 'video',
                fileId: uploaded.id,
                resolvedUrl: presigned.downloadUrl,
                label: uploaded.originalFilename,
              };
      onChange(mergeBlocks(latest.textValue, [...latest.attachments, nextBlock]));
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void uploadMediaFile(file, 'image');
        }
        break;
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    setEditing(true);
    if (file.type.startsWith('image/')) {
      void uploadMediaFile(file, 'image');
    } else if (!compact && file.type.startsWith('audio/')) {
      void uploadMediaFile(file, 'audio');
    } else if (!compact && file.type.startsWith('video/')) {
      void uploadMediaFile(file, 'video');
    }
  };

  const addTable = () => {
    const newTable: TableBlock = {
      type: 'table',
      header: true,
      rows: [
        [
          { content: [{ type: 'text', text: 'Cột 1' }] },
          { content: [{ type: 'text', text: 'Cột 2' }] },
        ],
        [
          { content: [{ type: 'text', text: '' }] },
          { content: [{ type: 'text', text: '' }] },
        ],
      ],
    };
    onChange(mergeBlocks(textValue, [...attachments, newTable]));
  };

  const updateAttachment = (idx: number, nextBlock: AttachmentBlock) => {
    const copy = [...attachments];
    copy[idx] = nextBlock;
    onChange(mergeBlocks(textValue, copy));
  };

  const removeAttachment = (idx: number) => {
    onChange(
      mergeBlocks(
        textValue,
        attachments.filter((_, i) => i !== idx),
      ),
    );
  };

  const updateTableCell = (
    attIdx: number,
    table: TableBlock,
    rIdx: number,
    cIdx: number,
    cellText: string,
  ) => {
    const nextRows: TableCell[][] = table.rows.map((row, r) =>
      row.map((cell, c) =>
        r === rIdx && c === cIdx
          ? {
              ...cell,
              content: cellText.trim() ? [{ type: 'text', text: cellText }] : [],
            }
          : cell,
      ),
    );
    updateAttachment(attIdx, { ...table, rows: nextRows });
  };

  const hasRichPreview =
    textValue.includes('$') || textValue.includes('[[blank:');

  const mathPopover = mathOpen && (
    <div
      ref={popoverRef}
      className={cn(
        'absolute z-[60] mt-1 w-[310px] rounded-[10px] border border-[#DADCE0] bg-white p-3 shadow-[0_8px_24px_rgba(60,64,67,0.18)] space-y-2.5',
        compact ? 'right-0 top-full' : 'left-0 top-full',
      )}
    >
      <div>
        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#5F6368]">
          Mẫu công thức
        </div>
        <div className="grid grid-cols-5 gap-1">
          {MATH_STRUCTURES.map((tpl) => (
            <button
              key={tpl.tex}
              type="button"
              title={tpl.title}
              onClick={() => insertAtCursor(tpl.tex, true)}
              className="rounded-[6px] border border-[#EAECEF] bg-[#F8F9FA] px-1.5 py-1.5 text-[12px] font-medium text-[#202124] hover:border-[#AECBFA] hover:bg-[#EBF2FF] hover:text-[#1D5CE5] cursor-pointer"
            >
              {tpl.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#5F6368]">
          Ký hiệu nhanh
        </div>
        <div className="grid grid-cols-8 gap-1">
          {MATH_SYMBOLS.map((sym) => (
            <button
              key={sym.tex}
              type="button"
              onClick={() => insertAtCursor(sym.tex, true)}
              className="rounded-[5px] bg-[#F8F9FA] py-1 text-[13px] text-[#202124] hover:bg-[#EBF2FF] hover:text-[#1D5CE5] cursor-pointer"
            >
              {sym.label}
            </button>
          ))}
        </div>
      </div>
      <div className="border-t border-[#EAECEF] pt-1.5 text-[11px] text-[#80868B]">
        Tự động bọc <code className="font-mono">$...$</code> nếu con trỏ đang ngoài công thức
      </div>
    </div>
  );

  // Hidden file inputs shared by both modes
  const hiddenInputs = (
    <>
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void uploadMediaFile(f, 'image');
          e.target.value = '';
        }}
        className="hidden"
      />
      {!compact && (
        <>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/webm"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void uploadMediaFile(f, 'audio');
              e.target.value = '';
            }}
            className="hidden"
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,video/ogg"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void uploadMediaFile(f, 'video');
              e.target.value = '';
            }}
            className="hidden"
          />
        </>
      )}
    </>
  );

  if (!editing) {
    return (
      <div className="space-y-1.5">
        {label && (
          <span
            className={cn(
              'block',
              compact
                ? 'text-[12px] font-medium text-[#5F6368]'
                : 'text-[13px] font-semibold text-[#202124]',
            )}
          >
            {label}
          </span>
        )}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setEditing(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setEditing(true);
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={cn(
            'group relative flex items-start justify-between gap-2 border transition-colors cursor-text',
            compact
              ? 'min-h-[38px] rounded-[6px] px-3 py-1.5'
              : 'min-h-[56px] rounded-[8px] px-3.5 py-2.5',
            isDragOver
              ? 'border-[#1D5CE5] bg-[#EBF2FF]/25'
              : 'border-[#EAECEF] bg-[#FAFBFD]/60 hover:border-[#AECBFA] hover:bg-white',
          )}
        >
          <div className="min-w-0 flex-1 pointer-events-none">
            {hasContent ? (
              <ContentBlocksRenderer
                blocks={sanitizeContentBlocks(value, {
                  keepResolvedUrls: true,
                })}
                compact={compact}
              />
            ) : (
              <span
                className={cn(
                  'text-[#80868B]',
                  compact ? 'text-[13px]' : 'text-[14px]',
                )}
              >
                {placeholder ||
                  (compact
                    ? 'Nhấn để nhập...'
                    : 'Nhấn để nhập nội dung...')}
              </span>
            )}
          </div>
          <Pencil
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#80868B] opacity-0 transition-opacity group-hover:opacity-100"
            strokeWidth={1.75}
          />
        </div>
      </div>
    );
  }

  if (compact) {
    return (
      <div ref={containerRef} className="space-y-1.5">
        {label && (
          <span className="block text-[12px] font-medium text-[#5F6368]">
            {label}
          </span>
        )}
        {hiddenInputs}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={cn(
            'relative flex items-start gap-1 rounded-[6px] border bg-white px-2.5 py-1 transition-colors focus-within:border-[#1D5CE5] focus-within:ring-2 focus-within:ring-[#EBF2FF]',
            isDragOver ? 'border-[#1D5CE5] bg-[#EBF2FF]/30' : 'border-[#DADCE0]',
          )}
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            onPaste={handlePaste}
            placeholder={placeholder || 'Nhập nội dung...'}
            className="min-h-[30px] flex-1 resize-none bg-transparent py-1 text-[13px] leading-snug text-[#202124] placeholder:text-[#80868B] outline-none"
          />
          <div className="relative flex shrink-0 items-center gap-0.5 pt-0.5">
            <button
              ref={mathBtnRef}
              type="button"
              title="Chèn công thức toán"
              onClick={() => setMathOpen((o) => !o)}
              className={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-[5px] cursor-pointer',
                mathOpen
                  ? 'bg-[#EBF2FF] text-[#1D5CE5]'
                  : 'text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124]',
              )}
            >
              <Sigma className="h-3.5 w-3.5" strokeWidth={1.9} />
            </button>
            <button
              type="button"
              title="Chèn ảnh (hoặc Ctrl+V)"
              disabled={uploading}
              onClick={() => imageInputRef.current?.click()}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124] disabled:opacity-50 cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
            </button>
            <button
              type="button"
              title="Xong"
              onClick={() => {
                setMathOpen(false);
                setEditing(false);
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] text-[#137333] hover:bg-[#E6F4EA] cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
            {mathPopover}
          </div>
        </div>

        {hasRichPreview && (
          <div className="rounded-[6px] bg-[#F8F9FA] px-2.5 py-1.5 text-[13px]">
            <ContentBlocksRenderer
              blocks={[{ type: 'text', text: textValue }]}
              compact
            />
          </div>
        )}

        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {attachments.map((att, idx) =>
              att.type === 'image' ? (
                <div key={idx} className="relative group">
                  <img
                    src={att.resolvedUrl || att.src || undefined}
                    alt={att.alt || ''}
                    className="h-16 w-auto max-w-[160px] rounded-[6px] border border-[#DADCE0] object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeAttachment(idx)}
                    aria-label="Xóa ảnh"
                    className="absolute -right-1.5 -top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#DADCE0] bg-white text-[#C5221F] shadow-xs cursor-pointer"
                  >
                    <X className="h-3 w-3" strokeWidth={2} />
                  </button>
                </div>
              ) : (
                <div
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#DADCE0] bg-[#F8F9FA] px-2 py-1 text-[11px] text-[#5F6368]"
                >
                  <span>{att.type}</span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(idx)}
                    className="text-[#C5221F] cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ),
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="space-y-1.5">
      {label && (
        <span className="block text-[13px] font-semibold text-[#202124]">
          {label}
        </span>
      )}
      {hiddenInputs}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={cn(
          'rounded-[8px] border bg-white transition-colors focus-within:border-[#1D5CE5] focus-within:ring-2 focus-within:ring-[#EBF2FF]',
          isDragOver ? 'border-[#1D5CE5] bg-[#EBF2FF]/25' : 'border-[#DADCE0]',
        )}
      >
        {/* Slim unified toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAECEF] bg-[#FAFBFD] px-2.5 py-1.5 rounded-t-[8px]">
          <div className="relative flex flex-wrap items-center gap-1">
            <button
              ref={mathBtnRef}
              type="button"
              onClick={() => setMathOpen((o) => !o)}
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded-[5px] px-2 text-[12px] font-medium cursor-pointer',
                mathOpen
                  ? 'bg-[#EBF2FF] text-[#1D5CE5]'
                  : 'text-[#3C4043] hover:bg-[#EAECEF]',
              )}
            >
              <Sigma className="h-3.5 w-3.5" strokeWidth={1.9} />
              Công thức
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => imageInputRef.current?.click()}
              className="inline-flex h-7 items-center gap-1 rounded-[5px] px-2 text-[12px] font-medium text-[#3C4043] hover:bg-[#EAECEF] disabled:opacity-50 cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              Ảnh
            </button>
            <button
              type="button"
              onClick={addTable}
              className="inline-flex h-7 items-center gap-1 rounded-[5px] px-2 text-[12px] font-medium text-[#3C4043] hover:bg-[#EAECEF] cursor-pointer"
            >
              <Table2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              Bảng
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => audioInputRef.current?.click()}
              className="inline-flex h-7 items-center gap-1 rounded-[5px] px-2 text-[12px] font-medium text-[#3C4043] hover:bg-[#EAECEF] disabled:opacity-50 cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              Audio
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => videoInputRef.current?.click()}
              className="inline-flex h-7 items-center gap-1 rounded-[5px] px-2 text-[12px] font-medium text-[#3C4043] hover:bg-[#EAECEF] disabled:opacity-50 cursor-pointer"
            >
              <Film className="h-3.5 w-3.5" strokeWidth={1.75} />
              Video
            </button>
            {mathPopover}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <span className="hidden sm:inline text-[11px] text-[#80868B]">
              Gõ $...$ · Ctrl+V dán ảnh
            </span>
            <button
              type="button"
              onClick={() => {
                setMathOpen(false);
                setEditing(false);
              }}
              className="inline-flex h-7 items-center gap-1 rounded-[5px] px-2 text-[12px] font-medium text-[#137333] hover:bg-[#E6F4EA] cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2} />
              Xong
            </button>
          </div>
        </div>

        {/* Blank chips for Drag & Drop */}
        {blankKeys && blankKeys.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#EAECEF] bg-[#F6F9FE] px-3 py-1.5">
            <span className="text-[11px] font-medium text-[#5F6368]">
              Chèn ô khuyết:
            </span>
            {blankKeys.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => insertAtCursor(`[[blank:${k}]]`, false)}
                className="rounded-[4px] border border-[#AECBFA] bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#1D5CE5] hover:bg-[#EBF2FF] cursor-pointer"
              >
                + [[blank:{k}]]
              </button>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={3}
          value={textValue}
          onChange={(e) => setTextValue(e.target.value)}
          onPaste={handlePaste}
          placeholder={
            placeholder ||
            'Nhập nội dung câu hỏi... (gõ $x^2$ cho công thức hoặc dán ảnh Ctrl+V)'
          }
          className="block min-h-[84px] w-full resize-none rounded-b-[8px] bg-transparent px-3.5 py-2.5 text-[14px] leading-relaxed text-[#202124] placeholder:text-[#80868B] outline-none"
        />

        {/* Automatic live preview when math or blank tokens exist */}
        {hasRichPreview && (
          <div className="border-t border-[#EAECEF] bg-[#FAFBFC] px-3.5 py-2 rounded-b-[8px]">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#80868B]">
              Xem trước
            </div>
            <ContentBlocksRenderer
              blocks={[{ type: 'text', text: textValue }]}
              compact
            />
          </div>
        )}
      </div>

      {/* Attached images / tables / audio / video */}
      {attachments.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap gap-2.5">
            {attachments.map((att, idx) =>
              att.type === 'image' ? (
                <div
                  key={idx}
                  className="relative w-[176px] rounded-[8px] border border-[#DADCE0] bg-white p-1.5 space-y-1"
                >
                  <button
                    type="button"
                    onClick={() => removeAttachment(idx)}
                    aria-label="Xóa ảnh"
                    className="absolute -right-2 -top-2 inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#DADCE0] bg-white text-[#C5221F] shadow-xs cursor-pointer"
                  >
                    <X className="h-3 w-3" strokeWidth={2} />
                  </button>
                  {att.resolvedUrl || att.src ? (
                    <img
                      src={att.resolvedUrl || att.src || undefined}
                      alt={att.alt || ''}
                      className="h-24 w-full rounded-[5px] bg-[#F8F9FA] object-contain"
                    />
                  ) : (
                    <div className="flex h-24 items-center justify-center rounded-[5px] bg-[#F8F9FA] text-[11px] text-[#5F6368]">
                      Ảnh đính kèm
                    </div>
                  )}
                  <input
                    type="text"
                    value={att.caption || ''}
                    onChange={(e) =>
                      updateAttachment(idx, {
                        ...att,
                        caption: e.target.value,
                      })
                    }
                    placeholder="Chú thích ảnh..."
                    className="w-full rounded-[4px] border border-[#EAECEF] px-2 py-0.5 text-[11px] text-[#202124] placeholder:text-[#9AA0A6] focus:border-[#1D5CE5] outline-none"
                  />
                </div>
              ) : null,
            )}
          </div>

          {attachments.map((att, idx) => {
            if (att.type === 'image') return null;

            if (att.type === 'table') {
              return (
                <div
                  key={idx}
                  className="rounded-[8px] border border-[#DADCE0] bg-white p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 text-[12px]">
                      <span className="font-semibold text-[#3C4043]">Bảng</span>
                      <label className="inline-flex items-center gap-1.5 text-[#5F6368] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(att.header)}
                          onChange={(e) =>
                            updateAttachment(idx, {
                              ...att,
                              header: e.target.checked,
                            })
                          }
                        />
                        Hàng tiêu đề
                      </label>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const cols = att.rows[0]?.length || 2;
                          const newRow: TableCell[] = Array.from(
                            { length: cols },
                            () => ({ content: [{ type: 'text', text: '' }] }),
                          );
                          updateAttachment(idx, {
                            ...att,
                            rows: [...att.rows, newRow],
                          });
                        }}
                        className="rounded-[4px] border border-[#DADCE0] px-2 py-0.5 text-[11px] font-medium hover:bg-[#F1F3F4] cursor-pointer"
                      >
                        + Hàng
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateAttachment(idx, {
                            ...att,
                            rows: att.rows.map((r) => [
                              ...r,
                              { content: [{ type: 'text', text: '' }] },
                            ]),
                          })
                        }
                        className="rounded-[4px] border border-[#DADCE0] px-2 py-0.5 text-[11px] font-medium hover:bg-[#F1F3F4] cursor-pointer"
                      >
                        + Cột
                      </button>
                      <button
                        type="button"
                        onClick={() => removeAttachment(idx)}
                        aria-label="Xóa bảng"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <tbody>
                        {att.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => {
                              const firstText =
                                cell.content[0]?.type === 'text'
                                  ? cell.content[0].text
                                  : '';
                              return (
                                <td key={cIdx} className="p-0.5">
                                  <input
                                    type="text"
                                    value={firstText}
                                    onChange={(e) =>
                                      updateTableCell(
                                        idx,
                                        att,
                                        rIdx,
                                        cIdx,
                                        e.target.value,
                                      )
                                    }
                                    className="h-8 w-full rounded-[4px] border border-[#DADCE0] px-2 text-[12px] focus:border-[#1D5CE5] outline-none"
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#DADCE0] bg-[#FAFBFD] px-3 py-2"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  {att.type === 'audio' ? (
                    <Volume2 className="h-4 w-4 shrink-0 text-[#1D5CE5]" />
                  ) : (
                    <Film className="h-4 w-4 shrink-0 text-[#1D5CE5]" />
                  )}
                  <input
                    type="text"
                    value={att.label || ''}
                    onChange={(e) =>
                      updateAttachment(idx, { ...att, label: e.target.value })
                    }
                    placeholder={
                      att.type === 'audio' ? 'Nhãn audio...' : 'Nhãn video...'
                    }
                    className="min-w-0 flex-1 rounded-[4px] border border-transparent bg-transparent px-1 py-0.5 text-[13px] font-medium text-[#202124] focus:border-[#DADCE0] focus:bg-white outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeAttachment(idx)}
                  aria-label="Xóa tệp"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

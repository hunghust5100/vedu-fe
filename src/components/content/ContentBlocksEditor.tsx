import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Film,
  Image as ImageIcon,
  Plus,
  Sigma,
  Table2,
  Trash2,
  Type,
  Upload,
  Volume2,
} from 'lucide-react';
import { filesApi } from '@/api/files.api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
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
}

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

export function ContentBlocksEditor({
  label,
  value,
  onChange,
  blankKeys,
  compact = false,
  visibility = 'PRIVATE',
}: ContentBlocksEditorProps) {
  const [previewMode, setPreviewMode] = useState(false);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const fileInputsRef = useRef<Record<string, HTMLInputElement | null>>({});
  const valueRef = useRef(value);
  valueRef.current = value;

  const updateBlock = (index: number, nextBlock: ContentBlock) => {
    const copy = [...value];
    copy[index] = nextBlock;
    onChange(copy);
  };

  const removeBlock = (index: number) => {
    onChange(value.filter((_, idx) => idx !== index));
  };

  const moveBlock = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= value.length) return;
    const copy = [...value];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onChange(copy);
  };

  const addBlock = (type: ContentBlock['type']) => {
    switch (type) {
      case 'text':
        onChange([...value, { type: 'text', text: '' }]);
        break;
      case 'math':
        onChange([...value, { type: 'math', latex: '' }]);
        break;
      case 'image':
        onChange([...value, { type: 'image', src: '', alt: '', caption: '' }]);
        break;
      case 'audio':
        onChange([...value, { type: 'audio', label: '', src: '' }]);
        break;
      case 'video':
        onChange([...value, { type: 'video', label: '', src: '' }]);
        break;
      case 'table':
        onChange([
          ...value,
          {
            type: 'table',
            header: true,
            rows: [
              [{ content: [{ type: 'text', text: 'Cột 1' }] }, { content: [{ type: 'text', text: 'Cột 2' }] }],
              [{ content: [{ type: 'text', text: '' }] }, { content: [{ type: 'text', text: '' }] }],
            ],
          },
        ]);
        break;
    }
  };

  const handleMediaUpload = async (
    index: number,
    block: ImageBlock | AudioBlock | VideoBlock,
    file: File,
  ) => {
    const category =
      block.type === 'image'
        ? 'MEDIA_IMAGE'
        : block.type === 'audio'
          ? 'MEDIA_AUDIO'
          : 'MEDIA_VIDEO';

    setUploadingIdx(index);
    try {
      const uploaded = await filesApi.uploadFile(file, category, visibility);
      const presigned = await filesApi.getPresignedDownload(uploaded.id, true);
      const current = valueRef.current;
      let targetIdx = current.indexOf(block);
      if (targetIdx === -1) {
        if (index < current.length && current[index].type === block.type) {
          targetIdx = index;
        }
      }
      if (targetIdx === -1) return;
      const latestBlock = current[targetIdx] as ImageBlock | AudioBlock | VideoBlock;
      const copy = [...current];
      copy[targetIdx] = {
        ...latestBlock,
        fileId: uploaded.id,
        src: undefined,
        resolvedUrl: presigned.downloadUrl,
        ...(latestBlock.type === 'image' && !latestBlock.alt
          ? { alt: uploaded.originalFilename }
          : {}),
        ...(latestBlock.type !== 'image' && !latestBlock.label
          ? { label: uploaded.originalFilename }
          : {}),
      };
      onChange(copy);
      toast.success(`Đã tải ${uploaded.originalFilename}`);
    } catch (err) {
      toast.error(toAppApiError(err).message);
    } finally {
      setUploadingIdx(null);
    }
  };

  const insertBlankToken = (blankKey: string) => {
    const token = `[[blank:${blankKey}]]`;
    const firstTextIdx = value.findIndex((b) => b.type === 'text');
    if (firstTextIdx === -1) {
      onChange([...value, { type: 'text', text: token }]);
      return;
    }
    const block = value[firstTextIdx];
    if (block.type === 'text') {
      const sep = block.text && !block.text.endsWith(' ') ? ' ' : '';
      updateBlock(firstTextIdx, {
        type: 'text',
        text: `${block.text}${sep}${token}`,
      });
    }
  };

  const updateTableCell = (
    blockIndex: number,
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
    updateBlock(blockIndex, { ...table, rows: nextRows });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {label ? (
          <span className="text-[13px] font-medium text-[#202124]">{label}</span>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap items-center gap-1">
          <Button
            size="sm"
            variant={previewMode ? 'soft' : 'ghost'}
            icon={<Eye className="h-3.5 w-3.5" strokeWidth={1.75} />}
            onClick={() => setPreviewMode((p) => !p)}
          >
            Xem trước
          </Button>
        </div>
      </div>

      {blankKeys && blankKeys.length > 0 && !previewMode && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] px-2.5 py-1.5">
          <span className="text-[12px] text-[#5F6368]">Chèn chỗ khuyết</span>
          {blankKeys.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => insertBlankToken(k)}
              className="rounded-[4px] border border-[#AECBFA] bg-[#E8F0FE] px-2 py-0.5 font-mono text-[11px] font-medium text-[#1A73E8] hover:bg-[#D2E3FC] cursor-pointer"
            >
              + [[blank:{k}]]
            </button>
          ))}
        </div>
      )}

      {previewMode ? (
        <div className="rounded-[8px] border border-[#DADCE0] bg-white p-3.5 min-h-[72px]">
          {value.length === 0 ? (
            <span className="text-[13px] text-[#5F6368]">Chưa có nội dung</span>
          ) : (
            <ContentBlocksRenderer
              blocks={sanitizeContentBlocks(value, { keepResolvedUrls: true })}
            />
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {value.map((block, index) => (
            <div
              key={index}
              className="rounded-[6px] border border-[#DADCE0] bg-white p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-[4px] bg-[#F1F3F4] px-2 py-0.5 text-[11px] font-medium text-[#5F6368] uppercase">
                  {block.type}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveBlock(index, -1)}
                    disabled={index === 0}
                    aria-label="Lên"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveBlock(index, 1)}
                    disabled={index === value.length - 1}
                    aria-label="Xuống"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(index)}
                    aria-label="Xóa khối"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] text-[#C5221F] hover:bg-[#FCE8E6] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              {block.type === 'text' && (
                <Textarea
                  rows={compact ? 2 : 3}
                  value={block.text}
                  onChange={(e) =>
                    updateBlock(index, { type: 'text', text: e.target.value })
                  }
                  placeholder="Văn bản hoặc công thức $...$ / $$...$$"
                />
              )}

              {block.type === 'math' && (
                <Textarea
                  rows={2}
                  value={block.latex}
                  onChange={(e) =>
                    updateBlock(index, { type: 'math', latex: e.target.value })
                  }
                  placeholder="LaTeX (\int_0^1 x^2 dx)"
                  className="font-mono text-[13px]"
                />
              )}

              {(block.type === 'image' ||
                block.type === 'audio' ||
                block.type === 'video') && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={(el) => {
                        fileInputsRef.current[`${index}`] = el;
                      }}
                      type="file"
                      accept={
                        block.type === 'image'
                          ? 'image/png,image/jpeg,image/webp,image/gif'
                          : block.type === 'audio'
                            ? 'audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/webm'
                            : 'video/mp4,video/webm,video/ogg'
                      }
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          void handleMediaUpload(index, block, file);
                        }
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <Button
                      size="sm"
                      variant="soft"
                      loading={uploadingIdx === index}
                      icon={<Upload className="h-3.5 w-3.5" strokeWidth={1.75} />}
                      onClick={() => fileInputsRef.current[`${index}`]?.click()}
                    >
                      Tải tệp lên
                    </Button>
                    {block.fileId && (
                      <span className="font-mono text-[11px] text-[#5F6368] truncate max-w-[260px]">
                        {block.fileId}
                      </span>
                    )}
                  </div>

                  {block.type === 'image' && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <Input
                          placeholder="URL ảnh (tùy chọn)"
                          value={block.src || ''}
                          onChange={(e) =>
                            updateBlock(index, {
                              ...block,
                              src: e.target.value,
                              fileId: undefined,
                              resolvedUrl: undefined,
                            })
                          }
                        />
                        <Input
                          placeholder="Chú thích"
                          value={block.caption || ''}
                          onChange={(e) =>
                            updateBlock(index, { ...block, caption: e.target.value })
                          }
                        />
                        <Select
                          value={block.kind || ''}
                          onChange={(e) =>
                            updateBlock(index, { ...block, kind: e.target.value })
                          }
                        >
                          <option value="">Loại ảnh</option>
                          <option value="figure">Hình minh họa</option>
                          <option value="graph">Đồ thị</option>
                          <option value="diagram">Sơ đồ</option>
                          <option value="photo">Ảnh chụp</option>
                          <option value="table_image">Ảnh bảng</option>
                          <option value="other">Khác</option>
                        </Select>
                      </div>
                      {(block.resolvedUrl || block.src) && (
                        <img
                          src={block.resolvedUrl || block.src || undefined}
                          alt={block.alt || ''}
                          className="max-h-[140px] rounded-[4px] border border-[#DADCE0] object-contain"
                        />
                      )}
                    </>
                  )}

                  {block.type === 'audio' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Input
                        placeholder="Nhãn audio"
                        value={block.label || ''}
                        onChange={(e) =>
                          updateBlock(index, { ...block, label: e.target.value })
                        }
                      />
                      <Input
                        placeholder="URL audio (tùy chọn)"
                        value={block.src || ''}
                        onChange={(e) =>
                          updateBlock(index, {
                            ...block,
                            src: e.target.value,
                            fileId: undefined,
                            resolvedUrl: undefined,
                          })
                        }
                      />
                    </div>
                  )}

                  {block.type === 'video' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Input
                        placeholder="Nhãn video"
                        value={block.label || ''}
                        onChange={(e) =>
                          updateBlock(index, { ...block, label: e.target.value })
                        }
                      />
                      <Input
                        placeholder="URL video (tùy chọn)"
                        value={block.src || ''}
                        onChange={(e) =>
                          updateBlock(index, {
                            ...block,
                            src: e.target.value,
                            fileId: undefined,
                            resolvedUrl: undefined,
                          })
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              {block.type === 'table' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[12px] text-[#202124]">
                      <input
                        type="checkbox"
                        checked={Boolean(block.header)}
                        onChange={(e) =>
                          updateBlock(index, {
                            ...block,
                            header: e.target.checked,
                          })
                        }
                      />
                      Hàng tiêu đề
                    </label>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const cols = block.rows[0]?.length || 2;
                          const newRow: TableCell[] = Array.from({ length: cols }, () => ({
                            content: [{ type: 'text', text: '' }],
                          }));
                          updateBlock(index, {
                            ...block,
                            rows: [...block.rows, newRow],
                          });
                        }}
                      >
                        + Hàng
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          updateBlock(index, {
                            ...block,
                            rows: block.rows.map((r) => [
                              ...r,
                              { content: [{ type: 'text', text: '' }] },
                            ]),
                          });
                        }}
                      >
                        + Cột
                      </Button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <tbody>
                        {block.rows.map((row, rIdx) => (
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
                                        index,
                                        block,
                                        rIdx,
                                        cIdx,
                                        e.target.value,
                                      )
                                    }
                                    className="w-full h-8 rounded-[4px] border border-[#DADCE0] px-2 text-[12px]"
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
              )}
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <Button
              size="sm"
              variant="secondary"
              icon={<Type className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => addBlock('text')}
            >
              Văn bản
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Sigma className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => addBlock('math')}
            >
              Công thức
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<ImageIcon className="h-3.5 w-3.5" strokeWidth={1.75} />}
              onClick={() => addBlock('image')}
            >
              Ảnh
            </Button>
            {!compact && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Volume2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                  onClick={() => addBlock('audio')}
                >
                  Audio
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Film className="h-3.5 w-3.5" strokeWidth={1.75} />}
                  onClick={() => addBlock('video')}
                >
                  Video
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Table2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
                  onClick={() => addBlock('table')}
                >
                  Bảng
                </Button>
              </>
            )}
            {value.length === 0 && (
              <Button
                size="sm"
                variant="soft"
                icon={<Plus className="h-3.5 w-3.5" strokeWidth={1.75} />}
                onClick={() => addBlock('text')}
              >
                Thêm nội dung
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

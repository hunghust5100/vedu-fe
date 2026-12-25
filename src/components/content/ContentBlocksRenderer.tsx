import { Fragment, useState } from 'react';
import katex from 'katex';
import { Image as ImageIcon } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/cn';
import { resolveMediaUrl } from '@/lib/media';
import type { ContentBlock } from '@/types/content';

interface ContentBlocksRendererProps {
  blocks?: ContentBlock[] | null;
  className?: string;
  compact?: boolean;
}

type InlineToken =
  | { kind: 'text'; value: string }
  | { kind: 'math-inline'; value: string }
  | { kind: 'math-display'; value: string }
  | { kind: 'blank'; key: string };

const INLINE_PATTERN =
  /\[\[blank:([A-Za-z0-9_-]+)\]\]|\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;

function tokenizeText(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let lastIndex = 0;
  INLINE_PATTERN.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = INLINE_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'text', value: text.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined) {
      tokens.push({ kind: 'blank', key: match[1] });
    } else if (match[2] !== undefined) {
      tokens.push({ kind: 'math-display', value: match[2] });
    } else if (match[3] !== undefined) {
      tokens.push({ kind: 'math-inline', value: match[3] });
    }
    lastIndex = INLINE_PATTERN.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ kind: 'text', value: text.slice(lastIndex) });
  }
  return tokens;
}

function renderKatexSafe(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex, { displayMode, throwOnError: false, trust: false });
  } catch {
    return tex;
  }
}

function RichTextSegment({ text }: { text: string }) {
  const tokens = tokenizeText(text);
  return (
    <div className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-[#202124]">
      {tokens.map((tok, idx) => {
        if (tok.kind === 'text') {
          return <Fragment key={idx}>{tok.value}</Fragment>;
        }
        if (tok.kind === 'blank') {
          return (
            <span
              key={idx}
              className="mx-1 inline-flex items-center rounded-[4px] border border-[#AECBFA] bg-[#E8F0FE] px-2 py-0.5 font-mono text-[12px] font-medium text-[#1A73E8] align-baseline"
            >
              Ô {tok.key}
            </span>
          );
        }
        if (tok.kind === 'math-display') {
          const html = renderKatexSafe(tok.value, true);
          return (
            <div
              key={idx}
              className="my-2 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        const html = renderKatexSafe(tok.value, false);
        return (
          <span
            key={idx}
            className="inline-block align-middle"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </div>
  );
}

export function ContentBlocksRenderer({
  blocks,
  className,
  compact = false,
}: ContentBlocksRendererProps) {
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    caption?: string | null;
  } | null>(null);

  if (!blocks || blocks.length === 0) {
    return null;
  }

  return (
    <>
      <div className={cn(compact ? 'space-y-1.5' : 'space-y-2.5', className)}>
        {blocks.map((block, index) => {
          switch (block.type) {
            case 'text':
              return <RichTextSegment key={index} text={block.text} />;

            case 'math':
              return (
                <div
                  key={index}
                  className="overflow-x-auto rounded-[6px] bg-[#F8F9FA] px-3 py-2 text-[#202124]"
                  dangerouslySetInnerHTML={{
                    __html: renderKatexSafe(block.latex, true),
                  }}
                />
              );

            case 'image': {
              const url = resolveMediaUrl(block.resolvedUrl || block.src) || '';
              return (
                <figure key={index} className="space-y-1">
                  {url ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImage({
                          url,
                          caption: block.caption || block.alt,
                        })
                      }
                      className="block overflow-hidden rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] cursor-zoom-in"
                    >
                      <img
                        src={url}
                        alt={block.alt || 'Hình minh họa'}
                        className={cn(
                          'w-auto object-contain',
                          compact ? 'max-h-[180px]' : 'max-h-[340px]',
                        )}
                      />
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-2 rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] px-3 py-2 text-[12px] text-[#5F6368]">
                      <ImageIcon className="h-4 w-4" strokeWidth={1.75} />
                      <span>{block.alt || block.fileId || 'Hình ảnh'}</span>
                    </div>
                  )}
                  {block.caption && (
                    <figcaption className="text-[12px] text-[#5F6368]">
                      {block.caption}
                    </figcaption>
                  )}
                </figure>
              );
            }

            case 'audio': {
              const url = resolveMediaUrl(block.resolvedUrl || block.src) || '';
              return (
                <div
                  key={index}
                  className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-3 space-y-1.5"
                >
                  {block.label && (
                    <div className="text-[12px] font-medium text-[#202124]">
                      {block.label}
                    </div>
                  )}
                  {url ? (
                    <audio controls className="w-full h-9" src={url} />
                  ) : (
                    <div className="text-[12px] text-[#5F6368]">
                      Audio {block.fileId}
                    </div>
                  )}
                  {block.transcript && (
                    <details className="text-[12px] text-[#5F6368]">
                      <summary className="cursor-pointer font-medium text-[#1A73E8]">
                        Bản chép lời
                      </summary>
                      <p className="mt-1 whitespace-pre-wrap text-[#202124]">
                        {block.transcript}
                      </p>
                    </details>
                  )}
                </div>
              );
            }

            case 'video': {
              const url = resolveMediaUrl(block.resolvedUrl || block.src) || '';
              const posterUrl = resolveMediaUrl(block.posterResolvedUrl) || undefined;
              return (
                <div
                  key={index}
                  className="rounded-[6px] border border-[#DADCE0] bg-[#F8F9FA] p-2.5 space-y-1.5"
                >
                  {block.label && (
                    <div className="text-[12px] font-medium text-[#202124]">
                      {block.label}
                    </div>
                  )}
                  {url ? (
                    <video
                      controls
                      poster={posterUrl}
                      src={url}
                      className="max-h-[340px] w-full rounded-[4px] bg-black"
                    />
                  ) : (
                    <div className="text-[12px] text-[#5F6368]">
                      Video {block.fileId}
                    </div>
                  )}
                  {block.caption && (
                    <div className="text-[12px] text-[#5F6368]">
                      {block.caption}
                    </div>
                  )}
                </div>
              );
            }

            case 'table':
              return (
                <div key={index} className="space-y-1 overflow-x-auto">
                  {block.caption && (
                    <div className="text-[12px] font-medium text-[#5F6368]">
                      {block.caption}
                    </div>
                  )}
                  <table className="w-full border-collapse border border-[#DADCE0] text-[13px]">
                    <tbody>
                      {(block.rows || []).map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className={
                            block.header && rIdx === 0
                              ? 'bg-[#F8F9FA] font-medium'
                              : 'bg-white'
                          }
                        >
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              colSpan={cell.colSpan ?? undefined}
                              rowSpan={cell.rowSpan ?? undefined}
                              className="border border-[#DADCE0] px-2.5 py-1.5 align-top"
                            >
                              <ContentBlocksRenderer
                                blocks={cell.content}
                                compact
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
          }
        })}
      </div>

      <Modal
        open={Boolean(previewImage)}
        onClose={() => setPreviewImage(null)}
        title="Xem ảnh"
        className="max-w-[780px]"
      >
        {previewImage && (
          <div className="space-y-2">
            <img
              src={previewImage.url}
              alt={previewImage.caption || 'Xem ảnh'}
              className="mx-auto max-h-[70vh] w-auto rounded-[6px] object-contain"
            />
            {previewImage.caption && (
              <p className="text-center text-[12px] text-[#5F6368]">
                {previewImage.caption}
              </p>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

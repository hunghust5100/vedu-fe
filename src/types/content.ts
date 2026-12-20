export type ContentVisibility = 'PRIVATE' | 'PUBLIC';

export interface SourceReference {
  pages?: number[];
  bbox?: number[];
}

export interface OcrFlags {
  needsReview?: boolean;
  warnings?: string[];
  confidence?: number;
}

export interface TextBlock {
  type: 'text';
  text: string;
}

export interface MathBlock {
  type: 'math';
  latex: string;
}

export interface ImageBlock {
  type: 'image';
  fileId?: string | null;
  src?: string | null;
  resolvedUrl?: string | null;
  alt?: string | null;
  caption?: string | null;
  kind?: string | null;
  source?: SourceReference | null;
}

export interface AudioBlock {
  type: 'audio';
  fileId?: string | null;
  src?: string | null;
  resolvedUrl?: string | null;
  label?: string | null;
  transcript?: string | null;
  durationSeconds?: number | null;
}

export interface VideoBlock {
  type: 'video';
  fileId?: string | null;
  src?: string | null;
  resolvedUrl?: string | null;
  posterFileId?: string | null;
  posterResolvedUrl?: string | null;
  label?: string | null;
  caption?: string | null;
  durationSeconds?: number | null;
}

export interface TableCell {
  content: ContentBlock[];
  colSpan?: number | null;
  rowSpan?: number | null;
}

export interface TableBlock {
  type: 'table';
  caption?: string | null;
  header?: boolean | null;
  rows: TableCell[][];
}

export type ContentBlock =
  | TextBlock
  | MathBlock
  | ImageBlock
  | AudioBlock
  | VideoBlock
  | TableBlock;

declare module 'katex' {
  export interface KatexOptions {
    displayMode?: boolean;
    throwOnError?: boolean;
    strict?: boolean | 'ignore' | 'warn' | 'error';
    trust?: boolean;
  }

  export function renderToString(tex: string, options?: KatexOptions): string;
}

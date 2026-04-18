declare module 'pdfkit' {
  import { Readable, Writable } from 'stream';
  interface PDFDocumentOptions {
    autoFirstPage?: boolean;
    bufferPages?: boolean;
    compress?: boolean;
    info?: Record<string, string>;
    margin?: number;
    margins?: { top?: number; bottom?: number; left?: number; right?: number };
    size?: string | [number, number];
    layout?: 'portrait' | 'landscape';
  }
  class PDFDocument extends Readable {
    constructor(options?: PDFDocumentOptions);
    page: { width: number; height: number };
    fontSize(size: number): this;
    text(text: string, options?: Record<string, any>): this;
    moveDown(leading?: number): this;
    fillColor(color: string): this;
    pipe<T extends Writable>(destination: T): T;
    end(): void;
  }
  export = PDFDocument;
}

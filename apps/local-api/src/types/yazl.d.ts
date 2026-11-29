declare module 'yazl' {
  import type { Readable } from 'node:stream';
  export class ZipFile {
    outputStream: Readable;
    addBuffer(buffer: Buffer, metadataPath: string, options?: Record<string, unknown>): void;
    end(options?: Record<string, unknown>, finalSizeCallback?: (finalSize: number) => void): void;
  }
}

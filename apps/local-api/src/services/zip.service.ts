import yauzl from 'yauzl';
import yazl from 'yazl';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { LocalRuntimeConfig } from '../config.js';
import { normalizeArchivePath } from '../security/security.js';

export interface ExtractedFile {
  relativePath: string;
  content: Buffer;
}

export interface SafeZipResult {
  files: ExtractedFile[];
  totalBytes: number;
  warnings: string[];
}

export interface ZipLimitsOverride {
  maxZipBytes?: number;
  maxExtractedBytes?: number;
  maxSingleFileBytes?: number;
  maxZipFiles?: number;
}

export async function extractZipSafely(
  zipBuffer: Buffer,
  config: LocalRuntimeConfig,
  limits?: ZipLimitsOverride
): Promise<SafeZipResult> {
  const maxZipBytes = limits?.maxZipBytes ?? config.maxZipBytes;
  const maxExtractedBytes = limits?.maxExtractedBytes ?? config.maxExtractedBytes;
  const maxSingleFileBytes = limits?.maxSingleFileBytes ?? 5_000_000;
  const maxZipFiles = limits?.maxZipFiles ?? config.maxZipFiles;

  if (zipBuffer.length > maxZipBytes) {
    throw new Error(
      `El archivo ZIP excede el tamaño máximo permitido (${maxZipBytes} bytes).`
    );
  }

  return new Promise((resolvePromise, rejectPromise) => {
    yauzl.fromBuffer(zipBuffer, { lazyEntries: true, decodeStrings: true }, (err, zipfile) => {
      if (err || !zipfile) {
        return rejectPromise(new Error(`Archivo ZIP inválido o corrupto: ${err?.message ?? 'desconocido'}`));
      }

      const files: ExtractedFile[] = [];
      const seenLower = new Set<string>();
      const warnings: string[] = [];
      let totalBytes = 0;
      let aborted = false;

      const fail = (message: string) => {
        if (aborted) return;
        aborted = true;
        try {
          zipfile.close();
        } catch {
          // ignore
        }
        rejectPromise(new Error(message));
      };

      zipfile.readEntry();

      zipfile.on('entry', (entry) => {
        if (aborted) return;

        // Ignore directory entries and macOS resource forks
        if (entry.fileName.endsWith('/') || entry.fileName.startsWith('__MACOSX/')) {
          zipfile.readEntry();
          return;
        }

        // Reject symbolic links (Unix mode 0120000 in upper 16 bits of externalFileAttributes)
        const unixMode = (entry.externalFileAttributes >>> 16) & 0o170000;
        if (unixMode === 0o120000) {
          return fail(`Enlace simbólico bloqueado por seguridad: ${entry.fileName}`);
        }

        const norm = normalizeArchivePath(entry.fileName);
        if (!norm.valid) {
          return fail(norm.reason ?? `Ruta insegura: ${entry.fileName}`);
        }

        const lower = norm.normalized.toLowerCase();
        if (seenLower.has(lower)) {
          return fail(`Colisión de nombres de archivo (mayúsculas/minúsculas): ${norm.normalized}`);
        }
        seenLower.add(lower);

        if (files.length >= maxZipFiles) {
          return fail(`El ZIP supera el límite máximo de ${maxZipFiles} archivos.`);
        }

        if (/\.(zip|tar|gz|tgz|7z|rar)$/i.test(norm.normalized)) {
          warnings.push(`Archivo comprimido anidado detectado: ${norm.normalized}`);
        }

        zipfile.openReadStream(entry, (streamErr, readStream) => {
          if (streamErr || !readStream) {
            return fail(`No se pudo leer entrada ZIP ${norm.normalized}: ${streamErr?.message ?? ''}`);
          }

          const chunks: Buffer[] = [];
          let fileBytes = 0;
          readStream.on('data', (chunk: Buffer) => {
            fileBytes += chunk.length;
            totalBytes += chunk.length;
            if (fileBytes > maxSingleFileBytes) {
              readStream.destroy();
              return fail(
                `El archivo ${norm.normalized} supera el límite individual descomprimido de ${maxSingleFileBytes} bytes.`
              );
            }
            if (totalBytes > maxExtractedBytes) {
              readStream.destroy();
              return fail(
                `Protección ZIP bomb: el contenido descomprimido supera el límite de ${maxExtractedBytes} bytes.`
              );
            }
            chunks.push(chunk);
          });

          readStream.on('error', (e) => fail(`Error leyendo ${norm.normalized}: ${e.message}`));
          readStream.on('end', () => {
            if (aborted) return;
            files.push({
              relativePath: norm.normalized,
              content: Buffer.concat(chunks),
            });
            zipfile.readEntry();
          });
        });
      });

      zipfile.on('end', () => {
        if (aborted) return;
        // Strip single common root folder if all files share one (standard GitHub/ZIP packaging)
        const stripped = stripCommonTopFolder(files);
        resolvePromise({ files: stripped, totalBytes, warnings });
      });

      zipfile.on('error', (e) => fail(`Error procesando ZIP: ${e.message}`));
    });
  });
}

export function stripCommonTopFolder(files: ExtractedFile[]): ExtractedFile[] {
  if (files.length === 0) return files;
  const firstParts = files[0].relativePath.split('/');
  if (firstParts.length < 2) return files;
  const root = firstParts[0];
  const allUnderRoot = files.every((f) => f.relativePath.startsWith(root + '/'));
  if (!allUnderRoot) return files;
  return files.map((f) => ({
    relativePath: f.relativePath.slice(root.length + 1),
    content: f.content,
  }));
}

export async function createZipFromFiles(
  files: ExtractedFile[],
  options?: { deterministic?: boolean }
): Promise<Buffer> {
  return new Promise((resolvePromise, rejectPromise) => {
    const zipfile = new yazl.ZipFile();
    const ordered = [...files].sort((a, b) => a.relativePath.localeCompare(b.relativePath));
    const fixedDate = options?.deterministic ? new Date(Date.UTC(2026, 0, 1, 0, 0, 0)) : undefined;
    for (const file of ordered) {
      zipfile.addBuffer(file.content, file.relativePath, {
        compress: true,
        ...(fixedDate ? { mtime: fixedDate } : {}),
      });
    }
    zipfile.end();

    const chunks: Buffer[] = [];
    zipfile.outputStream.on('data', (chunk: Buffer) => chunks.push(chunk));
    zipfile.outputStream.on('error', (err) => rejectPromise(err));
    zipfile.outputStream.on('end', () => resolvePromise(Buffer.concat(chunks)));
  });
}

export function collectDirectoryFiles(
  rootDir: string,
  maxFiles = 500,
  maxTotalBytes = 30 * 1024 * 1024
): ExtractedFile[] {
  const results: ExtractedFile[] = [];
  let totalBytes = 0;
  const ignoreDirs = new Set(['node_modules', '.git', 'dist', '.angular', '__MACOSX']);

  const walk = (currentDir: string) => {
    const entries = readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (ignoreDirs.has(entry.name)) continue;
        walk(join(currentDir, entry.name));
      } else if (entry.isFile()) {
        if (results.length >= maxFiles) {
          throw new Error(`El directorio supera el límite de ${maxFiles} archivos.`);
        }
        const fullPath = join(currentDir, entry.name);
        const st = statSync(fullPath);
        totalBytes += st.size;
        if (totalBytes > maxTotalBytes) {
          throw new Error('El directorio supera el límite de tamaño permitido.');
        }
        const rel = relative(rootDir, fullPath).replace(/\\/g, '/');
        results.push({
          relativePath: rel,
          content: readFileSync(fullPath),
        });
      }
    }
  };

  walk(rootDir);
  return results;
}

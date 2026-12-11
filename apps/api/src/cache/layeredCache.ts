import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

interface CacheEnvelope<T> {
  expiresAt: number;
  value: T;
}

/**
 * Двухслойный кэш: быстрый in-memory LRU + персистентный файловый слой.
 * При ошибках диска молча деградирует до in-memory кэша.
 */
export class LayeredCache {
  private readonly memory = new Map<string, CacheEnvelope<unknown>>();
  private readonly maxMemoryEntries: number;
  private readonly diskDir: string | null;

  constructor(options: { maxMemoryEntries?: number; diskDir?: string | null } = {}) {
    this.maxMemoryEntries = options.maxMemoryEntries ?? 500;
    this.diskDir = options.diskDir ?? null;
  }

  private filePathFor(key: string): string | null {
    if (!this.diskDir) return null;
    const hash = crypto.createHash('sha256').update(key).digest('hex');
    return path.join(this.diskDir, `${hash}.json`);
  }

  async get<T>(key: string): Promise<T | null> {
    const now = Date.now();
    const memEntry = this.memory.get(key);
    if (memEntry) {
      if (memEntry.expiresAt > now) {
        // Обновляем порядок для LRU
        this.memory.delete(key);
        this.memory.set(key, memEntry);
        return memEntry.value as T;
      }
      this.memory.delete(key);
    }

    const filePath = this.filePathFor(key);
    if (!filePath) return null;

    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const parsed = JSON.parse(raw) as CacheEnvelope<T>;
      if (parsed.expiresAt > now) {
        this.setMemory(key, parsed);
        return parsed.value;
      }
      await fs.unlink(filePath).catch(() => undefined);
    } catch {
      // Файл не найден или повреждён — просто cache miss
    }

    return null;
  }

  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    const envelope: CacheEnvelope<T> = {
      expiresAt: Date.now() + ttlMs,
      value,
    };
    this.setMemory(key, envelope);

    const filePath = this.filePathFor(key);
    if (!filePath || !this.diskDir) return;

    try {
      await fs.mkdir(this.diskDir, { recursive: true });
      await fs.writeFile(filePath, JSON.stringify(envelope), 'utf8');
    } catch {
      // Не падаем при проблемах с записью кэша на диск
    }
  }

  private setMemory(key: string, envelope: CacheEnvelope<unknown>): void {
    if (this.memory.has(key)) {
      this.memory.delete(key);
    } else if (this.memory.size >= this.maxMemoryEntries) {
      const oldestKey = this.memory.keys().next().value;
      if (oldestKey !== undefined) {
        this.memory.delete(oldestKey);
      }
    }
    this.memory.set(key, envelope);
  }
}

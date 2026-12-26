import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { StorageDriver, StoredSessionRecord } from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'proofofbug', 'sessions')
  : path.resolve(__dirname, '..', 'data', 'sessions');

export class DatabaseStore {
  public readonly driver: StorageDriver;
  private readonly dataDir: string;
  private readonly supabaseUrl: string | null;
  private readonly supabaseServiceKey: string | null;
  private readonly ttlMs: number;
  private sweeperTimer: NodeJS.Timeout | null = null;
  private readonly cache = new Map<string, StoredSessionRecord>();

  constructor() {
    const sbUrl = process.env.SUPABASE_URL?.trim() || null;
    const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
    this.driver = sbUrl && sbKey ? 'supabase' : 'json';
    this.supabaseUrl = sbUrl ? sbUrl.replace(/\/+$/, '') : null;
    this.supabaseServiceKey = sbKey;
    this.dataDir = DEFAULT_DATA_DIR;

    const ttlMinutes = Number(process.env.SESSION_TTL_MINUTES ?? 30);
    this.ttlMs = (Number.isFinite(ttlMinutes) && ttlMinutes > 0 ? ttlMinutes : 30) * 60_000;
  }

  public async init(): Promise<void> {
    if (this.driver === 'json') {
      await fs.mkdir(this.dataDir, { recursive: true });
    }
    if (!process.env.VERCEL) {
      this.startSweeper();
    }
  }

  private getSessionPath(id: string): string {
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
    return path.join(this.dataDir, `${safeId}.json`);
  }

  private supabaseHeaders(extra?: Record<string, string>): Record<string, string> {
    const key = this.supabaseServiceKey!;
    const headers: Record<string, string> = {
      apikey: key,
      ...extra,
    };
    // Legacy service_role keys are JWTs (start with "eyJ"); new sb_secret_* keys use apikey header directly
    if (key.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${key}`;
    }
    return headers;
  }

  public async saveSession(record: StoredSessionRecord): Promise<void> {
    const id = record.state.id;
    record.state.storageDriver = this.driver;
    record.state.updatedAt = new Date().toISOString();
    this.cache.set(id, record);

    if (this.driver === 'supabase') {
      const url = `${this.supabaseUrl}/rest/v1/proof_sessions?on_conflict=id`;
      const res = await fetch(url, {
        method: 'POST',
        headers: this.supabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        }),
        body: JSON.stringify({
          id,
          data: record,
          updated_at: record.state.updatedAt,
          expires_at: new Date(Date.now() + this.ttlMs).toISOString(),
        }),
      });
      if (!res.ok) {
        throw new Error(`Supabase save failed (${res.status}): ${await res.text()}`);
      }
      return;
    }

    await fs.mkdir(this.dataDir, { recursive: true });
    const targetPath = this.getSessionPath(id);
    const tempPath = `${targetPath}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(record, null, 2), 'utf8');
    await fs.rename(tempPath, targetPath);
  }

  public async getSession(id: string): Promise<StoredSessionRecord | null> {
    const cached = this.cache.get(id);
    if (cached) {
      if (this.isExpired(cached)) {
        await this.deleteSession(id);
        return null;
      }
      return cached;
    }

    if (this.driver === 'supabase') {
      const url = `${this.supabaseUrl}/rest/v1/proof_sessions?id=eq.${encodeURIComponent(id)}&select=data`;
      const res = await fetch(url, {
        method: 'GET',
        headers: this.supabaseHeaders(),
      });
      if (!res.ok) return null;
      const rows = (await res.json()) as Array<{ data: StoredSessionRecord }>;
      const record = rows?.[0]?.data ?? null;
      if (!record) return null;
      if (this.isExpired(record)) {
        await this.deleteSession(id);
        return null;
      }
      this.cache.set(id, record);
      return record;
    }

    try {
      const raw = await fs.readFile(this.getSessionPath(id), 'utf8');
      const record = JSON.parse(raw) as StoredSessionRecord;
      if (this.isExpired(record)) {
        await this.deleteSession(id);
        return null;
      }
      this.cache.set(id, record);
      return record;
    } catch {
      return null;
    }
  }

  public async deleteSession(id: string): Promise<boolean> {
    this.cache.delete(id);

    if (this.driver === 'supabase') {
      const url = `${this.supabaseUrl}/rest/v1/proof_sessions?id=eq.${encodeURIComponent(id)}`;
      const res = await fetch(url, {
        method: 'DELETE',
        headers: this.supabaseHeaders(),
      });
      return res.ok;
    }

    try {
      await fs.unlink(this.getSessionPath(id));
      return true;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        return false;
      }
      throw err;
    }
  }

  private isExpired(record: StoredSessionRecord): boolean {
    const updated = Date.parse(record.state.updatedAt);
    if (!Number.isFinite(updated)) return false;
    return Date.now() - updated > this.ttlMs;
  }

  public async sweepExpired(): Promise<number> {
    let removed = 0;

    if (this.driver === 'supabase') {
      const cutoff = new Date().toISOString();
      const url = `${this.supabaseUrl}/rest/v1/proof_sessions?expires_at=lt.${encodeURIComponent(cutoff)}`;
      try {
        await fetch(url, {
          method: 'DELETE',
          headers: {
            apikey: this.supabaseServiceKey!,
            Authorization: `Bearer ${this.supabaseServiceKey!}`,
          },
        });
      } catch {
        // Non-fatal background sweep
      }
      for (const [id, rec] of this.cache.entries()) {
        if (this.isExpired(rec)) {
          this.cache.delete(id);
          removed += 1;
        }
      }
      return removed;
    }

    try {
      const entries = await fs.readdir(this.dataDir);
      for (const name of entries) {
        if (!name.endsWith('.json')) continue;
        const fullPath = path.join(this.dataDir, name);
        try {
          const stat = await fs.stat(fullPath);
          if (Date.now() - stat.mtimeMs > this.ttlMs) {
            await fs.unlink(fullPath);
            const id = name.replace(/\.json$/, '');
            this.cache.delete(id);
            removed += 1;
          }
        } catch {
          // Ignore races with explicit deletes
        }
      }
    } catch {
      // Directory may not exist yet
    }

    return removed;
  }

  private startSweeper(): void {
    if (this.sweeperTimer) return;
    // Sweep every 5 minutes without blocking process exit
    this.sweeperTimer = setInterval(() => {
      void this.sweepExpired();
    }, 5 * 60_000);
    this.sweeperTimer.unref();
  }

  public stop(): void {
    if (this.sweeperTimer) {
      clearInterval(this.sweeperTimer);
      this.sweeperTimer = null;
    }
  }
}

export const dbStore = new DatabaseStore();

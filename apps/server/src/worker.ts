/**
 * The background worker: takes one job at a time from the database queue and runs it. Several
 * workers can run side by side; the queue hands each job to one of them (app.claim_job).
 */
import { sql, type Db } from '@almodeer/db';
import type { AiSetup } from '@almodeer/ai';
import type { FileStore } from './files';
import { log } from './logger';
import { MAX_ATTEMPTS, backoff, failRun, markParseFailed, runParse, runReading, type ClaimedJob, type JobOutcome } from './pipeline';
import { failPlanRun, runPlanJob } from './plans/jobs';
import { failDailyJob, runDailyJob } from './commitments/jobs';

/** Longer than the longest step (a full extraction can take several minutes), so a live job keeps its lease. */
const LEASE_SECONDS = 20 * 60;
const IDLE_MS = 2000;

export class Worker {
  private running = false;
  private current: Promise<unknown> = Promise.resolve();
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly db: Db,
    private readonly files: FileStore,
    private readonly ai: () => AiSetup,
    /** The pinned date in development and tests (ALMODEER_TODAY), which plans read milestones against. */
    private readonly today?: string,
  ) {}

  private run(job: ClaimedJob): Promise<JobOutcome> {
    switch (job.kind) {
      case 'parse_document':
        return runParse(this.db, this.files, job);
      case 'read_documents':
        return runReading(this.db, this.ai(), job);
      case 'draft_progress':
      case 'brief_topic':
        return runDailyJob(this.db, this.ai(), job, this.today);
      default:
        return runPlanJob(this.db, this.ai(), job, this.today);
    }
  }

  /** After the last attempt, what the job was working on is marked as stopped, so the PM sees it. */
  private async giveUp(job: ClaimedJob): Promise<void> {
    if (job.kind === 'parse_document') await markParseFailed(this.db, job);
    else if (job.kind === 'read_documents') await failRun(this.db, job, 'internal');
    else if (job.kind === 'draft_progress' || job.kind === 'brief_topic') await failDailyJob(this.db, job, 'internal');
    else await failPlanRun(this.db, job, 'internal');
  }

  /** Runs the next job, if there is one. Returns whether a job ran. */
  async runOnce(): Promise<boolean> {
    const job = (await this.db.execute<ClaimedJob>(sql`select * from app.claim_job(${LEASE_SECONDS})`)).rows[0];
    if (!job) return false;
    let outcome: JobOutcome;
    try {
      outcome = await this.run(job);
    } catch (error) {
      log('error', 'job.error', { kind: job.kind, job: job.id, error: error instanceof Error ? error.name : 'unknown' });
      outcome = job.attempts < MAX_ATTEMPTS ? { outcome: 'retry', error: 'internal', delaySeconds: backoff(job.attempts) } : { outcome: 'failed', error: 'internal' };
    }
    if (outcome.outcome === 'failed' && outcome.error === 'internal') await this.giveUp(job);
    const error = outcome.outcome === 'done' ? null : outcome.error;
    const delay = outcome.outcome === 'retry' ? outcome.delaySeconds : null;
    await this.db.execute(sql`select app.finish_job(${job.id}, ${outcome.outcome}, ${error}, ${delay})`);
    log('info', 'job.finish', { kind: job.kind, job: job.id, outcome: outcome.outcome, error, attempts: job.attempts });
    return true;
  }

  /** Runs everything queued now. For tests and scripts. */
  async drain(): Promise<void> {
    while (await this.runOnce());
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    const tick = () => {
      if (!this.running) return;
      this.current = this.runOnce().then(
        (ran) => {
          if (this.running) this.timer = setTimeout(tick, ran ? 0 : IDLE_MS);
        },
        () => {
          if (this.running) this.timer = setTimeout(tick, IDLE_MS);
        },
      );
    };
    tick();
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    await this.current;
  }
}

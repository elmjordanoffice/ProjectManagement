/**
 * The background worker: takes one job at a time from the database queue and runs it. Several
 * workers can run side by side; the queue hands each job to one of them (app.claim_job).
 */
import { sql, type Db } from '@almodeer/db';
import type { AiSetup } from '@almodeer/ai';
import { withinTheDay } from './deputyDay';
import type { FileStore } from './files';
import { fault, log } from './logger';
import { MAX_ATTEMPTS, backoff, failRun, markParseFailed, runParse, runReading, type ClaimedJob, type JobOutcome } from './pipeline';
import { failPlanRun, runPlanJob } from './plans/jobs';
import { failDailyJob, runDailyJob } from './commitments/jobs';
import { failRegistersJob, runRegistersJob } from './registers/drafting';
import { failDecisionJob, runDecisionJob } from './decisions/jobs';
import { failCustomReportJob, runCustomReportJob } from './customReports/jobs';
import { failDraftReport, runDraftReport, runPrepareReport } from './reports/jobs';
import { SWEEP_MS, sweepReports } from './reports/sweep';
import { failApproachJob, queueSuggestion, runApproachJob } from './approach/suggest';
import { expireQuestions, failAskJob, runAskJob } from './ask/jobs';
import { failRehearsalJob, runRehearsalJob } from './rehearsal/jobs';
import { failHabitJob, runHabitJob } from './foresight/habitJobs';
import { failArchiveExport, runArchiveExport, runArchiveText, runThumbnail } from './archive/jobs';
import { expirePackages, failHandoverLetter, failPackExport, runHandoverLetter, runPackExport } from './closure/jobs';
import { deleteDueProjects, expireExports } from './archive/retention';
import { runMessageThumbnail, sweepConversation } from './conversation/sweep';
import { failConversationJob, runConversationJob } from './conversationRecords/jobs';
import type { ExportFetch } from './archive/export';
import type { PdfRenderer } from './exports/render';
import type { PreviewDrawer } from './archive/preview';

/**
 * How long a job stays with a worker that has stopped renewing its lease. A running job renews its
 * lease every quarter of it, so a long reading keeps its worker, and a job whose worker stopped is
 * claimed again once the lease runs out.
 */
const LEASE_SECONDS = 20 * 60;
const IDLE_MS = 2000;
/**
 * How often a job is taken up at most. One that fails by itself ends after MAX_ATTEMPTS. Two more are for a worker that was told to
 * stop and handed its job back; past them, the job's process has ended under it time after time, and it is given up unrun.
 */
export const MAX_CLAIMS = MAX_ATTEMPTS + 2;
/** The error a job of an unknown kind finishes with. */
export const UNKNOWN_KIND = 'job.unknown_kind';

export interface ArchiveTools {
  pdf: PdfRenderer;
  preview: PreviewDrawer;
  fetch: ExportFetch;
  secret: string;
  /** The largest export ZIP built; a larger one is refused (archive/export.ts). */
  maxExportBytes?: number;
}

export class Worker {
  private running = false;
  private current: Promise<unknown> = Promise.resolve();
  /** The job under way. */
  private job: ClaimedJob | null = null;
  /** Set while it waits for something to do. */
  private timer: NodeJS.Timeout | null = null;
  private sweepTimer: NodeJS.Timeout | null = null;
  private sweeping: Promise<unknown> = Promise.resolve();
  /** What the archive's jobs draw and export with (docs/knowledge-and-archive.md sections 7 and 12), set once the app is built. */
  private archive: ArchiveTools | null = null;

  constructor(
    private readonly db: Db,
    private readonly files: FileStore,
    private readonly ai: () => AiSetup,
    /**
     * The pinned date in development and tests (ALMODEER_TODAY), which plans read milestones against:
     * a date, or where to read it each time, so the worker follows the date the server follows.
     */
    private readonly pinned?: string | (() => string | undefined),
    /** Tests shorten the lease to see it renewed. */
    private readonly leaseSeconds = LEASE_SECONDS,
    /** What Deputy may use for one organisation in a day, in millions of tokens (deputyDay.ts). */
    private readonly deputyDay = Infinity,
  ) {}

  /**
   * The drawer of uploaded files' previews (a browser of its own per file), the browser that prints the
   * export's index, and the server's own export routes, which the archive export fetches in process.
   */
  useArchive(archive: ArchiveTools): void {
    this.archive = archive;
  }

  /**
   * Deletes the archived projects whose deletion is due (docs/knowledge-and-archive.md section 10.6), and
   * removes from storage every file no other row uses. The sweep does this every 15 minutes.
   */
  async sweepDeletions(): Promise<number> {
    return deleteDueProjects(this.db, this.files, this.today);
  }

  /** Marks the archive exports past their seven days expired and removes their files (section 12). The sweep does this every 15 minutes. */
  async sweepExports(): Promise<number> {
    return expireExports(this.db, this.files);
  }

  /** Marks closure packs' packages past their seven days expired and removes their files (docs/closure-and-portfolio.md section 4.5), with the sweep above. */
  async sweepPackages(): Promise<number> {
    return expirePackages(this.db, this.files);
  }

  /** Removes from storage the files of the conversation's removed messages, and those never sent (docs/conversation.md section 8.1), with the sweep above. */
  async sweepConversation(): Promise<number> {
    return sweepConversation(this.db, this.files, this.today);
  }

  private get today(): string | undefined {
    return typeof this.pinned === 'function' ? this.pinned() : this.pinned;
  }

  /**
   * Sweeps the report rules and queues each report due now in its project's own today (decision
   * E27). The worker does this when it starts and then every 15 minutes; tests call it at each
   * pinned date.
   */
  async sweepReports(): Promise<number> {
    return sweepReports(this.db, this.today);
  }

  /** Extends the lease on a job this worker holds. Returns whether it still holds the job: false once another worker has claimed it. */
  private async renew(job: ClaimedJob): Promise<boolean> {
    const rows = (await this.db.execute<{ held: boolean }>(sql`select app.renew_job(${job.id}, ${job.attempts}, ${this.leaseSeconds}) as held`)).rows;
    return rows[0]?.held === true;
  }

  /**
   * Each kind goes to its own runner. A kind this version does not know (queued by a newer server,
   * or written by hand) is refused, never handed to a runner that would read its subject as
   * something else.
   */
  private async run(job: ClaimedJob): Promise<JobOutcome> {
    // A job queued for a project before it was archived does nothing once it is (section 10.2), apart from the export.
    const archived = (await this.db.execute<{ yes: boolean }>(sql`select app.job_on_archived_project(${job.kind}, ${job.subject_id}) as yes`)).rows[0]?.yes;
    if (archived) {
      log('info', 'job.archived_project', { kind: job.kind, job: job.id });
      return { outcome: 'done' };
    }
    const ai = withinTheDay(this.db, this.ai(), job.org_id, this.deputyDay);
    switch (job.kind) {
      case 'parse_document':
        return runParse(this.db, this.files, job, ai);
      case 'read_documents': {
        // Once the contract is read, Deputy suggests how the work will run, while it is not chosen.
        const outcome = await runReading(this.db, ai, job, () => this.renew(job));
        if (outcome.outcome === 'done') await queueSuggestion(this.db, ai, job);
        return outcome;
      }
      case 'draft_plan':
      case 'challenge_plan':
      case 'draft_kickoff':
        return runPlanJob(this.db, ai, job, this.today);
      case 'draft_progress':
      case 'brief_topic':
        return runDailyJob(this.db, ai, job, this.today);
      case 'draft_registers':
        return runRegistersJob(this.db, ai, job, this.today);
      case 'check_request':
      case 'decision_options':
        return runDecisionJob(this.db, ai, job, this.today);
      case 'custom_report_query':
        return runCustomReportJob(this.db, ai, job, this.today);
      case 'prepare_report':
        return runPrepareReport(this.db, ai, job, this.today);
      case 'draft_report':
        return runDraftReport(this.db, ai, job);
      case 'suggest_approach':
        return runApproachJob(this.db, ai, job);
      case 'answer_question':
        return runAskJob(this.db, ai, job);
      case 'rehearse_failures':
        return runRehearsalJob(this.db, ai, job);
      case 'suggest_habit':
        return runHabitJob(this.db, ai, job);
      case 'propose_from_conversation':
        return runConversationJob(this.db, ai, job, this.today);
      case 'read_archive_text':
        return runArchiveText(this.db, this.files, job);
      case 'make_thumbnail':
        if (!this.archive) return { outcome: 'retry', error: 'archive.not_ready', delaySeconds: 30 };
        return runThumbnail(this.db, this.files, this.archive.preview, job);
      case 'message_thumbnail':
        if (!this.archive) return { outcome: 'retry', error: 'archive.not_ready', delaySeconds: 30 };
        return runMessageThumbnail(this.db, this.files, this.archive.preview, job);
      case 'export_archive':
        if (!this.archive) return { outcome: 'retry', error: 'archive.not_ready', delaySeconds: 30 };
        return runArchiveExport(this.db, this.files, this.archive, job, this.today);
      case 'draft_handover_letter':
        return runHandoverLetter(this.db, ai, job);
      case 'export_closure_pack':
        if (!this.archive) return { outcome: 'retry', error: 'archive.not_ready', delaySeconds: 30 };
        return runPackExport(this.db, this.files, this.archive, job);
      default:
        log('warn', 'job.unknown_kind', { kind: job.kind, job: job.id });
        return { outcome: 'failed', error: UNKNOWN_KIND };
    }
  }

  /** After the last attempt, what the job was working on is marked as stopped, so the PM sees it. */
  private async giveUp(job: ClaimedJob): Promise<void> {
    switch (job.kind) {
      case 'parse_document':
        return markParseFailed(this.db, job);
      case 'read_documents':
        return failRun(this.db, job, 'internal');
      case 'draft_plan':
      case 'challenge_plan':
      case 'draft_kickoff':
        return failPlanRun(this.db, job, 'internal');
      case 'draft_progress':
      case 'brief_topic':
        return failDailyJob(this.db, job, 'internal');
      case 'draft_registers':
        return failRegistersJob(this.db, job, 'internal');
      case 'check_request':
      case 'decision_options':
        return failDecisionJob(this.db, job, 'internal');
      case 'custom_report_query':
        return failCustomReportJob(this.db, job, 'internal');
      case 'draft_report':
        return failDraftReport(this.db, job, 'internal');
      case 'suggest_approach':
        return failApproachJob(this.db, job, 'internal');
      case 'answer_question':
        return failAskJob(this.db, job, 'internal');
      case 'rehearse_failures':
        return failRehearsalJob(this.db, job, 'internal');
      case 'suggest_habit':
        return failHabitJob(this.db, job, 'internal');
      case 'propose_from_conversation':
        return failConversationJob(this.db, job, 'internal');
      case 'draft_handover_letter':
        return failHandoverLetter(this.db, job, 'internal');
      case 'export_archive':
        return failArchiveExport(this.db, job, 'internal');
      case 'export_closure_pack':
        return failPackExport(this.db, job, 'internal');
    }
  }

  /** Runs the next job, if there is one. Returns whether a job ran. */
  async runOnce(): Promise<boolean> {
    const job = (await this.db.execute<ClaimedJob>(sql`select * from app.claim_job(${this.leaseSeconds})`)).rows[0];
    if (!job) return false;
    this.job = job;
    const heartbeat = setInterval(() => {
      this.renew(job).catch(() => log('warn', 'job.renew_failed', { kind: job.kind, job: job.id }));
    }, (this.leaseSeconds * 1000) / 4);
    let outcome: JobOutcome;
    try {
      outcome = job.attempts > MAX_CLAIMS ? { outcome: 'failed', error: 'internal' } : await this.run(job);
    } catch (error) {
      log('error', 'job.error', { kind: job.kind, job: job.id, ...fault(error) });
      outcome = job.attempts < MAX_ATTEMPTS ? { outcome: 'retry', error: 'internal', delaySeconds: backoff(job.attempts) } : { outcome: 'failed', error: 'internal' };
    } finally {
      clearInterval(heartbeat);
      this.job = null;
    }
    // A worker whose lease ran out, and whose job another worker took, leaves the job to that worker.
    if (outcome.outcome === 'lost' || !(await this.renew(job))) {
      log('warn', 'job.lost', { kind: job.kind, job: job.id, attempts: job.attempts });
      return true;
    }
    if (outcome.outcome === 'failed' && outcome.error === 'internal') {
      await this.giveUp(job).catch((error: unknown) => {
        // Taken up again once the lease is over, to be marked then; but not for ever.
        if (job.attempts <= MAX_CLAIMS) throw error;
        log('error', 'job.give_up_failed', { kind: job.kind, job: job.id, ...fault(error) });
      });
    }
    const error = outcome.outcome === 'done' ? null : outcome.error;
    const delay = outcome.outcome === 'retry' ? outcome.delaySeconds : null;
    await this.db.execute(sql`select app.finish_job(${job.id}, ${job.attempts}, ${outcome.outcome}, ${error}, ${delay})`);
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
    const sweep = () => {
      this.sweeping = Promise.all([
        this.sweepReports().catch((error: unknown) => log('warn', 'reports.sweep_failed', { error: error instanceof Error ? error.name : 'unknown' })),
        // Ask's questions are kept seven days (docs/knowledge-and-archive.md section 18.6).
        expireQuestions(this.db).catch((error: unknown) => log('warn', 'ask.expire_failed', { error: error instanceof Error ? error.name : 'unknown' })),
        this.sweepDeletions().catch((error: unknown) => log('warn', 'archive.deletion_sweep_failed', { error: error instanceof Error ? error.name : 'unknown' })),
        this.sweepExports().catch((error: unknown) => log('warn', 'archive.export_sweep_failed', { error: error instanceof Error ? error.name : 'unknown' })),
        this.sweepPackages().catch((error: unknown) => log('warn', 'closure.package_sweep_failed', { error: error instanceof Error ? error.name : 'unknown' })),
        this.sweepConversation().catch((error: unknown) => log('warn', 'conversation.sweep_failed', { error: error instanceof Error ? error.name : 'unknown' })),
      ]);
    };
    sweep();
    this.sweepTimer = setInterval(sweep, SWEEP_MS);
    this.tick();
  }

  private readonly tick = (): void => {
    this.timer = null;
    if (!this.running) return;
    const again = (ms: number) => {
      if (this.running) this.timer = setTimeout(this.tick, ms);
    };
    this.current = this.runOnce().then(
      (ran) => again(ran || this.nudged() ? 0 : IDLE_MS),
      () => again(IDLE_MS),
    );
  };

  /** Something may have been queued just now: a worker that waits looks at once, and one that is looking looks once more. */
  nudge(): void {
    if (!this.running) return;
    if (!this.timer) {
      this.asked = true;
      return;
    }
    clearTimeout(this.timer);
    this.tick();
  }

  private asked = false;
  private nudged(): boolean {
    const was = this.asked;
    this.asked = false;
    return was;
  }

  /**
   * Takes no more jobs and waits for the one under way. One still running after `limitMs`, as a long reading
   * is, goes back in the queue for another worker at once, which would otherwise wait for its lease to run
   * out. The process must end right after, because the job is not interrupted here.
   */
  async stop(limitMs?: number): Promise<void> {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    if (this.sweepTimer) clearInterval(this.sweepTimer);
    const finished = Promise.all([this.current, this.sweeping]).then(() => true);
    if (limitMs === undefined) return void (await finished);
    if (await Promise.race([finished, new Promise<false>((resolve) => setTimeout(() => resolve(false), limitMs))])) return;
    const job = this.job;
    if (!job) return;
    await this.db.execute(sql`select app.finish_job(${job.id}, ${job.attempts}, 'retry', 'stopped', 0)`).catch(() => undefined);
    log('info', 'job.handed_back', { kind: job.kind, job: job.id });
  }
}

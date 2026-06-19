import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../database/database.module';
import type { RequestUser } from '../common/request-user';
import type { CreateReleaseDto, UpdateReleaseDto, DeployReleaseDto } from './releases.dto';
import { ScoreService } from '../score/score.service';

function uid() {
  return `rel_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

@Injectable()
export class ReleasesService {
  constructor(
    @Inject(DB_POOL) private readonly db: Pool,
    private readonly score: ScoreService,
  ) {}

  async list() {
    const { rows } = await this.db.query('SELECT * FROM releases ORDER BY created_at DESC');
    return Promise.all(rows.map((r) => this.withWorkItems(r)));
  }

  async findOne(id: string) {
    const { rows } = await this.db.query('SELECT * FROM releases WHERE id = $1', [id]);
    if (!rows[0]) throw new NotFoundException('Release not found');
    return this.withWorkItems(rows[0]);
  }

  async create(dto: CreateReleaseDto, user: RequestUser) {
    const id = uid();
    const { rows } = await this.db.query(
      `INSERT INTO releases (id, version, release_date, summary, created_by)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [id, dto.version, dto.releaseDate, dto.summary ?? '', user.id],
    );

    if (dto.workItemIds?.length) {
      await this.linkWorkItems(id, dto.workItemIds);
    }

    return this.withWorkItems(rows[0]);
  }

  async update(id: string, dto: UpdateReleaseDto) {
    const release = await this.findOne(id);
    if (release.deploymentStatus === 'deployed') {
      throw new BadRequestException('Cannot edit a deployed release');
    }

    const fields: string[] = [];
    const values: unknown[] = [];
    let i = 1;

    if (dto.summary !== undefined) { fields.push(`summary = $${i++}`); values.push(dto.summary); }
    if (dto.releaseDate !== undefined) { fields.push(`release_date = $${i++}`); values.push(dto.releaseDate); }

    if (fields.length) {
      fields.push(`updated_at = NOW()`);
      values.push(id);
      await this.db.query(`UPDATE releases SET ${fields.join(', ')} WHERE id = $${i}`, values);
    }

    if (dto.workItemIds !== undefined) {
      await this.db.query('DELETE FROM release_work_items WHERE release_id = $1', [id]);
      if (dto.workItemIds.length) await this.linkWorkItems(id, dto.workItemIds);
    }

    return this.findOne(id);
  }

  async deploy(id: string, dto: DeployReleaseDto, user: RequestUser) {
    const release = await this.findOne(id);

    if (release.deploymentStatus === 'deployed' && dto.deploymentStatus === 'deployed') {
      throw new BadRequestException('Release is already deployed');
    }

    await this.db.query(
      'UPDATE releases SET deployment_status = $1, updated_at = NOW() WHERE id = $2',
      [dto.deploymentStatus, id],
    );

    if (dto.deploymentStatus === 'deployed') {
      const workItems = release.workItems as Array<{ id: string }>;
      for (const wi of workItems) {
        await this.db.query(
          'UPDATE work_items SET status = $1, updated_at = NOW() WHERE id = $2',
          ['released', wi.id],
        );
      }
      await this.score.awardOnce(user, 'deploy_release', id, 3);
    }

    return this.findOne(id);
  }

  async readinessCheck(id: string) {
    const release = await this.findOne(id);
    const workItems = release.workItems as Array<{ id: string; title: string; status: string }>;
    const blockers: Array<{ workItemId: string; title: string; reason: string }> = [];

    for (const wi of workItems) {
      if (wi.status !== 'ready_for_release') {
        blockers.push({ workItemId: wi.id, title: wi.title, reason: `Status is '${wi.status}', must be 'ready_for_release'` });
        continue;
      }
      const { rows } = await this.db.query(
        'SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE status = $1) AS passed FROM qa_checks WHERE work_item_id = $2',
        ['passed', wi.id],
      );
      const total = parseInt(rows[0].total, 10);
      const passed = parseInt(rows[0].passed, 10);
      if (total === 0) blockers.push({ workItemId: wi.id, title: wi.title, reason: 'No QA checks' });
      else if (passed < total) blockers.push({ workItemId: wi.id, title: wi.title, reason: `${total - passed} QA check(s) not passed` });
    }

    return { releaseId: id, version: release.version, ready: blockers.length === 0, blockers };
  }

  private async linkWorkItems(releaseId: string, workItemIds: string[]) {
    for (const wiId of workItemIds) {
      const { rows } = await this.db.query('SELECT status FROM work_items WHERE id = $1', [wiId]);
      if (!rows[0]) throw new NotFoundException(`Work item ${wiId} not found`);
      if (rows[0].status !== 'ready_for_release') {
        throw new BadRequestException(`Work item ${wiId} is not ready for release (status: ${rows[0].status})`);
      }
      await this.db.query(
        'INSERT INTO release_work_items (release_id, work_item_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [releaseId, wiId],
      );
    }
  }

  private async withWorkItems(row: Record<string, unknown>) {
    const { rows } = await this.db.query(
      `SELECT wi.* FROM work_items wi
       JOIN release_work_items rwi ON wi.id = rwi.work_item_id
       WHERE rwi.release_id = $1`,
      [row['id']],
    );
    return {
      id: row['id'],
      version: row['version'],
      releaseDate: row['release_date'],
      summary: row['summary'],
      deploymentStatus: row['deployment_status'],
      createdBy: row['created_by'],
      createdAt: row['created_at'],
      updatedAt: row['updated_at'],
      workItems: rows.map((wi) => ({
        id: wi['id'],
        title: wi['title'],
        type: wi['type'],
        status: wi['status'],
        priority: wi['priority'],
        assignee: wi['assignee'],
      })),
    };
  }
}

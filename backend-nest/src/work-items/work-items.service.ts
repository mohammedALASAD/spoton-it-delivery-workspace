import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../database/database.module';
import type { RequestUser } from '../common/request-user';
import type { CreateWorkItemDto, UpdateWorkItemDto } from './work-items.dto';
import { ScoreService } from '../score/score.service';

const VALID_TRANSITIONS: Record<string, string[]> = {
  backlog: ['planned'],
  planned: ['backlog', 'in_progress'],
  in_progress: ['planned', 'qa'],
  qa: ['in_progress', 'ready_for_release'],
  ready_for_release: ['qa'],
  released: [],
};

function uid() {
  return `wi_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

@Injectable()
export class WorkItemsService {
  constructor(
    @Inject(DB_POOL) private readonly db: Pool,
    private readonly score: ScoreService,
  ) {}

  async list(filters: { status?: string; priority?: string; assignee?: string; search?: string; mine?: string; userId?: string }) {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let i = 1;

    if (filters.status) { conditions.push(`status = $${i++}`); values.push(filters.status); }
    if (filters.priority) { conditions.push(`priority = $${i++}`); values.push(filters.priority); }
    if (filters.assignee) { conditions.push(`assignee ILIKE $${i++}`); values.push(`%${filters.assignee}%`); }
    if (filters.search) { conditions.push(`(title ILIKE $${i++} OR description ILIKE $${i++})`); values.push(`%${filters.search}%`, `%${filters.search}%`); i++; }
    if (filters.mine === 'true' && filters.userId) { conditions.push(`created_by = $${i++}`); values.push(filters.userId); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await this.db.query(`SELECT * FROM work_items ${where} ORDER BY created_at DESC`, values);
    return rows.map(this.toJson);
  }

  async findOne(id: string) {
    const { rows } = await this.db.query('SELECT * FROM work_items WHERE id = $1', [id]);
    if (!rows[0]) throw new NotFoundException('Work item not found');
    return this.toJson(rows[0]);
  }

  async create(dto: CreateWorkItemDto, user: RequestUser) {
    const id = uid();
    const { rows } = await this.db.query(
      `INSERT INTO work_items (id, title, description, type, priority, assignee, due_date, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [id, dto.title, dto.description ?? '', dto.type ?? 'feature', dto.priority ?? 'medium', dto.assignee ?? null, dto.dueDate ?? null, user.id],
    );

    await this.score.awardOnce(user, 'create_work_item', id, 1);

    return this.toJson(rows[0]);
  }

  async update(id: string, dto: UpdateWorkItemDto) {
    await this.findOne(id);
    const fields: string[] = [];
    const values: unknown[] = [];
    let i = 1;

    if (dto.title !== undefined) { fields.push(`title = $${i++}`); values.push(dto.title); }
    if (dto.description !== undefined) { fields.push(`description = $${i++}`); values.push(dto.description); }
    if (dto.type !== undefined) { fields.push(`type = $${i++}`); values.push(dto.type); }
    if (dto.priority !== undefined) { fields.push(`priority = $${i++}`); values.push(dto.priority); }
    if (dto.assignee !== undefined) { fields.push(`assignee = $${i++}`); values.push(dto.assignee); }
    if (dto.dueDate !== undefined) { fields.push(`due_date = $${i++}`); values.push(dto.dueDate); }

    if (!fields.length) return this.findOne(id);

    fields.push(`updated_at = NOW()`);
    values.push(id);
    const { rows } = await this.db.query(
      `UPDATE work_items SET ${fields.join(', ')} WHERE id = $${i} RETURNING *`,
      values,
    );
    return this.toJson(rows[0]);
  }

  async transition(id: string, toStatus: string, user: RequestUser) {
    const item = await this.findOne(id);
    const allowed = VALID_TRANSITIONS[item.status as string] ?? [];

    if (!allowed.includes(toStatus)) {
      throw new BadRequestException(`Cannot transition from '${item.status}' to '${toStatus}'`);
    }

    if (toStatus === 'ready_for_release') {
      await this.assertQaPassed(id);
    }

    const { rows } = await this.db.query(
      `UPDATE work_items SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [toStatus, id],
    );

    await this.db.query(
      `INSERT INTO work_item_history (id, work_item_id, from_status, to_status, changed_by)
      VALUES ($1,$2,$3,$4,$5)`,
      [`hist_${Date.now()}_${Math.random().toString(36).slice(2)}`, id, item.status, toStatus, user.id],
    );

    if (toStatus === 'qa') await this.score.awardOnce(user, 'move_to_qa', id, 1);
    if (toStatus === 'ready_for_release') await this.score.awardOnce(user, 'move_to_ready', id, 2);

    return this.toJson(rows[0]);
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.db.query('DELETE FROM work_items WHERE id = $1', [id]);
    return { deleted: true };
  }

  async history(id: string) {
    await this.findOne(id);
    const { rows } = await this.db.query(
      'SELECT * FROM work_item_history WHERE work_item_id = $1 ORDER BY changed_at ASC',
      [id],
    );
    return rows;
  }

  private async assertQaPassed(workItemId: string) {
    const { rows } = await this.db.query(
      'SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE status = $1) AS passed FROM qa_checks WHERE work_item_id = $2',
      ['passed', workItemId],
    );
    const total = parseInt(rows[0].total, 10);
    const passed = parseInt(rows[0].passed, 10);
    if (total === 0) throw new BadRequestException('Work item has no QA checks. Add and pass all QA checks first.');
    if (passed < total) throw new BadRequestException(`${total - passed} QA check(s) are not passed yet.`);
  }

  private toJson(row: Record<string, unknown>) {
    return {
      id: row['id'],
      title: row['title'],
      description: row['description'],
      type: row['type'],
      status: row['status'],
      priority: row['priority'],
      assignee: row['assignee'],
      dueDate: row['due_date'],
      createdBy: row['created_by'],
      createdAt: row['created_at'],
      updatedAt: row['updated_at'],
    };
  }
}

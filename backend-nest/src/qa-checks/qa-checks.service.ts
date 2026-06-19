import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../database/database.module';
import type { RequestUser } from '../common/request-user';
import type { CreateQaCheckDto, UpdateQaCheckDto } from './qa-checks.dto';
import { ScoreService } from '../score/score.service';

function uid() {
  return `qa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

@Injectable()
export class QaChecksService {
  constructor(
    @Inject(DB_POOL) private readonly db: Pool,
    private readonly score: ScoreService,
  ) {}

  async listForWorkItem(workItemId: string) {
    const { rows } = await this.db.query(
      'SELECT * FROM qa_checks WHERE work_item_id = $1 ORDER BY created_at ASC',
      [workItemId],
    );
    return rows.map(this.toJson);
  }

  async create(workItemId: string, dto: CreateQaCheckDto) {
    const id = uid();
    const { rows } = await this.db.query(
      `INSERT INTO qa_checks (id, work_item_id, test_title, expected_result, actual_result, tester, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [id, workItemId, dto.testTitle, dto.expectedResult, dto.actualResult ?? null, dto.tester ?? null, dto.notes ?? null],
    );
    return this.toJson(rows[0]);
  }

  async update(id: string, dto: UpdateQaCheckDto, user: RequestUser) {
    const { rows: existing } = await this.db.query('SELECT * FROM qa_checks WHERE id = $1', [id]);
    if (!existing[0]) throw new NotFoundException('QA check not found');

    const fields: string[] = [];
    const values: unknown[] = [];
    let i = 1;

    if (dto.testTitle !== undefined) { fields.push(`test_title = $${i++}`); values.push(dto.testTitle); }
    if (dto.expectedResult !== undefined) { fields.push(`expected_result = $${i++}`); values.push(dto.expectedResult); }
    if (dto.actualResult !== undefined) { fields.push(`actual_result = $${i++}`); values.push(dto.actualResult); }
    if (dto.status !== undefined) { fields.push(`status = $${i++}`); values.push(dto.status); }
    if (dto.tester !== undefined) { fields.push(`tester = $${i++}`); values.push(dto.tester); }
    if (dto.notes !== undefined) { fields.push(`notes = $${i++}`); values.push(dto.notes); }

    if (!fields.length) return this.toJson(existing[0]);

    fields.push(`updated_at = NOW()`);
    values.push(id);
    const { rows } = await this.db.query(
      `UPDATE qa_checks SET ${fields.join(', ')} WHERE id = $${i} RETURNING *`,
      values,
    );

    if (dto.status === 'passed') {
      await this.score.awardOnce(user, 'complete_qa_check', id, 1);
    }

    return this.toJson(rows[0]);
  }

  async remove(id: string) {
    const { rows } = await this.db.query('SELECT id FROM qa_checks WHERE id = $1', [id]);
    if (!rows[0]) throw new NotFoundException('QA check not found');
    await this.db.query('DELETE FROM qa_checks WHERE id = $1', [id]);
    return { deleted: true };
  }

  private toJson(row: Record<string, unknown>) {
    return {
      id: row['id'],
      workItemId: row['work_item_id'],
      testTitle: row['test_title'],
      expectedResult: row['expected_result'],
      actualResult: row['actual_result'],
      status: row['status'],
      tester: row['tester'],
      notes: row['notes'],
      createdAt: row['created_at'],
      updatedAt: row['updated_at'],
    };
  }
}

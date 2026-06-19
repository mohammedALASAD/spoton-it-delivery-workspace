import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../database/database.module';

@Injectable()
export class ItWorkspaceService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}

  async summary() {
    const [wi, qa, rel] = await Promise.all([
      this.db.query('SELECT COUNT(*) FROM work_items'),
      this.db.query('SELECT COUNT(*) FROM qa_checks'),
      this.db.query('SELECT COUNT(*) FROM releases'),
    ]);
    return {
      counts: {
        workItems: parseInt(wi.rows[0].count, 10),
        qaChecks: parseInt(qa.rows[0].count, 10),
        releases: parseInt(rel.rows[0].count, 10),
      },
    };
  }

  async listWorkItems() {
    const { rows } = await this.db.query('SELECT * FROM work_items ORDER BY created_at DESC LIMIT 10');
    return rows;
  }
}

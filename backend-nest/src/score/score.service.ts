import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../database/database.module';
import type { RequestUser } from '../common/request-user';

@Injectable()
export class ScoreService {
  constructor(@Inject(DB_POOL) private readonly db: Pool) {}

  async summaryFor(user: RequestUser) {
    const { rows } = await this.db.query(
      'SELECT * FROM score_events WHERE user_id = $1 ORDER BY created_at DESC',
      [user.id],
    );
    const total = rows.reduce((sum: number, e: Record<string, unknown>) => sum + Number(e['points']), 0);
    return {
      total,
      events: rows.map((e: Record<string, unknown>) => ({
        id: e['id'],
        action: e['action'],
        entityId: e['entity_id'],
        points: e['points'],
        createdAt: e['created_at'],
      })),
    };
  }

  async award(user: RequestUser, action: string, points: number) {
    const id = `score_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const { rows } = await this.db.query(
      `INSERT INTO score_events (id, user_id, action, points) VALUES ($1,$2,$3,$4) RETURNING *`,
      [id, user.id, action, points],
    );
    return rows[0];
  }

  async awardOnce(user: RequestUser, action: string, entityId: string, points: number) {
    const id = `score_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    try {
      await this.db.query(
        `INSERT INTO score_events (id, user_id, action, entity_id, points) VALUES ($1,$2,$3,$4,$5)`,
        [id, user.id, action, entityId, points],
      );
    } catch {
      // unique constraint hit — duplicate action, skip silently
    }
  }
}

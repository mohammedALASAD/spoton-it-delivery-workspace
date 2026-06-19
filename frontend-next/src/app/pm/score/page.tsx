'use client';

import { useEffect, useState } from 'react';
import { api, ScoreSummary } from '@/lib/api';

const ACTION_LABELS: Record<string, string> = {
  create_work_item: 'Created work item',
  move_to_qa: 'Moved to QA',
  complete_qa_check: 'Passed QA check',
  move_to_ready: 'Moved to ready for release',
  deploy_release: 'Deployed a release',
};

export default function ScorePage() {
  const [score, setScore] = useState<ScoreSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.score().then(setScore).catch((err) => setError(err instanceof Error ? err.message : 'Failed to load score'));
  }, []);

  return (
    <section>
      <h1 style={{ marginBottom: 20 }}>Score</h1>
      {error && <div className="error">{error}</div>}

      <div className="card" style={{ marginBottom: 16, textAlign: 'center' }}>
        <div style={{ fontSize: 13, color: '#6b7280', marginBottom: 4 }}>Total Points</div>
        <div style={{ fontSize: 56, fontWeight: 900, color: '#272c4d' }}>{score?.total ?? 0}</div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 12px' }}>How to earn points</h3>
        <div style={{ display: 'grid', gap: 8 }}>
          {[
            { action: 'Create a work item', pts: 1 },
            { action: 'Move a work item to QA', pts: 1 },
            { action: 'Pass a QA check', pts: 1 },
            { action: 'Move to ready for release', pts: 2 },
            { action: 'Deploy a release', pts: 3 },
          ].map(r => (
            <div key={r.action} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f3f4f6' }}>
              <span style={{ fontSize: 14 }}>{r.action}</span>
              <span style={{ fontWeight: 700, color: '#10b981' }}>+{r.pts}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 style={{ margin: '0 0 12px' }}>Recent Events</h3>
        {!score?.events.length ? (
          <p style={{ color: '#9ca3af', margin: 0 }}>No score events yet. Start building!</p>
        ) : (
          score.events.map((event) => (
            <div key={event.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f3f4f6', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 500, fontSize: 14 }}>{ACTION_LABELS[event.action] ?? event.action}</div>
                <div style={{ fontSize: 12, color: '#9ca3af' }}>{new Date(event.createdAt).toLocaleString()}</div>
              </div>
              <span style={{ fontWeight: 700, color: '#10b981', fontSize: 16 }}>+{event.points}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

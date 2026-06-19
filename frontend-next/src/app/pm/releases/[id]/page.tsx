'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api, Release, ReadinessCheck, WorkItem } from '@/lib/api';

const STATUS_COLORS: Record<string, string> = {
  draft: '#6b7280', scheduled: '#3b82f6', deployed: '#10b981', rolled_back: '#ef4444',
};

export default function ReleaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [release, setRelease] = useState<Release | null>(null);
  const [readiness, setReadiness] = useState<ReadinessCheck | null>(null);
  const [readyItems, setReadyItems] = useState<WorkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deploying, setDeploying] = useState('');
  const [showLink, setShowLink] = useState(false);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [linking, setLinking] = useState(false);

  const load = useCallback(async () => {
    try {
      const [rel, ready] = await Promise.all([
        api.releases.get(id),
        api.releases.readiness(id),
      ]);
      setRelease(rel);
      setReadiness(ready);

      if (rel.deploymentStatus !== 'deployed') {
        const items = await api.workItems.list({ status: 'ready_for_release' });
        const linked = new Set(rel.workItems.map(w => w.id));
        setReadyItems(items.filter(i => !linked.has(i.id)));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  async function handleDeploy(status: string) {
    setDeploying(status);
    try {
      await api.releases.deploy(id, status);
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed');
    } finally {
      setDeploying('');
    }
  }

  async function handleLink(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItems.length) return;
    setLinking(true);
    try {
      const current = release!.workItems.map(w => w.id);
      await api.releases.update(id, { workItemIds: [...current, ...selectedItems] });
      setShowLink(false);
      setSelectedItems([]);
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to link');
    } finally {
      setLinking(false);
    }
  }

  if (loading) return <p>Loading...</p>;
  if (error) return <div className="error">{error}</div>;
  if (!release) return null;

  const canDeploy = release.deploymentStatus !== 'deployed' && readiness?.ready;

  return (
    <section>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <button onClick={() => router.push('/pm/releases')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#3b82f6', padding: 0 }}>
          ← Releases
        </button>
        <span style={{ color: '#d1d5db' }}>/</span>
        <span style={{ color: '#6b7280', fontSize: 14 }}>{release.version}</span>
      </div>

      {/* Release Header */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <h2 style={{ margin: 0 }}>{release.version}</h2>
              <span style={{ padding: '3px 12px', borderRadius: 12, fontSize: 13, background: STATUS_COLORS[release.deploymentStatus] + '20', color: STATUS_COLORS[release.deploymentStatus] }}>
                {release.deploymentStatus.replace(/_/g, ' ')}
              </span>
            </div>
            <p style={{ margin: '0 0 8px', color: '#374151' }}>{release.summary || <em style={{ color: '#9ca3af' }}>No summary</em>}</p>
            <div style={{ fontSize: 13, color: '#6b7280' }}>
              Release date: {new Date(release.releaseDate).toLocaleDateString()}
            </div>
          </div>

          {release.deploymentStatus !== 'deployed' && (
            <div style={{ display: 'flex', gap: 8 }}>
              {release.deploymentStatus === 'draft' && (
                <button disabled={!!deploying} onClick={() => handleDeploy('scheduled')}
                  style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #3b82f6', background: '#eff6ff', color: '#3b82f6', cursor: 'pointer' }}>
                  {deploying === 'scheduled' ? '...' : 'Schedule'}
                </button>
              )}
              <button disabled={!canDeploy || !!deploying} onClick={() => handleDeploy('deployed')}
                title={!readiness?.ready ? 'Fix blockers before deploying' : ''}
                style={{ padding: '6px 14px', borderRadius: 6, border: 'none', background: canDeploy ? '#10b981' : '#e5e7eb', color: canDeploy ? 'white' : '#9ca3af', cursor: canDeploy ? 'pointer' : 'not-allowed' }}>
                {deploying === 'deployed' ? 'Deploying...' : 'Deploy'}
              </button>
              {release.deploymentStatus === 'scheduled' && (
                <button disabled={!!deploying} onClick={() => handleDeploy('rolled_back')}
                  style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #ef4444', background: '#fff5f5', color: '#ef4444', cursor: 'pointer' }}>
                  Rollback
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Release Readiness Board — Creative Feature */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 12px' }}>Release Readiness Board</h3>
        {readiness?.ready ? (
          <div style={{ padding: '12px 16px', background: '#f0fdf4', borderRadius: 8, color: '#16a34a', fontWeight: 500 }}>
            All {release.workItems.length} work item(s) are ready. Safe to deploy.
          </div>
        ) : (
          <div>
            {release.workItems.length === 0 ? (
              <div style={{ color: '#9ca3af' }}>No work items linked. Link ready items to this release.</div>
            ) : (
              <>
                <div style={{ padding: '10px 14px', background: '#fef3c7', borderRadius: 8, marginBottom: 10, color: '#92400e', fontSize: 14 }}>
                  {readiness?.blockers.length} blocker(s) preventing deployment
                </div>
                {readiness?.blockers.map((b) => (
                  <div key={b.workItemId} style={{ display: 'flex', gap: 10, padding: '8px 0', borderTop: '1px solid #f3f4f6', alignItems: 'flex-start' }}>
                    <span style={{ color: '#ef4444', fontSize: 16, flexShrink: 0 }}>✗</span>
                    <div>
                      <div style={{ fontWeight: 500, fontSize: 14 }}>{b.title}</div>
                      <div style={{ fontSize: 13, color: '#ef4444' }}>{b.reason}</div>
                    </div>
                  </div>
                ))}
                {release.workItems
                  .filter(w => !readiness?.blockers.some(b => b.workItemId === w.id))
                  .map(w => (
                    <div key={w.id} style={{ display: 'flex', gap: 10, padding: '8px 0', borderTop: '1px solid #f3f4f6', alignItems: 'center' }}>
                      <span style={{ color: '#10b981', fontSize: 16, flexShrink: 0 }}>✓</span>
                      <div style={{ fontWeight: 500, fontSize: 14 }}>{w.title}</div>
                    </div>
                  ))
                }
              </>
            )}
          </div>
        )}
      </div>

      {/* Linked Work Items */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Work Items ({release.workItems.length})</h3>
          {release.deploymentStatus !== 'deployed' && readyItems.length > 0 && (
            <button onClick={() => setShowLink(true)} style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #d1d5db', background: 'white', cursor: 'pointer' }}>
              + Link Items
            </button>
          )}
        </div>

        {release.workItems.length === 0 && (
          <p style={{ color: '#9ca3af', margin: 0 }}>No work items linked yet.</p>
        )}

        {release.workItems.map(wi => (
          <div key={wi.id} style={{ padding: '8px 0', borderTop: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 500 }}>{wi.title}</div>
              <div style={{ fontSize: 13, color: '#6b7280' }}>{wi.type} · {wi.assignee || 'Unassigned'}</div>
            </div>
            <span style={{ fontSize: 12, padding: '2px 10px', borderRadius: 12, background: wi.status === 'released' ? '#10b98120' : '#10b98120', color: '#10b981' }}>
              {wi.status.replace(/_/g, ' ')}
            </span>
          </div>
        ))}

        {showLink && (
          <form onSubmit={handleLink} style={{ marginTop: 16, padding: 16, background: '#f9fafb', borderRadius: 8 }}>
            <div style={{ fontWeight: 500, marginBottom: 10 }}>Select ready work items:</div>
            {readyItems.map(wi => (
              <label key={wi.id} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={selectedItems.includes(wi.id)}
                  onChange={e => setSelectedItems(prev => e.target.checked ? [...prev, wi.id] : prev.filter(i => i !== wi.id))} />
                <span>{wi.title}</span>
                <span style={{ fontSize: 12, color: '#6b7280' }}>({wi.type})</span>
              </label>
            ))}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 10 }}>
              <button type="button" onClick={() => setShowLink(false)} style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #d1d5db', background: 'white', cursor: 'pointer' }}>Cancel</button>
              <button className="button" type="submit" disabled={linking || !selectedItems.length}>{linking ? 'Linking...' : 'Link Selected'}</button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

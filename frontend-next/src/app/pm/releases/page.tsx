'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { api, Release } from '@/lib/api';

const STATUS_COLORS: Record<string, string> = {
  draft: '#6b7280', scheduled: '#3b82f6', deployed: '#10b981', rolled_back: '#ef4444',
};

export default function ReleasesPage() {
  const [releases, setReleases] = useState<Release[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ version: '', releaseDate: '', summary: '' });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try { setReleases(await api.releases.list()); }
    catch (e) { setError(e instanceof Error ? e.message : 'Failed to load'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await api.releases.create({ version: form.version, releaseDate: form.releaseDate, summary: form.summary } as Parameters<typeof api.releases.create>[0]);
      setShowCreate(false);
      setForm({ version: '', releaseDate: '', summary: '' });
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to create');
    } finally {
      setCreating(false);
    }
  }

  return (
    <section>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ margin: 0 }}>Releases</h1>
        <button className="button" onClick={() => setShowCreate(true)}>+ New Release</button>
      </div>

      {loading && <p>Loading...</p>}
      {error && <div className="error">{error}</div>}

      {!loading && !error && releases.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
          No releases yet. Create one to start planning a deployment.
        </div>
      )}

      {!loading && releases.map((rel) => (
        <Link key={rel.id} href={`/pm/releases/${rel.id}`} style={{ textDecoration: 'none' }}>
          <div className="card" style={{ marginBottom: 10, cursor: 'pointer' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 4 }}>{rel.version}</div>
                <div style={{ color: '#6b7280', fontSize: 14, marginBottom: 4 }}>{rel.summary || 'No summary'}</div>
                <div style={{ fontSize: 13, color: '#9ca3af' }}>
                  Release date: {new Date(rel.releaseDate).toLocaleDateString()} · {rel.workItems.length} work item(s)
                </div>
              </div>
              <span style={{ padding: '4px 12px', borderRadius: 12, fontSize: 13, background: STATUS_COLORS[rel.deploymentStatus] + '20', color: STATUS_COLORS[rel.deploymentStatus], whiteSpace: 'nowrap' }}>
                {rel.deploymentStatus.replace(/_/g, ' ')}
              </span>
            </div>
          </div>
        </Link>
      ))}

      {showCreate && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
          <div className="card" style={{ width: '100%', maxWidth: 420 }}>
            <h2 style={{ marginTop: 0 }}>New Release</h2>
            <form onSubmit={handleCreate} style={{ display: 'grid', gap: 12 }}>
              <div className="field">
                <label>Version *</label>
                <input placeholder="e.g. v1.2.0" value={form.version} onChange={e => setForm(f => ({ ...f, version: e.target.value }))} required />
              </div>
              <div className="field">
                <label>Release Date *</label>
                <input type="date" value={form.releaseDate} onChange={e => setForm(f => ({ ...f, releaseDate: e.target.value }))} required />
              </div>
              <div className="field">
                <label>Summary</label>
                <textarea value={form.summary} onChange={e => setForm(f => ({ ...f, summary: e.target.value }))} rows={3}
                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setShowCreate(false)} style={{ padding: '8px 16px', borderRadius: 6, border: '1px solid #d1d5db', background: 'white', cursor: 'pointer' }}>Cancel</button>
                <button className="button" type="submit" disabled={creating}>{creating ? 'Creating...' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

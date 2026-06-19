'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { api, WorkItem } from '@/lib/api';

const STATUS_COLORS: Record<string, string> = {
  backlog: '#6b7280',
  planned: '#3b82f6',
  in_progress: '#f59e0b',
  qa: '#8b5cf6',
  ready_for_release: '#10b981',
  released: '#374151',
};

const PRIORITY_COLORS: Record<string, string> = {
  low: '#6b7280',
  medium: '#3b82f6',
  high: '#f59e0b',
  urgent: '#ef4444',
};

export default function ItWorkspacePage() {
  const [items, setItems] = useState<WorkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [mineOnly, setMineOnly] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<{ title: string; description: string; type: WorkItem['type']; priority: WorkItem['priority']; assignee: string; dueDate: string }>({ title: '', description: '', type: 'feature', priority: 'medium', assignee: '', dueDate: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (mineOnly) params.mine = 'true';
      setItems(await api.workItems.list(params));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter, mineOnly]);

  useEffect(() => { void load(); }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await api.workItems.create(form);
      setShowCreate(false);
      setForm({ title: '', description: '', type: 'feature', priority: 'medium', assignee: '', dueDate: '' });
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to create');
    } finally {
      setCreating(false);
    }
  }

  return (
    <section aria-label="IT Delivery Workspace">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ margin: 0 }}>IT Work Items</h1>
        <button className="button" onClick={() => setShowCreate(true)}>+ New Work Item</button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <input
          placeholder="Search..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #d1d5db', minWidth: 180 }}
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #d1d5db' }}>
          <option value="">All Statuses</option>
          {['backlog','planned','in_progress','qa','ready_for_release','released'].map(s => (
            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
          ))}
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}
          style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #d1d5db' }}>
          <option value="">All Priorities</option>
          {['low','medium','high','urgent'].map(p => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
          <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
          My Work
        </label>
      </div>

      {loading && <p>Loading...</p>}
      {error && <div className="error">{error}</div>}

      {!loading && !error && items.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
          No work items found. Create one to get started.
        </div>
      )}

      {!loading && items.length > 0 && (
        <div style={{ display: 'grid', gap: 10 }}>
          {items.map((item) => (
            <Link key={item.id} href={`/pm/it-workspace/${item.id}`} style={{ textDecoration: 'none' }}>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>
                    {item.type} · {item.assignee || 'Unassigned'} · {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : 'No due date'}
                  </div>
                </div>
                <span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 12, background: PRIORITY_COLORS[item.priority] + '20', color: PRIORITY_COLORS[item.priority], whiteSpace: 'nowrap' }}>
                  {item.priority}
                </span>
                <span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 12, background: STATUS_COLORS[item.status] + '20', color: STATUS_COLORS[item.status], whiteSpace: 'nowrap' }}>
                  {item.status.replace(/_/g, ' ')}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
          <div className="card" style={{ width: '100%', maxWidth: 500 }}>
            <h2 style={{ marginTop: 0 }}>New Work Item</h2>
            <form onSubmit={handleCreate} style={{ display: 'grid', gap: 12 }}>
              <div className="field">
                <label>Title *</label>
                <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required minLength={3} />
              </div>
              <div className="field">
                <label>Description</label>
                <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={3} style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label>Type</label>
                  <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as WorkItem['type'] }))}>
                    {['feature','bug','improvement','maintenance'].map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Priority</label>
                  <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value as WorkItem['priority'] }))}>
                    {['low','medium','high','urgent'].map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label>Assignee</label>
                  <input value={form.assignee} onChange={e => setForm(f => ({ ...f, assignee: e.target.value }))} placeholder="Name or email" />
                </div>
                <div className="field">
                  <label>Due Date</label>
                  <input type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
                </div>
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

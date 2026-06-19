'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api, WorkItem, QaCheck } from '@/lib/api';

const NEXT_STATUSES: Record<string, string[]> = {
  backlog: ['planned'],
  planned: ['backlog', 'in_progress'],
  in_progress: ['planned', 'qa'],
  qa: ['in_progress', 'ready_for_release'],
  ready_for_release: ['qa'],
  released: [],
};

const STATUS_COLORS: Record<string, string> = {
  backlog: '#6b7280', planned: '#3b82f6', in_progress: '#f59e0b',
  qa: '#8b5cf6', ready_for_release: '#10b981', released: '#374151',
};

export default function WorkItemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [item, setItem] = useState<WorkItem | null>(null);
  const [qaChecks, setQaChecks] = useState<QaCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<WorkItem>>({});
  const [saving, setSaving] = useState(false);
  const [transitioning, setTransitioning] = useState('');
  const [showAddQa, setShowAddQa] = useState(false);
  const [qaForm, setQaForm] = useState({ testTitle: '', expectedResult: '', tester: '', notes: '' });
  const [addingQa, setAddingQa] = useState(false);

  const load = useCallback(async () => {
    try {
      const [wi, qa] = await Promise.all([api.workItems.get(id), api.qaChecks.list(id)]);
      setItem(wi);
      setQaChecks(qa);
      setEditForm({ title: wi.title, description: wi.description, type: wi.type, priority: wi.priority, assignee: wi.assignee ?? '', dueDate: wi.dueDate ?? '' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.workItems.update(id, editForm);
      setEditing(false);
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  async function handleTransition(status: string) {
    setTransitioning(status);
    try {
      await api.workItems.transition(id, status);
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Transition failed');
    } finally {
      setTransitioning('');
    }
  }

  async function handleDelete() {
    if (!confirm('Delete this work item?')) return;
    await api.workItems.delete(id);
    router.push('/pm/it-workspace');
  }

  async function handleAddQa(e: React.FormEvent) {
    e.preventDefault();
    setAddingQa(true);
    try {
      await api.qaChecks.create(id, { testTitle: qaForm.testTitle, expectedResult: qaForm.expectedResult, tester: qaForm.tester || undefined, notes: qaForm.notes || undefined } as Partial<QaCheck>);
      setShowAddQa(false);
      setQaForm({ testTitle: '', expectedResult: '', tester: '', notes: '' });
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to add QA check');
    } finally {
      setAddingQa(false);
    }
  }

  async function handleQaStatus(qaId: string, status: QaCheck['status']) {
    try {
      await api.qaChecks.update(id, qaId, { status } as Partial<QaCheck>);
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to update QA check');
    }
  }

  async function handleQaDelete(qaId: string) {
    if (!confirm('Delete this QA check?')) return;
    await api.qaChecks.delete(id, qaId);
    await load();
  }

  const qaPassed = qaChecks.filter(q => q.status === 'passed').length;
  const qaTotal = qaChecks.length;

  if (loading) return <p>Loading...</p>;
  if (error) return <div className="error">{error}</div>;
  if (!item) return null;

  return (
    <section>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <button onClick={() => router.push('/pm/it-workspace')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#3b82f6', padding: 0 }}>
          ← Back
        </button>
        <span style={{ color: '#d1d5db' }}>/</span>
        <span style={{ color: '#6b7280', fontSize: 14 }}>{item.title}</span>
      </div>

      {/* Header */}
      <div className="card" style={{ marginBottom: 16 }}>
        {!editing ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <h2 style={{ margin: '0 0 6px' }}>{item.title}</h2>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  <span style={{ padding: '2px 10px', borderRadius: 12, fontSize: 12, background: STATUS_COLORS[item.status] + '20', color: STATUS_COLORS[item.status] }}>
                    {item.status.replace(/_/g, ' ')}
                  </span>
                  <span style={{ padding: '2px 10px', borderRadius: 12, fontSize: 12, background: '#f3f4f6', color: '#374151' }}>{item.type}</span>
                  <span style={{ padding: '2px 10px', borderRadius: 12, fontSize: 12, background: '#f3f4f6', color: '#374151' }}>{item.priority}</span>
                </div>
                <p style={{ margin: '8px 0', color: '#374151' }}>{item.description || <em style={{ color: '#9ca3af' }}>No description</em>}</p>
                <div style={{ fontSize: 13, color: '#6b7280', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  <span>Assignee: {item.assignee || 'Unassigned'}</span>
                  <span>Due: {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : '—'}</span>
                  <span>Created: {new Date(item.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                <button onClick={() => setEditing(true)} style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #d1d5db', background: 'white', cursor: 'pointer' }}>Edit</button>
                <button onClick={handleDelete} style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #fee2e2', background: '#fff5f5', color: '#ef4444', cursor: 'pointer' }}>Delete</button>
              </div>
            </div>

            {/* Status transitions */}
            {NEXT_STATUSES[item.status]?.length > 0 && (
              <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, color: '#6b7280', alignSelf: 'center' }}>Move to:</span>
                {NEXT_STATUSES[item.status].map(s => (
                  <button key={s} disabled={!!transitioning} onClick={() => handleTransition(s)}
                    style={{ padding: '4px 14px', borderRadius: 6, border: `1px solid ${STATUS_COLORS[s]}`, background: STATUS_COLORS[s] + '15', color: STATUS_COLORS[s], cursor: 'pointer', fontSize: 13, whiteSpace: 'nowrap' }}>
                    {transitioning === s ? 'Moving...' : s.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <form onSubmit={handleSave} style={{ display: 'grid', gap: 12 }}>
            <div className="field">
              <label>Title *</label>
              <input value={editForm.title ?? ''} onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))} required />
            </div>
            <div className="field">
              <label>Description</label>
              <textarea value={editForm.description ?? ''} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} rows={3}
                style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #d1d5db' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="field">
                <label>Type</label>
                <select value={editForm.type ?? 'feature'} onChange={e => setEditForm(f => ({ ...f, type: e.target.value as WorkItem['type'] }))}>
                  {['feature','bug','improvement','maintenance'].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Priority</label>
                <select value={editForm.priority ?? 'medium'} onChange={e => setEditForm(f => ({ ...f, priority: e.target.value as WorkItem['priority'] }))}>
                  {['low','medium','high','urgent'].map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Assignee</label>
                <input value={editForm.assignee ?? ''} onChange={e => setEditForm(f => ({ ...f, assignee: e.target.value }))} />
              </div>
              <div className="field">
                <label>Due Date</label>
                <input type="date" value={editForm.dueDate ?? ''} onChange={e => setEditForm(f => ({ ...f, dueDate: e.target.value }))} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setEditing(false)} style={{ padding: '8px 16px', borderRadius: 6, border: '1px solid #d1d5db', background: 'white', cursor: 'pointer' }}>Cancel</button>
              <button className="button" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </form>
        )}
      </div>

      {/* QA Checks */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>QA Checks</h3>
            {qaTotal > 0 && (
              <div style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>
                {qaPassed}/{qaTotal} passed
                <div style={{ marginTop: 4, height: 6, background: '#e5e7eb', borderRadius: 3, width: 120 }}>
                  <div style={{ height: '100%', background: qaPassed === qaTotal ? '#10b981' : '#f59e0b', borderRadius: 3, width: `${(qaPassed / qaTotal) * 100}%` }} />
                </div>
              </div>
            )}
          </div>
          {item.status !== 'released' && (
            <button onClick={() => setShowAddQa(true)} style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #d1d5db', background: 'white', cursor: 'pointer' }}>
              + Add Check
            </button>
          )}
        </div>

        {qaChecks.length === 0 && <p style={{ color: '#9ca3af', margin: 0 }}>No QA checks yet.</p>}

        {qaChecks.map(qa => (
          <div key={qa.id} style={{ padding: '10px 0', borderTop: '1px solid #f3f4f6' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 500, marginBottom: 2 }}>{qa.testTitle}</div>
                <div style={{ fontSize: 13, color: '#6b7280' }}>Expected: {qa.expectedResult}</div>
                {qa.actualResult && <div style={{ fontSize: 13, color: '#6b7280' }}>Actual: {qa.actualResult}</div>}
                {qa.tester && <div style={{ fontSize: 12, color: '#9ca3af' }}>Tester: {qa.tester}</div>}
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                {(['pending','passed','failed'] as const).map(s => (
                  <button key={s} onClick={() => handleQaStatus(qa.id, s)}
                    style={{
                      padding: '3px 10px', borderRadius: 12, fontSize: 12, cursor: 'pointer',
                      border: qa.status === s ? 'none' : '1px solid #d1d5db',
                      background: qa.status === s ? (s === 'passed' ? '#10b981' : s === 'failed' ? '#ef4444' : '#6b7280') : 'white',
                      color: qa.status === s ? 'white' : '#374151',
                    }}>
                    {s}
                  </button>
                ))}
                <button onClick={() => handleQaDelete(qa.id)} style={{ padding: '3px 8px', borderRadius: 6, border: '1px solid #fee2e2', background: 'none', color: '#ef4444', cursor: 'pointer', fontSize: 12 }}>✕</button>
              </div>
            </div>
          </div>
        ))}

        {showAddQa && (
          <form onSubmit={handleAddQa} style={{ marginTop: 16, padding: 16, background: '#f9fafb', borderRadius: 8, display: 'grid', gap: 10 }}>
            <div className="field">
              <label>Test Title *</label>
              <input value={qaForm.testTitle} onChange={e => setQaForm(f => ({ ...f, testTitle: e.target.value }))} required />
            </div>
            <div className="field">
              <label>Expected Result *</label>
              <input value={qaForm.expectedResult} onChange={e => setQaForm(f => ({ ...f, expectedResult: e.target.value }))} required />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="field">
                <label>Tester</label>
                <input value={qaForm.tester} onChange={e => setQaForm(f => ({ ...f, tester: e.target.value }))} />
              </div>
              <div className="field">
                <label>Notes</label>
                <input value={qaForm.notes} onChange={e => setQaForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setShowAddQa(false)} style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #d1d5db', background: 'white', cursor: 'pointer' }}>Cancel</button>
              <button className="button" type="submit" disabled={addingQa}>{addingQa ? 'Adding...' : 'Add Check'}</button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

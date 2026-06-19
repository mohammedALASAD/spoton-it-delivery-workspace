const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001';

export type LoginResponse = {
  accessToken: string;
  user: { id: string; name: string; email: string; role: string };
};

export type ScoreSummary = {
  total: number;
  events: Array<{ id: string; action: string; entityId: string; points: number; createdAt: string }>;
};

export type WorkItem = {
  id: string;
  title: string;
  description: string;
  type: 'feature' | 'bug' | 'improvement' | 'maintenance';
  status: 'backlog' | 'planned' | 'in_progress' | 'qa' | 'ready_for_release' | 'released';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assignee: string | null;
  dueDate: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type QaCheck = {
  id: string;
  workItemId: string;
  testTitle: string;
  expectedResult: string;
  actualResult: string | null;
  status: 'pending' | 'passed' | 'failed';
  tester: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Release = {
  id: string;
  version: string;
  releaseDate: string;
  summary: string;
  deploymentStatus: 'draft' | 'scheduled' | 'deployed' | 'rolled_back';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  workItems: Pick<WorkItem, 'id' | 'title' | 'type' | 'status' | 'priority' | 'assignee'>[];
};

export type ReadinessCheck = {
  releaseId: string;
  version: string;
  ready: boolean;
  blockers: Array<{ workItemId: string; title: string; reason: string }>;
};

export function getToken() {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('spoton_challenge_token');
}

export function saveToken(token: string) {
  window.localStorage.setItem('spoton_challenge_token', token);
}

export function clearToken() {
  window.localStorage.removeItem('spoton_challenge_token');
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data?.message ?? 'Request failed');
  }

  return data as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => request<LoginResponse['user']>('/auth/me'),
  score: () => request<ScoreSummary>('/score/me'),

  workItems: {
    list: (params?: Record<string, string>) => {
      const qs = params ? '?' + new URLSearchParams(params).toString() : '';
      return request<WorkItem[]>(`/work-items${qs}`);
    },
    get: (id: string) => request<WorkItem>(`/work-items/${id}`),
    create: (data: Partial<WorkItem>) => request<WorkItem>('/work-items', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<WorkItem>) => request<WorkItem>(`/work-items/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    transition: (id: string, status: string) => request<WorkItem>(`/work-items/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    delete: (id: string) => request<{ deleted: boolean }>(`/work-items/${id}`, { method: 'DELETE' }),
    history: (id: string) => request<unknown[]>(`/work-items/${id}/history`),
  },

  qaChecks: {
    list: (workItemId: string) => request<QaCheck[]>(`/work-items/${workItemId}/qa-checks`),
    create: (workItemId: string, data: Partial<QaCheck>) =>
      request<QaCheck>(`/work-items/${workItemId}/qa-checks`, { method: 'POST', body: JSON.stringify(data) }),
    update: (workItemId: string, id: string, data: Partial<QaCheck>) =>
      request<QaCheck>(`/work-items/${workItemId}/qa-checks/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (workItemId: string, id: string) =>
      request<{ deleted: boolean }>(`/work-items/${workItemId}/qa-checks/${id}`, { method: 'DELETE' }),
  },

  releases: {
    list: () => request<Release[]>('/releases'),
    get: (id: string) => request<Release>(`/releases/${id}`),
    readiness: (id: string) => request<ReadinessCheck>(`/releases/${id}/readiness`),
    create: (data: Partial<Release> & { workItemIds?: string[] }) =>
      request<Release>('/releases', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Release> & { workItemIds?: string[] }) =>
      request<Release>(`/releases/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    deploy: (id: string, deploymentStatus: string) =>
      request<Release>(`/releases/${id}/deploy`, { method: 'PATCH', body: JSON.stringify({ deploymentStatus }) }),
  },
};

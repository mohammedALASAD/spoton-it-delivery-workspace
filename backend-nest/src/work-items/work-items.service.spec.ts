import { BadRequestException, NotFoundException } from '@nestjs/common';
import { WorkItemsService } from './work-items.service';

// A fake database that we control in tests — no real PostgreSQL needed
const mockDb = { query: jest.fn() };

// A fake score service — we don't want to test scoring here
const mockScore = { awardOnce: jest.fn() };

// A fake logged-in user
const fakeUser = { id: 'user_1', email: 'test@test.com' };

function makeService() {
  return new WorkItemsService(mockDb as any, mockScore as any);
}

// Helper: returns a work item row as the DB would return it
function fakeItem(overrides = {}) {
  return {
    id: 'wi_001',
    title: 'Test Item',
    description: '',
    type: 'feature',
    status: 'in_progress',
    priority: 'medium',
    assignee: null,
    due_date: null,
    created_by: 'user_1',
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

// ─── Workflow Transition Tests ────────────────────────────────────────────────

describe('WorkItemsService — transition()', () => {

  it('allows a valid transition (in_progress → qa)', async () => {
    const item = fakeItem({ status: 'in_progress' });

    // First query: findOne (SELECT)
    // Second query: UPDATE status
    // Third query: INSERT history
    mockDb.query
      .mockResolvedValueOnce({ rows: [item] })           // findOne
      .mockResolvedValueOnce({ rows: [{ ...item, status: 'qa' }] }) // UPDATE
      .mockResolvedValueOnce({ rows: [] });              // history INSERT

    const service = makeService();
    const result = await service.transition('wi_001', 'qa', fakeUser as any);

    expect(result.status).toBe('qa');
  });

  it('rejects an invalid transition (backlog → released)', async () => {
    const item = fakeItem({ status: 'backlog' });
    mockDb.query.mockResolvedValueOnce({ rows: [item] }); // findOne

    const service = makeService();

    await expect(
      service.transition('wi_001', 'released', fakeUser as any)
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects skipping QA (in_progress → ready_for_release)', async () => {
    const item = fakeItem({ status: 'in_progress' });
    mockDb.query.mockResolvedValueOnce({ rows: [item] }); // findOne

    const service = makeService();

    await expect(
      service.transition('wi_001', 'ready_for_release', fakeUser as any)
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks ready_for_release when no QA checks exist', async () => {
    const item = fakeItem({ status: 'qa' });

    mockDb.query
      .mockResolvedValueOnce({ rows: [item] })           // findOne
      .mockResolvedValueOnce({ rows: [{ total: '0', passed: '0' }] }); // QA gate check

    const service = makeService();

    await expect(
      service.transition('wi_001', 'ready_for_release', fakeUser as any)
    ).rejects.toThrow('Work item has no QA checks');
  });

  it('blocks ready_for_release when some QA checks are not passed', async () => {
    const item = fakeItem({ status: 'qa' });

    mockDb.query
      .mockResolvedValueOnce({ rows: [item] })           // findOne
      .mockResolvedValueOnce({ rows: [{ total: '3', passed: '2' }] }); // QA gate: 1 not passed

    const service = makeService();

    await expect(
      service.transition('wi_001', 'ready_for_release', fakeUser as any)
    ).rejects.toThrow('1 QA check(s) are not passed yet');
  });

  it('allows ready_for_release when all QA checks are passed', async () => {
    const item = fakeItem({ status: 'qa' });
    const updatedItem = fakeItem({ status: 'ready_for_release' });

    mockDb.query
      .mockResolvedValueOnce({ rows: [item] })           // findOne
      .mockResolvedValueOnce({ rows: [{ total: '2', passed: '2' }] }) // QA gate: all passed
      .mockResolvedValueOnce({ rows: [updatedItem] })    // UPDATE status
      .mockResolvedValueOnce({ rows: [] });              // history INSERT

    const service = makeService();
    const result = await service.transition('wi_001', 'ready_for_release', fakeUser as any);

    expect(result.status).toBe('ready_for_release');
  });

});

// ─── findOne Tests ────────────────────────────────────────────────────────────

describe('WorkItemsService — findOne()', () => {

  it('throws NotFoundException when item does not exist', async () => {
    mockDb.query.mockResolvedValueOnce({ rows: [] }); // nothing found

    const service = makeService();

    await expect(service.findOne('wi_does_not_exist')).rejects.toThrow(NotFoundException);
  });

  it('returns the item when it exists', async () => {
    const item = fakeItem({ title: 'My Item' });
    mockDb.query.mockResolvedValueOnce({ rows: [item] });

    const service = makeService();
    const result = await service.findOne('wi_001');

    expect(result.title).toBe('My Item');
  });

});

import { describe, expect, it, vi } from 'vitest';
import {
  SYNC_DISPATCH_EVENT_TYPE,
  SYNC_DISPATCH_URL,
  isSyncTriggerEnabled,
  sendSyncDispatch,
  shouldTriggerSync,
} from './syncTrigger';

describe('isSyncTriggerEnabled', () => {
  it('ist standardmäßig aktiv', () => {
    expect(isSyncTriggerEnabled(undefined)).toBe(true);
    expect(isSyncTriggerEnabled('')).toBe(true);
    expect(isSyncTriggerEnabled('true')).toBe(true);
    expect(isSyncTriggerEnabled('1')).toBe(true);
  });

  it('deaktiviert bei false/0/off/no', () => {
    expect(isSyncTriggerEnabled('false')).toBe(false);
    expect(isSyncTriggerEnabled('FALSE')).toBe(false);
    expect(isSyncTriggerEnabled('0')).toBe(false);
    expect(isSyncTriggerEnabled('off')).toBe(false);
    expect(isSyncTriggerEnabled('no')).toBe(false);
  });
});

describe('shouldTriggerSync', () => {
  it('triggert bei manuellen Admin-Änderungen ohne Run-ID', () => {
    expect(
      shouldTriggerSync({
        source: 'manual_admin',
        runId: null,
        token: 'ghp_example',
      }),
    ).toBe(true);
    expect(
      shouldTriggerSync({
        source: 'submission',
        runId: null,
        token: 'ghp_example',
      }),
    ).toBe(true);
  });

  it('triggert NICHT bei Automations mit X-Run-Id', () => {
    expect(
      shouldTriggerSync({
        source: 'manual_admin',
        runId: 'run_12345',
        token: 'ghp_example',
      }),
    ).toBe(false);
    expect(
      shouldTriggerSync({
        source: 'update_regional',
        runId: 'run_abc',
        token: 'ghp_example',
      }),
    ).toBe(false);
  });

  it('triggert NICHT bei api_unassigned, edit_link oder fehlendem Token', () => {
    expect(
      shouldTriggerSync({
        source: 'api_unassigned',
        runId: null,
        token: 'ghp_example',
      }),
    ).toBe(false);
    expect(
      shouldTriggerSync({
        source: 'edit_link',
        runId: null,
        token: 'ghp_example',
      }),
    ).toBe(false);
    expect(
      shouldTriggerSync({
        source: 'manual_admin',
        runId: null,
        token: '',
      }),
    ).toBe(false);
    expect(
      shouldTriggerSync({
        source: 'manual_admin',
        runId: null,
        token: 'ghp_example',
        enabled: 'false',
      }),
    ).toBe(false);
  });
});

describe('sendSyncDispatch', () => {
  it('sendet POST an GitHub repository_dispatch mit event_type sync-events', async () => {
    const mockFetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const res = await sendSyncDispatch(
      'ghp_test',
      { reason: 'admin_delete', source: 'manual_admin' },
      mockFetch as unknown as typeof fetch,
    );

    expect(res).toEqual({ triggered: true, ok: true, status: 204 });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(SYNC_DISPATCH_URL);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({
      event_type: SYNC_DISPATCH_EVENT_TYPE,
      client_payload: { reason: 'admin_delete', source: 'manual_admin' },
    });
  });

  it('wirft bei HTTP-Fehler oder Netzwerkfehler keine Exception', async () => {
    const failStatus = vi.fn().mockResolvedValue(new Response(null, { status: 403 }));
    const r1 = await sendSyncDispatch(
      'ghp_test',
      { reason: 'admin_delete', source: 'manual_admin' },
      failStatus as unknown as typeof fetch,
    );
    expect(r1.ok).toBe(false);
    expect(r1.status).toBe(403);

    const failNet = vi.fn().mockRejectedValue(new Error('network down'));
    const r2 = await sendSyncDispatch(
      'ghp_test',
      { reason: 'admin_delete', source: 'manual_admin' },
      failNet as unknown as typeof fetch,
    );
    expect(r2.ok).toBe(false);
    expect(r2.error).toContain('network down');
  });
});

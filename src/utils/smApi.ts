import MKSMCentralManager from '../sdk/MKSMCentralManager';

type ReadFn = (
  suc?: (data: {result: Record<string, unknown>}) => void,
  failed?: (e: Error) => void,
) => void;

type ConfigFn = (suc?: () => void, failed?: (e: Error) => void) => void;

export function readPromise(fn: ReadFn): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    fn(
      data => {
        const payload = data as {result?: Record<string, unknown>} | undefined;
        if (payload?.result != null) {
          resolve(payload.result);
          return;
        }
        reject(new Error('Request data error'));
      },
      err => reject(err),
    );
  });
}

export function configPromise(fn: ConfigFn): Promise<void> {
  return new Promise((resolve, reject) => {
    fn(
      () => resolve(),
      err => reject(err),
    );
  });
}

export async function waitForBleReady(timeoutMs = 5000): Promise<boolean> {
  const central = MKSMCentralManager.shared();
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (central.isReadyToCommunicate()) {
      return true;
    }
    await new Promise<void>(r => setTimeout(r, 80));
  }
  return central.isReadyToCommunicate();
}

export function apiErrorMessage(e: unknown): string {
  if (e instanceof Error) {
    return e.message || 'Operation failed';
  }
  return 'Operation failed';
}
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Synchronous ref-backed action lock for async workflows (especially mutations
 * preceded by `await confirm(...)`) so rapid double-taps cannot queue duplicate calls.
 */
export function useAsyncActionLock() {
  const lockRef = useRef(false);
  const mountedRef = useRef(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const run = useCallback(
    async <T>(task: () => Promise<T>): Promise<T | undefined> => {
      if (lockRef.current) return undefined;
      lockRef.current = true;
      setBusy(true);
      try {
        return await task();
      } finally {
        lockRef.current = false;
        if (mountedRef.current) setBusy(false);
      }
    },
    [],
  );

  return { busy, run };
}

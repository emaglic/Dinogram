import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { registerPendingEditor } from "@/storage/pendingEdits";

// Schedule writes from user events, rather than from prop synchronization effects.
// The latest callback preserves unrelated node properties changed while waiting.
const useDebouncedCallback = <T,>(callback: (value: T) => void, delay = 250) => {
  const callbackRef = useRef(callback);
  const pending = useRef<{ value: T; timer: ReturnType<typeof setTimeout> } | null>(null);

  useLayoutEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  const flush = useCallback(() => {
    if (!pending.current) return;
    const { value, timer } = pending.current;
    pending.current = null;
    clearTimeout(timer);
    callbackRef.current(value);
  }, []);

  useEffect(() => registerPendingEditor(flush), [flush]);

  useEffect(() => () => {
    // A removed node must not write into a subsequently opened chart.
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
  }, []);

  return useCallback((value: T) => {
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = { value, timer: setTimeout(flush, delay) };
  }, [delay, flush]);
};

export default useDebouncedCallback;

import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

/**
 * Loads data when the screen gains focus and whenever `key` changes. Data from another key is never shown,
 * so a changed day or filter draws its waiting state, not the previous answer.
 */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [stored, setStored] = useState<{ key: string; value: T } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  const run = useRef(0);

  const reload = useCallback(async () => {
    const id = ++run.current;
    setFailedKey(null);
    try {
      const value = await loadRef.current();
      if (id === run.current) setStored({ key, value });
    } catch {
      if (id === run.current) setFailedKey(key);
    }
  }, [key]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const data = stored?.key === key ? stored.value : null;
  const update = useCallback(
    (change: (value: T) => T) => setStored((now) => (now && now.key === key ? { key, value: change(now.value) } : now)),
    [key],
  );
  const failed = failedKey === key && data === null;
  return { data, failed, loading: data === null && !failed, reload, update };
}

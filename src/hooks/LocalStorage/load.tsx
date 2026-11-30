import { useState } from "react";

export const loadLSJSON = <T,>(key: string, initialValue: T): T => {
  const value = key ? localStorage.getItem(key) : null;
  return value ? JSON.parse(value) : initialValue;
};

export const useLSLoadJSON = <T,>(key: string, initialValue: T): readonly [string, T] => {
  const [loaded, setLoaded] = useState(() => ({ key, value: loadLSJSON(key, initialValue) }));
  if (loaded.key !== key) {
    const next = { key, value: loadLSJSON(key, initialValue) };
    setLoaded(next);
    return [key, next.value];
  }
  return [key, loaded.value];
};

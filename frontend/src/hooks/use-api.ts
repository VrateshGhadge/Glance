import { useEffect, useState } from "react";
import type { ApiErrorResponse } from "../../../shared/types";

export function useApi<T>(url: string, retry: number) {
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  const key = `${retry}:${url}`;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          const body: ApiErrorResponse | null = await response.json().catch(() => null);
          throw new Error(body?.error?.message ?? `The API returned HTTP ${response.status}.`);
        }
        const data: T = await response.json();
        if (!controller.signal.aborted) setResult({ key, data });
      } catch (error) {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : "The dashboard data is unavailable.";
          setResult((previous) => ({ key, data: previous?.data, error: message }));
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [key, url]);

  const loading = result?.key !== key;
  return { data: result?.data, loading, error: loading ? undefined : result.error };
}

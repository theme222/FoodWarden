import useSWR from "swr";
import { getJson, isAccessError, swrOptions } from "@/lib/api";
import { readFridgeList } from "@/lib/parsers";

export function useFridges(userId: string) {
  const state = useSWR(
    userId ? "/api/fridges" : null,
    (url) => getJson(url, readFridgeList),
    swrOptions,
  );
  return {
    data: isAccessError(state.error) ? null : (state.data ?? null),
    error: Boolean(state.error),
    reload: () => {
      void state.mutate().catch(() => {});
    },
  };
}

import { useQuery } from "@tanstack/react-query";
import { listCrops, queryKeys } from "@/api";

const ONE_HOUR_MS = 60 * 60 * 1000;

/** Reference data that almost never changes: cached for an hour. */
export function useCrops() {
  return useQuery({
    queryKey: queryKeys.crops,
    queryFn: ({ signal }) => listCrops({ signal }),
    staleTime: ONE_HOUR_MS,
  });
}

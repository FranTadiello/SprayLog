import { useQuery } from "@tanstack/react-query";
import { listDroneModels, queryKeys } from "@/api";

const ONE_HOUR_MS = 60 * 60 * 1000;

/** Drone models with their tank sizes; cached for an hour. */
export function useDroneModels() {
  return useQuery({
    queryKey: queryKeys.droneModels,
    queryFn: ({ signal }) => listDroneModels({ signal }),
    staleTime: ONE_HOUR_MS,
  });
}

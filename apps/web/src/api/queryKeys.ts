export const queryKeys = {
  health: ["health"] as const,
  droneModels: ["drone-models"] as const,
  crops: ["crops"] as const,
  jobs: {
    all: ["jobs"] as const,
    list: (status?: string) => ["jobs", "list", { status: status ?? null }] as const,
    detail: (id: number) => ["jobs", "detail", id] as const,
  },
};

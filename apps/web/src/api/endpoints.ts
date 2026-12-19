import type { AdvanceJobInput, CreateJobInput, JobStatus, UpdateJobInput } from "@spraylog/shared";
import { request } from "./client";
import type { CropDto, DroneModelDto, JobDto } from "./types";

/** Options every endpoint accepts. `signal` is the AbortSignal TanStack Query passes to query functions. */
export interface EndpointOptions {
  signal?: AbortSignal;
}

/** Only defined properties, so `exactOptionalPropertyTypes` stays happy and fetch gets no `signal: undefined`. */
const withSignal = ({ signal }: EndpointOptions = {}) => (signal ? { signal } : {});

export const listDroneModels = (options?: EndpointOptions) =>
  request<DroneModelDto[]>("/drone-models", withSignal(options));

export const listCrops = (options?: EndpointOptions) => request<CropDto[]>("/crops", withSignal(options));

export const listJobs = (status?: JobStatus, options?: EndpointOptions) =>
  request<JobDto[]>("/jobs", { query: { status }, ...withSignal(options) });

export const getJob = (id: number, options?: EndpointOptions) => request<JobDto>(`/jobs/${id}`, withSignal(options));

export const createJob = (input: CreateJobInput, options?: EndpointOptions) =>
  request<JobDto>("/jobs", { method: "POST", body: input, ...withSignal(options) });

export const updateJob = (id: number, input: UpdateJobInput, options?: EndpointOptions) =>
  request<JobDto>(`/jobs/${id}`, { method: "PATCH", body: input, ...withSignal(options) });

export const advanceJob = (id: number, input?: AdvanceJobInput, options?: EndpointOptions) =>
  request<JobDto>(`/jobs/${id}/advance`, { method: "POST", body: input, ...withSignal(options) });

export const deleteJob = (id: number, options?: EndpointOptions) =>
  request<void>(`/jobs/${id}`, { method: "DELETE", ...withSignal(options) });

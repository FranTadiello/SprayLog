import type { AdvanceJobInput, CreateJobInput, JobStatus, UpdateJobInput } from "@spraylog/shared";
import { request } from "./client";
import type { CropDto, DroneModelDto, HealthDto, JobDto } from "./types";

export const getHealth = () => request<HealthDto>("/health");

export const listDroneModels = () => request<DroneModelDto[]>("/drone-models");

export const listCrops = () => request<CropDto[]>("/crops");

export const listJobs = (status?: JobStatus) => request<JobDto[]>("/jobs", { query: { status } });

export const getJob = (id: number) => request<JobDto>(`/jobs/${id}`);

export const createJob = (input: CreateJobInput) => request<JobDto>("/jobs", { method: "POST", body: input });

export const updateJob = (id: number, input: UpdateJobInput) =>
  request<JobDto>(`/jobs/${id}`, { method: "PATCH", body: input });

export const advanceJob = (id: number, input?: AdvanceJobInput) =>
  request<JobDto>(`/jobs/${id}/advance`, { method: "POST", body: input });

export const deleteJob = (id: number) => request<void>(`/jobs/${id}`, { method: "DELETE" });

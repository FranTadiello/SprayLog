-- Database-level guards mirroring the business rules (defense in depth).
ALTER TABLE "spray_jobs"
  ADD CONSTRAINT "spray_jobs_field_name_len_chk" CHECK (char_length("fieldName") BETWEEN 2 AND 80),
  ADD CONSTRAINT "spray_jobs_rate_chk" CHECK ("applicationRate" > 0 AND "applicationRate" <= 10),
  ADD CONSTRAINT "spray_jobs_area_chk" CHECK ("areaAcres" > 0 AND "areaAcres" <= 2000),
  ADD CONSTRAINT "spray_jobs_wind_chk" CHECK ("windMph" IS NULL OR "windMph" >= 0),
  ADD CONSTRAINT "spray_jobs_completed_wind_chk" CHECK ("status" <> 'COMPLETED' OR ("windMph" IS NOT NULL AND "windMph" < 15));

ALTER TABLE "drone_models"
  ADD CONSTRAINT "drone_models_tank_chk" CHECK ("tankGal" > 0);

import { zodResolver } from "@hookform/resolvers/zod";
import type { CreateJobInput } from "@spraylog/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  BottomActionBar,
  Button,
  DateField,
  EmptyState,
  ErrorSummary,
  SelectField,
  TextField,
  type ErrorSummaryItem,
} from "@/components/ui";
import { useBackTarget, useMediaQuery } from "@/hooks";
import { mediaQueries } from "@/styles/breakpoints";
import { useCrops, useDroneModels } from "../hooks";
import {
  createJobFormSchema,
  EMPTY_JOB_FORM_VALUES,
  JOB_FORM_FIELD_LABELS,
  JOB_FORM_FIELD_ORDER,
  type JobFormField,
  type JobFormValues,
} from "../utils/jobForm";
import { JOB_FORM_HINTS } from "../utils/jobFormHints";
import type { ServerFieldError } from "../utils/saveErrors";
import styles from "./JobForm.module.css";
import { TankSizeField } from "./TankSizeField";

export interface JobFormProps {
  mode: "create" | "edit";
  defaultValues?: Partial<JobFormValues>;
  /** Called with the validated, typed input. */
  onSubmit: (input: CreateJobInput) => void;
  submitting?: boolean;
  submitLabel?: string;
  /** Errors from the API, shown on their fields (server copy as is). Pass a new array per failure. */
  serverErrors?: readonly ServerFieldError[] | undefined;
  /** A message that belongs to no field (network failure, 5xx, 409); shown in the Error Summary. */
  formError?: string | undefined;
}

const fieldId = (name: JobFormField) => `job-form-${name}`;

const summaryHeading = (count: number) =>
  count === 1
    ? "1 field needs attention. Fix it and save again."
    : `${count} fields need attention. Fix them and save again.`;

/**
 * Create / edit form (Figma "New / Edit job"). Holds strings, validates with the shared rules on submit and
 * then on change once a field is invalid, and shows an Error Summary that takes focus after a failed submit.
 */
export function JobForm({
  mode,
  defaultValues,
  onSubmit,
  submitting = false,
  submitLabel = "Save job",
  serverErrors,
  formError,
}: JobFormProps) {
  const crops = useCrops();
  const droneModels = useDroneModels();
  const isDesktop = useMediaQuery(mediaQueries.desktop);
  // Cancel is the header Back: the parent screen (the job when editing, the list otherwise), replacing the form.
  const back = useBackTarget() ?? { to: "/" };

  const resolver = useMemo(() => zodResolver(createJobFormSchema({ clearEmptyWind: mode === "edit" })), [mode]);
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    control,
    formState: { errors },
  } = useForm<JobFormValues, unknown, CreateJobInput>({
    resolver,
    mode: "onSubmit",
    reValidateMode: "onChange",
    // Focus goes to the Error Summary (it links to each field); RHF would otherwise jump to the first field.
    shouldFocusError: false,
    defaultValues: { ...EMPTY_JOB_FORM_VALUES, ...defaultValues },
  });

  // Error Summary: shown after a failed submit or a server error. Focus moves to it once per failed attempt,
  // as soon as it is on screen (errors reach `formState` one render after `onInvalid`).
  const [summaryRequested, setSummaryRequested] = useState(false);
  const [focusSignal, setFocusSignal] = useState(0);
  const summaryRef = useRef<HTMLElement>(null);
  const handled = useRef<{ signal: number; server: unknown }>({ signal: 0, server: undefined });

  useEffect(() => {
    for (const { field, message } of serverErrors ?? []) setError(field, { type: "server", message });
  }, [serverErrors, setError]);

  useEffect(() => {
    const summary = summaryRef.current;
    if (!summary) return;
    const server = serverErrors?.length || formError ? serverErrors : undefined;
    const isNewAttempt = handled.current.signal !== focusSignal || (server && handled.current.server !== server);
    if (!isNewAttempt) return;
    handled.current = { signal: focusSignal, server: server ?? handled.current.server };
    summary.focus();
  });

  const droneCode = useWatch({ control, name: "droneModel" });
  const tankGal = droneModels.data?.find((drone) => drone.code === droneCode)?.tankGal;

  const submit = handleSubmit(
    (input) => {
      if (!submitting) onSubmit(input);
    },
    () => {
      setSummaryRequested(true);
      setFocusSignal((n) => n + 1);
    },
  );

  if (crops.isError || droneModels.isError) {
    return (
      <EmptyState
        kind="error"
        title="Couldn’t load the form"
        description="Check your connection and try again."
        action={
          <Button
            onClick={() => {
              if (crops.isError) void crops.refetch();
              if (droneModels.isError) void droneModels.refetch();
            }}
          >
            Try again
          </Button>
        }
      />
    );
  }

  const summaryItems: ErrorSummaryItem[] = JOB_FORM_FIELD_ORDER.flatMap((name) => {
    const message = errors[name]?.message;
    return message ? [{ name, targetId: fieldId(name), label: JOB_FORM_FIELD_LABELS[name], message }] : [];
  });
  const hasServerFailure = Boolean(serverErrors?.length) || Boolean(formError);
  const showSummary = (summaryRequested || hasServerFailure) && (summaryItems.length > 0 || Boolean(formError));
  const summaryHeadingText = summaryItems.length > 0 ? summaryHeading(summaryItems.length) : (formError ?? "");
  const messageOf = (name: JobFormField) => errors[name]?.message;

  const cropOptions = (crops.data ?? []).map((crop) => ({ value: crop.name, label: crop.name }));
  const droneOptions = (droneModels.data ?? []).map((drone) => ({ value: drone.code, label: drone.name }));

  const actions = (
    <>
      <Button variant="secondary" to={back.to} state={back.state} replace>
        Cancel
      </Button>
      <Button type="submit" disabled={submitting} aria-disabled={submitting || undefined}>
        {submitting ? "Saving…" : submitLabel}
      </Button>
    </>
  );

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className={styles.form} aria-label="Job form">
      {showSummary ? (
        <ErrorSummary
          ref={summaryRef}
          heading={summaryHeadingText}
          items={summaryItems}
          notes={summaryItems.length > 0 && formError ? [formError] : []}
          onSelect={(name) => setFocus(name as JobFormField)}
        />
      ) : null}

      <div className={styles.grid}>
        <TextField
          label="Field name"
          required
          id={fieldId("fieldName")}
          hint={JOB_FORM_HINTS.fieldName}
          error={messageOf("fieldName")}
          {...register("fieldName")}
        />
        <SelectField
          key={`crop-${crops.isPending}`}
          label="Crop"
          required
          id={fieldId("crop")}
          placeholder="Select crop"
          options={cropOptions}
          loading={crops.isPending}
          error={messageOf("crop")}
          {...register("crop")}
        />
        <TextField
          label="Product name"
          required
          id={fieldId("productName")}
          hint={JOB_FORM_HINTS.productName}
          error={messageOf("productName")}
          {...register("productName")}
        />
        <TextField
          label="Application rate (gal/acre)"
          required
          id={fieldId("applicationRate")}
          hint={JOB_FORM_HINTS.applicationRate}
          inputMode="decimal"
          error={messageOf("applicationRate")}
          {...register("applicationRate")}
        />
        <TextField
          label="Area (acres)"
          required
          id={fieldId("areaAcres")}
          hint={JOB_FORM_HINTS.areaAcres}
          inputMode="decimal"
          error={messageOf("areaAcres")}
          {...register("areaAcres")}
        />
        <SelectField
          key={`drone-${droneModels.isPending}`}
          label="Drone model"
          required
          id={fieldId("droneModel")}
          placeholder="Select drone model"
          options={droneOptions}
          loading={droneModels.isPending}
          error={messageOf("droneModel")}
          {...register("droneModel")}
        />
        <TankSizeField tankGal={tankGal} />
        <TextField
          label="Pilot name"
          required
          id={fieldId("pilotName")}
          hint={JOB_FORM_HINTS.pilotName}
          placeholder="Type pilot name"
          error={messageOf("pilotName")}
          {...register("pilotName")}
        />
        <DateField
          label="Scheduled date"
          required
          id={fieldId("scheduledDate")}
          error={messageOf("scheduledDate")}
          {...register("scheduledDate")}
        />
        <TextField
          label="Wind speed (mph) – optional"
          id={fieldId("windMph")}
          hint={JOB_FORM_HINTS.windMph}
          inputMode="decimal"
          placeholder="Optional"
          error={messageOf("windMph")}
          {...register("windMph")}
        />
      </div>

      {isDesktop ? <div className={styles.actions}>{actions}</div> : <BottomActionBar>{actions}</BottomActionBar>}
    </form>
  );
}

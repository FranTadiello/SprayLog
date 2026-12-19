import { useId, useState } from "react";
import { canEdit } from "@spraylog/shared";
import { useLocation } from "react-router-dom";
import type { JobDto } from "@/api";
import { BottomActionBar, Button, IconButton, PageTitle } from "@/components/ui";
import { useMediaQuery } from "@/hooks";
import { mediaQueries } from "@/styles/breakpoints";
import { describeAdvance, formatScheduledDate } from "../utils";
import { AdvanceJobModal } from "./AdvanceJobModal";
import { DeleteJobModal } from "./DeleteJobModal";
import { DetailList, DetailRow } from "./DetailRow";
import { StatBox } from "./StatBox";
import { StatusSteps } from "./StatusStep";
import { CompletionBlockedAlert, WindAlert, WindMissingAlert } from "./WindAlert";
import styles from "./JobDetail.module.css";
import { cx } from "@/lib/cx";

/**
 * Every number shown here comes from the API (`totalGal`, `tankLoads`, ...); nothing is recomputed.
 * The wind alerts are advice for work still ahead, so (as in the Figma) a COMPLETED job shows none.
 * Delete is a trash icon at the right of the title row, for every status. The other actions are one group
 * beside it from 1024px ([advance][Edit], the trash set apart at the end) and the fixed bottom bar (Figma
 * "Split") below it; a COMPLETED job has no bar. Only one layout is rendered, so each control exists once.
 */
export function JobDetail({ job }: { job: JobDto }) {
  const isDesktop = useMediaQuery(mediaQueries.desktop);
  // Edit keeps the list address this job was opened from, so Back from Edit and then from the job reaches the list.
  const { state } = useLocation();
  const blockedReasonId = useId();
  const [advancing, setAdvancing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { droneModel } = job;
  const loads = `${job.tankLoads} ${job.tankLoads === 1 ? "load" : "loads"}`;
  const advance = describeAdvance(job);
  const inProgress = job.status === "IN_PROGRESS";

  const advanceButton = advance ? (
    <Button
      disabled={advance.blocked}
      aria-describedby={advance.blocked ? blockedReasonId : undefined}
      onClick={() => setAdvancing(true)}
    >
      {advance.label}
    </Button>
  ) : null;
  const editButton = canEdit(job.status) ? (
    <Button variant="secondary" to={`/jobs/${job.id}/edit`} state={state}>
      Edit
    </Button>
  ) : null;
  const deleteButton = <IconButton icon="trash" label="Delete job" onClick={() => setDeleting(true)} />;
  const hasBar = !isDesktop && (advanceButton !== null || editButton !== null);

  return (
    <div className={cx(styles.page, hasBar && styles.withBar)}>
      <PageTitle
        className={styles.heading}
        action={
          isDesktop ? (
            <div className={styles.topActions}>
              {advanceButton}
              {editButton}
              <div className={styles.deleteSlot}>{deleteButton}</div>
            </div>
          ) : (
            deleteButton
          )
        }
      >
        {job.fieldName}
      </PageTitle>
      {inProgress && advance?.blocked ? (
        <div className={styles.alert}>
          <CompletionBlockedAlert detailId={blockedReasonId} />
        </div>
      ) : inProgress && job.windMph === null ? (
        <div className={styles.alert}>
          <WindMissingAlert />
        </div>
      ) : job.alert && job.status !== "COMPLETED" ? (
        <div className={styles.alert}>
          <WindAlert alert={job.alert} windMph={job.windMph} />
        </div>
      ) : null}
      <div className={styles.summary}>
        <StatusSteps status={job.status} />
        <div className={styles.totals}>
          <StatBox label="Total product" value={job.totalGal.toFixed(2)} unit="gal" />
          <StatBox
            label="Tank loads"
            value={String(job.tankLoads)}
            unit={`of ${droneModel.tankGal} gal (${droneModel.code})`}
          />
        </div>
        <p className={styles.formula}>
          {job.totalGal.toFixed(2)} gal ÷ {droneModel.tankGal} gal per load, rounded up to {loads}
        </p>
      </div>
      <div className={styles.details}>
        <DetailList>
          <DetailRow label="Crop">{job.crop}</DetailRow>
          <DetailRow label="Product">{job.productName}</DetailRow>
          <DetailRow label="Rate × area">
            {job.applicationRate} gal/ac × {job.areaAcres} ac
          </DetailRow>
          <DetailRow label="Drone">{droneModel.name}</DetailRow>
          <DetailRow label="Pilot">{job.pilotName}</DetailRow>
          <DetailRow label="Scheduled">{formatScheduledDate(job.scheduledDate)}</DetailRow>
          <DetailRow label="Wind">{job.windMph === null ? "Not set" : `${job.windMph} mph`}</DetailRow>
        </DetailList>
      </div>
      {hasBar ? (
        <BottomActionBar split>
          {editButton}
          {advanceButton}
        </BottomActionBar>
      ) : null}
      {advancing ? <AdvanceJobModal job={job} onClose={() => setAdvancing(false)} /> : null}
      {deleting ? <DeleteJobModal job={job} onClose={() => setDeleting(false)} /> : null}
    </div>
  );
}

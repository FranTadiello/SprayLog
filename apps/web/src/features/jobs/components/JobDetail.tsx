import { useId, useState } from "react";
import { canEdit } from "@spraylog/shared";
import type { JobDto } from "@/api";
import { BottomActionBar, Button, PageTitle } from "@/components/ui";
import { useMediaQuery } from "@/hooks";
import { mediaQueries } from "@/styles/breakpoints";
import { describeAdvance, formatScheduledDate } from "../utils";
import { AdvanceJobModal } from "./AdvanceJobModal";
import { DetailList, DetailRow } from "./DetailRow";
import { StatBox } from "./StatBox";
import { StatusSteps } from "./StatusStep";
import { CompletionBlockedAlert, WindAlert, WindMissingAlert } from "./WindAlert";
import styles from "./JobDetail.module.css";

/**
 * Every number shown here comes from the API (`totalGal`, `tankLoads`, ...); nothing is recomputed.
 * The wind alerts are advice for work still ahead, so (as in the Figma) a COMPLETED job shows none.
 * Actions: from 1024px one block at the top right, level with the title; below it the fixed bottom bar
 * (Figma "Stacked"). Only one of the two is rendered, so each button exists once for assistive tech.
 */
export function JobDetail({ job }: { job: JobDto }) {
  const isDesktop = useMediaQuery(mediaQueries.desktop);
  const blockedReasonId = useId();
  const [advancing, setAdvancing] = useState(false);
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
    <Button variant="secondary" to={`/jobs/${job.id}/edit`}>
      Edit
    </Button>
  ) : null;
  const hasActions = advanceButton !== null || editButton !== null;

  return (
    <div className={[styles.page, hasActions && !isDesktop ? styles.withBar : ""].join(" ")}>
      <div className={styles.heading}>
        <PageTitle>{job.fieldName}</PageTitle>
        {hasActions && isDesktop ? (
          <div className={styles.topActions}>
            {advanceButton}
            {editButton}
          </div>
        ) : null}
      </div>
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
      {hasActions && !isDesktop ? (
        <BottomActionBar stacked>
          {advanceButton}
          {editButton ? <div className={styles.barRow}>{editButton}</div> : null}
        </BottomActionBar>
      ) : null}
      {advancing ? <AdvanceJobModal job={job} onClose={() => setAdvancing(false)} /> : null}
    </div>
  );
}

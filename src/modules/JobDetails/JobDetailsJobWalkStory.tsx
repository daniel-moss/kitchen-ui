import { useMemo, useState } from "react";

import { jobById } from "../../data/db";
import { PhoneViewport } from "../../stories/helpers";
import { draftFormValues } from "../NewJobSeriesForm/Job/draftSeed";
import NewJobForm from "../NewJobSeriesForm/Job/NewJobForm";
import { jobRowById } from "../shared/jobRow";
import JobDetails from "./JobDetails";
import { JobWalkContext, JobWalkSettings } from "./jobWalk";

// TEMPORARY — the job walk version of Job Details (Daniel, 2026-12-04). The
// first release keeps production's job walk; these stories show it and the
// Demo app never does. Delete this file, the three JobDetailsJobWalk*.stories
// files, jobWalk.tsx and the "Job Walk" entry in .storybook/preview.js when
// job walk is removed.
//
// Every story but "Draft" opens a COMPLETED job, so the actions a finished
// job offers are visible (Daniel, 2026-12-04). The "Draft" story opens a
// DRAFT: its "Resume draft" opens the job walk "New job" form with the
// draft's values.

interface PageProps extends JobWalkSettings {
  jobId: string;
  mobile: boolean;
}

const Page = ({ jobId, mobile, initialType }: PageProps) => {
  const record = jobRowById(jobId);
  const [formOpen, setFormOpen] = useState(false);
  // A draft's form values ("Resume draft").
  const draft = useMemo(() => {
    const dbJob = jobById(jobId);
    return dbJob == null || dbJob.status !== "draft" ? null : draftFormValues(dbJob);
  }, [jobId]);
  if (record == null) return null;
  const breakpoint = mobile ? "mobile" : "desktop";
  return (
    // A remount per job and type, so every module re-seeds from them.
    <JobWalkContext.Provider value={{ initialType }}>
      <JobDetails
        key={`${jobId}-${initialType ?? ""}`}
        record={record}
        breakpoint={breakpoint}
        onResumeDraft={draft == null ? undefined : () => setFormOpen(true)}
      />
      {draft != null && (
        <NewJobForm
          open={formOpen}
          onClose={() => setFormOpen(false)}
          draft={draft}
          onEditDraft={() => setFormOpen(true)}
          breakpoint={breakpoint}
          withJobWalk
        />
      )}
    </JobWalkContext.Provider>
  );
};

/** The job walk page in the story frame (desktop or the phone viewport). */
export const JobWalkPage = (props: PageProps) => (
  <PhoneViewport>
    <Page {...props} />
  </PhoneViewport>
);

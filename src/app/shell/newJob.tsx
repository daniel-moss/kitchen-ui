import { ReactNode, createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

import NewJobForm from "../../modules/NewJobSeriesForm/Job/NewJobForm";
import { NewJobResult } from "../../modules/NewJobSeriesForm/Job/NewJobForm.types";
import { draftFormValues } from "../../modules/NewJobSeriesForm/Job/draftSeed";
import { hasPermission, jobById, JOBS as DB_JOBS, nextJobId } from "../../data/db";
import type { Job as DbJob } from "../../data/db";
import { formatHash } from "../routing/routes";
import { Breakpoint } from "../../hooks/useIsDesktop";
import { useAppStore } from "../store/AppStore";

// ONE "New job" form for the whole app.
//
// The form is a focus Dialog that portals to <body>, so a single instance can
// serve every entry point — and it has to be a single instance, because the
// entry points are far apart in the tree: the sidebar's Create menu (rendered
// by App), the Jobs list's "New" button (inside JobsPage's top bar) and the
// mobile bottom bar's Create (inside every page's own shell). A context is
// cheaper than threading a callback through fifteen pages.
//
// It also RESUMES a draft (Job Details' "Resume draft", Figma 30866-57849):
// the form opens with the draft's saved values, and what it saves goes back
// into the store — "Save as draft" keeps it a draft, "Create" makes it a job.

const NewJobContext = createContext<() => void>(() => {});
const ResumeDraftContext = createContext<(jobId: string) => void>(() => {});
// Null outside the app, so a module story can fall back to its own behaviour.
const NewRecallContext = createContext<((jobId: string) => void) | null>(null);

/** Opens the app's "New job" form. Safe to call from anywhere inside the app. */
export const useNewJob = () => useContext(NewJobContext);

/** Opens the app's "New job" form with a DRAFT job's saved values. */
export const useResumeDraftJob = () => useContext(ResumeDraftContext);

/**
 * Opens the app's "New job" form as a recall of a job ("Create recall",
 * 2026-12-15). Null outside the app.
 */
export const useNewRecall = () => useContext(NewRecallContext);

export function NewJobProvider({ breakpoint = "auto", children }: { breakpoint?: Breakpoint; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // The draft being resumed, or null for a new job. Kept while the form
  // closes, so its values stay on screen during the closing animation and
  // a later save knows which draft it is.
  const [draftId, setDraftId] = useState<string | null>(null);
  // The job a recall is created from — the form's `origin`.
  const [recallJobId, setRecallJobId] = useState<string | null>(null);
  const { jobById: storeJobById, updateJob, putNewJob } = useAppStore();
  const record = draftId == null ? undefined : storeJobById.get(draftId);

  // The draft's form values: the database job, with the store's session edits
  // for the fields the store keeps. Memoised — the form reseeds when it changes.
  const draft = useMemo(() => {
    const dbJob = draftId == null ? undefined : jobById(draftId);
    if (dbJob == null) return null;
    return draftFormValues(dbJob, {
      priority: record?.priority ?? undefined,
      durationMinutes: record?.durationMinutes ?? undefined,
      assigneeIds: record?.assigneeIds,
      scheduledFor: record?.scheduledFor,
    });
  }, [draftId, record]);

  // Stable, so a memoised consumer (the Jobs table's top bar) does not re-render
  // on every app render.
  const openNewJob = useCallback(() => {
    setDraftId(null);
    setRecallJobId(null);
    setOpen(true);
  }, []);
  const resumeDraft = useCallback((jobId: string) => {
    setDraftId(jobId);
    setRecallJobId(null);
    setOpen(true);
  }, []);
  const newRecall = useCallback((jobId: string) => {
    setDraftId(null);
    setRecallJobId(jobId);
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  // The job the last "Save as draft" saved — the draft toast's "Show" opens
  // its page. A ref: the toast is clicked long after the save.
  const savedDraftId = useRef<string | null>(null);

  // A job the demo made in THIS session is stored whole; the database's own
  // jobs keep their record and take a patch.
  const isSessionJob = (id: string) => !DB_JOBS.some((job) => job.id === id);

  // What the form saved goes to the store:
  // - a NEW form's "Save as draft" adds a new draft job (2026-12-05), so it
  //   shows in the Jobs list and its toast's "Show" can open its page;
  // - a resumed draft the demo made this session is replaced whole;
  // - a resumed database draft keeps the fields the store patches today (the
  //   status, the visit, the duration, the assignees and the priority);
  // - a NEW form's "Create" is not stored yet.
  const save = (result: NewJobResult) => {
    if (draftId != null && !isSessionJob(draftId)) {
      updateJob(draftId, {
        // Leaving a draft is not a status change (`statusChangedAt` stays null).
        status: result.status,
        scheduledFor: result.scheduledFor,
        durationMinutes: result.durationMinutes,
        assigneeIds: result.assigneeIds,
        priority: result.priority,
      });
      savedDraftId.current = draftId;
      return;
    }
    if (draftId == null && result.status !== "draft") return;
    const { details } = result;
    if (details.locationId == null) return; // "Save as draft" requires a location
    const id = draftId ?? nextJobId();
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const nowIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:00`;
    const job: DbJob = {
      id,
      locationId: details.locationId,
      serviceId: details.serviceId,
      serviceName: details.serviceName,
      status: result.status,
      priority: result.priority ?? undefined,
      scheduledFor: result.scheduledFor ?? undefined,
      durationMinutes: result.durationMinutes ?? undefined,
      assigneeIds: result.assigneeIds,
      equipmentIds: details.equipmentIds,
      isEquipmentRequired: details.isEquipmentRequired,
      labelIds: details.labelIds,
      type: details.type,
      recallToId: details.recallToId,
      branchId: details.branchId,
      sourceId: details.sourceId,
      sourceRef: details.sourceRef,
      receivedAt: details.receivedAt,
      // Leaving a draft is not a status change.
      statusChangedAt: null,
      completedAt: null,
      createdAt: jobById(id)?.createdAt ?? nowIso,
      lastModifiedAt: nowIso,
      reporter: details.reporter,
      pointOfContact: details.pointOfContact,
    };
    putNewJob(job, { reason: details.reasonForCall, tech: details.techInstructions });
    savedDraftId.current = id;
  };

  // The draft toast's "Show": the saved draft's Job Details page.
  const showDraft = () => {
    if (savedDraftId.current == null) return;
    window.location.hash = formatHash({ kind: "object", object: "job", id: savedDraftId.current });
  };

  return (
    <NewJobContext.Provider value={openNewJob}>
      <ResumeDraftContext.Provider value={resumeDraft}>
        <NewRecallContext.Provider value={newRecall}>
        {children}
        <NewJobForm
          open={open}
          onClose={close}
          draft={draft}
          origin={recallJobId != null ? { kind: "recall", jobId: recallJobId } : undefined}
          // Below Jobs Create = Full the user may only save a draft
          // (production: creating a non-draft job needs Full; Daniel,
          // 2026-12-15). Read at render time.
          isDraftOnly={!hasPermission("jobs", "create", "full")}
          onSavedAsDraft={save}
          onCreated={save}
          // The form closes itself on Create and on "Save as draft" and shows
          // its own toast; the draft toast's "Show" opens the draft's page.
          onShowDraft={showDraft}
          breakpoint={breakpoint}
        />
        </NewRecallContext.Provider>
      </ResumeDraftContext.Provider>
    </NewJobContext.Provider>
  );
}

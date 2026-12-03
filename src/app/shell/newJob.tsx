import { ReactNode, createContext, useCallback, useContext, useMemo, useState } from "react";

import NewJobForm from "../../modules/NewJobSeriesForm/Job/NewJobForm";
import { NewJobResult } from "../../modules/NewJobSeriesForm/Job/NewJobForm.types";
import { draftFormValues } from "../../modules/NewJobSeriesForm/Job/draftSeed";
import { jobById } from "../../data/db";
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

/** Opens the app's "New job" form. Safe to call from anywhere inside the app. */
export const useNewJob = () => useContext(NewJobContext);

/** Opens the app's "New job" form with a DRAFT job's saved values. */
export const useResumeDraftJob = () => useContext(ResumeDraftContext);

export function NewJobProvider({ breakpoint = "auto", children }: { breakpoint?: Breakpoint; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // The draft being resumed, or null for a new job. Kept while the form
  // closes, so its values stay on screen during the closing animation and
  // the draft toast's "Edit" can reopen the same draft.
  const [draftId, setDraftId] = useState<string | null>(null);
  const { jobById: storeJobById, updateJob } = useAppStore();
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
    setOpen(true);
  }, []);
  const resumeDraft = useCallback((jobId: string) => {
    setDraftId(jobId);
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  // What a resumed draft saved goes back to its job. The store keeps the
  // status, the visit, the duration, the assignees and the priority today; the
  // rest of the form's values are not stored yet. A new job's result is not
  // stored at all (the store cannot add jobs).
  const save = (result: NewJobResult) => {
    if (draftId == null) return;
    updateJob(draftId, {
      // Leaving a draft is not a status change (`statusChangedAt` stays null).
      status: result.status,
      scheduledFor: result.scheduledFor,
      durationMinutes: result.durationMinutes,
      assigneeIds: result.assigneeIds,
      priority: result.priority,
    });
  };

  return (
    <NewJobContext.Provider value={openNewJob}>
      <ResumeDraftContext.Provider value={resumeDraft}>
        {children}
        <NewJobForm
          open={open}
          onClose={close}
          draft={draft}
          onSavedAsDraft={save}
          onCreated={save}
          // The form closes itself on Create and on "Save as draft" and shows
          // its own toast; the draft toast's "Edit" action reopens it — on the
          // same draft when one was being resumed.
          onEditDraft={() => setOpen(true)}
          breakpoint={breakpoint}
        />
      </ResumeDraftContext.Provider>
    </NewJobContext.Provider>
  );
}

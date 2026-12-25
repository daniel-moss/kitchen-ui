import { useCallback, useEffect, useRef, useState } from "react";

import Button from "../../components/Button/Button";
import DisplayModule from "../../components/DisplayModule/DisplayModule";
import EmptyState from "../../components/EmptyState/EmptyState";
import IconButton from "../../components/IconButton/IconButton";
import Segment from "../../components/SegmentedControl/Segment";
import SegmentedControl from "../../components/SegmentedControl/SegmentedControl";
import HoverTooltip from "../../components/Tooltip/HoverTooltip";

import ChargesConcept, { ChargesConceptNumber } from "./ChargesModule/ChargesConcept";
import ChargesSegment, { type ChargesTestSetup } from "./Charges/ChargesSegment";
import type { LineEquipment } from "./Charges/lineEquipment";
import { Equipment } from "./equipment";
import FormsModule, { FormsLog } from "./FormsModule";
import NotesForm from "./NotesForm";
import SignatureModule, { SignatureData, SignatureResult, SignatureState } from "./SignatureModule";
import { useJobTexts } from "./jobWork";
import { COMPANY, jobById } from "../../data/db";
import WorkSummaryForm from "./WorkSummaryForm";
import useSummaryGenerator from "./summaryGenerator";

import type { ChargeGroup } from "../../data/db";
import type { LaborItem } from "../../data/db/types";
import { useCurrentJobId } from "./currentJob";

import styles from "./SummaryPanel.module.scss";

// ---- module header button --------------------------------------------------

const EditButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <HoverTooltip text={label}>
    <IconButton icon="pen" variant="ghost" size="md" aria-label={label} onClick={onClick} />
  </HoverTooltip>
);

// The Signature module is filled by the COMPLETE-JOB flow: signing the pad
// gives the `collected` state, "Skip and complete" the `skipped` one with its
// reason. Until the job is completed there is nothing to show (Daniel,
// 2026-08-07 — it used to be pinned to "Not collected", which is why signing
// never reached the module).
const signatureView = (result?: SignatureResult): { state: SignatureState; data?: SignatureData } => {
  if (result == null || result.state === "bypassed") return { state: "notCollected" };
  if (result.state === "collected") {
    return { state: "collected", data: { signedBy: result.signedBy, date: result.date, ink: result.ink } };
  }
  return { state: "skipped", data: { signedBy: "", date: result.date, skipReason: result.skipReason } };
};

// The "Summary" tab (Figma 23824-25409): a segmented Tech work / Charges /
// Signature control. Tech work holds the Forms, Work summary and Notes-to-
// dispatcher modules.
export default function SummaryPanel({
  mobile = false,
  charges,
  chargesTotal,
  jobEquipment = [],
  signature,
  onFormsLog,
  onTextLog,
  isPublicView = false,
  readOnly = false,
  chargesReadOnly = readOnly,
  finalizedEdit = false,
  formsAddLocked = false,
  isDraft = false,
  onAddLaborRate,
  laborRates,
  chargesConcept,
  lineEquipment,
  chargesTest,
}: {
  /** A "Charges only" user-testing build: opens on Charges with these lines and locks. */
  chargesTest?: ChargesTestSetup;
  mobile?: boolean;
  /**
   * The job's charges and their total — derived from the job (db/jobCharges).
   * No longer read here since the Charges segment keeps its own saved lines
   * (2026-11-13); kept for the callers.
   */
  charges: ChargeGroup[];
  chargesTotal: string;
  /** The job's live Equipment-module list — the Service call form reads it. */
  jobEquipment?: Equipment[];
  /**
   * What the Complete-job flow collected. Without it the module reads
   * "Not collected" — completing the job is the only thing that fills it
   * (Daniel, 2026-08-07).
   */
  signature?: SignatureResult;
  /** One Activity log per Forms-module change (Figma 24592-40934). */
  onFormsLog?: (log: FormsLog) => void;
  /**
   * Work summary / Notes to dispatcher(s) edits. Both are single TextArea
   * properties, so they take the general update-log shape (Figma 24489-50029):
   * "{user} updated {property}" over the old → new diff.
   */
  onTextLog?: (property: string, oldValue: string, newValue: string) => void;
  /**
   * The job's PUBLIC view (Figma 27042-26755): Tech work + Signature only — no
   * "Charges", which has no public design yet (Daniel, 2026-10-20). Tech work
   * holds the public completed Forms and the Work summary when one was
   * written, both read-only; no "Notes to dispatcher(s)". Signature is
   * unchanged. Default false.
   */
  isPublicView?: boolean;
  /**
   * Finalized / Cancelled job: every module stays, but nothing edits — no
   * pencils, no plus buttons, no row menus that change anything, no Generate
   * and no "Forms updated" banner. Default false.
   */
  readOnly?: boolean;
  /** The Charges segment's own read-only (its status and permission rule). Default `readOnly`. */
  chargesReadOnly?: boolean;
  /** A Finalized job, "Jobs Edit" = Full: the line items keep a narrowed Edit and Notes keep Edit. */
  finalizedEdit?: boolean;
  /** A Completed job: the Forms module has no "Add forms" plus (rows stay editable). */
  formsAddLocked?: boolean;
  /**
   * A DRAFT job (Figma 23821-17148, 2026-12-03): no SegmentedControl and only
   * the "Tech work" content — and of it only the Forms module (read-only: forms
   * are added in the "New job" form). Charges cannot exist on a draft, and the
   * work summary / notes belong to a job being worked. Default false.
   */
  isDraft?: boolean;
  /** Charges: the "Labor rates" plus — the app's "New labor rate" form. */
  onAddLaborRate?: () => void;
  /** Charges: the pricebook rates the Labor rates plus lists (the app's store). */
  laborRates?: LaborItem[];
  /** A user-testing build: opens on Charges and shows this concept in place of its module. */
  chargesConcept?: ChargesConceptNumber;
  /** Charges: the job's live equipment for "Equipment attribution", with its "Add equipment". */
  lineEquipment?: LineEquipment;
}) {
  const [sub, setSub] = useState(chargesConcept != null || chargesTest != null ? "charges" : "tech-work");
  // A bypass turned on while Signature is open falls back to Tech work.
  const view = isDraft || (sub === "signature" && COMPANY.bypassJobSignature) ? "tech-work" : sub;

  // ---- Work summary (Figma 21833-91131) ----
  // Seeded from the DATABASE (2026-10-20): a completed or finalized job comes
  // with the summary its tech wrote (`workSummary` — empty for a job not yet
  // worked). It used to start empty on every job, so a finished job showed the
  // Generate button instead of what was done.
  // Kept per job in the app store since 2026-11-14 (`jobWork.ts`), so the
  // "Hold job" Detailed flow writes the same summary and notes.
  const jobId = useCurrentJobId();
  const { summary, setSummary, notes, setNotes } = useJobTexts(jobId);
  const [summaryOpen, setSummaryOpen] = useState(false);
  // Which forms revision the current summary was written from, and where the
  // forms are now. Different → the "Forms updated" banner.
  const [summaryRevision, setSummaryRevision] = useState(0);
  const [formsRevision, setFormsRevision] = useState(0);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  // Generate from the module's own empty state — it writes straight into the
  // saved summary (there is no field to type into here).
  const inlineGen = useSummaryGenerator(setSummary);

  // ---- Notes to dispatcher(s) (Figma 21820-59549) ----
  const [notesOpen, setNotesOpen] = useState(false);

  const [formsDone, setFormsDone] = useState({ all: false, any: false });

  // FormsModule reports through effects — a new function identity every render
  // would make it report in a loop.
  const handleFormsRevision = useCallback((revision: number) => setFormsRevision(revision), []);

  // Saving (from the form or the inline Generate) marks the summary current.
  const acceptSummary = (text: string) => {
    if (text !== summary) onTextLog?.("Work summary", summary, text);
    setSummary(text);
    setSummaryRevision(formsRevision);
    setBannerDismissed(false);
  };

  // Generating writes straight into the saved summary, one character per tick.
  // So the log cannot be written per write — the text before the run is kept
  // here and logged once, when the typewriter finishes (phase back to idle).
  const genFrom = useRef<string | null>(null);
  const generateInline = () => {
    genFrom.current = summary;
    inlineGen.generate();
    setSummaryRevision(formsRevision);
    setBannerDismissed(false);
  };
  useEffect(() => {
    if (inlineGen.phase !== "idle" || genFrom.current == null) return;
    const before = genFrom.current;
    genFrom.current = null;
    if (before !== summary) onTextLog?.("Work summary", before, summary);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inlineGen.phase]);

  // The company uses forms (Demo settings → Forms). Off: no Forms module, no
  // Generate, no "Forms updated" banner — the summary is written by hand.
  const formsOn = COMPANY.featureFormsEnabled;

  // The forms moved on after the summary was written (Figma 24268-68841).
  const formsMovedOn = formsOn && !readOnly && summary !== "" && formsRevision !== summaryRevision && !bannerDismissed;

  // The four Work summary bodies (Figma 21833-91133 / 23866-10982 /
  // 23867-11398 / 24268-68842).
  const summaryBody =
    summary !== "" ? (
      <p className={styles.paragraph}>{summary}</p>
    ) : readOnly ? (
      // Nothing was written and nothing can be any more — no Generate, no
      // "complete the forms" hint (no Figma state yet — flagged).
      <EmptyState caption="No work summary" />
    ) : !formsOn ? (
      // No forms to generate from — written by hand through the pencil (no
      // Figma state — flagged; the wording follows the Notes module's).
      <EmptyState caption="No work summary here yet" />
    ) : formsDone.any ? (
      // ONE completed form is enough to generate from (Daniel, 2026-08-07).
      <div className={styles.generateBody}>
        <Button
          variant="subtle"
          size="lg"
          leftIcon="wand-magic-sparkles"
          isDisabled={inlineGen.busy}
          isProcessing={inlineGen.phase === "thinking"}
          onClick={generateInline}
        >
          Generate summary
        </Button>
        <p className={styles.generateCaption}>Roopairs will write summary based on completed forms</p>
      </div>
    ) : (
      // At least one form is not completed → generation is not offered.
      <EmptyState caption="Complete the forms to enable AI generation or fill out manually" />
    );

  return (
    <div className={styles.panel}>
      {/* SegmentedControl, not tabs (Daniel, 2026-10-04): these three switch
          between views of the Summary itself. */}
      {!isDraft && (
      <SegmentedControl size="lg" isFullWidth value={view} onChange={setSub}>
        <Segment value="tech-work">Tech work</Segment>
        {!isPublicView && <Segment value="charges">Charges</Segment>}
        {/* Only while the company collects signatures (Figma 23825-13216). */}
        {!COMPANY.bypassJobSignature && <Segment value="signature">Signature</Segment>}
      </SegmentedControl>
      )}

      {view === "charges" && chargesConcept != null && jobById(jobId) != null ? (
        <ChargesConcept concept={chargesConcept} job={jobById(jobId)!} mobile={mobile} />
      ) : view === "charges" && jobById(jobId) != null ? (
        // The Charges segment (Figma 29380-42876, 2026-11-13) — it replaced the
        // labor-only ChargesTab. It reads and saves its own lines.
        <ChargesSegment
          job={jobById(jobId)!}
          mobile={mobile}
          readOnly={chargesReadOnly}
          finalizedEdit={finalizedEdit}
          laborRates={laborRates}
          onAddLaborRate={onAddLaborRate}
          lineEquipment={lineEquipment}
          initialLines={chargesTest?.lines}
          {...(chargesTest != null && { editingLocks: chargesTest.editingLocks })}
        />
      ) : view === "signature" ? (
        <SignatureModule {...signatureView(signature)} />
      ) : (
        <>
          {/* Forms (Figma 21816-30805) — the full module: Public/Private
              groups, per-state rows + menus, rename/duplicate/visibility
              flows, and the Add-forms select list. */}
          {formsOn && (
            <FormsModule
              mobile={mobile}
              jobEquipment={jobEquipment}
              onCompletionChange={setFormsDone}
              onFormsRevision={handleFormsRevision}
              onLog={onFormsLog}
              isPublicView={isPublicView}
              readOnly={readOnly}
              addLocked={formsAddLocked}
            />
          )}

          {/* Work summary — 4 states (filled / generate / incomplete forms /
              forms updated). The pencil always opens the edit form. Public
              view: the saved paragraph only, no pencil — and no module while
              nothing was written ("Only shown if work summary provided"). */}
          {isDraft ? null : isPublicView ? (
            summary !== "" && <DisplayModule title="Work summary" content={<p className={styles.paragraph}>{summary}</p>} />
          ) : (
          <DisplayModule
            title="Work summary"
            slotRight={readOnly ? undefined : <EditButton label="Edit" onClick={() => setSummaryOpen(true)} />}
            status={formsMovedOn ? "warning" : "none"}
            banner={
              formsMovedOn
                ? {
                    children: "Forms updated. Update the summary?",
                    ctaLabel: "Update",
                    ctaIcon: "wand-magic-sparkles",
                    ctaOnClick: generateInline,
                    onDismiss: () => setBannerDismissed(true),
                  }
                : undefined
            }
            // Only the saved paragraph uses the module's 16px body padding —
            // the Generate block and the EmptyState bring their own.
            // The EmptyStates and the Generate block bring their own padding.
            bodyPadded={summary !== ""}
            content={summaryBody}
          />
          )}

          {/* Notes to dispatcher(s) — filled paragraph or the empty state.
              The pencil opens the edit form in both (Figma, 2026-08-06). Never
              in the public view — the notes are internal. */}
          {!isPublicView && !isDraft && (
          <DisplayModule
            title="Notes to dispatcher(s)"
            // Also on a Finalized job with "Jobs Edit" = Full (2026-12-25).
            slotRight={readOnly && !finalizedEdit ? undefined : <EditButton label="Edit" onClick={() => setNotesOpen(true)} />}
            bodyPadded={notes !== ""}
            content={notes !== "" ? <p className={styles.paragraph}>{notes}</p> : <EmptyState caption="No notes here yet" />}
          />
          )}

          <WorkSummaryForm
            open={summaryOpen}
            onClose={() => setSummaryOpen(false)}
            value={summary}
            onSave={acceptSummary}
            canGenerate={formsDone.any}
            showGenerate={formsOn}
            mobile={mobile}
          />
          <NotesForm
            open={notesOpen}
            onClose={() => setNotesOpen(false)}
            value={notes}
            onSave={(next) => {
              if (next !== notes) onTextLog?.("Notes to dispatcher(s)", notes, next);
              setNotes(next);
            }}
            mobile={mobile}
          />
        </>
      )}
    </div>
  );
}

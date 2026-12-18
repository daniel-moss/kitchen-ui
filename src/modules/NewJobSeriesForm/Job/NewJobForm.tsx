import { useEffect, useMemo, useRef, useState } from "react";

import Button from "../../../components/Button/Button";
import Dialog from "../../../components/Dialog/Dialog";
import { Divider } from "../../../components/Divider/Divider";
import HoverHint from "../../../components/Hint/HoverHint";
import { Icon } from "../../../components/Icon/Icon";
import StepItem from "../../../components/StepItemGroup/StepItem";
import StepItemGroup from "../../../components/StepItemGroup/StepItemGroup";
import { toast } from "../../../components/Toast/Toaster";
import useIsDesktop from "../../../hooks/useIsDesktop";
import { semanticIcons } from "../../../styles/semanticIcons";

import { BRANCHES, COMPANY, equipmentById, estimateById, jobById, JOB_FORMS, JOB_LABELS } from "../../../data/db";
import { JobContact } from "../../../data/db/types";

import { defaultBillingOf, isBillingValid } from "../../shared/billing";
import AssigneesModule from "./AssigneesModule";
import BillingIntentionModule from "./BillingIntentionModule";
import { BillingSelection } from "./BillingIntentionModule.types";
import EstimateCard from "./EstimateCard";
import { estimateFormValues } from "./estimateSeed";
import EquipmentModule, { equipmentRowOf } from "./EquipmentModule";
import { ManagedFile } from "../../AddFilesForm/files";

import FilesModule from "./FilesModule";
import FormsModule from "./FormsModule";
import { FormPick } from "./FormsModule.types";
import JobContactsModule from "./JobContactsModule";
import { JobContactsSelection, SelectedContact } from "./JobContactsModule.types";
import { InheritedFrom } from "../../shared/inheritedFrom";
import { BranchMode, isJobPropertiesValid, JobProperties } from "../../shared/jobProperties";
import JobPropertiesModule from "./JobPropertiesModule";
import LabelsModule from "./LabelsModule";
import RecalledJobCard from "./RecalledJobCard";
import { recallFormValues } from "./recallSeed";
import ScheduleDetailsModule, { isScheduleValid } from "./ScheduleDetailsModule";
import { ScheduleSelection } from "./ScheduleDetailsModule.types";
import ServiceDetailsModule, { serviceNameOf, serviceOf } from "./ServiceDetailsModule";
import { ServiceDetails } from "./ServiceDetailsModule.types";
import TypeModule from "./TypeModule";
import { JobTypeSelection, jobTypeFromOrigin } from "./TypeModule.types";
import LocationModule from "./LocationModule";
import { SelectedLocation } from "./LocationModule.types";
import { CURRENT_USER } from "./newJobData";
import styles from "./NewJobForm.module.scss";
import { NewJobDetails, NewJobFormProps, NewJobResult } from "./NewJobForm.types";

// "New Job" Form — the three-step job creation flow (Figma «"New Job" Form —
// Next Update»; the series flow is deferred). This is the SHELL: Dialog
// `focus` owns the header, the step stack, and the action bar (Cancel/Back ·
// Save as draft · Next/Create); the step bodies are placeholders that the
// real modules replace one by one.
//
// Behavior (from the Figma dev notes):
// - No jumping forward: only "Next" advances. Completed steps ARE clickable
//   to go back (Daniel, 2026-09-07).
// - "Save as draft" exists on the Service step only; disabled until "Reason
//   for call" is filled, with a Hint explaining why.
// - The Service step needs Reason for call, Service AND Type to go on (Type
//   has no default; a missing one reads "Choose Type", the RadioGroup default — Daniel, 2026-12-03, copy 2026-12-04).
//   "Save as draft" needs only the reason, so a draft may lack the others.
// - Dismissing warns (Prompt) only while the form holds unsaved changes.
// - `isDraftOnly` (Jobs Create below Full, 2026-12-15): Details + Service
//   only, and the last step's primary action is "Save as draft" — a missing
//   reason shows the field's error instead of the Hint.
// - Created from an ESTIMATE (`origin`, Figma page 24587-37913): the form opens
//   with the estimate's values, the "From estimate" card shows on Details, the
//   location, the branch and the service are locked, and "Similar jobs" never
//   shows.
// - Created from a JOB ("Create recall", `origin`, Figma page 24213-35852): the
//   same, with the recalled job's values and its "Recall to" card. The
//   location, the source with its ID and the service are locked; the branch
//   stays editable.

const STEPS = ["Details", "Service", "Schedule"] as const;

// The Job properties defaults (the dev notes): today, the current user,
// Direct source, and the lone branch when there is exactly one.
const defaultJobProps = (): JobProperties => ({
  jobId: "",
  branchId: BRANCHES.length === 1 ? BRANCHES[0].id : null,
  sourceId: "direct",
  sourceRef: "",
  dateReceived: new Date(),
  receivedById: CURRENT_USER.id,
});

const NO_CONTACTS: JobContactsSelection = {
  reporter: null,
  siteSupervisor: null,
};

// "Schedule now" is selected by default (the dev note on the radios).
const defaultSchedule = (): ScheduleSelection => ({
  mode: "now",
  date: null,
  time: null,
  durationMinutes: null,
  durationInherited: false,
});

const defaultServiceDetails = (): ServiceDetails => ({
  serviceId: null,
  priority: null,
  priorityAdjusted: false,
  techInstructions: "",
});

/** The picked visit as ISO — the date plus the "9:00 AM" time label. */
const visitIso = (schedule: ScheduleSelection): string | null => {
  if (schedule.date == null || schedule.time == null) return null;
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(schedule.time.trim());
  if (match == null) return null;
  const visit = new Date(schedule.date);
  const hours = (parseInt(match[1], 10) % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0);
  visit.setHours(hours, parseInt(match[2], 10), 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  // Local wall time, like every db date (no "Z").
  return `${visit.getFullYear()}-${pad(visit.getMonth() + 1)}-${pad(visit.getDate())}T${pad(visit.getHours())}:${pad(visit.getMinutes())}:00`;
};

/** A date as local wall time without "Z" — the db's date format. */
const localIso = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
};

export default function NewJobForm({
  open,
  onClose,
  onCreated,
  onSavedAsDraft,
  onShowDraft,
  draft = null,
  breakpoint = "auto",
  withJobWalk = false,
  origin,
  isDraftOnly = false,
}: NewJobFormProps) {
  const [step, setStep] = useState(0);
  // Draft-only: Details + Service, no Schedule (see `isDraftOnly`).
  const steps = isDraftOnly ? STEPS.slice(0, 2) : STEPS;
  const [showReasonError, setShowReasonError] = useState(false);
  // The estimate or the job this job is created from, and the values the form
  // opens with: a draft's, or the parent's.
  const estimate = origin?.kind === "estimate" ? estimateById(origin.estimateId) : undefined;
  const recalledJob = origin?.kind === "recall" ? jobById(origin.jobId) : undefined;
  const inheritedFrom: InheritedFrom | undefined =
    estimate != null ? "estimate" : recalledJob != null ? "recalledJob" : undefined;
  const seed = useMemo(
    () =>
      draft ??
      (estimate != null ? estimateFormValues(estimate) : recalledJob != null ? recallFormValues(recalledJob) : null),
    [draft, estimate, recalledJob],
  );
  const branchMode: BranchMode = estimate == null ? "editable" : estimate.branchId == null ? "hidden" : "inherited";
  const isSourceInherited = recalledJob != null;
  const isDesktop = useIsDesktop(breakpoint);
  // The Service step's "Reason for call" — lifted here because the action
  // bar's Save-as-draft gate reads it.
  const [reasonForCall, setReasonForCall] = useState("");
  const [serviceDetails, setServiceDetails] = useState<ServiceDetails>(defaultServiceDetails);
  const [showServiceErrors, setShowServiceErrors] = useState(false);
  const [location, setLocation] = useState<SelectedLocation | null>(null);
  const [billing, setBilling] = useState<BillingSelection>({
    intention: null,
    billingClientId: null,
  });
  const [jobProps, setJobProps] = useState<JobProperties>(defaultJobProps);
  const [labels, setLabels] = useState<string[]>([]);
  const [equipmentIds, setEquipmentIds] = useState<string[]>([]);
  const [isEquipmentRequired, setIsEquipmentRequired] = useState(false);
  const [jobType, setJobType] = useState<JobTypeSelection>(() => jobTypeFromOrigin(origin));
  const [contacts, setContacts] = useState<JobContactsSelection>(NO_CONTACTS);
  const [formPicks, setFormPicks] = useState<FormPick[]>([]);
  const [files, setFiles] = useState<ManagedFile[]>([]);
  const [schedule, setSchedule] = useState<ScheduleSelection>(defaultSchedule);
  const [assignees, setAssignees] = useState<number[]>([]);
  const [showScheduleErrors, setShowScheduleErrors] = useState(false);
  // Flipped by a blocked "Next"; the fields then show their errors live.
  const [showDetailsErrors, setShowDetailsErrors] = useState(false);
  // A resumed draft (or a parent's values): what the form opened with, so
  // dismissing an UNCHANGED form does not ask "Discard changes?" (there is nothing to lose).
  const [draftSnapshot, setDraftSnapshot] = useState<string | null>(null);
  // Seeding the service must not let the service's default duration overwrite
  // the seeded one (the pre-fill effect below fires on that change).
  const keepDraftDuration = useRef(false);
  const snapshot = () =>
    JSON.stringify([location?.id, billing, jobProps, labels, equipmentIds, isEquipmentRequired, jobType, contacts, files.length, schedule, assignees, reasonForCall, serviceDetails]);
  // Anything filled = dismissing warns (a seeded form: anything CHANGED).
  const isDirty = seed != null && draftSnapshot != null ? snapshot() !== draftSnapshot : location != null;

  const detailsValid = location != null && isBillingValid(billing, location.clientId) && isJobPropertiesValid(jobProps, branchMode, isSourceInherited);

  // Picking a location auto-populates the billing intention: the location's
  // default wins, then the client's, then "Bill to this location". Changing
  // the location re-populates.
  const applyLocation = (next: SelectedLocation) => {
    // A blocked "Next" before any location only complained about the
    // location. Picking one reveals the other modules — they start CLEAN,
    // not pre-invalid; the next "Next" judges them fresh.
    if (location == null) setShowDetailsErrors(false);
    // A location change clears the data that belongs to the old location —
    // the "Change location?" Prompt warned about it (equipment for now; the
    // job contacts join when their module lands).
    if (location != null && next.id !== location.id) {
      setEquipmentIds([]);
      setJobType(jobTypeFromOrigin(origin));
      setContacts(NO_CONTACTS);
    }
    setLocation(next);
    setBilling(billingFor(next));
  };

  // The billing a location pre-selects: the location's default wins, then the
  // client's, then "Bill to this location".
  const billingFor = (next: SelectedLocation): BillingSelection => defaultBillingOf(next.id, next.clientId);

  // What a location change would update — the "Change location?" Prompt list,
  // in the Figma order (23809-16984). Billing intention is UPDATED (re-picked
  // for the new location), the rest is cleared (Daniel, 2026-12-05). Forms
  // count only when some come from the equipment, which the change clears.
  const updatedByLocation = (next: SelectedLocation): string[] => {
    const nextBilling = billingFor(next);
    return [
      ...(nextBilling.intention !== billing.intention || nextBilling.billingClientId !== billing.billingClientId
        ? ["Billing intention"]
        : []),
      ...(contacts.reporter ? ["Job reporter"] : []),
      ...(contacts.siteSupervisor ? ["Site supervisor"] : []),
      ...(equipmentIds.length > 0 ? ["Equipment"] : []),
      ...(formPicks.some((pick) => pick.requiredBy === "equipment") ? ["Forms"] : []),
    ];
  };

  // "Resume draft": an opening form takes the draft's values and starts on the
  // first step, Details, like a new job (Daniel, 2026-12-03). A job created from
  // an estimate or a job opens with the parent's values the same way.
  useEffect(() => {
    if (!open || seed == null) return;
    keepDraftDuration.current = true;
    setLocation(seed.location);
    setBilling(seed.billing);
    setJobProps(seed.jobProps);
    setLabels(seed.labels);
    setEquipmentIds(seed.equipmentIds);
    setIsEquipmentRequired(seed.isEquipmentRequired);
    setJobType(seed.jobType);
    setContacts(seed.contacts);
    setReasonForCall(seed.reasonForCall);
    setServiceDetails(seed.serviceDetails);
    setSchedule(seed.schedule);
    setAssignees(seed.assignees);
    setStep(0);
    setDraftSnapshot(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, seed]);
  // The snapshot is taken once the seeded values (and the required forms they
  // pull in) have settled — one render after the seed.
  useEffect(() => {
    if (open && seed != null && draftSnapshot == null && location != null) setDraftSnapshot(snapshot());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  });

  // A closed form reopens fresh.
  useEffect(() => {
    if (!open) {
      setDraftSnapshot(null);
      setStep(0);
      setLocation(null);
      setBilling({ intention: null, billingClientId: null });
      setJobProps(defaultJobProps());
      setLabels([]);
      setEquipmentIds([]);
      setIsEquipmentRequired(false);
      setJobType(jobTypeFromOrigin(origin));
      setContacts(NO_CONTACTS);
      setFormPicks([]);
      setFiles([]);
      setSchedule(defaultSchedule());
      setAssignees([]);
      setShowScheduleErrors(false);
      setShowDetailsErrors(false);
      setReasonForCall("");
      setServiceDetails(defaultServiceDetails());
      setShowServiceErrors(false);
      setShowReasonError(false);
    }
  }, [open]);

  // "Next" validates the current step: a blocked step shows its errors and
  // stays (the missing-value states across the modules are the signal).
  // Type is required too (Daniel, 2026-12-03) — "Save as draft" is not.
  const serviceValid =
    reasonForCall.trim() !== "" &&
    serviceDetails.serviceId != null &&
    jobType.type != null &&
    // Recall needs the job it recalls ("Choose Recall to", Figma 2026-12-04).
    (jobType.type !== "recall" || jobType.recallJobId != null);

  // Picking a service pre-fills the Schedule step's duration from the
  // service's default (Figma 17241-70803, "Inherited From The Service"): the
  // field auto-populates and shows the "Pre-filled…" help text until the user
  // adjusts it. A service without a default duration clears the pre-fill
  // instead. Keyed on the service ID, so it never fires on mount (null) and
  // overwrites an adjusted value only when the service actually changes —
  // the same overwrite rule Priority uses.
  useEffect(() => {
    if (serviceDetails.serviceId == null) return;
    if (keepDraftDuration.current) {
      keepDraftDuration.current = false;
      return;
    }
    const defaultDuration = serviceOf(serviceDetails.serviceId)?.defaultDurationMinutes ?? null;
    setSchedule((s) => ({
      ...s,
      durationMinutes: defaultDuration,
      durationInherited: defaultDuration != null,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceDetails.serviceId]);

  // Forms required by the picked service or equipment auto-JOIN the picks
  // (public, not removable) and leave again when their trigger goes away.
  useEffect(() => {
    // Forms off (Demo settings): nothing joins — the job gets no forms.
    const required: FormPick[] = !COMPANY.featureFormsEnabled ? [] : JOB_FORMS.flatMap((form): FormPick[] => {
      if (serviceDetails.serviceId != null && form.requiredForServiceIds?.includes(serviceDetails.serviceId)) {
        return [
          {
            key: `required-${form.id}`,
            formId: form.id,
            requiredFor: serviceNameOf(serviceDetails.serviceId),
            requiredBy: "service" as const,
            visibility: "public" as const,
          },
        ];
      }
      const trigger = equipmentIds
        .map((id) => equipmentById(id) ?? equipmentRowOf(id))
        .find((row) => row != null && form.requiredForEquipmentCategories?.includes(row.category));
      if (trigger) {
        return [
          {
            key: `required-${form.id}`,
            formId: form.id,
            requiredFor: trigger.displayName,
            requiredBy: "equipment" as const,
            visibility: "public" as const,
          },
        ];
      }
      return [];
    });
    setFormPicks((current) => {
      const kept = current.filter(
        (pick) => pick.requiredFor == null || required.some((row) => row.formId === pick.formId),
      );
      const missing = required.filter((row) => !kept.some((pick) => pick.requiredFor != null && pick.formId === row.formId));
      return missing.length > 0 || kept.length !== current.length ? [...kept, ...missing] : current;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceDetails.serviceId, equipmentIds.join(",")]);

  const next = () => {
    if (step === 0 && !detailsValid) {
      setShowDetailsErrors(true);
      return;
    }
    if (step === 1 && !serviceValid) {
      setShowServiceErrors(true);
      return;
    }
    setStep((current) => Math.min(steps.length - 1, current + 1));
  };

  // Everything else the form holds, as database job fields — so the caller
  // can store a NEW job (the demo app adds a new draft to its jobs).
  const detailsOf = (): NewJobDetails => {
    const contactOf = (contact: SelectedContact | null): JobContact | undefined =>
      contact == null ? undefined : { name: contact.name, phone: contact.phone, email: contact.email, isEphemeral: true };
    const type = jobType.type === "new" || jobType.type === "recall" ? jobType.type : undefined;
    return {
      locationId: location?.id ?? null,
      serviceId: serviceDetails.serviceId ?? undefined,
      serviceName: serviceDetails.serviceId == null ? undefined : serviceNameOf(serviceDetails.serviceId),
      type,
      recallToId: type === "recall" ? (jobType.recallJobId ?? undefined) : undefined,
      labelIds: labels
        .map((name) => JOB_LABELS.find((row) => row.name === name)?.id)
        .filter((id): id is string => id != null),
      equipmentIds,
      isEquipmentRequired,
      branchId: jobProps.branchId ?? BRANCHES[0].id,
      sourceId: jobProps.sourceId,
      sourceRef: jobProps.sourceRef === "" ? undefined : jobProps.sourceRef,
      receivedAt: localIso(jobProps.dateReceived ?? new Date()),
      reporter: contactOf(contacts.reporter),
      pointOfContact: contactOf(contacts.siteSupervisor),
      reasonForCall,
      techInstructions: serviceDetails.techInstructions,
    };
  };

  // What was saved, for the caller.
  const resultOf = (status: NewJobResult["status"]): NewJobResult => ({
    status,
    scheduledFor: status === "upcoming" ? visitIso(schedule) : null,
    durationMinutes: schedule.durationMinutes,
    assigneeIds: status === "unscheduled" ? [] : assignees,
    priority: serviceDetails.priority,
    details: detailsOf(),
  });

  const saveDraft = () => {
    const result = resultOf("draft");
    onClose();
    toast({
      type: "success",
      title: "Job saved as draft",
      // "Opens the job details page" (Figma 23826-21294). Only where there is
      // a page to open — the module's own stories have none.
      cta: onShowDraft == null ? undefined : { children: "Show", onClick: onShowDraft },
    });
    onSavedAsDraft?.(result);
  };

  // "Create" validates the Schedule step the way "Next" validates the others:
  // a blocked Create shows the missing-value errors and stays.
  const create = () => {
    if (!isScheduleValid(schedule)) {
      setShowScheduleErrors(true);
      return;
    }
    const result = resultOf(schedule.mode === "later" ? "unscheduled" : "upcoming");
    onClose();
    toast({ type: "success", title: "Job created" });
    onCreated?.(result);
  };

  const stepGroup = (
    <StepItemGroup>
      {steps.map((label, index) => (
        <StepItem
          key={label}
          label={label}
          progress={index === step ? "current" : index < step ? "completed" : "incompleted"}
          onClick={index < step ? () => setStep(index) : undefined}
        />
      ))}
    </StepItemGroup>
  );

  // "Save as draft" — Service step only. While disabled, hovering (or, on
  // mobile, tapping) explains what unlocks it.
  const draftDisabled = reasonForCall.trim() === "";
  const draftButton = (
    <Button size="lg" variant="ghost" isDisabled={draftDisabled} onClick={saveDraft}>
      Save as draft
    </Button>
  );
  // Draft-only: "Save as draft" IS the final action, so it is a primary
  // button, and a missing reason shows its error instead of the Hint.
  const finishDraft = () => {
    if (draftDisabled) {
      setShowReasonError(true);
      return;
    }
    saveDraft();
  };
  const secondaryAction =
    step === 1 && !isDraftOnly ? (
      draftDisabled ? (
        <HoverHint caption='Provide "Reason for call" to save as draft' position="top" align="center">
          {draftButton}
        </HoverHint>
      ) : (
        draftButton
      )
    ) : undefined;

  return (
    <Dialog
      type="focus"
      open={open}
      onClose={onClose}
      title="New job"
      caption={
        estimate != null ? `From estimate ${estimate.id}` : recalledJob != null ? `Recall to job ${recalledJob.id}` : undefined
      }
      captionLeftSlot={
        inheritedFrom == null ? undefined : (
          <Icon icon={estimate != null ? semanticIcons.estimate : semanticIcons.job} pack="regular" size={14} />
        )
      }
      breakpoint={breakpoint}
      stepGroup={stepGroup}
      currentStep={step}
      stepCount={steps.length}
      onBack={() => setStep((current) => Math.max(0, current - 1))}
      onNext={next}
      onFinish={isDraftOnly ? finishDraft : create}
      finalActionLabel={isDraftOnly ? "Save as draft" : "Create"}
      secondaryAction={secondaryAction}
      confirmOnDismiss={isDirty}
    >
      <div className={styles.column}>
        {step === 0 ? (
          <>
            {estimate && (
              <>
                <EstimateCard estimate={estimate} />
                <Divider />
              </>
            )}
            {recalledJob && (
              <>
                <RecalledJobCard job={recalledJob} />
                <Divider />
              </>
            )}
            <LocationModule
              value={location}
              onChange={applyLocation}
              updatedBy={updatedByLocation}
              isValid={!(showDetailsErrors && location == null)}
              inheritedFrom={inheritedFrom}
              mobile={!isDesktop}
            />
            {/* The rest of the Details modules show up only once a location
                is selected (the dev note on the Form frame). */}
            {location && (
              <>
                <Divider />
                <BillingIntentionModule
                  value={billing}
                  onChange={setBilling}
                  location={location}
                  showErrors={showDetailsErrors}
                  mobile={!isDesktop}
                />
                <Divider />
                <JobPropertiesModule
                  value={jobProps}
                  onChange={setJobProps}
                  showErrors={showDetailsErrors}
                  branchMode={branchMode}
                  isSourceInherited={isSourceInherited}
                  mobile={!isDesktop}
                />
                <Divider />
                <LabelsModule value={labels} onChange={setLabels} mobile={!isDesktop} />
              </>
            )}
          </>
        ) : step === 1 ? (
          <>
            <ServiceDetailsModule
              reason={reasonForCall}
              onReasonChange={setReasonForCall}
              value={serviceDetails}
              onChange={setServiceDetails}
              locationId={location?.id}
              inheritedFrom={inheritedFrom}
              showErrors={showServiceErrors}
              showReasonError={showReasonError}
              mobile={!isDesktop}
            />
            <Divider />
            <EquipmentModule
              value={equipmentIds}
              onChange={setEquipmentIds}
              isEquipmentRequired={isEquipmentRequired}
              onEquipmentRequiredChange={setIsEquipmentRequired}
              locationId={location?.id}
              locationLabel={location ? (location.name ?? location.address) : undefined}
              mobile={!isDesktop}
            />
            <Divider />
            <TypeModule
              value={jobType}
              onChange={setJobType}
              onAddEquipment={(ids) => setEquipmentIds((current) => [...current, ...ids.filter((id) => !current.includes(id))])}
              onPrefillContacts={(job) => {
                // Empty fields only — never overwrite silently (the dev notes).
                const from = (contact?: { name?: string; phone?: string; email?: string }): SelectedContact | null =>
                  contact
                    ? {
                        name: contact.name,
                        phone: contact.phone,
                        email: contact.email,
                      }
                    : null;
                setContacts((current) => ({
                  reporter: current.reporter ?? from(job.reporter),
                  siteSupervisor: current.siteSupervisor ?? from(job.pointOfContact),
                }));
              }}
              locationId={location?.id}
              serviceName={serviceNameOf(serviceDetails.serviceId)}
              equipmentIds={equipmentIds}
              mobile={!isDesktop}
              showErrors={showServiceErrors}
              withJobWalk={withJobWalk}
              origin={origin}
            />
            <Divider />
            <JobContactsModule
              value={contacts}
              onChange={setContacts}
              locationId={location?.id}
              clientId={location?.clientId}
              billingClientId={billing.intention === "differentClient" ? billing.billingClientId : null}
              mobile={!isDesktop}
            />
            <Divider />
            {/* Only while the company uses forms (Demo settings → Forms). */}
            {COMPANY.featureFormsEnabled && (
              <>
                <FormsModule value={formPicks} onChange={setFormPicks} mobile={!isDesktop} />
                <Divider />
              </>
            )}
            <FilesModule value={files} onChange={setFiles} mobile={!isDesktop} />
          </>
        ) : (
          <>
            <ScheduleDetailsModule
              value={schedule}
              onChange={setSchedule}
              showErrors={showScheduleErrors}
              mobile={!isDesktop}
            />
            <Divider />
            <AssigneesModule value={assignees} onChange={setAssignees} mobile={!isDesktop} />
          </>
        )}
      </div>
    </Dialog>
  );
}

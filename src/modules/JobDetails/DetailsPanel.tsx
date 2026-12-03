import { useEffect, useMemo, useRef, useState } from "react";

import Avatar from "../../components/Avatar/Avatar";
import AvatarClient from "../../components/Avatar/AvatarClient";
import AvatarInvoice from "../../components/Avatar/AvatarInvoice";
import AvatarJob from "../../components/Avatar/AvatarJob";
import AvatarSeries from "../../components/Avatar/AvatarSeries";
import AvatarLocation from "../../components/Avatar/AvatarLocation";
import AvatarPO from "../../components/Avatar/AvatarPO";
import AvatarUser from "../../components/Avatar/AvatarUser";
import Badge from "../../components/Badge/Badge";
import Button from "../../components/Button/Button";
import DisplayModule from "../../components/DisplayModule/DisplayModule";
import EmptyState from "../../components/EmptyState/EmptyState";
import GroupLabel from "../../components/GroupLabel/GroupLabel";
import { Icon } from "../../components/Icon/Icon";
import IconButton from "../../components/IconButton/IconButton";
import ListItem from "../../components/ListItem/ListItem";
import ListItemSlotIcon from "../../components/ListItem/ListItemSlotIcon";
import ItemGroup from "../../components/ItemGroup/ItemGroup";
import Menu from "../../components/Menu/Menu";
import MenuItem from "../../components/Menu/MenuItem";
import MenuItemGroup from "../../components/Menu/MenuItemGroup";
import DrawerHeader from "../../components/Popover/DrawerHeader";
import PopoverHeaderContent from "../../components/Popover/PopoverHeaderContent";
import PopoverHeaderText from "../../components/Popover/PopoverHeaderText";
import Prompt from "../../components/Prompt/Prompt";
import SelectList from "../../components/SelectList/SelectList";
import SelectListFooter from "../../components/SelectList/SelectListFooter";
import SelectListItem from "../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../components/SelectList/SelectListItemGroup";
import HoverTooltip from "../../components/Tooltip/HoverTooltip";
import ValueDisplay from "../../components/ValueDisplay/ValueDisplay";
import ValueDisplayGroup from "../../components/ValueDisplay/ValueDisplayGroup";
import { COMPANY, JOB_LABELS, PURCHASE_ORDERS, clientContactById, jobById, jobLabelsOf, locationContactById, parentEstimateOf, recallOf } from "../../data/db";
import { AvatarEstimateStatus } from "../../components/Avatar/AvatarEstimate.types";
import type { AvatarInvoiceStatus } from "../../components/Avatar/AvatarInvoice.types";
import AvatarEstimate from "../../components/Avatar/AvatarEstimate";
import SourceAvatar from "../../content/sources";

/** A related job's avatar status — its real one, read from the database. */
const jobAvatarStatus = (id: string) => jobById(id)?.status ?? "none";
/** An estimate's avatar status. AvatarEstimate has no "lost" mark — it shares Cancelled's. */
const estimateAvatarStatus = (status: string): AvatarEstimateStatus =>
  (status === "lost" ? "cancelled" : status) as AvatarEstimateStatus;
import { User, users } from "../../data/users";
import { toast } from "../../components/Toast/Toaster";
import { useCurrentJobId } from "./currentJob";
import BillingForm, { Billing, billingSummary } from "./BillingForm";
import {
  BILLING_CLIENT_CONTACTS,
  ContactGroup,
  contactCaption,
  INITIAL_REPORTER,
  INITIAL_SUPERVISOR,
  JobContact,
  SERVICE_CLIENT_CONTACTS,
  SERVICE_LOCATION_CONTACTS,
} from "./contacts";
import ContactPanel, { ContactOwner, PanelContact } from "../ContactPanel/ContactPanel";
import { contactPanelData, reminderFields } from "../ContactPanel/contactData";
import NewLocationForm from "../NewLocationForm/NewLocationForm";
import { NewLocation } from "../NewLocationForm/NewLocationForm.types";
import { groupLocations, JobLocation, locationCaption, SERVICE_CLIENTS } from "./jobData";
import JobPropertiesForm, { JobProperties, JobSource, MODULE_DATE, sourceAvatar, sourceRequiresId } from "./JobPropertiesForm";
import { displayStatus, formatStatusTimestamp, JobState, STATUS_TS } from "./jobState";
import SchedulingForm, { durationLabel, Scheduling, scheduledForLabel } from "./SchedulingForm";
import AssigneesForm from "./AssigneesForm";
import ItemText from "../../components/ItemText/ItemText/ItemText";
import ItemTextBlock from "../../components/ItemText/ItemText/ItemTextBlock";
import { categoryIcon, formatHrMin } from "./TimesheetPanel";
import StatusModule from "./StatusModule";
import LabelsSelectList from "../shared/LabelsSelectList";
import { copyText, noop, slot, useAnchoredMenu } from "./shared";

import styles from "./DetailsPanel.module.scss";
import { TEXT_SEPARATOR } from "../../utils/textSeparator";

// The "Details" content of the Job Details prototype (Figma "Details" Tab,
// node 23821-21309): 8 DisplayModules. Desktop: the right sidebar. Mobile:
// the content of the first ("Details") tab. Edit forms are intentionally NOT
// built — the pencil buttons are display-only (noop). All values are the
// Figma demo values.

/** An invoice or estimate made from the job, with the status its avatar shows. */
export type ConvertedObject =
  | { kind: "invoice"; id: string; status: AvatarInvoiceStatus }
  | { kind: "estimate"; id: string; status: string };

interface DetailsPanelProps {
  /** Mobile presentation: contact menus open as drawers. */
  mobile?: boolean;
  /** Scheduling is owned by the shell (the avatar + Start/Cancel forms read it too). */
  scheduling: Scheduling;
  onSchedulingChange: (next: Scheduling) => void;
  /** Opens the "Reschedule job" dialog — the Scheduling form's way out once the job has started. */
  onReschedule?: () => void;
  /** The job’s assignees — their own module (and own state) since 2026-08-05. */
  assignees: number[];
  onAssigneesChange: (ids: number[]) => void;
  /** Per-assignee time: their logged total and, while checked in, their status. */
  assigneeStats?: Record<number, { trackedSec: number; checkedIn?: boolean; status?: string }>;
  /** The job lifecycle state — drives the Status module. */
  job: JobState;
  /**
   * The job's own contacts, when the page knows them (a DRAFT reads its
   * database row — the minimal draft has none). Unset → the demo pair.
   */
  initialContacts?: { reporter: JobContact | null; supervisor: JobContact | null };
  /** Finalized or Cancelled job → read-only: every edit affordance is hidden. */
  locked?: boolean;
  /**
   * The job's PUBLIC view (Figma 26990-56723) — what a client opening the job's
   * link sees. Nothing is editable, internal fields drop out, a "Service
   * company" module leads, and the modules come in the public ORDER (Service
   * company, Service location, Status, Billing intention, Job contacts,
   * Scheduling, Assignees, Job properties, Related). Default false.
   */
  isPublicView?: boolean;
  /**
   * Public view: the service company HAS a logo. Without one its avatar shows
   * the company name's first letter (Daniel, 2026-10-20). Default true.
   */
  companyHasLogo?: boolean;
  /** The Service module's recall job — the Related "Recall to" row mirrors it. */
  recallTo?: string | null;
  /** Opens the recalled job — the Related row navigates to it in the same tab. */
  onOpenJob?: (id: string) => void;
  /**
   * Every invoice or estimate made from the job — the Related "Converted
   * into" rows, drafts included. The page owns the list, because "Create
   * invoice / estimate" adds a draft to it. Default none.
   */
  convertedInto?: ConvertedObject[];
  /** The job's service location (owned by the shell — it clears the equipment on change). */
  location: JobLocation;
  /** A location change would remove required forms (the prompt lists "Forms"). */
  hasLocationForms?: boolean;
  /** `cleared` = the job contacts the change removes, for the activity log. */
  onLocationChange: (next: JobLocation, cleared: { reporter: JobContact | null; supervisor: JobContact | null }) => void;
  /** The location pool (shell state — the New-location form appends to it). */
  locations: JobLocation[];
  onAddLocation: (next: JobLocation) => void;
  /** Live equipment count — drives the change-location prompt's "Equipment" line. */
  equipmentCount: number;
  /** The Job-properties values (shell state — the edit form writes them). */
  jobProperties: JobProperties;
  onJobPropertiesChange: (next: JobProperties) => void;
  /** The workspace's job sources (shell state — the New-source form appends). */
  jobSources: JobSource[];
  onCreateJobSource: (source: JobSource) => void;
  /** When the job last changed — the module's "Last modified" row. */
  lastModified: Date;
  /** Stamps "Last modified" for edits this panel owns (contacts). */
  onJobChange: () => void;
  /**
   * A job-contact edit — the Activity tab logs it (Figma 24487-43383).
   * `before`/`after` null = the slot was empty, which picks the added /
   * updated / removed copy. NOT called when a location change clears the
   * contacts: that action already has its own log (Daniel, 2026-08-03).
   */
  onContactChange: (role: string, before: JobContact | null, after: JobContact | null) => void;
  /** A label edit — the Activity tab logs what was put on and taken off. */
  onLabelsChange: (added: string[], removed: string[]) => void;
  /** Billing intention (shell state — it writes the activity log on save). */
  billing: Billing;
  onBillingChange: (next: Billing) => void;
}

/** Job IDs already in the demo workspace — typing one shows the Job-properties
 *  form's "Job with this ID already exists" error (node 23810-16779). */
const TAKEN_JOB_IDS = ["JOB-1209", "JOB-1195", "JOB-1187", "JOB-1176", "JOB-1164"];

/** The header pencil — an ordinary right-slot IconButton. Without `onClick`
 *  the module has no form yet and the button is display-only. */
const EditButton = ({ label = "Edit", onClick = noop }: { label?: string; onClick?: () => void }) => (
  <HoverTooltip text="Edit">
    <IconButton icon="pen" variant="ghost" size="md" aria-label={label} onClick={onClick} />
  </HoverTooltip>
);

// ---- Job contacts -----------------------------------------------------------

interface ContactRowProps {
  contact: JobContact;
  /** Row caption AND the menu's "Change …" item ("Job reporter" → "Change job reporter"). */
  role: string;
  mobile: boolean;
  /** Opens the contact select list for this role. */
  onChange: () => void;
  /** A click on the row — opens the "Contact" side panel. */
  onOpen: () => void;
  /** Removes the contact — its row becomes the role's empty state. */
  onRemove: () => void;
  /** Locked (cancelled job) → hide the edit (ellipsis) menu. */
  locked?: boolean;
  /**
   * Public view (Figma 27028-9587 / 27028-9708): the menu is "Preview" — the
   * same thing the row click does — over the two copy actions. Nothing edits.
   */
  isPublicView?: boolean;
}

const ContactRow = ({ contact, role, mobile, onChange, onOpen, onRemove, locked = false, isPublicView = false }: ContactRowProps) => {
  const menu = useAnchoredMenu(!mobile);
  const { email, phone } = contact;
  // Locked (cancelled job): the menu stays, but the editing actions (Change /
  // Remove) drop out — only the copy actions remain.
  // THREE groups (Figma 21742-59757 / 21758-23070): "Change …" stands alone,
  // then the two copy actions, then Remove.
  const editable = !locked && !isPublicView;
  const menuBody = (
    <>
      {isPublicView && (
        <MenuItemGroup>
          <MenuItem
            label="Preview"
            slotLeft={slot("eye")}
            onClick={() => {
              menu.close();
              onOpen();
            }}
          />
        </MenuItemGroup>
      )}
      {editable && (
        <MenuItemGroup>
          <MenuItem
            label={`Change ${role.toLowerCase()}`}
            slotLeft={slot("arrows-rotate")}
            onClick={() => {
              menu.close();
              onChange();
            }}
          />
        </MenuItemGroup>
      )}
      {/* A contact may lack one of the two details — then its copy action is
          not offered at all (the data gained optional phone/e-mail with the
          Send-summary form, 2026-08-07). */}
      <MenuItemGroup>
        {email != null && (
          <MenuItem
            label="Copy email address"
            caption={email}
            slotLeft={slot("copy")}
            onClick={() => {
              menu.close();
              // These toasts drop the quotes the ID ones use (node 21758-23044).
              void copyText(email, "Email address", "Email address copied");
            }}
          />
        )}
        {phone != null && (
          <MenuItem
            label="Copy phone number"
            caption={phone}
            slotLeft={slot("copy")}
            onClick={() => {
              menu.close();
              void copyText(phone, "Phone number", "Phone number copied");
            }}
          />
        )}
      </MenuItemGroup>
      {editable && (
        <MenuItemGroup>
          <MenuItem
            label="Remove"
            slotLeft={slot("xmark")}
            onClick={() => {
              menu.close();
              onRemove();
              toast({ type: "success", title: `${role} removed` });
            }}
          />
        </MenuItemGroup>
      )}
    </>
  );

  return (
    <>
      <ListItem
        variant="titleCaptionReversed"
        title={contact.name}
        caption={role}
        avatar={<AvatarUser size="xl" imageSrc={contact.avatar} />}
        isClickable
        onClick={onOpen}
        slotRight={
          <>
            {email != null && (
              <HoverTooltip
                variant="slot"
                content={
                  <span className={styles.contactTooltip}>
                    Send email
                    <br />
                    {email}
                  </span>
                }
              >
                <IconButton
                  icon="envelope"
                  variant="ghost"
                  size="md"
                  aria-label="Send email"
                  onClick={() => window.open(`mailto:${email}`)}
                />
              </HoverTooltip>
            )}
            {phone != null && (
              <HoverTooltip
                variant="slot"
                content={
                  <span className={styles.contactTooltip}>
                    Call
                    <br />
                    {phone}
                  </span>
                }
              >
                <IconButton
                  icon="phone"
                  variant="ghost"
                  size="md"
                  aria-label="Call"
                  onClick={() => window.open(`tel:${phone.replace(/[^+\d]/g, "")}`)}
                />
              </HoverTooltip>
            )}
            <IconButton
              icon="ellipsis"
              variant="ghost"
              size="md"
              aria-label="More actions"
              isPressed={menu.open}
              noDebounce
              onClick={menu.onActions}
            />
          </>
        }
      />
      {mobile ? (
        // The mobile drawer header carries the contact itself (Figma
        // 21136-58214 / 21758-23072): xl avatar + the ROLE as the caption
        // above the contact's name. Desktop keeps the plain card, no header.
        <Menu
          open={menu.open}
          onClose={menu.close}
          breakpoint="mobile"
          drawerHeader={
            <DrawerHeader>
              <PopoverHeaderContent avatar={<AvatarUser size="xl" imageSrc={contact.avatar} />}>
                <PopoverHeaderText variant="titleCaptionReversed" title={contact.name} caption={role} />
              </PopoverHeaderContent>
            </DrawerHeader>
          }
        >
          {menuBody}
        </Menu>
      ) : (
        menu.pos != null && (
          <div
            ref={menu.cardRef}
            className={styles.anchoredMenu}
            style={{ top: menu.pos.top, left: menu.pos.left, right: menu.pos.right }}
          >
            <Menu open={menu.open} onClose={menu.close} breakpoint="desktop">
              {menuBody}
            </Menu>
          </div>
        )
      )}
    </>
  );
};

// The role's empty state (Figma): dashed placeholder avatar + "No <role>" +
// an Add button (which restores the demo contact here).
const EmptyContactRow = ({ label, onAdd, locked = false }: { label: string; onAdd: () => void; locked?: boolean }) => (
  <div className={styles.emptyContact}>
    <AvatarUser content="placeholder" size="xl" />
    <span className={styles.emptyContactLabel}>{label}</span>
    {!locked && (
      <Button size="lg" variant="subtle" leftIcon="plus" onClick={onAdd}>
        Add
      </Button>
    )}
  </div>
);

// ---- Related ----------------------------------------------------------------

// Related rows (Figma "Related" Module / Overview 21780-13733, 2026-11-25): in
// the node's order — Belongs to, Created from, Recall, Recall to, Converted
// into, Connected to — each only if it exists. "Belongs to" (the job's
// series) is not drawn: the demo db does not link a job to its series yet.

// ---- Labels ------------------------------------------------------------------

// The workspace's job labels come from the DATABASE (`JOB_LABELS`) since
// 2026-09-28, and so do the job's own — `jobLabelsOf(job)`.
//
// They used to be a hardcoded list copied off the Figma demo content, which
// caused three things Daniel reported: the module drew two labels with an
// ICON ("📍 Inconvenient location", "Overtime ⏰" in the node) that the picker
// had no idea about; the picker offered a set that was never the job's; and
// NONE of it matched the Jobs LIST, which has always read the db. The node's
// own list was also the wrong object — "Pending onboarding", "Suspended",
// "Trial" are CLIENT labels, carried over from another form.
//
// There are no icons now. A job label is a name, exactly as the db (and
// production's `JobLabel`) stores it.
const LABEL_POOL: string[] = JOB_LABELS.map((label) => label.name);

// ---- the panel ---------------------------------------------------------------

export default function DetailsPanel({ mobile = false, scheduling, onSchedulingChange, onReschedule, assignees, onAssigneesChange, assigneeStats, job, locked = false, isPublicView = false, companyHasLogo = true, recallTo = null, location, onLocationChange, hasLocationForms = false, locations, onAddLocation, equipmentCount, jobProperties, onJobPropertiesChange, jobSources, onCreateJobSource, lastModified, onJobChange, onContactChange, onLabelsChange, billing, onBillingChange, onOpenJob, convertedInto = [], initialContacts }: DetailsPanelProps) {
  // ---- job contacts ----
  const [reporter, setReporter] = useState<JobContact | null>(initialContacts?.reporter ?? (initialContacts ? null : INITIAL_REPORTER));
  const [supervisor, setSupervisor] = useState<JobContact | null>(initialContacts?.supervisor ?? (initialContacts ? null : INITIAL_SUPERVISOR));
  // Contacts belong to the job too, so ANY contact edit stamps "Last modified"
  // (the mount pass must not — nothing changed yet).
  const contactsMounted = useRef(false);
  useEffect(() => {
    if (!contactsMounted.current) {
      contactsMounted.current = true;
      return;
    }
    onJobChange();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reporter, supervisor]);

  // The contact select list (Figma 24485-40395 / 24485-40467). ONE list for
  // both roles — they differ only in the title. `pickerRole` is never reset,
  // so the title stays put while the list animates out.
  const [pickerRole, setPickerRole] = useState<"reporter" | "supervisor">("reporter");
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerLabel = pickerRole === "reporter" ? "Job reporter" : "Site supervisor";
  const pickedContact = pickerRole === "reporter" ? reporter : supervisor;

  // The "Contact" side panel, opened by a click on a contact row. A job contact
  // is whatever it was picked or created as (Daniel, 2026-10-20): a SAVED
  // contact of the service client, the service location or a different billing
  // client — then the panel shows its owner, its Reminders and "Set as
  // primary" — or a job-only contact ("Add job contact" can keep a new one on
  // the job only), which opens as the JOB kind. The owner is read from the db
  // by the contact's id; an id the db does not know is a job-only contact.
  // `panelRole` is never reset and the last contact is kept, so the panel keeps
  // its content while it slides out — also after "Delete" empties the role.
  const [panelRole, setPanelRole] = useState<"reporter" | "supervisor">("reporter");
  const [panelOpen, setPanelOpen] = useState(false);
  const panelLabel = panelRole === "reporter" ? "Job reporter" : "Site supervisor";
  const roleContact = panelRole === "reporter" ? reporter : supervisor;
  const lastPanelContact = useRef<JobContact | null>(null);
  if (roleContact != null) lastPanelContact.current = roleContact;
  const panelSource = roleContact ?? lastPanelContact.current;
  // Memoised: the panel resets its working copy whenever this object changes.
  const panelContact = useMemo<PanelContact | null>(() => (panelSource == null ? null : { ...panelSource }), [panelSource]);
  const panelOwnerId = panelSource?.id;
  const { owner: panelOwner, isPrimary: panelIsPrimary } = useMemo<{ owner: ContactOwner; isPrimary: boolean }>(
    () =>
      panelOwnerId != null && (clientContactById(panelOwnerId) != null || locationContactById(panelOwnerId) != null)
        ? contactPanelData(panelOwnerId)
        : { owner: { kind: "job" }, isPrimary: false },
    [panelOwnerId],
  );
  const setRoleContact = panelRole === "reporter" ? setReporter : setSupervisor;
  const editRoleContact = (fields: Partial<JobContact>) => setRoleContact((prev) => (prev == null ? prev : { ...prev, ...fields }));
  const openPanel = (role: "reporter" | "supervisor") => {
    setPanelRole(role);
    setPanelOpen(true);
  };

  const openPicker = (role: "reporter" | "supervisor") => {
    setPickerRole(role);
    setPickerOpen(true);
  };

  // Single-select: SelectList closes itself. Picking the contact that is
  // already in the role changes nothing, so it shows no toast either.
  const pickContact = (c: JobContact) => {
    if (pickedContact?.id === c.id) return;
    if (pickerRole === "reporter") setReporter(c);
    else setSupervisor(c);
    onContactChange(pickerLabel, pickedContact, c);
    toast({ type: "success", title: `${pickerLabel} updated` });
  };

  // The list is grouped by where the contact comes from. The billing group is
  // for the JOB REPORTER only (Daniel, 2026-08-03 — the site supervisor is on
  // site, so a billing contact makes no sense there), and only when the
  // billing client is a DIFFERENT client than the service client (Figma
  // behavior note on node 24485-40395).
  const showBillingGroup =
    pickerRole === "reporter" && billing.intention === "differentClient" && billing.clientId != null;
  // Every group's plus reads "Add contact" (Daniel, 2026-08-04) — the Figma
  // annotations name the FORM each one opens ("Add client contact" / "Add
  // location contact"), which is more than the tooltip needs to say.
  const contactGroups: ContactGroup[] = [
    { label: "Service client", addLabel: "Add contact", contacts: SERVICE_CLIENT_CONTACTS },
    { label: "Service location", addLabel: "Add contact", contacts: SERVICE_LOCATION_CONTACTS },
    ...(showBillingGroup ? [{ label: "Billing client", addLabel: "Add contact", contacts: BILLING_CLIENT_CONTACTS }] : []),
  ];

  // Nothing is editable in a cancelled job or in the public view.
  const readOnly = locked || isPublicView;

  // The estimate this job was created from — the Related module's "Created
  // from" row, and one of the parents that lock the location.
  const jobId = useCurrentJobId();
  const parentEstimate = parentEstimateOf(jobId);

  // ---- location editing ----
  // The rule (Figma 21834-92725): the location is editable only while the job
  // was never started AND has no parent objects — it is not a recall, it was
  // not created from an estimate, and it does not belong to a series (Daniel,
  // 2026-10-20). The demo db does not link jobs to their series yet, so that
  // third parent cannot be checked here.
  const locationEditable = !readOnly && !job.everStarted && recallTo == null && parentEstimate == null;

  const [locationOpen, setLocationOpen] = useState(false);
  // The "Service clients" list — opened by the Locations list's "Add location"
  // (pick whom the new location belongs to). Closing it ends the flow (no
  // stacked dialogs, no return to the Locations list — Daniel, 2026-07-28).
  const [clientsOpen, setClientsOpen] = useState(false);
  // The New-location form — open while a target client is set. Entered from a
  // Locations-list group plus (client known) or a Service-clients pick.
  const [newLocationClient, setNewLocationClient] = useState<string | null>(null);
  // A different location was picked and data would be cleared — awaiting the
  // prompt's confirmation.
  const [pendingLocation, setPendingLocation] = useState<JobLocation | null>(null);

  // The pencil opens the edit form; Save writes back through onSchedulingChange.
  const [schedulingOpen, setSchedulingOpen] = useState(false);
  const [assigneesOpen, setAssigneesOpen] = useState(false);
  // Past due (an upcoming job whose time slipped) → the "Scheduled for" value
  // reads in the danger color.
  const pastDue = displayStatus(job, scheduling) === "pastDue";

  // Billing intention is editable (the pencil opens BillingForm; Save writes
  // back through the shell, which logs the change).
  const [billingOpen, setBillingOpen] = useState(false);
  const billingBiller = billingSummary(billing, location);

  // ---- labels ----
  // The edit form is a multi-select SelectList (Figma 23863-17937), NOT a
  // dialog with a field: desktop card / mobile drawer, searchable, the picked
  // labels pinned in their own group on top (SelectList does that itself),
  // Cancel + Save in an action-bar footer. Picks are a DRAFT until Save.
  // The job's OWN labels, read from the database row it opened on.
  // The other end of the recall: the job that recalls THIS one.
  const recalledBy = recallOf(jobId);
  const [labels, setLabels] = useState<string[]>(() => {
    const record = jobById(jobId);
    return record == null ? [] : jobLabelsOf(record).map((label) => label.name);
  });
  const [labelsOpen, setLabelsOpen] = useState(false);
  // The module renders in POOL order, not pick order, so ticking a label does
  // not shuffle the badges that are already there.
  // A label created from the picker is not in the pool — it follows the pool's.
  const shownLabels = [...LABEL_POOL.filter((name) => labels.includes(name)), ...labels.filter((name) => !LABEL_POOL.includes(name))];

  // The picker itself is the SHARED `LabelsSelectList` (2026-09-28) — it owns
  // the draft, the search and create-from-search; this only applies the result.
  const saveLabels = (next: string[]) => {
    const added = next.filter((l) => !labels.includes(l));
    const removed = labels.filter((l) => !next.includes(l));
    setLabelsOpen(false);
    if (added.length === 0 && removed.length === 0) return;
    setLabels(next);
    onLabelsChange(added, removed);
    onJobChange();
    toast({ type: "success", title: '"Labels" module updated' });
  };

  // The Job-properties edit form (Figma 21136-58187).
  const [jobPropertiesOpen, setJobPropertiesOpen] = useState(false);
  const receivedByUser = users.find((u) => u.id === jobProperties.receivedBy);

  // What a location change would clear — the prompt lists only what exists.
  // What a location change touches, in the log's order (Figma 24374-22698).
  // Billing intention is reset, not cleared — hence "Will be updated".
  const clearing = [
    ...(billing.intention !== "inheritLocation" ? ["Billing intention"] : []),
    ...(reporter != null ? ["Job reporter"] : []),
    ...(supervisor != null ? ["Site supervisor"] : []),
    ...(equipmentCount > 0 ? ["Equipment"] : []),
    ...(hasLocationForms ? ["Forms"] : []),
  ];

  const applyLocation = (next: JobLocation) => {
    // The shell clears the equipment, resets the billing intention and writes
    // the "updated Service location" log, which lists these contacts too.
    onLocationChange(next, { reporter, supervisor });
    setReporter(null);
    setSupervisor(null);
    setPendingLocation(null);
  };

  // The list closes itself (single-select); picking the current location is a
  // no-op, a different one asks first — unless nothing would be cleared.
  const pickLocation = (next: JobLocation) => {
    if (next.id === location.id) return;
    if (clearing.length > 0) setPendingLocation(next);
    else applyLocation(next);
  };

  // A location created by the form joins the pool and becomes the job's
  // location through the SAME clearing rules as picking an existing one.
  const handleLocationCreated = (created: NewLocation) => {
    const jobLoc: JobLocation = {
      id: Math.max(...locations.map((l) => l.id)) + 1,
      client: newLocationClient ?? "",
      clientActive: true,
      // The location's own name is optional — fall back to its city.
      name: created.name !== "" ? created.name : created.city,
      address: `${created.street}${created.suite !== "" ? `, ${created.suite}` : ""}, ${created.city}, ${created.state} ${created.postal}`,
    };
    onAddLocation(jobLoc);
    pickLocation(jobLoc);
  };

  const schedulingUsers = assignees
    .map((id) => users.find((u) => u.id === id))
    .filter((u): u is User => u != null);

  const schedulingBlock = (
    <>
      {/* Scheduling — editable via the pencil (opens SchedulingForm). Hidden
          on an Unscheduled job (Daniel, 2026-10-23): there is no slot to show,
          and the job's own "Schedule" button is how it gets one. */}
      {job.status !== "unscheduled" && (
      <DisplayModule
        title="Scheduling"
        slotRight={
          // Not editable on Completed either (Daniel, 2026-10-23).
          readOnly || job.status === "completed" ? undefined : (
            <HoverTooltip text="Edit">
              <IconButton icon="pen" variant="ghost" size="md" aria-label="Edit scheduling" onClick={() => setSchedulingOpen(true)} />
            </HoverTooltip>
          )
        }
        content={
          <ValueDisplayGroup>
            <ValueDisplay
              label="Scheduled for"
              value={scheduledForLabel(scheduling)}
              valueColor={pastDue ? "var(--text-error)" : undefined}
            />
            {/* Public view: no "Est. duration" (the node's annotation). */}
            {/* A DRAFT may have no duration yet → the empty "No Est. duration"
                (Figma 30872-58394), not "0 min". */}
            {!isPublicView && (
              <ValueDisplay
                label="Est. duration"
                value={
                  job.status === "draft" && !(parseInt(scheduling.hours, 10) > 0) && !(parseInt(scheduling.minutes, 10) > 0)
                    ? ""
                    : durationLabel(scheduling.hours, scheduling.minutes)
                }
              />
            )}
          </ValueDisplayGroup>
        }
      />
      )}
      <SchedulingForm
        open={schedulingOpen}
        onClose={() => setSchedulingOpen(false)}
        initial={scheduling}
        onSave={onSchedulingChange}
        // Date & time are editable only before the job starts — Upcoming and
        // Past due (a late Upcoming). After that, "Reschedule" is the way.
        dateLocked={job.status !== "upcoming"}
        onReschedule={onReschedule}
        mobile={mobile}
      />
  
      {/* Assignees — its own module since 2026-08-05 (Figma 24522-63729). Each
          row shows the tech's total tracked time, and their current status in
          red while they are checked in. */}
      <DisplayModule
        title="Assignees"
        slotRight={
          readOnly ? undefined : (
            <HoverTooltip text="Edit">
              <IconButton icon="pen" variant="ghost" size="md" aria-label="Edit assignees" onClick={() => setAssigneesOpen(true)} />
            </HoverTooltip>
          )
        }
        content={
          <div className={styles.listBody}>
            <ItemGroup truncateAfter={4}>
              {schedulingUsers.length === 0 ? (
                <ListItem
                  variant="title"
                  title="No assignees"
                  titleClassName={styles.placeholderText}
                  avatar={<AvatarUser size="xl" content="placeholder" />}
                />
              ) : (
                schedulingUsers.map((u) => {
                  // Public view: the name only — no total tracked time (the
                  // node's annotation) and no live check-in status either.
                  const stat = isPublicView ? undefined : assigneeStats?.[u.id];
                  const tracked = stat?.trackedSec ?? 0;
                  // Anything that rounds to under a minute reads "0 min", not
                  // formatHrMin's "0 hr" (node 24522-64672), and keeps the gray
                  // placeholder. Testing `tracked === 0` was not enough: a
                  // just-started session already has a few seconds on it and
                  // still rounds to zero.
                  const trackedLabel = formatHrMin(tracked);
                  const noneTracked = trackedLabel === "0 hr";
                  // Checked in → the status, or "Checked in" with the
                  // stopwatch when the company has no check-in statuses
                  // (Figma 29368-28388).
                  const liveStatus = stat?.checkedIn || stat?.status != null ? stat?.status ?? "Checked in" : undefined;
                  return (
                    <ListItem
                      key={u.id}
                      variant={liveStatus != null ? "titleCaption" : "title"}
                      title={u.name}
                      avatar={<AvatarUser size="xl" imageSrc={u.avatar} />}
                      // Checked in → the status under the name, in red with its
                      // own icon (Figma 24522-64690).
                      caption={liveStatus}
                      captionClassName={liveStatus != null ? styles.assigneeStatus : undefined}
                      // The slot's icon color is the caller's call (the DS
                      // leaves it undetermined), so it needs the red class too.
                      captionSlotLeft={liveStatus != null ? <Icon icon={categoryIcon(stat?.status)} size={14} className={styles.assigneeStatus} /> : undefined}
                      // Caption over value (Figma 24522-63732, re-read 2026-11-12): "Tracked"
                      // then the running total — placeholder gray at zero.
                      right={isPublicView ? undefined : (
                        <ItemTextBlock align="right"
                          variant="captionTitle"
                          caption="Tracked"
                          title={noneTracked ? "0 min" : trackedLabel}
                          className={noneTracked ? styles.zeroTracked : undefined}
                        />
                      )}
                    />
                  );
                })
              )}
            </ItemGroup>
          </div>
        }
      />
      <AssigneesForm
        open={assigneesOpen}
        onClose={() => setAssigneesOpen(false)}
        value={assignees}
        onSave={onAssigneesChange}
        mobile={mobile}
      />
    </>
  );

  const billingBlock = (
    <>
      {/* Billing intention — editable via the pencil (opens BillingForm). */}
      <DisplayModule
        title="Billing intention"
        slotRight={
          readOnly ? undefined : (
            <HoverTooltip text="Edit">
              <IconButton icon="pen" variant="ghost" size="md" aria-label="Edit billing intention" onClick={() => setBillingOpen(true)} />
            </HoverTooltip>
          )
        }
        content={
          <div className={styles.listBody}>
            <ListItem
              variant="titleCaption"
              title={billingBiller.name}
              caption={billingBiller.caption}
              // Location intention → a location avatar; client intention → a
              // client avatar (Figma: the module shows the resolved biller).
              avatar={
                billingBiller.kind === "location" ? (
                  <AvatarLocation size="xl" />
                ) : (
                  <AvatarClient size="xl" type="business" />
                )
              }
              slotRight={<ListItemSlotIcon icon="angle-right" />}
              isClickable
              onClick={noop}
            />
          </div>
        }
      />
      <BillingForm
        open={billingOpen}
        onClose={() => setBillingOpen(false)}
        initial={billing}
        onSave={onBillingChange}
        mobile={mobile}
      />
    </>
  );

  const jobPropertiesBlock = (
    <>
      {/* Job properties (Figma 21136-58170) — the pencil opens the edit form.
          "Source ID" only shows when the source asks for one (node annotation
          "Only shown, if exists"); Created at / by and Last modified are
          system values and are not in the form. */}
      <DisplayModule
        title="Job properties"
        slotRight={readOnly ? undefined : <EditButton label="Edit job properties" onClick={() => setJobPropertiesOpen(true)} />}
        content={
          <ValueDisplayGroup>
            <ValueDisplay
              label="Job ID"
              value={jobProperties.jobId}
              slotRight={
                <HoverTooltip text="Copy">
                  <IconButton
                    icon="copy"
                    variant="muted"
                    size="lg"
                    aria-label="Copy Job ID"
                    onClick={() => void copyText(jobProperties.jobId, "Job ID")}
                  />
                </HoverTooltip>
              }
            />
            <ValueDisplay
              label="Source"
              value={jobProperties.source}
              // Integrations carry a logo; "Direct" and created sources do not.
              slotLeft={sourceAvatar(jobSources, jobProperties.source)}
            />
            {sourceRequiresId(jobSources, jobProperties.source) && (
              <ValueDisplay
                label="Source ID"
                value={jobProperties.sourceId}
                slotRight={
                  <HoverTooltip text="Copy">
                    <IconButton
                      icon="copy"
                      variant="muted"
                      size="lg"
                      aria-label="Copy Source ID"
                      onClick={() => void copyText(jobProperties.sourceId, "Source ID")}
                    />
                  </HoverTooltip>
                }
              />
            )}
            {/* Public view: "Branch" moves to the Service company module. */}
            {!isPublicView && <ValueDisplay label="Branch" value={jobProperties.branch} />}
            <ValueDisplay
              label="Date received"
              value={jobProperties.dateReceived != null ? MODULE_DATE.format(jobProperties.dateReceived) : undefined}
            />
            {/* Public view: no staff names and no system stamps — "Received by"
                is dropped too, though the node still draws it (Daniel,
                2026-10-20); Created at / by and Last modified per the node. */}
            {!isPublicView && (
              <>
                <ValueDisplay
                  label="Received by"
                  value={receivedByUser?.name}
                  slotLeft={receivedByUser != null ? <AvatarUser size="xs" imageSrc={receivedByUser.avatar} /> : undefined}
                />
                {/* A DRAFT is not created yet: no Created at / by (Figma
                    30872-58261, 2026-12-03). */}
                {job.status !== "draft" && (
                  <>
                    <ValueDisplay label="Created at" value={STATUS_TS} />
                    <ValueDisplay
                      label="Created by"
                      value={users[2].name}
                      slotLeft={<AvatarUser size="xs" imageSrc={users[2].avatar} />}
                    />
                  </>
                )}
                <ValueDisplay label="Last modified" value={formatStatusTimestamp(lastModified)} />
              </>
            )}
          </ValueDisplayGroup>
        }
      />
      <JobPropertiesForm
        open={jobPropertiesOpen}
        onClose={() => setJobPropertiesOpen(false)}
        initial={jobProperties}
        onSave={onJobPropertiesChange}
        sources={jobSources}
        onCreateSource={onCreateJobSource}
        takenJobIds={TAKEN_JOB_IDS}
        mobile={mobile}
      />
    </>
  );

  const contactsBlock = (
    <>
      {/* Job contacts. Public view: only the contacts that exist, with no
          empty-role rows — and no module at all without any (the node's
          annotation). */}
      {(!isPublicView || reporter != null || supervisor != null) && (
      <DisplayModule
        title="Job contacts"
        content={
          <div className={styles.listBody}>
            {reporter != null ? (
              <ContactRow
                contact={reporter}
                role="Job reporter"
                mobile={mobile}
                onChange={() => openPicker("reporter")}
                onOpen={() => openPanel("reporter")}
                onRemove={() => {
                  setReporter(null);
                  onContactChange("Job reporter", reporter, null);
                }}
                locked={locked}
                isPublicView={isPublicView}
              />
            ) : isPublicView ? null : (
              <EmptyContactRow label="No job reporter" onAdd={() => openPicker("reporter")} locked={locked} />
            )}
            {supervisor != null ? (
              <ContactRow
                contact={supervisor}
                role="Site supervisor"
                mobile={mobile}
                onChange={() => openPicker("supervisor")}
                onOpen={() => openPanel("supervisor")}
                onRemove={() => {
                  setSupervisor(null);
                  onContactChange("Site supervisor", supervisor, null);
                }}
                locked={locked}
                isPublicView={isPublicView}
              />
            ) : isPublicView ? null : (
              <EmptyContactRow label="No site supervisor" onAdd={() => openPicker("supervisor")} locked={locked} />
            )}
          </div>
        }
      />
      )}
  
      {panelContact != null && (
        <ContactPanel
          open={panelOpen}
          onClose={() => setPanelOpen(false)}
          contact={panelContact}
          owner={panelOwner}
          isPrimary={panelIsPrimary}
          // A cancelled job cannot be edited, and neither can the job's public
          // view — the panel keeps Copy, Call and Send email only (its
          // public-view rules).
          isPublicView={readOnly}
          breakpoint={mobile ? "mobile" : "desktop"}
          onSaveGeneral={(edits) => editRoleContact({ name: edits.name, position: edits.position })}
          onSavePhone={(edits) => editRoleContact({ phone: edits.phone, phoneExtension: edits.phoneExtension })}
          onDeletePhone={() => editRoleContact({ phone: undefined, phoneExtension: undefined })}
          onSaveEmail={(email) => editRoleContact({ email })}
          onDeleteEmail={() => editRoleContact({ email: undefined })}
          onSaveReminders={(kind, channels) => editRoleContact(reminderFields(kind, channels))}
          // Delete removes the contact (a saved one for good) — so it also
          // leaves this job, and the role's row becomes its empty state.
          onDelete={() => {
            setPanelOpen(false);
            onContactChange(panelLabel, roleContact, null);
            setRoleContact(null);
          }}
        />
      )}
  
      {/* The contact select list, opened by "Change …" in a contact's menu and
          by the empty row's "Add" button. ONE list for both roles (Figma
          24485-40395 / 24485-40467 are identical apart from the title):
          desktop dialog / mobile drawer, searchable, single-select.
          Every "Add … contact" action is DISPLAY-ONLY — the New-contact forms
          live in their own Figma file and are not built yet. */}
      <SelectList
        variant="dialog"
        breakpoint={mobile ? "mobile" : "desktop"}
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={pickerLabel}
        searchable
        searchPlaceholder="Contact..."
        noResultsCaption="Try a different search or add a new contact"
        emptyState={{
          icon: "user",
          title: "No contacts here yet",
          caption: "Add a contact to see it here",
          actionLabel: "Add contact",
        }}
        footer={
          <SelectListFooter variant="menuItem">
            <MenuItem label="Add job contact" slotLeft={slot("plus")} onClick={noop} />
          </SelectListFooter>
        }
      >
        {contactGroups.map((g) => (
          <SelectListItemGroup
            key={g.label}
            emptyCaption="No contacts here yet"
            label={
              <GroupLabel
                variant="primary"
                label={g.label}
                slotRight={
                  <HoverTooltip text={g.addLabel}>
                    <IconButton icon="plus" variant="ghost" size="md" aria-label={g.addLabel} onClick={noop} />
                  </HoverTooltip>
                }
              />
            }
          >
            {g.contacts.map((c, i) => (
              <SelectListItem
                key={c.id}
                variant="object"
                // The group's FIRST contact is its primary one — the crown.
                avatar={<AvatarUser size="xl" imageSrc={c.avatar} isPrimary={i === 0} />}
                label={c.name}
                caption={contactCaption(c)}
                searchText={`${c.name} ${c.phone ?? ""} ${c.email ?? ""}`}
                selected={pickedContact?.id === c.id}
                onClick={() => pickContact(c)}
              />
            ))}
          </SelectListItemGroup>
        ))}
      </SelectList>
    </>
  );

  const labelsBlock = (
    <>
      {/* Labels (Figma 21136-58216): the chips, or the caption-only empty state
          when the job wears none. */}
      <DisplayModule
        title="Labels"
        slotRight={readOnly ? undefined : <EditButton label="Edit labels" onClick={() => setLabelsOpen(true)} />}
        content={
          shownLabels.length > 0 ? (
            <div className={styles.chips}>
              {shownLabels.map((name) => (
                <Badge key={name} size="lg">
                  {name}
                </Badge>
              ))}
            </div>
          ) : (
            // The design's module body has NO padding here — EmptyState's own
            // 32px is the only padding (node 21136-58219).
            <div className={styles.emptyBody}>
              <EmptyState caption="No labels" />
            </div>
          )
        }
      />
  
      {/* The Labels edit form (Figma 23863-17937) — the SHARED
          `LabelsSelectList`, the same picker the Equipment side panel opens. */}
      <LabelsSelectList
        open={labelsOpen}
        onClose={() => setLabelsOpen(false)}
        labels={labels}
        pool={LABEL_POOL}
        onSave={saveLabels}
        breakpoint={mobile ? "mobile" : "desktop"}
      />
    </>
  );

  // Public view: the client sees the job's PARENTS only — the estimate it was
  // created from and the job it recalls — never "Recall", the job that
  // recalls this one, nor what was made from the job or ordered for it. With
  // no parent, there is no module (the node's annotation).
  const shownRecalledBy = isPublicView ? undefined : recalledBy;
  const shownConverted = isPublicView ? [] : convertedInto;
  const shownPOs = isPublicView ? [] : PURCHASE_ORDERS.filter((po) => po.associatedJobIds.includes(jobId));
  const hasRelated =
    parentEstimate != null || recallTo != null || shownRecalledBy != null || shownConverted.length > 0 || shownPOs.length > 0;
  const relatedBlock =
    isPublicView && !hasRelated ? null : (
    <>
      {/* Related — each row shown only if it exists: "Created from" is the
          estimate this job was made from, "Recall" is the job that recalls
          THIS one (Figma 24735-109840), "Recall to" is the job THIS one
          recalls (it mirrors the Service module's pick), "Converted into" is
          an invoice or estimate made from the job — drafts too, once saved
          (the node's annotation) — and "Connected to" a purchase order
          bought for it. With none, the module is the caption-only EmptyState
          (Figma 21136-58230). */}
      <DisplayModule
        title="Related"
        content={
          hasRelated ? (
            <div className={styles.listBody}>
              {parentEstimate != null && (
                <ListItem
                  variant="titleCaptionReversed"
                  title={parentEstimate.id}
                  caption="Created from"
                  avatar={<AvatarEstimate size="xl" status={estimateAvatarStatus(parentEstimate.status)} />}
                  slotRight={<ListItemSlotIcon icon="angle-right" />}
                  isClickable
                  // The Estimate page is not built — the row opens nothing yet.
                  onClick={noop}
                />
              )}
              {shownRecalledBy != null && (
                <ListItem
                  variant="titleCaptionReversed"
                  title={shownRecalledBy.id}
                  caption="Recall"
                  avatar={<AvatarJob size="xl" status={jobAvatarStatus(shownRecalledBy.id)} />}
                  slotRight={<ListItemSlotIcon icon="angle-right" />}
                  isClickable
                  onClick={() => onOpenJob?.(shownRecalledBy.id)}
                />
              )}
              {recallTo != null && (
                <ListItem
                  variant="titleCaptionReversed"
                  title={recallTo}
                  caption="Recall to"
                  avatar={<AvatarJob size="xl" status={jobAvatarStatus(recallTo)} />}
                  slotRight={<ListItemSlotIcon icon="angle-right" />}
                  isClickable
                  onClick={() => onOpenJob?.(recallTo)}
                />
              )}
              {/* The Invoice and Estimate pages are not built — these rows
                  open nothing yet. */}
              {shownConverted.map((object) => (
                <ListItem
                  key={object.id}
                  variant="titleCaptionReversed"
                  title={object.id}
                  caption="Converted into"
                  avatar={
                    object.kind === "invoice" ? (
                      <AvatarInvoice size="xl" status={object.status} />
                    ) : (
                      <AvatarEstimate size="xl" status={estimateAvatarStatus(object.status)} />
                    )
                  }
                  slotRight={<ListItemSlotIcon icon="angle-right" />}
                  isClickable
                  onClick={noop}
                />
              ))}
              {/* The Purchase order page is not built — opens nothing yet. */}
              {shownPOs.map((po) => (
                <ListItem
                  key={po.id}
                  variant="titleCaptionReversed"
                  title={po.id}
                  caption="Connected to"
                  avatar={<AvatarPO size="xl" status={po.status} />}
                  slotRight={<ListItemSlotIcon icon="angle-right" />}
                  isClickable
                  onClick={noop}
                />
              ))}
            </div>
          ) : (
            <EmptyState caption="No related objects" />
          )
        }
      />
    </>
  );

  // ---- Service company (public view only, Figma 26990-60627) ----
  // The company's logo — or, without one, the FIRST letter of its name (Daniel,
  // 2026-10-20) — over the job's branch when it has one ("Only shown if it
  // exists. No placeholder needed."). Email is required on the company, so it
  // is always there; the phone row only when there is a phone. Both are links
  // that wrap, each with a Copy button.
  const companyPhone =
    COMPANY.phone == null ? undefined : COMPANY.phone + (COMPANY.phoneExtension != null ? ` ext. ${COMPANY.phoneExtension}` : "");
  const companyBlock = isPublicView ? (
    <DisplayModule
      title="Service company"
      content={
        <div className={styles.companyBody}>
          <div className={styles.companyHeader}>
            {companyHasLogo ? (
              <SourceAvatar source="roopairs" size="xl" showTooltip={false} />
            ) : (
              <Avatar size="xl" shape="square" content="letters" characters={COMPANY.name.slice(0, 1)} />
            )}
            <ItemText
              variant={jobProperties.branch !== "" ? "titleCaption" : "title"}
              title={COMPANY.name}
              caption={jobProperties.branch !== "" ? jobProperties.branch : undefined}
            />
          </div>
          <ValueDisplayGroup>
            <ValueDisplay
              label="Email address"
              value={COMPANY.email}
              href={`mailto:${COMPANY.email}`}
              slotRight={
                <HoverTooltip text="Copy">
                  <IconButton
                    icon="copy"
                    variant="muted"
                    size="lg"
                    aria-label="Copy email address"
                    onClick={() => void copyText(COMPANY.email, "Email address", "Email address copied")}
                  />
                </HoverTooltip>
              }
            />
            {companyPhone != null && (
              <ValueDisplay
                label="Phone number"
                value={companyPhone}
                href={`tel:${companyPhone.replace(/[^+\d]/g, "")}`}
                slotRight={
                  <HoverTooltip text="Copy">
                    <IconButton
                      icon="copy"
                      variant="muted"
                      size="lg"
                      aria-label="Copy phone number"
                      onClick={() => void copyText(companyPhone, "Phone number", "Phone number copied")}
                    />
                  </HoverTooltip>
                }
              />
            )}
          </ValueDisplayGroup>
        </div>
      }
    />
  ) : null;

  return (
    <div className={styles.panel}>
      {companyBlock}
      {/* Service location — editable via the pencil (opens the locations
          select list) only while the job was never started and has no parent
          objects. The row still shows both: the client on the title line, the
          location under it (renamed from "Client & location", Daniel,
          2026-10-20). */}
      <DisplayModule
        title="Service location"
        slotRight={
          locationEditable ? (
            <HoverTooltip text="Edit">
              <IconButton icon="pen" variant="ghost" size="md" aria-label="Edit location" onClick={() => setLocationOpen(true)} />
            </HoverTooltip>
          ) : undefined
        }
        content={
          <div className={styles.listBody}>
            <ListItem
              variant="titleCaption"
              title={location.client}
              caption={locationCaption(location)}
              avatar={<AvatarLocation size="xl" />}
              slotRight={<ListItemSlotIcon icon="angle-right" />}
              isClickable
              onClick={noop}
            />
            {/* Public view: no "Open in maps" (the node draws only the row). */}
            {!isPublicView && (
            <div className={styles.mapButton}>
              <Button
                size="lg"
                variant="ghost"
                isFullWidth
                rightIcon="arrow-up-right"
                onClick={() => window.open(`https://maps.google.com/?q=${encodeURIComponent(location.address)}`, "_blank")}
              >
                Open in maps
              </Button>
            </div>
            )}
          </div>
        }
      />

      {/* The locations select list — desktop dialog / mobile drawer, locations
          grouped by client (Figma 24372-22116). The "Add location" actions are
          display-only (the Service-clients dialog is a separate design). */}
      <SelectList
        variant="dialog"
        breakpoint={mobile ? "mobile" : "desktop"}
        open={locationOpen}
        onClose={() => setLocationOpen(false)}
        title="Service location"
        searchable
        searchPlaceholder="Location or client..."
        noResultsCaption="Try a different search or add a new location"
        footer={
          <SelectListFooter variant="menuItem">
            {/* Adding a location needs a client first — swap to the Service
                clients list (the per-client plus buttons stay display-only:
                their client is known, the New-location form is not built). */}
            <MenuItem
              label="Add service location"
              slotLeft={slot("plus")}
              onClick={() => {
                setLocationOpen(false);
                setClientsOpen(true);
              }}
            />
          </SelectListFooter>
        }
      >
        {groupLocations(locations).map((g) => (
          <SelectListItemGroup
            key={g.client}
            label={
              <GroupLabel
                variant="primary"
                label={g.client}
                slotLeft={<AvatarClient size="sm" type="business" content="image" />}
                // An inactive client: "Inactive" caption, no add button, items disabled.
                caption={g.active ? undefined : "Inactive"}
                slotRight={
                  g.active ? (
                    <HoverTooltip text="Add location">
                      <IconButton
                        icon="plus"
                        variant="ghost"
                        size="md"
                        aria-label="Add location"
                        // The client is known here — skip the Service-clients step.
                        onClick={() => {
                          setLocationOpen(false);
                          setNewLocationClient(g.client);
                        }}
                      />
                    </HoverTooltip>
                  ) : undefined
                }
              />
            }
          >
            {g.locations.map((l) => (
              <SelectListItem
                key={l.id}
                variant="object"
                avatar={<AvatarLocation size="xl" />}
                label={l.address}
                caption={l.name || <span className={styles.placeholderText}>No Location name</span>}
                searchText={`${l.address} ${l.name} ${l.client}`}
                selected={l.id === location.id}
                disabled={!g.active}
                onClick={() => pickLocation(l)}
              />
            ))}
          </SelectListItemGroup>
        ))}
      </SelectList>

      {/* The "Service clients" select list (Figma 15550-43833): who owns the
          new location. The onward forms (New location / New client) are not
          built — picking an active client or "Add service client" just closes. */}
      <SelectList
        variant="dialog"
        breakpoint={mobile ? "mobile" : "desktop"}
        open={clientsOpen}
        onClose={() => setClientsOpen(false)}
        title="Service clients"
        caption="Select a client for the new location"
        searchable
        searchPlaceholder="Search by client name..."
        noResultsCaption="Try a different search or add a new service client"
        footer={
          <SelectListFooter variant="menuItem">
            <MenuItem label="Add service client" slotLeft={slot("plus")} onClick={() => setClientsOpen(false)} />
          </SelectListFooter>
        }
      >
        <SelectListItemGroup
          label={
            <GroupLabel
              variant="primary"
              label="Active"
              slotLeft={
                <Icon icon="circle-minus" pack="solid" size={14} container="square" rotate={90} className={styles.activeDot} />
              }
            />
          }
        >
          {SERVICE_CLIENTS.filter((c) => c.active).map((c) => (
            <SelectListItem
              key={c.id}
              variant="object"
              avatar={<AvatarClient size="xl" type="business" />}
              label={c.name}
              caption={c.caption}
              onClick={() => {
                setClientsOpen(false);
                setNewLocationClient(c.name);
              }}
            />
          ))}
        </SelectListItemGroup>
        <SelectListItemGroup
          label={
            <GroupLabel
              variant="primary"
              label="Inactive"
              slotLeft={<Icon icon="ban" pack="solid" size={14} container="square" className={styles.inactiveDot} />}
            />
          }
        >
          {SERVICE_CLIENTS.filter((c) => !c.active).map((c) => (
            <SelectListItem
              key={c.id}
              variant="object"
              disabled
              avatar={<AvatarClient size="xl" type="business" />}
              label={c.name}
              caption={c.caption}
              onClick={noop}
            />
          ))}
        </SelectListItemGroup>
      </SelectList>

      {/* The reusable New-location form (src/modules). Creating appends to the
          pool and selects the location via the same clearing rules. */}
      <NewLocationForm
        open={newLocationClient != null}
        onClose={() => setNewLocationClient(null)}
        client={newLocationClient ?? ""}
        onCreated={handleLocationCreated}
        breakpoint={mobile ? "mobile" : "desktop"}
      />

      {/* The change-location confirmation (Figma 23809-16984). Lists only the
          data that actually exists; skipped entirely when nothing would clear. */}
      <Prompt
        open={pendingLocation != null}
        title="Change location?"
        body={
          <div className={styles.clearPrompt}>
            <p>Changing the location will clear data that belongs to the current location.</p>
            <p>Will be updated</p>
            <ul>
              {clearing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        }
        onCancel={() => setPendingLocation(null)}
        actionLabel="Change location"
        onAction={() => {
          if (pendingLocation != null) applyLocation(pendingLocation);
        }}
        breakpoint={mobile ? "mobile" : "desktop"}
      />

      {/* Status — content depends on the job's lifecycle state. */}
      <StatusModule job={job} scheduling={scheduling} />

      {isPublicView ? (
        <>
          {billingBlock}
          {contactsBlock}
          {schedulingBlock}
          {jobPropertiesBlock}
          {relatedBlock}
        </>
      ) : (
        <>
          {schedulingBlock}
          {billingBlock}
          {jobPropertiesBlock}
          {contactsBlock}
          {labelsBlock}
          {relatedBlock}
        </>
      )}
    </div>
  );
}

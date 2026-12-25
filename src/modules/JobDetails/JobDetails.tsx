import { MouseEvent as ReactMouseEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";

import clsx from "clsx";

import { useNewRecall } from "../../app/shell/newJob";
import { formatNameList } from "../../components/ActivityLog/fieldList";
import { joinWithSeparator } from "../../utils/textSeparator";
import Avatar from "../../components/Avatar/Avatar";
import AvatarWarning from "../../components/Avatar/AvatarWarning";
import ItemText from "../../components/ItemText/ItemText/ItemText";
import { AvatarGroupItem } from "../../components/Avatar/AvatarGroup.types";
import Button from "../../components/Button/Button";
import { Divider } from "../../components/Divider/Divider";
import { Icon } from "../../components/Icon/Icon";
import IconButton from "../../components/IconButton/IconButton";
import HoverTooltip from "../../components/Tooltip/HoverTooltip";
import Menu from "../../components/Menu/Menu";
import MenuItem from "../../components/Menu/MenuItem";
import MenuItemGroup from "../../components/Menu/MenuItemGroup";
import DrawerHeader from "../../components/Popover/DrawerHeader";
import Popover from "../../components/Popover/Popover";
import PopoverFooter from "../../components/Popover/PopoverFooter";
import PopoverHeaderContent from "../../components/Popover/PopoverHeaderContent";
import PopoverHeaderText from "../../components/Popover/PopoverHeaderText";
import Prompt from "../../components/Prompt/Prompt";
import SelectField from "../../components/Fields/SelectField/SelectField";
import Toaster, { toast } from "../../components/Toast/Toaster";
import SidebarNav from "../../components/SidebarNav/SidebarNav";
import SidebarNavItem from "../../components/SidebarNav/SidebarNavItem";
import SidebarNavItemGroup from "../../components/SidebarNav/SidebarNavItemGroup";
import TopBarNav from "../../components/TopBarNav/TopBarNav";
import TopBarNavLeftElements from "../../components/TopBarNav/TopBarNavLeftElements";
import TopBarNavTitle from "../../components/TopBarNav/TopBarNavTitle";
import ScrollArea from "../../components/ScrollArea/ScrollArea";
import TabGroup from "../../components/Tabs/TabGroup";
import TabItem from "../../components/Tabs/TabItem";
import useIsDesktop, { Breakpoint } from "../../hooks/useIsDesktop";
import { semanticIcons } from "../../styles/semanticIcons";
import { User, users, usersById } from "../../data/users";
import ActionBar from "./ActionBar";
import CancelJobForm from "./CancelJobForm";
import ChangeActiveStatusForm, { ChangeActiveStatusResult } from "./ChangeActiveStatusForm";
import ChangeCompletedStatusForm, { ChangeCompletedStatusResult } from "./ChangeCompletedStatusForm";
import ChangePauseStatusForm from "./ChangePauseStatusForm";
import { CheckInOutResult } from "./CheckInOutField";
import CompleteJobForm from "./CompleteJobForm";
import DownloadPdfForm from "./\"Download PDF\" Form/DownloadPdfForm";
import SendSummaryForm from "./SendSummaryForm";
import Dialog from "../../components/Dialog/Dialog";
import ActivityPanel from "./ActivityPanel";
import {
  ActivityEvent,
  clientValue,
  diffBilling,
  diffEquipment,
  diffJobProperties,
  diffScheduling,
  diffServiceValues,
  FieldChange,
  JobStatusLog,
  schedulingActionFields,
  ValueIcon,
} from "./activityEvents";
import { JobContact } from "./contacts";
import { Billing } from "./BillingForm";
import DetailsPanel from "./DetailsPanel";
import { JobLocation, LOCATIONS } from "./jobData";
import { chargesOf, chargesTotal, COMPANY, hasPermission, ESTIMATES, INVOICES, inventoryProductsOf, jobById, JOBS, parentEstimateOf, recallOf, SERVICES, subStatusesAsked, subStatusesFor, TODAY } from "../../data/db";
import type { ConvertedObject } from "./DetailsPanel";
import type { LaborItem } from "../../data/db/types";
import { useCurrentJobId, CurrentJobIdProvider } from "./currentJob";
import { seedActivity, seedLifecycle, seedSessions, seedSignature, seedEquipmentIds, seedEquipmentPool, seedJobState, seedLocation, seedScheduling } from "./jobSeed";
import { Job as ListJob } from "../shared/jobRow";
import { defaultJob, displayStatus, formatStatusTimestamp, JobState, JobStatus, statusLabel, useJobLifecycle } from "./jobState";
import { toModuleFile } from "../FilesModule/FilesModule";
import type { ManagedFile } from "../AddFilesForm/files";
import HoldJobDetailedForm, { HoldJobDetailedResult } from "./HoldJobDetailedForm";
import { useJobFiles, useJobTexts } from "./jobWork";
import PauseJobForm from "./PauseJobForm";
import { defaultScheduling, durationLabel, formatFullDate, Scheduling, scheduledForLabel } from "./SchedulingForm";
import { defaultServiceValues, ServiceValues } from "./ServiceForm";
import { useJobWalk } from "./jobWalk";
import ServicePanel from "./ServicePanel";
import { Equipment, equipmentSentenceName } from "./equipment";
import { EquipmentFormValues } from "./EquipmentForm";
import { defaultJobProperties } from "./JobPropertiesForm";
import { JobProperties, sourceRequiresId } from "../shared/jobProperties";
import { jobSourceNameById } from "../shared/jobSources";
import { NewEquipment } from "../NewEquipmentForm/NewEquipmentForm.types";
import type { LineEquipment } from "./Charges/lineEquipment";
import type { ChargesTestSetup } from "./Charges/ChargesSegment";
import type { ChargesConceptNumber } from "./ChargesModule/ChargesConcept";
import SummaryPanel from "./SummaryPanel";
import TimesheetForm from "./TimesheetForm";
import { FilesLog } from "./FilesModule";
import { ChargeLog, ChargeLogProvider, useChargeLogWriter } from "./Charges/chargeLogs";
import { FormsLog, JobFormsProvider, useFormsLogWriter, useRequiredFormsSync } from "./FormsModule";
import { SignatureResult } from "./SignatureModule";
import SessionForm, { Meridiem, SessionDraft } from "./SessionForm";
import RescheduleJobForm, { RescheduleResult } from "./RescheduleJobForm";
import StartJobForm from "./StartJobForm";
import UnscheduleJobForm, { CheckedInAssignee } from "./UnscheduleJobForm";
import TechStatusField from "./TechStatusField";
import TimesheetPanel, { canSwitchTechStatus, categoryIcon, formatHrMin, roundUpSec, Session, soleTechStatus, StatusItems, techStatuses, techStatusesEnabled } from "./TimesheetPanel";
import { SelectPopoverList, useSelectPopover } from "../shared/selectPopover";
import { isRowDragActive } from "../../utils/dragLock";
import { copyText, noop, slot, useAnchoredMenu } from "./shared";

import styles from "./JobDetails.module.scss";

// Job Details — the page shell. Restructured 2026-10-04 (Daniel):
//
//   Desktop  SidebarNav | TopBarNav (back + job id, live users, and the job's
//            ACTIONS on the right) above a content row of [section-tabs bar +
//            scrolling main column] | divider | 400px details sidebar. The
//            tabs bar lives inside the content area, so it stops at the
//            divider; the sidebar pins only the time-tracking SessionBar.
//            There is no action bar here any more.
//   Mobile   TopBarNav, then the same section-tabs bar as its own row, then
//            the swipeable tab content; the ActionBar stays pinned at the
//            bottom. "Details" (the desktop sidebar) is the first tab.
//
// The ellipsis that used to sit next to the job id is gone — Copy URL is an
// icon button beside the job id, and Download PDF leads the actions menu.

export interface JobDetailsProps {
  /** The job to show — the app looks it up from the route's id. */
  record: ListJob;
  /** Desktop / mobile shell. "auto" (default) follows the viewport. */
  breakpoint?: Breakpoint;
  /** Leaving the job. Unset in a standalone story, where there is nowhere to go. */
  onBack?: () => void;
  /**
   * A DRAFT job was deleted ("Delete draft" → the prompt → its danger button,
   * Figma 30866-57849). The page shows the toast itself; the app removes the
   * job and leaves the page. Unset in a standalone story.
   */
  onDraftDeleted?: () => void;
  /**
   * "Resume draft" — the app opens the "New job" form with the draft's saved
   * values (app/shell/newJob.tsx). Unset in a standalone story.
   */
  onResumeDraft?: () => void;
  /**
   * Opening ANOTHER job — the "Recall to" link in the Service module and the
   * Related module's row both use it, in the SAME tab. Unset in a standalone
   * story (and then those rows are inert).
   */
  onOpenJob?: (id: string) => void;
  /**
   * A user-testing build (prototypes/JobDetailsCharges): the page opens on Summary →
   * Charges and shows this Charges concept in place of its own module.
   */
  chargesConcept?: ChargesConceptNumber;
  /**
   * A "Charges only" user-testing build (prototypes/JobDetailsLineItems): the
   * page opens on Summary → Charges with these lines and locks, and the mobile
   * swipe between tabs is off. The prototype blocks every other control.
   */
  chargesTest?: ChargesTestSetup;
  /**
   * The Charges tab's "Labor rates" plus — opens the "New labor rate" form.
   * The app owns the form (shell/laborRates.tsx); unset in a standalone story.
   */
  onAddLaborRate?: () => void;
  /**
   * The pricebook labor rates the Charges "Labor rates" plus lists — the app
   * passes its store; a standalone story falls back to the database.
   */
  laborRates?: LaborItem[];
  /**
   * The company setting that rounds logged time UP to its rounding step
   * (`COMPANY.timeRoundingStepMinutes`). Defaults to the company's own
   * setting; a story can force it. It changes every
   * duration the Timesheet tab shows; the exact values move into the charts'
   * tooltips. Default `COMPANY.roundsTimeUp`.
   */
  roundsTimeUp?: boolean;
  /**
   * The job's PUBLIC view (Figma 26990-56723) — the page a client opens from
   * the job's link. The SAME page in a read-only mode, not a copy: the top bar
   * has no back button and no live users, and its only actions are the
   * title's Copy URL button and Download PDF; the tabs are Service and Summary; there is no time
   * tracking; and every module follows its public rules. Default false.
   */
  isPublicView?: boolean;
  /**
   * Public view: the service company has a logo. Without one, its avatar shows
   * the first letter of the company's name. Default: whether the company has
   * one (`COMPANY.logo`).
   */
  companyHasLogo?: boolean;
}

// Real photos from the shared demo-users fixture; ring colors auto-assign
// (crimson, teal — high contrast between neighbors).
// Who is looking at the job right now. Only a job being WORKED has anyone on
// it, and the people on it are its own assignees (2026-09-28) — it used to be
// the same two strangers on every job, including ones finished in August.
/**
 * Who else is on this job right now — its own assignees, and only while it is
 * active.
 *
 * The VIEWER is left out (Daniel, 2026-10-06): the whole demo is Lorne
 * Riddle's screen, and "live users" means the people you are sharing the job
 * with. Seeing your own face there is like being shown yourself.
 */
const liveUsersFor = (record: ListJob): AvatarGroupItem[] =>
  record.status !== "active"
    ? []
    : record.assigneeIds
        .filter((id) => id !== VIEWER_ID)
        .map((id) => usersById.get(id))
        .filter((u): u is NonNullable<typeof u> => u != null)
        .map((u) => ({ kind: "live" as const, content: "image" as const, imageSrc: u.avatar, name: u.name }));

// On mobile "Details" (the desktop right sidebar) is the first tab and the
// tabs SWITCH the content (details vs placeholder); the desktop tabs stay
// static for now.
const Tabs = ({
  withDetails = false,
  isPublicView = false,
  isDraft = false,
  value,
  onChange,
}: {
  withDetails?: boolean;
  /** Public view: no Timesheet and no Activity (the node's annotation). */
  isPublicView?: boolean;
  /** Draft job: no Timesheet (Figma 23821-17148) — nobody can log time on it. */
  isDraft?: boolean;
  value?: string;
  onChange?: (value: string) => void;
}) => (
  // UNDERLINED (Daniel, 2026-10-04) — these are page sections, and the style
  // ignores `size`: the tab stretches to fill its bar so the line lands on the
  // bar's bottom edge.
  <TabGroup variant="underlined" value={value} onChange={onChange} defaultValue={value == null ? "service" : undefined}>
    {withDetails && <TabItem value="details">Details</TabItem>}
    <TabItem value="service">Service</TabItem>
    {!isPublicView && !isDraft && <TabItem value="timesheet">Timesheet</TabItem>}
    <TabItem value="summary">Summary</TabItem>
    {!isPublicView && <TabItem value="activity">Activity</TabItem>}
  </TabGroup>
);

/**
 * The page's SECTION NAVIGATION — its own bar, not a part of TopBarNav
 * (Daniel, 2026-10-04). On desktop it lives INSIDE the content area, so it
 * spans only the main column and never runs over the right sidebar; on mobile
 * it sits directly under the top bar. 60px like the top bar, transparent like
 * every app surface, with its own inner bottom stroke.
 */
const SectionTabs = ({
  withDetails = false,
  isPublicView = false,
  isDraft = false,
  value,
  onChange,
  hideOnScroll = false,
}: {
  withDetails?: boolean;
  isPublicView?: boolean;
  isDraft?: boolean;
  value: string;
  onChange: (value: string) => void;
  /** Mobile: stick under the top bar and hide while scrolling DOWN (see below). */
  hideOnScroll?: boolean;
}) => {
  const hidden = useHideOnScroll(hideOnScroll);
  const bar = (
    <div className={styles.sectionTabs}>
      {/* A plain horizontal scroller — NO edge fades (Daniel, 2026-10-04): the
          bar holds nothing but the tabs, so a fade marking "more content" is
          redundant. */}
      <div className={styles.sectionTabsScroller}>
        <div className={styles.sectionTabsInner}>
          <Tabs withDetails={withDetails} isPublicView={isPublicView} isDraft={isDraft} value={value} onChange={onChange} />
        </div>
      </div>
    </div>
  );
  if (!hideOnScroll) return bar;
  // The collapsing wrapper: the bar is bottom-anchored inside a height-animated
  // clip, so closing it looks like the row sliding up behind the top bar.
  return (
    <div ref={hidden.ref} className={clsx(styles.sectionTabsCollapse, hidden.hidden && styles.sectionTabsCollapsed)}>
      {bar}
    </div>
  );
};

/**
 * The mobile tabs bar's hide-on-scroll (Daniel, 2026-10-05) — the rule the old
 * TopBarNav's second tabs row had, now that the tabs are their own bar:
 * scrolling DOWN slides the row away, and the first scroll UP (or reaching the
 * top) brings it straight back.
 *
 * It listens on the nearest scrollable ANCESTOR, so the bar does not need to
 * know which shell it is in.
 */
function useHideOnScroll(active: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!active) {
      setHidden(false);
      return undefined;
    }
    const el = ref.current;
    if (el == null) return undefined;
    let sc: HTMLElement | null = el.parentElement;
    while (sc != null && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
    // Collapsing the row changes layout — stop the browser's scroll anchoring
    // from compensating for it, which reads as a scroll and feeds back.
    const prevAnchor = sc?.style.overflowAnchor ?? "";
    if (sc != null) sc.style.overflowAnchor = "none";
    const read = () => (sc != null ? sc.scrollTop : window.scrollY);
    let last = read();
    let ignoreUntil = 0;
    const onScroll = () => {
      const y = read();
      const dy = y - last;
      last = y;
      // Our own collapse can clamp scrollTop near the bottom — ignore those
      // echoes while the height transition runs.
      if (performance.now() < ignoreUntil) return;
      if (y <= 0) setHidden(false);
      else if (dy > 2) {
        setHidden(true);
        ignoreUntil = performance.now() + 250;
      } else if (dy < -2) setHidden(false);
    };
    const target: HTMLElement | Window = sc ?? window;
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      target.removeEventListener("scroll", onScroll);
      if (sc != null) sc.style.overflowAnchor = prevAnchor;
    };
  }, [active]);
  return { ref, hidden };
}

interface TopBarProps {
  mobile?: boolean;
  /** Who is on the job right now — its own assignees, and only while active. */
  liveUsers: AvatarGroupItem[];
  /** Leaving the job — the app sends you back to the list it came from. */
  onBack?: () => void;
  /** Desktop: the job's primary actions. The mobile ActionBar owns them instead. */
  actions?: ReactNode;
  /** Draft job: no Copy URL — a draft is not shared (Figma 23821-17148). */
  isDraft?: boolean;
}

// The page's top bar: back + title, the Copy URL button and live users in the
// title's right slot, and (on desktop) the job's actions on the right. It
// carries NO tabs — they are their own bar.
//
// Copy URL sits next to the job id on every status, at both breakpoints, and
// in the public view (Figma 21136-58234, 2026-10-27): it left the actions menu
// and the cancelled / public bars, so there is one place to copy the link.
const TopBar = ({ mobile = false, onBack, liveUsers, actions, isDraft = false }: TopBarProps) => {
  const jobId = useCurrentJobId();
  return (
  <TopBarNav
    titleAction={
      // Tooltip copy from Figma 27348-22245. It opens below the button there;
      // the DS tooltip flips below on its own when the bar has no room above.
      // Hidden on a DRAFT job (the node's annotation, 2026-12-03).
      isDraft ? undefined : (
        <HoverTooltip text="Copy job link">
          <IconButton icon="link" variant="ghost" size="lg" aria-label="Copy job link" onClick={copyJobUrl} />
        </HoverTooltip>
      )
    }
    liveUsers={liveUsers}
    actions={actions}
    breakpoint={mobile ? "mobile" : "desktop"}
  >
    <TopBarNavLeftElements onBack={onBack}>
      {/* NO job avatar here (Daniel, 2026-09-26, after trying it on JOB-1094):
          the top bar carries the title alone. The avatar still leads the
          action menu's drawer header, where it identifies the job being acted
          on rather than repeating the page you are already looking at. */}
      <TopBarNavTitle title={jobId} />
    </TopBarNavLeftElements>
  </TopBarNav>
  );
};

// ---- job context menu (the ellipsis next to the title) ---------------------

/**
 * The signed-in user is an ADMIN (Daniel, 2026-10-06: the demo is Lorne
 * Riddle's view and "he should be able to do everything within the app").
 *
 * The demo database has no role model yet, so this is a constant rather than
 * something read off the user — when roles arrive, this is the one place that
 * changes. It is what lets the Timesheet be managed for every tech, not only
 * for the person looking.
 */
const VIEWER_IS_ADMIN = true;

/** The signed-in user — Lorne Riddle. The whole demo is his screen. */
const VIEWER_ID = 1;

// The designed toasts (Figma 21136-58244, updated 2026-10-27): "Job's link
// copied" / "Couldn't copy the job's link".
const copyJobUrl = () =>
  void copyText(window.location.href, "Job URL", "Job's link copied", "Couldn't copy the job's link");

// "Download PDF" — the LAST item of the actions menu on every status, at both
// breakpoints (Figma 24575-152369, 2026-10-27; it used to lead the menu).
// Copy URL used to sit beside it; it is the title's button now (see TopBar).
//
// A CANCELLED or FINALIZED job has no menu at all: Download PDF is a bar
// button there (Figma 24569-142615 / 24568-141430). Every one of them opens
// the same "Download PDF" form (Figma 24592-39416).
const pdfMenuItem = (onClose: () => void, actions: JobActions) => (
  <MenuItem
    label="Download PDF"
    slotLeft={slot("download")}
    onClick={() => {
      onClose();
      actions.onDownloadPdf();
    }}
  />
);

/**
 * The FINALIZED job's bar (Figma 24568-141430, 2026-10-27): three ghost
 * buttons and no "Actions" menu — Send summary, Create recall, Download PDF.
 * On mobile Download PDF is an icon button, so the two labelled buttons share
 * the rest of the row.
 *
 * Create recall is hidden once the job HAS a recall job, on a Job walk (job
 * walk stories, Figma 30898-55283) and without the create-jobs permission.
 * Without it the two buttons share the mobile row and Download PDF keeps its
 * label ("No Recall" frames 30898-55421, Daniel 2026-12-04).
 */
const DoneButtons = ({
  actions,
  canCreateRecall,
  mobile,
}: {
  actions: JobActions;
  canCreateRecall: boolean;
  mobile: boolean;
}) => {
  const grow = mobile ? styles.grow : undefined;
  // Jobs Create ≥ Restricted (Daniel, 2026-12-15): the New job form opens
  // either way; below Full it can only save the recall as a draft.
  const showRecall = canCreateRecall && hasPermission("jobs", "create");
  return (
    <>
      <Button size="lg" variant="ghost" leftIcon="paper-plane" className={grow} onClick={actions.onResendSummary}>
        Send summary
      </Button>
      {showRecall && (
        <Button size="lg" variant="ghost" leftIcon="clock-rotate-left" className={grow} onClick={actions.onCreateRecall}>
          Create recall
        </Button>
      )}
      {mobile && showRecall ? (
        <IconButton icon="download" variant="ghost" size="lg" aria-label="Download PDF" onClick={actions.onDownloadPdf} />
      ) : (
        <Button size="lg" variant="ghost" leftIcon="download" className={grow} onClick={actions.onDownloadPdf}>
          Download PDF
        </Button>
      )}
    </>
  );
};

// Handlers shared by the action-bar buttons and its overflow menu.
interface JobActions {
  onStart: () => void;
  onSchedule: () => void;
  onPause: () => void;
  /** "Put on hold" — the same form as Pause, opened on the on-hold Type. */
  onHold: () => void;
  onResume: () => void;
  onChangeActive: () => void;
  onChangePause: () => void;
  /** "Change completed status" (Figma 27214-62345) — only offered when the
   *  company has completed sub-statuses. */
  onChangeCompleted: () => void;
  onComplete: () => void;
  onCheckIn: () => void;
  onCheckOut: () => void;
  onReschedule: () => void;
  onUnschedule: () => void;
  onCancel: () => void;
  // Completed-job actions (Figma 24567-138760).
  onMarkInvoiced: () => void;
  onMarkEstimated: () => void;
  onResendSummary: () => void;
  /** Create invoice / estimate / recall — nothing opens yet (Daniel,
   *  2026-08-07), but each still writes its Activity log. */
  onCreateInvoice: () => void;
  onCreateEstimate: () => void;
  onCreateRecall: () => void;
  /** "Resume draft invoice / estimate" — nothing opens yet: no form is built. */
  onResumeDraft: () => void;
  /** A DRAFT job's "Delete draft" — asks first (Figma 30866-57849). */
  onDeleteJobDraft: () => void;
  /** A DRAFT job's "Resume draft" — the "New job" form with the saved values. */
  onResumeJobDraft: () => void;
  /** Opens the "Download PDF" form — every Download PDF button and menu item. */
  onDownloadPdf: () => void;
}

/** A menu anchored to one of the action-bar buttons. */
interface MenuTrigger {
  onActions: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  open: boolean;
}

/** A draft invoice or estimate made from the job — it keeps the job Completed. */
interface DraftChild {
  kind: "invoice" | "estimate";
  id: string;
}

/** Which of a completed job's billing actions show. */
interface BillingButtons {
  createInvoice: boolean;
  markInvoiced: boolean;
  createEstimate: boolean;
  markEstimated: boolean;
  /** A draft the viewer may resume. Set, it is the ONLY billing button. */
  resumeDraft: DraftChild["kind"] | null;
}

/**
 * The completed-job billing rules (Daniel, 2026-11-24/25; Figma 24567-138760).
 *
 * - A job with a PARENT — made from an estimate, or a recall — gets the
 *   invoice actions only: its pricing already happened. Any other job (no
 *   parent, or a series job) gets both pairs.
 * - "Create …" needs the feature on and the create permission. "Mark as …"
 *   needs only full job edit: it is for work billed in another tool, so a
 *   feature that is off does not hide it.
 * - A DRAFT child replaces every billing action with "Resume draft …" (feature
 *   on + the edit permission), and hides the other pair too. A saved child
 *   finalizes the job, so it never reaches this bar.
 *
 * - Job walk stories (Figma 30898-53476): the pair follows the Type instead —
 *   a Job walk gets the estimate pair only, Service or Recall the invoice pair
 *   only (`pairs`).
 *
 * Reads `COMPANY` when called — the Demo settings change it at run time.
 */
const billingButtons = (pairs: "invoice" | "estimate" | "both", draft: DraftChild | null): BillingButtons => {
  if (draft != null) {
    const canResume =
      draft.kind === "invoice"
        ? COMPANY.featureInvoicesEnabled && hasPermission("invoices", "edit")
        : COMPANY.featureEstimatesEnabled && hasPermission("estimates", "edit");
    return { createInvoice: false, markInvoiced: false, createEstimate: false, markEstimated: false, resumeDraft: canResume ? draft.kind : null };
  }
  const invoices = pairs !== "estimate";
  const estimates = pairs !== "invoice";
  return {
    createInvoice: invoices && COMPANY.featureInvoicesEnabled && hasPermission("invoices", "create"),
    markInvoiced: invoices && hasPermission("jobs", "edit", "full"),
    createEstimate: estimates && COMPANY.featureEstimatesEnabled && hasPermission("estimates", "create"),
    markEstimated: estimates && hasPermission("jobs", "edit", "full"),
    resumeDraft: null,
  };
};

/** One billing button of the completed bar. A `menu` button opens its own menu. */
interface BillingSpec {
  label: string;
  icon?: string;
  variant: "solid" | "subtle";
  onClick?: () => void;
  menu?: MenuTrigger;
}

/**
 * A completed job's bar (Figma 24567-138760, every row of its four frames).
 *
 * Which buttons: when a row would hold more than two billing buttons, a pair
 * folds into one menu button — both "Mark as" items into "Mark as ⌄" (subtle),
 * then both "Create" items into "Create ⌄" (solid). "Mark as …" is subtle next
 * to a Create button and solid without one; Create and Resume draft are solid.
 *
 * Desktop: the labelled "Actions" first, every button hugs, every button keeps
 * its icon.
 *
 * Mobile — the widths are the frames' own (Daniel, 2026-11-25: follow Figma):
 * - "Actions" alone fills the bar; with one button it hugs and the button fills.
 * - With two billing buttons the bar has no room for the labelled "Actions",
 *   so it becomes the icon-only ellipsis — EXCEPT when both are menu buttons
 *   ("Mark as ⌄" + "Create ⌄" are short enough).
 * - Two plain buttons share the rest EQUALLY and drop their icons; a label
 *   that does not fit its half keeps its own width and the other button takes
 *   the rest ("Mark as invoiced" 137 · "Mark as estimated" 154 in the node).
 * - Next to a menu button the LAST button fills and the rest hug.
 */
const CompletedButtons = ({
  billing,
  actions,
  markAsMenu,
  createMenu,
  actionsButton,
  onMenu,
  menuPressed,
  mobile,
}: {
  billing: BillingButtons;
  actions: JobActions;
  markAsMenu: MenuTrigger;
  createMenu: MenuTrigger;
  actionsButton: (extraClass?: string) => ReactNode;
  onMenu: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  menuPressed: boolean;
  mobile: boolean;
}) => {
  const specs: BillingSpec[] = [];
  if (billing.resumeDraft != null) {
    const invoice = billing.resumeDraft === "invoice";
    specs.push({
      label: invoice ? "Resume draft invoice" : "Resume draft estimate",
      icon: invoice ? "circle-dollar" : "clock",
      variant: "solid",
      onClick: actions.onResumeDraft,
    });
  } else {
    const markCount = Number(billing.markInvoiced) + Number(billing.markEstimated);
    const createCount = Number(billing.createInvoice) + Number(billing.createEstimate);
    const markVariant = createCount > 0 ? "subtle" : "solid";
    if (markCount === 2 && createCount > 0) {
      specs.push({ label: "Mark as", variant: "subtle", menu: markAsMenu });
    } else {
      if (billing.markInvoiced) specs.push({ label: "Mark as invoiced", icon: "circle-dollar", variant: markVariant, onClick: actions.onMarkInvoiced });
      if (billing.markEstimated) specs.push({ label: "Mark as estimated", icon: "clock", variant: markVariant, onClick: actions.onMarkEstimated });
    }
    if (createCount === 2 && markCount > 0) {
      specs.push({ label: "Create", variant: "solid", menu: createMenu });
    } else {
      if (billing.createInvoice) specs.push({ label: "Create invoice", icon: "circle-dollar", variant: "solid", onClick: actions.onCreateInvoice });
      if (billing.createEstimate) specs.push({ label: "Create estimate", icon: "clock", variant: "solid", onClick: actions.onCreateEstimate });
    }
  }

  const twoPlain = specs.length === 2 && specs.every((spec) => spec.menu == null);
  const iconOnlyActions = mobile && specs.length === 2 && !specs.every((spec) => spec.menu != null);
  const widthClass = (index: number) => {
    if (!mobile) return undefined;
    if (twoPlain) return styles.share;
    return index === specs.length - 1 ? styles.fill : undefined;
  };

  return (
    <>
      {iconOnlyActions ? (
        <IconButton icon="ellipsis" variant="ghost" size="lg" aria-label="Actions" isPressed={menuPressed} onClick={onMenu} />
      ) : (
        actionsButton(mobile && specs.length === 0 ? styles.fill : undefined)
      )}
      {specs.map((spec, index) => (
        <Button
          key={spec.label}
          size="lg"
          variant={spec.variant}
          leftIcon={spec.menu == null && !(mobile && twoPlain) ? spec.icon : undefined}
          rightIcon={spec.menu != null ? "angle-down" : undefined}
          className={widthClass(index)}
          isPressed={spec.menu?.open}
          noDebounce={spec.menu != null}
          onClick={spec.menu != null ? spec.menu.onActions : spec.onClick}
        >
          {spec.label}
        </Button>
      ))}
    </>
  );
};

// The primary-actions row. Every status opens with the same ghost "Actions"
// button (leading `ellipsis`) that opens the overflow menu, then its own
// buttons:
//   upcoming/pastDue → Start      unscheduled → Schedule
//   active           → Complete   paused / held → Resume
//   completed        → its billing buttons, 15 cases (CompletedButtons;
//                      Figma 24567-138760)
//   finalized        → NO Actions button and no menu: Send summary + Create
//                      recall + Download PDF (DoneButtons; Figma 24568-141430)
//   cancelled        → NO Actions button and no menu: Download PDF IS the
//                      bar's button (Figma 24569-142615)
//   draft            → NO Actions button and no menu: danger "Delete draft"
//                      + solid "Resume draft" (Figma 30866-57849)
const ActionButtons = ({
  status,
  onMenu,
  menuPressed,
  actions,
  markAsMenu,
  createMenu,
  canCreateRecall,
  billing,
  mobile = false,
}: {
  status: JobStatus;
  onMenu: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  menuPressed: boolean;
  actions: JobActions;
  markAsMenu: MenuTrigger;
  createMenu: MenuTrigger;
  /** False hides "Create recall": the job has a recall, or is a Job walk. */
  canCreateRecall: boolean;
  /** A completed job's billing buttons — see `billingButtons`. */
  billing: BillingButtons;
  /**
   * The mobile ActionBar is a full-width row, so its buttons stretch. In the
   * desktop top bar they hug instead (Daniel, 2026-10-04).
   */
  mobile?: boolean;
}) => {
  const grow = mobile ? styles.grow : undefined;
  // The overflow trigger is a LABELLED ghost button on every status, not an
  // icon-only ellipsis (Figma 24971-51627 / 24972-51954, 2026-10-06).
  const actionsButton = (extraClass?: string) => (
    <Button
      size="lg"
      variant="ghost"
      leftIcon="ellipsis"
      className={extraClass}
      isPressed={menuPressed}
      noDebounce
      onClick={onMenu}
    >
      Actions
    </Button>
  );
  if (status === "draft") {
    // A draft is not a job yet: it can only be finished in the "New job" form
    // or thrown away (Figma 30866-57849, 2026-12-03). Same pair on both
    // breakpoints. Delete needs Jobs Delete ≥ Restricted (production deletes
    // only drafts, with that level) and Resume Jobs Create ≥ Restricted.
    return (
      <>
        {hasPermission("jobs", "delete") && (
          <Button size="lg" variant="danger" leftIcon="trash-can" className={grow} onClick={actions.onDeleteJobDraft}>
            Delete draft
          </Button>
        )}
        {hasPermission("jobs", "create") && (
          <Button size="lg" variant="solid" leftIcon="pen" className={grow} onClick={actions.onResumeJobDraft}>
            Resume draft
          </Button>
        )}
      </>
    );
  }
  if (status === "cancelled") {
    // A cancelled job has no lifecycle actions left, so Download PDF comes
    // OUT of the overflow menu and becomes the bar itself (Copy URL is the
    // title's button). Nothing opens a menu here any more.
    return (
      <>
        <Button size="lg" variant="ghost" leftIcon="download" className={grow} onClick={actions.onDownloadPdf}>
          Download PDF
        </Button>
      </>
    );
  }
  if (status === "finalized") {
    return <DoneButtons actions={actions} canCreateRecall={canCreateRecall} mobile={mobile} />;
  }
  if (status === "completed") {
    return (
      <CompletedButtons
        billing={billing}
        actions={actions}
        markAsMenu={markAsMenu}
        createMenu={createMenu}
        actionsButton={actionsButton}
        onMenu={onMenu}
        menuPressed={menuPressed}
        mobile={mobile}
      />
    );
  }
  if (status === "unscheduled") {
    // TWO BUTTONS, no icon-only ellipsis (Figma 24049-13645 desktop /
    // 24054-13448 mobile, 2026-10-04): a ghost "Actions" that opens the menu,
    // and the solid "Schedule". On mobile both fill half the bar.
    //
    // The icon is the node's LEADING `ellipsis`. A trailing `--dropdown` was
    // tried on 2026-10-04 (the ellipsis is a label-substitute next to a label,
    // and "a menu opens here" is the more useful signal) — Daniel kept the
    // ellipsis for now.
    return (
      <>
        {actionsButton(grow)}
        <Button size="lg" variant="solid" leftIcon="calendar-lines-pen" className={grow} onClick={actions.onSchedule}>
          Schedule
        </Button>
      </>
    );
  }
  if (status === "active") {
    // Two Buttons (Figma 24058-15415 desktop / 24058-15423 mobile,
    // 2026-10-04): the Pause button left the bar for the menu, and Complete
    // is named "Complete".
    return (
      <>
        {actionsButton(grow)}
        <Button size="lg" variant="solid" leftIcon="circle-check" leftIconPack="solid" className={grow} onClick={actions.onComplete}>
          Complete
        </Button>
      </>
    );
  }
  if (status === "quickPaused" || status === "onHold") {
    // Paused / held: ghost "Actions" + the solid "Resume" (Figma 24096-19208
    // paused / 24970-48536 held, 2026-10-05). No Complete while stopped.
    return (
      <>
        {actionsButton(grow)}
        <Button size="lg" variant="solid" leftIcon="circle-play" leftIconPack="solid" className={grow} onClick={actions.onResume}>
          Resume
        </Button>
      </>
    );
  }
  // upcoming / pastDue — the same two Buttons as unscheduled (Figma
  // 24042-14995 desktop / 24055-13310 mobile, 2026-10-04): ghost "Actions"
  // opens the menu, solid "Start" opens the Start dialog.
  return (
    <>
      {actionsButton(grow)}
      <Button size="lg" variant="solid" leftIcon="circle-play" leftIconPack="solid" className={grow} onClick={actions.onStart}>
        Start
      </Button>
    </>
  );
};

// A completed job's two button menus (Figma 24590-204304 / 24590-203981).
// They are ONLY behind their own buttons now — the overflow menu no longer
// repeats them (Figma 24567-138776, 2026-10-06).
const createMenuItems = (actions: JobActions) => (
  <MenuItemGroup>
    <MenuItem label="Create invoice" slotLeft={slot("circle-dollar")} onClick={actions.onCreateInvoice} />
    <MenuItem label="Create estimate" slotLeft={slot("clock")} onClick={actions.onCreateEstimate} />
  </MenuItemGroup>
);
const markAsMenuItems = (actions: JobActions) => (
  <MenuItemGroup>
    <MenuItem label="Mark as invoiced" slotLeft={slot("circle-dollar")} onClick={actions.onMarkInvoiced} />
    <MenuItem label="Mark as estimated" slotLeft={slot("clock")} onClick={actions.onMarkEstimated} />
  </MenuItemGroup>
);

// The action-bar overflow menu — items depend on the job's state.
// IMPORTANT: call this as a FUNCTION ({jobActionMenuItems(...)}), not as a
// component — Menu's withGroupDividers can only see the MenuItemGroups when it
// receives the fragment itself; a component element hides them, and the
// between-group dividers silently disappear (Daniel caught this, 2026-07-21).
//
// Every menu is the same shape (Figma 24575-152369, 2026-10-27): the STATUS
// actions first, then a last group that ends with Download PDF. The status
// actions carry solid icons in their status colour, so they are easier to
// pick out of the list (Daniel, 2026-10-05); the other items keep the plain
// regular icon. The labels name the ACTION, without repeating "job" — the
// menu is already the job's.
//
// A FINALIZED or CANCELLED job has no "Actions" button, so it has no menu.
const jobActionMenuItems = ({
  status,
  actions,
  onClose,
  canCreateRecall,
  hasDraftChild,
}: {
  status: JobStatus;
  actions: JobActions;
  /** Closes the menu — Download PDF acts and dismisses. */
  onClose: () => void;
  /** False hides "Create recall": the job has a recall, or is a Job walk. */
  canCreateRecall: boolean;
  /**
   * A completed job has a DRAFT invoice or estimate — "Resume" hides.
   */
  hasDraftChild: boolean;
}) => {
  const pdfGroup = <MenuItemGroup>{pdfMenuItem(onClose, actions)}</MenuItemGroup>;
  const sendSummary = <MenuItem label="Send summary" slotLeft={slot("paper-plane")} onClick={actions.onResendSummary} />;
  const reschedule = <MenuItem label="Reschedule" slotLeft={slot("calendar-lines-pen")} onClick={actions.onReschedule} />;
  const hold = <MenuItem label="Hold" slotLeft={slot("circle-stop", "solid", "var(--crimson-a9)")} onClick={actions.onHold} />;
  // A completed job (Figma 24567-138776 desktop / 24567-138774 mobile — one
  // order on both since 2026-11-25): two status actions, then Create recall,
  // Send summary, Download PDF. The billing actions are NOT here — they are
  // the bar's buttons.
  //
  // Resume hides while a DRAFT invoice or estimate exists (the node's
  // annotation; production gates it the same way): a saved child finalizes
  // the job, so on a completed job only a draft can be that child.
  // Create recall needs the create-jobs permission too.
  if (status === "completed") {
    return (
      <>
        {(subStatusesAsked("completed") || !hasDraftChild) && (
          <MenuItemGroup>
            {/* Only with completed sub-statuses (feature on + at least one row). */}
            {subStatusesAsked("completed") && (
              <MenuItem
                label="Change completed status"
                slotLeft={slot("circle-check", "solid", "var(--orange-a9)")}
                onClick={actions.onChangeCompleted}
              />
            )}
            {!hasDraftChild && (
              <MenuItem label="Resume" slotLeft={slot("circle-play", "solid", "var(--jade-a9)")} onClick={actions.onResume} />
            )}
          </MenuItemGroup>
        )}
        <MenuItemGroup>
          {canCreateRecall && hasPermission("jobs", "create") && (
            <MenuItem label="Create recall" slotLeft={slot("clock-rotate-left")} onClick={actions.onCreateRecall} />
          )}
          {sendSummary}
          {pdfMenuItem(onClose, actions)}
        </MenuItemGroup>
      </>
    );
  }
  if (status === "unscheduled") {
    // No "Schedule" item — Schedule is the bar's button (Figma 24049-13712).
    // Cancel needs Jobs Delete ≥ Restricted (production's job `cancel` action).
    return (
      <>
        {hasPermission("jobs", "delete") && (
          <MenuItemGroup>
            <MenuItem label="Cancel" slotLeft={slot("ban")} danger onClick={actions.onCancel} />
          </MenuItemGroup>
        )}
        {pdfGroup}
      </>
    );
  }
  if (status === "active") {
    // Figma 24057-16092: no Complete item — Complete is the bar's button —
    // and Pause and Hold are separate entries, each opening the Pause form on
    // its own Type.
    return (
      <>
        <MenuItemGroup>
          {/* "Exists only if a company supports active sub-statuses" (the
              node's annotation) — the demo company has them ON. */}
          {subStatusesAsked("active") && (
            <MenuItem
              label="Change active status"
              slotLeft={slot("circle-play", "solid", "var(--jade-a9)")}
              onClick={actions.onChangeActive}
            />
          )}
          <MenuItem label="Pause" slotLeft={slot("circle-pause", "solid", "var(--amber-a9)")} onClick={actions.onPause} />
          {hold}
          {reschedule}
        </MenuItemGroup>
        {pdfGroup}
      </>
    );
  }
  // Paused (Figma 24096-19267) and HELD (24970-48552) — one status action
  // each, named for the status it changes. No Resume item: Resume is the
  // bar's button. A PAUSED job can also go straight on hold. A HELD job's
  // last group starts with "Send summary" — the same Send-summary form a
  // completed job opens.
  if (status === "quickPaused" || status === "onHold") {
    const held = status === "onHold";
    return (
      <>
        <MenuItemGroup>
          <MenuItem
            label={held ? "Change hold status" : "Change pause status"}
            slotLeft={
              held
                ? slot("circle-stop", "solid", "var(--crimson-a9)")
                : slot("circle-pause", "solid", "var(--amber-a9)")
            }
            onClick={actions.onChangePause}
          />
          {!held && hold}
          {reschedule}
        </MenuItemGroup>
        <MenuItemGroup>
          {held && sendSummary}
          {pdfMenuItem(onClose, actions)}
        </MenuItemGroup>
      </>
    );
  }
  // Scheduled / upcoming / pastDue (Figma 24042-15254 desktop / 24042-15137
  // mobile): Unschedule and the danger Cancel, then Download PDF. NO "Start"
  // item — Start is the bar's button.
  return (
    <>
      <MenuItemGroup>
        <MenuItem label="Unschedule" slotLeft={slot("calendar-xmark")} onClick={actions.onUnschedule} />
        {hasPermission("jobs", "delete") && (
          <MenuItem label="Cancel" slotLeft={slot("ban")} danger onClick={actions.onCancel} />
        )}
      </MenuItemGroup>
      {pdfGroup}
    </>
  );
};

// The mobile menu drawer's header: the JOB ID, and nothing else (Figma
// 24049-13724, 2026-10-04). It used to carry an AvatarJob and the status
// caption as well; the drawer only has to say which job it is acting on.
/**
 * The public view's only bar action (Figma 26990-56727): Download PDF, the
 * same ghost button a cancelled job's bar carries. Copy URL is the title's
 * button here too. Download PDF opens the same form as inside the app.
 */
const PublicActionButtons = ({ onDownloadPdf, mobile = false }: { onDownloadPdf: () => void; mobile?: boolean }) => {
  const grow = mobile ? styles.grow : undefined;
  return (
    <>
      <Button size="lg" variant="ghost" leftIcon="download" className={grow} onClick={onDownloadPdf}>
        Download PDF
      </Button>
    </>
  );
};

const JobMenuHeader = () => (
  <DrawerHeader>
    <PopoverHeaderContent>
      <PopoverHeaderText title={useCurrentJobId()} />
    </PopoverHeaderContent>
  </DrawerHeader>
);

/** A marked empty area — where real content lands in later slices. */
const Placeholder = ({ className }: { className?: string }) => (
  <div className={clsx(styles.placeholder, className)}>
    <span>Content</span>
  </div>
);

// ---- SidebarNav config (display only) ------------------------------------


const profileMenu = (
  <>
    <MenuItemGroup>
      <MenuItem label="Settings" slotLeft={slot("gear")} />
    </MenuItemGroup>
    <MenuItemGroup>
      <MenuItem label="Help center" slotLeft={slot("circle-question")} />
      <MenuItem label="Contact support" slotLeft={slot("headset")} />
      <MenuItem label="Request feature" slotLeft={slot("circle-info")} />
      <MenuItem label="What's new" slotLeft={slot("bullhorn")} />
    </MenuItemGroup>
    <MenuItemGroup>
      <MenuItem label="Log out" slotLeft={slot("arrow-right-from-bracket")} danger />
    </MenuItemGroup>
  </>
);

const createMenu = (
  <MenuItemGroup>
    <MenuItem label="Estimate" slotLeft={slot(semanticIcons.estimate)} />
    <MenuItem
      label="Job"
      slotLeft={slot(semanticIcons.job)}
      subMenu={
        <MenuItemGroup>
          <MenuItem label="Job" slotLeft={slot(semanticIcons.job)} />
          {/* "Series", not "Job series" (Daniel, 2026-09-14) — the sub-menu's
              title already says "Create job". */}
          <MenuItem label="Series" slotLeft={slot(semanticIcons.series)} />
        </MenuItemGroup>
      }
      subMenuTitle="Create job"
    />
    <MenuItem
      label="Invoice"
      slotLeft={slot(semanticIcons.invoice)}
      subMenu={
        <MenuItemGroup>
          <MenuItem label="Invoice" slotLeft={slot(semanticIcons.invoice)} />
          <MenuItem label="Credit note" slotLeft={slot(semanticIcons.creditNote)} />
        </MenuItemGroup>
      }
      subMenuTitle="Create invoice"
    />
    <MenuItem label="Purchase order" slotLeft={slot(semanticIcons.purchaseOrder)} />
    <MenuItem label="Bill" slotLeft={slot(semanticIcons.bill)} />
    <MenuItem label="Vendor" slotLeft={slot(semanticIcons.vendor)} />
    <MenuItem label="Client" slotLeft={slot(semanticIcons.clientGeneric)} />
    <MenuItem
      label="Pricebook item"
      slotLeft={slot(semanticIcons.pricebook)}
      subMenu={
        <MenuItemGroup>
          <MenuItem label="Labor rate" slotLeft={slot(semanticIcons.laborRate)} />
          <MenuItem label="Product" slotLeft={slot(semanticIcons.product)} />
          <MenuItem label="Other charge" slotLeft={slot(semanticIcons.other)} />
          <MenuItem label="Discount" slotLeft={slot(semanticIcons.discount)} />
          <MenuItem label="Tax rate" slotLeft={slot(semanticIcons.taxRate)} />
        </MenuItemGroup>
      }
      subMenuTitle="Create pricebook item"
    />
  </MenuItemGroup>
);

const navContent = (
  <>
    <SidebarNavItem icon="house">Home</SidebarNavItem>
    <SidebarNavItem icon={semanticIcons.estimate}>Estimates</SidebarNavItem>
    {/* The current page (a job's details) lives under Jobs — open + active. */}
    <SidebarNavItemGroup icon={semanticIcons.job} label="Jobs" defaultOpen>
      <SidebarNavItem type="stackItem">Job requests</SidebarNavItem>
      <SidebarNavItem type="stackItem" active>
        Jobs
      </SidebarNavItem>
      <SidebarNavItem type="stackItem">Job series</SidebarNavItem>
    </SidebarNavItemGroup>
    <SidebarNavItemGroup icon={semanticIcons.invoice} label="Invoices">
      <SidebarNavItem type="stackItem">Invoices</SidebarNavItem>
      <SidebarNavItem type="stackItem">Credit notes</SidebarNavItem>
    </SidebarNavItemGroup>
    <SidebarNavItem icon={semanticIcons.purchaseOrder}>Purchase orders</SidebarNavItem>
    <SidebarNavItem icon={semanticIcons.bill}>Bills</SidebarNavItem>
    <SidebarNavItem icon={semanticIcons.vendor}>Vendors</SidebarNavItem>
    <SidebarNavItem icon={semanticIcons.clientGeneric}>Clients</SidebarNavItem>
    <SidebarNavItemGroup icon={semanticIcons.pricebook} label="Pricebook">
      <SidebarNavItem type="stackItem">Labor rates</SidebarNavItem>
      <SidebarNavItem type="stackItem">Products</SidebarNavItem>
      <SidebarNavItem type="stackItem">Other charges</SidebarNavItem>
      <SidebarNavItem type="stackItem">Discounts</SidebarNavItem>
      <SidebarNavItem type="stackItem">Tax rates</SidebarNavItem>
    </SidebarNavItemGroup>
    <SidebarNavItemGroup icon={semanticIcons.reports} label="Reports">
      <SidebarNavItem type="stackItem">Clients &amp; locations</SidebarNavItem>
      <SidebarNavItem type="stackItem">Jobs</SidebarNavItem>
      <SidebarNavItem type="stackItem">Inventory</SidebarNavItem>
    </SidebarNavItemGroup>
  </>
);

const bottomItems = (
  <>
    <SidebarNavItem icon="circle-question">Help center</SidebarNavItem>
    <SidebarNavItem icon="bullhorn">What&apos;s new</SidebarNavItem>
  </>
);

// ---- time-tracking helpers -------------------------------------------------

// Date formatters for a logged time session.
const TIME_FMT = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true }); // "11:30 AM"
const MONTH_FMT = new Intl.DateTimeFormat("en-US", { month: "short" }); // "Jan"
const FULL_DATE_FMT = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }); // "January 1, 2026"
const WEEKDAY_DATE_FMT = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }); // "Monday, January 1"
const WEEKDAY_DATE_YEAR_FMT = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }); // "Monday, January 1, 2025"
// Session date caption (node 21803-49414): "Monday, January 1" — the year is
// shown ONLY when it is not the current one (Daniel's rule).
const weekdayDate = (d: Date) => (d.getFullYear() === new Date().getFullYear() ? WEEKDAY_DATE_FMT : WEEKDAY_DATE_YEAR_FMT).format(d);

// Session moments in the ACTIVITY LOG are FULL, with the year: "Monday,
// January 1, 2026 at 11:30 AM" (Figma 24453-26325, 2026-11-29 — they used to
// be the short "Mon, Jan 1").
const sessionMoment = (d: Date) => `${formatFullDate(d)} at ${TIME_FMT.format(d)}`;
// The same moment rebuilt from a stored session's labels ("January 1, 2026" +
// "11:30 AM"), for the side of an edit that is already logged.
const storedMoment = (dateLabel?: string, timeLabel?: string) =>
  dateLabel == null || timeLabel == null ? "" : `${formatFullDate(new Date(dateLabel))} at ${timeLabel}`;
/** A session's range in a log: "<start> → <end>", both full moments. */
const sessionRangeLabel = (start: string, end: string) => `${start} → ${end}`;

/** "Monday, January 1 at 12:00 PM" — how a slot is written in the logs. */

/** A tech status as a log value: its icon in regular weight (Daniel, 2026-08-05). */
const statusValueIcon = (status: string): ValueIcon => ({ icon: categoryIcon(status), pack: "regular" });

// Each job status owns its activity-log glyph — solid, in its own color
// (Figma 24512-62842).
type JobGlyph = { icon: string; color: string; rotate?: number };
// The Start / Resume form's company + viewer rules (Figma 24048-13283): the
// company's ACTIVE sub-statuses when it has them switched on (the demo does
// not), whether it requires one, and the viewer's check in / out choice.
const startFormRules = (viewerIsAssignee: boolean, runningSession: string | null) => ({
  activeSubStatuses: subStatusesAsked("active") ? subStatusesFor("active") : [],
  // Production: asked = required (no optional setting).
  activeStatusRequired: true,
  showCheckIn: viewerIsAssignee,
  runningSession,
});

const JOB_GLYPH = {
  scheduled: { icon: "circle-half-stroke", color: "var(--blue-a9)", rotate: 180 },
  unscheduled: { icon: "circle-dashed", color: "var(--violet-a9)" },
  active: { icon: "circle-play", color: "var(--jade-9)" },
  quickPaused: { icon: "circle-pause", color: "var(--amber-9)" },
  onHold: { icon: "circle-stop", color: "var(--crimson-9)" },
  cancelled: { icon: "circle-xmark", color: "var(--gray-a8)" },
  completed: { icon: "circle-check", color: "var(--orange-9)" },
  finalized: { icon: "circle-check", color: "var(--jade-9)" },
} satisfies Record<string, JobGlyph>;

// The glyph tells quick-pause from on hold.
const pauseGlyph = (type: string) => (type === "quick-pause" ? JOB_GLYPH.quickPaused : JOB_GLYPH.onHold);

// Not every log has a person behind it. FINALIZING is the system's doing — the
// user only creates an object from the job, or marks it as invoiced /
// estimated (Daniel, 2026-08-07; Figma 24567-140255 signs that log "Roopairs").
const SYSTEM_USER: User = { id: -1, firstName: "Roopairs", lastName: "", name: "Roopairs", avatar: "" };

// A MODULE glyph: regular weight, plain gray — `color: ""` is what tells the
// renderer this is not a job status. Used by the "created from" and Forms logs.
const moduleGlyph = (icon: string): JobGlyph => ({ icon, color: "" });

// "09:35" + "AM" → a Date on `date` (12-hour → 24-hour).
const combineDateTime = (date: Date, clock: string, meridiem: Meridiem): Date => {
  const [h, m] = clock.split(":").map(Number);
  const hour = (h % 12) + (meridiem === "PM" ? 12 : 0);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, m);
};
// "09:35" + "AM" → "9:35 AM" (drop the hour's leading zero, matching TIME_FMT).
const clockToLabel = (clock: string, meridiem: Meridiem) => {
  const [h, m] = clock.split(":");
  return `${parseInt(h, 10)}:${m} ${meridiem}`;
};

// A session as stored in shell state (live values are derived at render from `elapsed`).
interface StoredSession {
  id: number;
  /**
   * Whose session it is. Seeded history carries several techs; a session
   * logged live here has none and belongs to the viewer.
   */
  userId?: number;
  startLabel: string;
  month: string;
  day: string;
  dateLabel: string;
  /** Start date as "Monday, January 1" (+ year only when not current). */
  weekdayLabel?: string;
  active: boolean;
  endLabel?: string;
  endDateLabel?: string;
  /** End date as "Monday, January 1" (+ year only when not current). */
  endWeekdayLabel?: string;
  durationSec: number;
  /** Check-out split category ("Travelling" / "Working"). */
  category?: string;
}

// elapsed seconds → "M:SS" / "MM:SS" / "H:MM:SS"
const formatElapsed = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
};

// elapsed seconds → always "HH:MM:SS" (the session drawer's big timer — the
// Figma shows zero-padded hours: "01:15:45").
const formatElapsedFull = (s: number) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};

// The DESKTOP session bar — pinned under the action bar on every status but
// Unscheduled / Cancelled. Three states: a running session (solid-tomato
// status avatar, red elapsed + the status caption, ellipsis menu — Figma
// 24357-35024); idle on an ACTIVE job (amber warning avatar, "00:00"
// placeholder + amber "Not tracking your time" — 24178-58685); idle on any
// other status (NEUTRAL: gray avatar w/ a regular stopwatch, "00:00"
// placeholder + subtle "Check in to track your time" — 24358-37516). Both
// idles end in the ghost "Check in" button.
const SessionBar = ({
  checkedIn,
  jobActive,
  elapsed,
  category,
  onCheckIn,
  onCheckOut,
  onSwitchStatus,
}: {
  checkedIn: boolean;
  /** Job status is "active" — picks the amber vs neutral idle look. */
  jobActive: boolean;
  elapsed: number;
  /** The running session's check-in status (one of the company's tech statuses). */
  category?: string;
  onCheckIn: () => void;
  onCheckOut: () => void;
  onSwitchStatus: (status: string) => void;
}) => {
  // Active bar's ellipsis → the Time Session Context Menu (Figma 24358-37623).
  // Left-aligned like every other menu; against the screen edge the placement
  // helper flips it to the trigger's right edge.
  const menu = useAnchoredMenu(true);
  // The avatar is the DS Avatar (36px square icon tile), not a hand-built box.
  // Running = solid tomato with the status glyph; idle on an ACTIVE job = the
  // DS AvatarWarning (amber-a3 tile, amber-a11 glyph — it was a SOLID amber
  // box before, Daniel 2026-10-04); idle otherwise = a gray tile with the
  // regular stopwatch.
  const avatar = checkedIn ? (
    <Avatar
      size="xl"
      shape="square"
      content="icon"
      icon={categoryIcon(category)}
      iconPack="solid"
      backgroundColor="var(--tomato-9)"
      iconColor="var(--tomato-1)"
    />
  ) : jobActive ? (
    <AvatarWarning size="xl" />
  ) : (
    <Avatar
      size="xl"
      shape="square"
      content="icon"
      icon="stopwatch"
      iconPack="regular"
      backgroundColor="var(--gray-a3)"
      iconColor="var(--gray-a8)"
    />
  );
  return (
    <div className={styles.timerBar}>
      <div className={styles.timerRow}>
        {avatar}
        {/* The copy is ItemText (Figma 24357-35024 / 24358-37516 /
            24596-41059): the clock is the TITLE and the status the CAPTION.
            The clock is NOT tabular — the nodes ask for plain body/500
            compact, and ItemTextLine's own font-feature-settings would win
            over a consumer override anyway. */}
        <ItemText
          variant="titleCaption"
          title={checkedIn ? formatElapsed(elapsed) : "00:00"}
          titleColor={checkedIn ? "error" : "placeholder"}
          // No status (the company has them off) → "Checked in" (Figma 24357-35129).
          caption={checkedIn ? category ?? "Checked in" : jobActive ? "Not tracking your time" : "Check in to track your time"}
          captionColor={!checkedIn && jobActive ? "warning" : undefined}
        />
        {checkedIn && !canSwitchTechStatus() ? (
          // One status or none → nothing to switch, so the bar offers "Check
          // out" itself instead of the menu (Figma 24357-35129 / 29535-60163;
          // the one-status node still draws the ellipsis too — Daniel
          // 2026-11-14: no menu with one status).
          <Button size="lg" variant="ghost" leftIcon="arrow-left-from-arc" onClick={onCheckOut}>
            Check out
          </Button>
        ) : checkedIn ? (
          <IconButton
            icon="ellipsis"
            size="lg"
            variant="ghost"
            aria-label="Time session actions"
            isPressed={menu.open}
            noDebounce
            onClick={menu.onActions}
          />
        ) : (
          <Button size="lg" variant="ghost" leftIcon="arrow-right-to-arc" onClick={onCheckIn}>
            Check in
          </Button>
        )}
      </div>
      {menu.pos != null && (
        <div ref={menu.cardRef} className={styles.contextMenu} style={{ top: menu.pos.top, left: menu.pos.left, right: menu.pos.right }}>
          <Menu open={menu.open} onClose={menu.close} breakpoint="desktop" className={styles.sessionMenuCard}>
            {/* No status to switch with fewer than two statuses. */}
            {canSwitchTechStatus() && (
              <MenuItemGroup>
                <MenuItem
                  label="Your status"
                  slotLeft={slot(categoryIcon(category))}
                  tag={category}
                  // SelectList rows — every status, check on the current one.
                  subMenu={
                    <StatusItems
                      current={category}
                      onPick={(status) => {
                        menu.close();
                        onSwitchStatus(status);
                      }}
                    />
                  }
                />
              </MenuItemGroup>
            )}
            <MenuItemGroup>
              <MenuItem
                label="Check out"
                slotLeft={slot("arrow-left-from-arc")}
                onClick={() => {
                  menu.close();
                  onCheckOut();
                }}
              />
            </MenuItemGroup>
          </Menu>
        </div>
      )}
    </div>
  );
};

// The MOBILE session pill — floats 12px above the action bar, right-aligned,
// on every status but Unscheduled / Cancelled. Running session: tomato pill
// with the solid status icon + live time (tap → the session drawer — Figma
// 24191-72816). Idle on an ACTIVE job: amber warning "Check in" pill
// (24181-59172). Idle otherwise: the NEUTRAL white pill — regular
// arrow-right-to-arc + "Check in" in strong (24358-37529). Idle taps open
// the Check in dialog.
const SessionPill = ({
  checkedIn,
  jobActive,
  elapsed,
  category,
  onClick,
}: {
  checkedIn: boolean;
  /** Job status is "active" — picks the amber vs neutral idle look. */
  jobActive: boolean;
  elapsed: number;
  category?: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    className={clsx(styles.pill, checkedIn ? styles.pillActive : jobActive ? styles.pillIdle : styles.pillNeutral)}
    aria-label={checkedIn ? "Active time session" : "Check in"}
    onClick={onClick}
  >
    <Icon
      icon={checkedIn ? categoryIcon(category) : jobActive ? "warning" : "arrow-right-to-arc"}
      pack={checkedIn || jobActive ? "solid" : "regular"}
    />
    <span className={clsx(styles.pillLabel, checkedIn && styles.pillTime)}>
      {checkedIn ? formatElapsed(elapsed) : "Check in"}
    </span>
  </button>
);

// The mobile "Time tracker" dialog (Figma 24178-58902, 2026-08-07 update) —
// opened by tapping the active pill. The header is the DRAG HANDLE ONLY (no
// title row, no close button): the drawer is dismissed by dragging it down or
// tapping the scrim. Body = the current STATUS caption + big red timer + the
// "Your status" card radios (a draft pick); footer = subtle "Check out" (→ the
// prompt) and solid "Update", which commits a status switch. Dismissing with an
// unsaved pick shows the Dialog's standard "Discard changes?" prompt.
const SessionDrawer = ({
  open,
  elapsed,
  category,
  onClose,
  onCheckOut,
  onSwitchStatus,
}: {
  open: boolean;
  elapsed: number;
  category?: string;
  onClose: () => void;
  onCheckOut: () => void;
  onSwitchStatus: (status: string) => void;
}) => {
  // The pick is a DRAFT — only Update commits (Figma annotation).
  const [draft, setDraft] = useState(category ?? "");
  useEffect(() => {
    if (open) setDraft(category ?? "");
  }, [open, category]);
  const dirty = draft !== (category ?? "");
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Time tracker"
      drawerHeader="dragHandle"
      breakpoint="mobile"
      confirmOnDismiss={dirty}
      footer={
        // Figma 24178-58902 (re-read 2026-11-12): NO Cancel — two equal-width
        // buttons, ghost "Check out" and solid "Update status". With no
        // statuses, or just ONE, only "Check out" is left, full width
        // (29368-20837 / 29535-60187).
        <PopoverFooter stretch>
          <Button size="lg" variant="ghost" leftIcon="arrow-left-from-arc" isFullWidth onClick={onCheckOut}>
            Check out
          </Button>
          {/* Nothing to update with fewer than two statuses. */}
          {canSwitchTechStatus() && (
            <Button
              size="lg"
              variant="solid"
              isFullWidth
              onClick={() => {
                if (draft !== "" && draft !== category) onSwitchStatus(draft);
                onClose();
              }}
            >
              Update status
            </Button>
          )}
        </PopoverFooter>
      }
    >
      <div className={styles.sessionDrawerBody}>
        <div className={styles.sessionDrawerValue}>
          <span className={styles.sessionDrawerCaption}>{category ?? "Checked in"}</span>
          <span className={styles.sessionDrawerClock}>{formatElapsedFull(elapsed)}</span>
        </div>
        {/* The status is picked from card radios (a select past 4 statuses).
            One status or none → nothing to pick (Figma 29535-60187). */}
        {canSwitchTechStatus() && <TechStatusField value={draft} onChange={setDraft} mobile />}
      </div>
    </Dialog>
  );
};

// The "Check in" dialog (Figma desktop 24194-74815, 2026-08-04 update) —
// opened from the idle bar's "Check in" button and the idle pill. The status
// is picked from a VERTICAL stack of card radios now, one per tech status, not
// from a select + popover (error "Choose Status"); confirming starts the
// session ("You're checked in").
const CheckInDialog = ({
  open,
  onClose,
  onCheckIn,
  mobile = false,
}: {
  open: boolean;
  onClose: () => void;
  onCheckIn: (status: string) => void;
  mobile?: boolean;
}) => {
  // A company with ONE status starts on it (read-only in the field).
  const [status, setStatus] = useState(soleTechStatus);
  const [showError, setShowError] = useState(false);
  useEffect(() => {
    if (!open) return;
    setStatus(soleTechStatus());
    setShowError(false);
  }, [open]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Check in"
      breakpoint={mobile ? "mobile" : "desktop"}
      confirmOnDismiss={status !== soleTechStatus()}
      footer={
        <PopoverFooter
          leadingButton={
            <Button size="lg" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
        >
          <Button
            size="lg"
            variant="solid"
            leftIcon="arrow-right-to-arc"
            onClick={() => {
              if (status === "") {
                setShowError(true);
                return;
              }
              onCheckIn(status);
              onClose();
            }}
          >
            Check in
          </Button>
        </PopoverFooter>
      }
    >
      <div className={styles.sessionDrawerBody}>
        {/* "Your status" — the same label the Time-tracker drawer uses
            (Daniel, 2026-08-04: one wording across the two). */}
        <TechStatusField
          value={status}
          onChange={(v) => {
            setStatus(v);
            setShowError(false);
          }}
          isValid={!(showError && status === "")}
          // The derived message would read "Choose Your status" — written
          // out so the sentence stays natural.
          errorMessage="Choose your status"
          mobile={mobile}
        />
      </div>
    </Dialog>
  );
};

// ---- shared shell state ----------------------------------------------------

// "January 1, 2026" — how the equipment modules print an installation date
// (the five demo pieces are written that way).
const EQUIPMENT_DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });

// Owns the job lifecycle + scheduling + the two menus + all the job forms
// (Start / Cancel / Pause / Resume / Change status / Complete) and the time
// sessions (check-in/out + add/edit/delete). Both shells use it; only the
// anchored-menu mode (desktop card vs mobile drawer) and layout differ.
function useJobShell(isDesktop: boolean, record: ListJob, onResumeDraft?: () => void) {
  const actionMenu = useAnchoredMenu(isDesktop); // the actions ellipsis
  // A completed job's two action-bar buttons each open their own menu.
  const markAsMenu = useAnchoredMenu(isDesktop);
  const createMenu = useAnchoredMenu(isDesktop);
  // This prototype has exactly two assignees — Lorne (the viewer) + Thiago.
  const [scheduling, setScheduling] = useState<Scheduling>(() => seedScheduling(record));
  // Assignees are their OWN module since 2026-08-05, so they are their own
  // state too — nothing about them belongs to the scheduling slot any more.
  const [assignees, setAssignees] = useState<number[]>(record.assigneeIds);
  // The Service module's values — edited via ServiceForm; the Details panel's
  // Related module mirrors its "Recall to".
  // TEMPORARY job walk stories: a story may open the job as a "Job walk".
  const jobWalk = useJobWalk();
  const [serviceValues, setServiceValues] = useState<ServiceValues>(() => {
    const values = defaultServiceValues(record);
    return jobWalk?.initialType != null && values.type === "new" ? { ...values, type: jobWalk.initialType } : values;
  });
  // The job's equipment (ids into the location's pool) — lifted here so the
  // Service call form (Summary tab) reads the live Equipment-module list.
  const [equipmentIds, setEquipmentIds] = useState<string[]>(() => seedEquipmentIds(record));
  // "Make equipment required" (the Equipment edit Dialog) — the job's own
  // flag; it shows as the module's "Required" tag.
  const [isEquipmentRequired, setIsEquipmentRequired] = useState<boolean>(() => jobById(record.id)?.isEquipmentRequired ?? false);
  // Whether equipment is involved is DERIVED from the list since 2026-09-28
  // (the updated Equipment module has no "Is equipment involved?" question):
  // no equipment means the module reads "No equipment".
  // The Job-properties module's values (Job ID, Branch, Source, Source ID,
  // Date received, Received by) — edited by JobPropertiesForm.
  const [jobProperties, setJobProperties] = useState<JobProperties>(() => defaultJobProperties(record));
  // Billing intention — lifted out of DetailsPanel so its edits reach the
  // activity log (and "Last modified") like every other module's.
  const [billing, setBilling] = useState<Billing>({ intention: "inheritLocation", billingClientId: null });
  // The pool is state too — the New-equipment form appends to it (like the
  // locations pool), so a created piece exists everywhere the job reads it.
  const [equipmentPool, setEquipmentPool] = useState<Equipment[]>(() => seedEquipmentPool(record));
  // The job's own charges — labour from the time tracked on it, parts from the
  // service it is (db/jobCharges.ts). One hardcoded set used to serve all 78.
  const dbRecord = jobById(record.id);
  const charges = useMemo(() => (dbRecord == null ? [] : chargesOf(dbRecord)), [dbRecord]);
  const chargesSubtotal = useMemo(() => chargesTotal(charges), [charges]);
  const jobEquipment = equipmentPool.filter((e) => equipmentIds.includes(e.id));
  // The job's service location — lifted here because changing it also clears
  // the equipment (equipment belongs to a location); the Details panel clears
  // its own contacts + billing in the same confirm.
  const [location, setLocation] = useState<JobLocation>(() => seedLocation(record));
  // "updated Service location" (Figma 30697-49710): ONE log naming the new
  // client + location and everything the change touched, in this order:
  // Client (shown even when it stays — unchanged value), Location, Billing
  // intention (only when it changed), Job reporter / Site supervisor /
  // Equipment (only when they were set), Forms (only when the removed
  // equipment took required forms along — named here, not in their own log).
  const changeLocation = (next: JobLocation, cleared: { reporter: JobContact | null; supervisor: JobContact | null }) => {
    const contact = (label: string, person: JobContact | null): FieldChange[] =>
      person == null ? [] : [{ label, oldValue: person.name, newValue: "", oldPeople: [{ name: person.name, avatar: person.avatar ?? "" }] }];
    const pieces = equipmentIds.flatMap((id) => {
      const e = equipmentPool.find((row) => row.id === id);
      return e == null ? [] : [e];
    });
    const resetBilling: Billing = { intention: "inheritLocation", billingClientId: null };
    setLocation(next);
    setEquipmentIds([]);
    setBilling(resetBilling);
    const forms = requiredForms.equipment([], pieces.map((e) => ({ id: e.id, logLabel: equipmentSentenceName(e) })), { silent: true });
    const changes: FieldChange[] = [
      next.client === location.client
        ? { label: "Client", oldValue: next.client, newValue: next.client, newPeople: clientValue(next.client), unchanged: true }
        : { label: "Client", oldValue: location.client, newValue: next.client, oldPeople: clientValue(location.client), newPeople: clientValue(next.client) },
      { label: "Location", oldValue: joinWithSeparator(location.name, location.address), newValue: joinWithSeparator(next.name, next.address) },
      ...diffBilling(billing, resetBilling),
      ...contact("Job reporter", cleared.reporter),
      ...contact("Site supervisor", cleared.supervisor),
      ...(pieces.length > 0 ? [{ label: "Equipment", oldValue: formatNameList(pieces.map(equipmentSentenceName)), newValue: "" }] : []),
      ...(forms.length > 0 ? [{ label: "Forms", oldValue: formatNameList(forms), newValue: "", removedOnly: true }] : []),
    ];
    pushEvent({ kind: "location", jobStatus: { ...moduleGlyph("location-dot"), text: " updated ", value: "Service location" }, changes });
  };

  // The location pool is state too — the New-location form appends to it.
  const [locations, setLocations] = useState<JobLocation[]>(LOCATIONS);
  const addLocation = (next: JobLocation) => setLocations((prev) => [...prev, next]);
  const [job, setJob] = useState<JobState>(() => seedJobState(record));
  // A job that already HAS a recall job hides "Create recall" (Figma
  // 27348-25494). Seeded from the db; "Create recall" makes one, so it hides
  // right after.
  const [hasRecall, setHasRecall] = useState(() => recallOf(record.id) != null);
  const openRecallForm = useNewRecall();
  // A DRAFT invoice or estimate made from the job: a completed job then shows
  // only "Resume draft …" (Figma 24567-138760). Seeded from the db; "Create
  // invoice" / "Create estimate" stand for saving one as a draft with a new
  // id, since no form opens yet.
  const [draftChild, setDraftChild] = useState<DraftChild | null>(() => {
    const invoice = INVOICES.find((row) => row.jobId === record.id && row.status === "draft");
    if (invoice != null) return { kind: "invoice", id: invoice.id };
    const estimate = ESTIMATES.find((row) => row.jobId === record.id && row.status === "draft");
    return estimate != null ? { kind: "estimate", id: estimate.id } : null;
  });
  // The next free number of the table — "INV-3165", "EST-2265".
  const nextDraftId = (kind: DraftChild["kind"]) => {
    const ids = (kind === "invoice" ? INVOICES : ESTIMATES).map((row) => Number(row.id.split("-")[1]));
    return `${kind === "invoice" ? "INV" : "EST"}-${Math.max(...ids) + 1}`;
  };
  const createDraft = (kind: DraftChild["kind"]) => setDraftChild({ kind, id: nextDraftId(kind) });
  // The Related module's "Converted into" rows: every invoice or estimate made
  // from the job (an estimate the job was made FROM is its parent, not a
  // child), plus a draft "created" in this session.
  const convertedInto = useMemo<ConvertedObject[]>(() => {
    const rows: ConvertedObject[] = [
      ...INVOICES.filter((row) => row.jobId === record.id).map((row) => ({
        kind: "invoice" as const,
        id: row.id,
        status: row.status === "outstanding" && new Date(row.dueAt) < TODAY ? ("overdue" as const) : row.status,
      })),
      ...ESTIMATES.filter((row) => row.jobId === record.id && row.status !== "jobbed").map((row) => ({
        kind: "estimate" as const,
        id: row.id,
        status: row.status,
      })),
    ];
    if (draftChild != null && !rows.some((row) => row.id === draftChild.id)) rows.push({ ...draftChild, status: "draft" });
    return rows;
  }, [record.id, draftChild]);
  // A PARENT — the estimate the job was made from, or the job it recalls —
  // limits a completed job to the invoice actions. The recall is the Service
  // module's live value, so changing the type there updates the bar.
  const hasParentEstimate = parentEstimateOf(record.id) != null;
  // The Activity tab: how long the job has been in the "Active" status.
  const lifecycle = useJobLifecycle(job, scheduling, seedLifecycle(record));
  const [startOpen, setStartOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  // The schedule actions' dialogs: "Schedule job" (27163-54879) and
  // "Reschedule job" (27091-45839) — one form, two modes — and "Unschedule
  // job" (27154-49578).
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [unscheduleOpen, setUnscheduleOpen] = useState(false);
  // "Delete draft?" (Figma 30866-58021).
  const [deleteDraftOpen, setDeleteDraftOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  // "Reschedule job" (paused/on-hold menu) — the same form again (24226-20672).
  // Lifecycle forms: Pause, Resume, Change active status, Change pause status,
  // and the "Time logged" (Complete) review.
  const [pauseOpen, setPauseOpen] = useState(false);
  // WHICH of the two dialogs is open — "Pause" and "Hold" are separate menu
  // items and separate dialogs (Figma 24058-15840 / 24963-43684).
  const [pauseFormType, setPauseFormType] = useState<"quick-pause" | "on-hold">("quick-pause");
  // The DETAILED "Hold job" flow — what "Hold" opens when the company's Demo
  // setting says so (Daniel, 2026-11-14).
  const [holdDetailedOpen, setHoldDetailedOpen] = useState(false);
  const jobTexts = useJobTexts(record.id);
  const [, setJobFiles] = useJobFiles(record.id);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  // Opens the moment the Complete flow finishes (Figma 24576-152451), and again
  // from "Resend summary" on a completed / finalized job.
  const [sendSummaryOpen, setSendSummaryOpen] = useState(false);
  const [downloadPdfOpen, setDownloadPdfOpen] = useState(false);
  // (`hasParentEstimate`, above, also makes the Download PDF form offer the
  // estimate's PDF.)
  // HOW it was opened: the Complete flow hands over to it (leading button
  // "Skip" — it is a step of that flow), or the user asked for it themselves
  // through "Resend summary" (leading button "Cancel").
  const [sendSummaryAfterCompletion, setSendSummaryAfterCompletion] = useState(false);
  // Completing opens the Timesheet review first; the Send-summary hand-over
  // waits until it closes.
  const [summaryAfterTimesheet, setSummaryAfterTimesheet] = useState(false);
  const closeTimesheet = () => {
    setTimesheetOpen(false);
    if (summaryAfterTimesheet) {
      setSummaryAfterTimesheet(false);
      setSendSummaryAfterCompletion(true);
      setSendSummaryOpen(true);
    }
  };
  // The two "This action can not be undone" confirmations a completed job shows
  // (Figma 24567-139607 / 24567-140732). Both finalize the job.
  const [markInvoicedOpen, setMarkInvoicedOpen] = useState(false);
  const [markEstimatedOpen, setMarkEstimatedOpen] = useState(false);
  // What the Complete flow's Signature step collected — it fills the Summary
  // tab's Signature module.
  // A finished job arrives with its sign-off already on file (2026-09-28) —
  // it is collected at the end of the visit, so a finalized job showing
  // "Not collected" reads as a gap in the record.
  const [signature, setSignature] = useState<SignatureResult | undefined>(() => seedSignature(record));
  const [changeActiveOpen, setChangeActiveOpen] = useState(false);
  const [changeCompletedOpen, setChangeCompletedOpen] = useState(false);
  const [changePauseOpen, setChangePauseOpen] = useState(false);
  // Time-session form (add / edit) + which session it edits (none = add), and
  // the session queued for deletion (drives the confirm Prompt).
  const [sessionFormOpen, setSessionFormOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<Session | undefined>();
  // The day a NEW session should start on — the Timesheet review's per-day plus
  // names one; every other entry point leaves it as today.
  const [sessionStartDate, setSessionStartDate] = useState<Date | undefined>();
  // WHOSE session a new one is. The Timesheet's plus belongs to one tech's
  // group, so an admin adding time for somebody else files it under them
  // rather than under the viewer (Daniel, 2026-10-06). Unset = the viewer's.
  const [sessionUserId, setSessionUserId] = useState<number | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Session | undefined>();
  // Check-in state: a running session ticks `elapsed` once a second.
  const [checkedIn, setCheckedIn] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  // Seeded from the job's generated history (2026-09-26), so a completed job
  // opens with its work already on the timesheet instead of an empty tab. A
  // running session on an active job keeps its live timer.
  const [sessions, setSessions] = useState<StoredSession[]>(() => seedSessions(record) as StoredSession[]);
  // Check-out flow: the confirm prompt, then the Timesheet review form that
  // every check-out ends in (Figma 24598-41150 / 24598-41148).
  const [checkOutPromptOpen, setCheckOutPromptOpen] = useState(false);
  const [timesheetOpen, setTimesheetOpen] = useState(false);

  // The viewing tech (the logged-in user, "Lorne Riddle"). The Complete review
  // is theirs, and a session logged live by check-in belongs to them.
  const viewer = users.find((u) => u.id === VIEWER_ID) ?? users[0];

  // The Activity tab's event list, OLDEST first. It opens with the job's
  // creation (stamped at mount, so the log reads "Just now") and grows as the
  // user edits a module.
  // Seeded from the job's generated history (2026-09-26): a job worked weeks
  // ago opens with that story — created, scheduled, started, completed, each
  // with its own date and the person who did it. Module edits still append
  // live below it. A job with no history falls back to the bare creation log.
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>(() => {
    const seeded = seedActivity(record);
    return seeded.length > 0 ? seeded : [{ id: 1, kind: "created", date: new Date(), user: viewer }];
  });
  // Appends one activity log — the viewer is always the actor, the moment is now.
  // The viewer is the actor unless the event names one — the only log that does
  // is the system's "Roopairs finalized the job".
  const pushEvent = (event: Omit<ActivityEvent, "id" | "date" | "user"> & { user?: User }) =>
    setActivityEvents((prev) => [...prev, { id: (prev[prev.length - 1]?.id ?? 0) + 1, date: new Date(), user: viewer, ...event }]);

  // The job's lifecycle logs (Figma 24512-62842). Every one is "{user} <did
  // something to the job>", optionally closing on its status — so they all go
  // through here. The timeline symbol is the job status's SOLID glyph in its own
  // color, and a typed reason becomes the log's single sub-log.
  const pushJobStatus = (glyph: JobGlyph, parts: Omit<JobStatusLog, "icon" | "color">) =>
    pushEvent({ kind: "jobStatus", jobStatus: { ...glyph, ...parts } });
  // "… the job" on its own, or "… the job with <Active status>: <sub-status>"
  // (Figma 30657-47817). The reason, when typed, is the log's sub-log.
  const pushJobStatusWithSub = (glyph: JobGlyph, verb: string, subStatus: string, reason: string, reasonTitle: string, label = "Active status") =>
    pushJobStatus(
      glyph,
      subStatus === ""
        ? { text: ` ${verb}`, reason, reasonTitle }
        : { text: ` ${verb} with `, label, value: subStatus, reason, reasonTitle },
    );
  // A sub-status changed while the status stays: "changed <Active status>:
  // ~~old~~ → new", the reason as "Status change reason". An empty side reads
  // "No value", like any field. Saving the SAME sub-status with a new reason
  // logs too (Daniel, 2026-12-03 — production logs every save): then the line
  // names the kept value, with no strike-through.
  const pushSubStatusChange = (glyph: JobGlyph, label: string, from: string, to: string, reason: string, reasonTitle = "Status change reason") =>
    pushJobStatus(glyph, {
      text: " changed ",
      label,
      ...(from === to ? {} : { strikeValue: from || "No value" }),
      value: to || "No value",
      reason,
      reasonTitle,
    });
  // Quick-pause and on hold are two statuses with their own words (Figma
  // 30657-47817): "paused the job with Pause status" / "put the job on hold
  // with Hold status".
  const PAUSE_WORDS = {
    "quick-pause": { verb: "paused the job", label: "Pause status", reasonTitle: "Pause reason" },
    "on-hold": { verb: "put the job on hold", label: "Hold status", reasonTitle: "Hold reason" },
  } as const;
  const pauseWords = (type: string) => PAUSE_WORDS[type === "quick-pause" ? "quick-pause" : "on-hold"];

  // "Last modified" (Job properties module) — Daniel, 2026-08-03: it updates
  // EVERY time the user changes anything on the job, not just this module.
  // So it is stamped from an effect over the job's DATA rather than wired into
  // each handler: every mutation replaces one of these objects. `elapsed` and
  // the derived active time are deliberately NOT watched — the running timer
  // ticks once a second and is not a change to the job.
  // A DRAFT shows its own last save (the minimal draft was never edited).
  const [lastModified, setLastModified] = useState<Date>(() =>
    record.status === "draft" ? new Date(record.lastModifiedAt) : new Date(),
  );
  const touchJob = () => setLastModified(new Date());
  // A DRAFT's contacts are its database row's own (production denormalizes
  // them onto the job); other jobs keep the demo pair.
  const draftContacts = useMemo(() => {
    const dbJob = record.status === "draft" ? jobById(record.id) : undefined;
    if (dbJob == null) return undefined;
    const contactOf = (id: string, c: typeof dbJob.reporter): JobContact | null =>
      c?.name == null ? null : { id, name: c.name, phone: c.phone, email: c.email, phoneExtension: c.phoneExtension };
    return { reporter: contactOf("job-reporter", dbJob.reporter), supervisor: contactOf("job-supervisor", dbJob.pointOfContact) };
  }, [record.status, record.id]);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setLastModified(new Date());
  }, [serviceValues, equipmentIds, jobProperties, billing, scheduling, location, job, sessions, checkedIn]);

  // Equipment: one change can both add and remove (the Equipment form applies a
  // whole session of edits at once), so the diff of the id arrays becomes ONE
  // log — "added A, B and removed C" (Figma 24450-60498).
  // `pool` is passed explicitly when the caller just created a piece — the pool
  // state does not hold it yet in this render.
  const changeEquipmentIds = (next: string[], pool: Equipment[] = equipmentPool) => {
    const { added, removed } = diffEquipment(equipmentIds, next, pool);
    setEquipmentIds(next);
    if (added.length === 0 && removed.length === 0) return;
    setActivityEvents((prev) => [
      ...prev,
      { id: prev.length + 1, kind: "equipment", date: new Date(), user: viewer, added, removed },
    ]);
    // Each piece that came or went brings / takes its required forms — one
    // Roopairs log per piece.
    const piece = (id: string) => pool.find((e) => e.id === id);
    requiredForms.equipment(
      next.filter((id) => !equipmentIds.includes(id)).flatMap((id) => {
        const e = piece(id);
        return e == null ? [] : [{ id, label: e.name, logLabel: equipmentSentenceName(e), category: e.category }];
      }),
      equipmentIds.filter((id) => !next.includes(id)).flatMap((id) => {
        const e = piece(id);
        return e == null ? [] : [{ id, logLabel: equipmentSentenceName(e) }];
      }),
    );
  };

  // Saving the Equipment form (Figma 24465-35321) — the picked equipment. The
  // FORM shows the '"Equipment" module updated' toast.
  const saveEquipment = ({ equipmentIds: next, isEquipmentRequired: required }: EquipmentFormValues) => {
    changeEquipmentIds(next);
    setIsEquipmentRequired(required);
    // The switch is its own log, after the list change (Figma 24450-60498).
    if (required !== isEquipmentRequired) {
      setActivityEvents((prev) => [
        ...prev,
        { id: prev.length + 1, kind: "equipment", date: new Date(), user: viewer, equipmentRequired: required },
      ]);
    }
  };

  // The New-equipment form (Figma 21897-7658), opened from the Equipment form's
  // picker. The created piece joins the location's POOL here and is returned so
  // the picker can tick it; it reaches the job when the form is saved. The
  // New-equipment form shows its own "Equipment created" toast.
  const createEquipment = (values: NewEquipment): Equipment => {
    // Created pieces get their own id space — the pool's ids are the
    // database's strings now.
    const id = `eq-created-${equipmentPool.length + 1}`;
    const equipment: Equipment = {
      id,
      name: values.name,
      manufacturer: values.manufacturer,
      model: values.model,
      serial: values.serial,
      category: values.category,
      type: values.type,
      ownership: values.ownership,
      area: values.area,
      // The Complete-job form shows this as plain text ("January 1, 2026").
      installDate: values.installDate != null ? EQUIPMENT_DATE.format(values.installDate) : "",
      notes: values.notes,
      labels: values.labels,
    };
    setEquipmentPool((prev) => [...prev, equipment]);
    return equipment;
  };

  // A line item's "Equipment attribution" list (Charges, Figma 3434-36823).
  // With Open equipment attribution on it lists the location's whole pool and
  // can create a piece (it joins the pool); a piece outside the job JOINS the
  // job when the line is saved — one "equipment added" Activity log, like the
  // Equipment form. Off, it lists the job's equipment only (./Charges/lineEquipment).
  const lineEquipment: LineEquipment = {
    equipment: jobEquipment,
    locationEquipment: equipmentPool,
    locationLabel: location.name,
    onCreate: createEquipment,
    onAttach: (id) => {
      if (!equipmentIds.includes(id)) changeEquipmentIds([...equipmentIds, id]);
    },
    // An edit from a line's equipment card updates the pool's row.
    onEdit: (row) => setEquipmentPool((prev) => prev.map((piece) => (piece.id === row.id ? { ...piece, ...row } : piece))),
  };

  // A job-contact edit (Figma 24487-43383). The contacts live in DetailsPanel,
  // so it reports the edit here — one log per change, naming the ROLE slot.
  // The clearing that follows a location change does NOT come through here:
  // that action has its own log (Daniel, 2026-08-03).
  const logContactChange = (role: string, before: JobContact | null, after: JobContact | null) => {
    setActivityEvents((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        kind: "contact",
        date: new Date(),
        user: viewer,
        role,
        contactBefore: before?.name ?? null,
        contactAfter: after?.name ?? null,
        contactBeforeAvatar: before?.avatar,
        contactAfterAvatar: after?.avatar,
      },
    ]);
  };

  // Saving the Job-properties form. It logs exactly like the Service module
  // (Daniel, 2026-08-03), so the same diff → ActivityUpdateLog rules apply.
  // The FORM shows the '"Job properties" updated' toast.
  const changeJobProperties = (next: JobProperties) => {
    const changes = diffJobProperties(jobProperties, next);
    setJobProperties(next);
    if (changes.length === 0) return;
    setActivityEvents((prev) => [
      ...prev,
      { id: prev.length + 1, kind: "updated", date: new Date(), user: viewer, changes },
    ]);
  };

  // A label edit (Figma 24492-52521). ONE log per save, naming everything it
  // touched — "added label X", "removed labels ~~X, Y~~", or both joined by
  // "and". The FORM shows the '"Labels" module updated' toast.
  const logLabelsChange = (added: string[], removed: string[]) => {
    setActivityEvents((prev) => [
      ...prev,
      { id: prev.length + 1, kind: "labels", date: new Date(), user: viewer, added, removed },
    ]);
  };

  // Saving the Scheduling module's edit form — same log pattern as Service /
  // Job properties (Daniel, 2026-08-04). The FORM shows the '"Scheduling"
  // updated' toast.
  // The lifecycle flows that also move the scheduling (Schedule job,
  // Reschedule, Unschedule) keep the plain setScheduling: they are their OWN
  // actions with their own toasts, not a module edit.

  // Saving the Billing form — same log pattern as Service / Job properties
  // (Daniel, 2026-08-03). The FORM shows the '"Billing intention" module
  // updated' toast.
  const changeBilling = (next: Billing) => {
    const changes = diffBilling(billing, next);
    setBilling(next);
    if (changes.length === 0) return;
    setActivityEvents((prev) => [
      ...prev,
      { id: prev.length + 1, kind: "updated", date: new Date(), user: viewer, changes },
    ]);
  };

  // Saving the Service form is the only caller of onServiceChange, so the diff
  // between the two value sets IS the edit the user just made.
  const changeServiceValues = (next: ServiceValues) => {
    const changes = diffServiceValues(serviceValues, next, jobWalk != null);
    setServiceValues(next);
    if (changes.length === 0) return;
    setActivityEvents((prev) => [
      ...prev,
      { id: prev.length + 1, kind: "updated", date: new Date(), user: viewer, changes },
    ]);
    // A new service brings its required forms; the old one takes its own along
    // (logged after the user's own update, as Roopairs).
    if (next.service !== serviceValues.service) {
      const idOf = (name: string) => SERVICES.find((row) => row.name === name)?.id;
      requiredForms.service(idOf(serviceValues.service), idOf(next.service));
    }
  };

  const avatarStatus = displayStatus(job, scheduling);
  const caption = statusLabel(job, scheduling);
  const locked = job.status === "cancelled"; // cancelled → no time tracking
  // Finalized and Cancelled jobs are read-only: no module on any tab can be
  // edited, added to or removed from (Daniel, 2026-10-22). Narrower than
  // `locked` on purpose — a finalized job still lets a tech check out.
  // A DRAFT is read-only too (Figma 21136-58071, 2026-12-03): every Edit / Add
  // button is hidden — the draft changes only in the "New job" form.
  const isDraft = job.status === "draft";
  // Every Edit / Add also needs "Jobs Edit" (Figma: "Only shown if the user
  // has permissions to edit jobs", 2026-12-25).
  const readOnly = job.status === "finalized" || job.status === "cancelled" || isDraft || !hasPermission("jobs", "edit");
  // A FINALIZED job seen by a "Jobs Edit" = Full user (Daniel, 2026-12-25 —
  // production's rule): a few internal records stay editable, each in its own
  // module — the line items' Subtype / attribution / Description, Notes to
  // dispatcher(s) and the Job ID. Every change goes to the activity log.
  const finalizedEdit = job.status === "finalized" && hasPermission("jobs", "edit", "full");
  // The line items can be edited on EVERY status but Finalized and Cancelled
  // (and a Draft, which is read-only as a whole) — before the job starts too
  // (Daniel, 2026-12-25). An Unscheduled job has no date, so a new labor
  // line's Service date starts empty.
  const chargesReadOnly = readOnly;
  // Files stay editable on a Finalized job whenever the permissions allow
  // (Daniel, 2026-12-25 — production lets a Restricted user manage their own
  // files and a Full user anyone's).
  const filesReadOnly = !(job.status === "finalized" ? hasPermission("jobs", "edit") : !readOnly);
  // A tech can log time only while the job is actively being worked — NOT while
  // upcoming, unscheduled or cancelled (item 11).
  // Time tracking is SEPARATE from the job lifecycle (Daniel 2026-07-28,
  // Figma 24358-37516 / 24358-37529): the check in/out UI and the Timesheet
  // "+" show on every status EXCEPT Unscheduled and Cancelled.
  //
  // A COMPLETED or FINALIZED job is the one-way case (Daniel, 2026-08-07):
  // completing does NOT check the tech out, so the bar/pill stay while their
  // session runs — that is how they reach Check out. Once they do, both
  // disappear for good: nobody checks IN to a job whose work is done.
  const isDone = job.status === "completed" || job.status === "finalized";
  // A CLOSED job's timesheet is frozen: nobody adds, edits or deletes a
  // session on one, not even a full-permission admin (Daniel, 2026-10-06), so
  // those groups show no plus and those rows no context menu.
  //
  // CLOSED means the jobs list's **Closed phase** — FINALIZED or CANCELLED.
  // "Completed" is an OPEN status (it sits under Open in the list, waiting to
  // be invoiced or estimated), and its timesheet is still editable: correcting
  // the hours is exactly what happens between completing a job and billing it
  // (Daniel, 2026-10-06, narrowing my first reading of "closed").
  const timesheetFrozen = job.status === "finalized" || job.status === "cancelled";
  // **The time tracker is for the job's ASSIGNEES** (Daniel, 2026-10-06).
  // Somebody who is not on the job has no time to track on it, so they get
  // neither the desktop bar nor the mobile pill — being an admin does not
  // change that, because this is the viewer's OWN stopwatch.
  const viewerIsAssignee = assignees.includes(viewer.id);
  const canTrackTime =
    viewerIsAssignee && job.status !== "unscheduled" && job.status !== "cancelled" && !isDraft && (!isDone || checkedIn);
  const canAddSessions = canTrackTime;
  // The viewer may manage EVERYBODY's time on this job, not just their own —
  // add, edit and delete sessions in any tech's Timesheet group (Daniel,
  // 2026-10-06). It is an ADMIN right, and correcting a timesheet from the
  // office is not the same action as a tech tracking their own time, so it
  // does NOT follow `canTrackTime`: a job nobody has started yet, or one the
  // viewer is not assigned to, can still be corrected — until it closes.
  const canManageTimesheet = VIEWER_IS_ADMIN && !timesheetFrozen;
  // The job's assignees — the Timesheet tab shows a group per assignee.
  const assigneeUsers = assignees
    .map((id) => users.find((u) => u.id === id))
    .filter((u): u is (typeof users)[number] => u != null);

  // Tick the check-in clock once a second while checked in.
  useEffect(() => {
    if (!checkedIn) return;
    const t = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(t);
  }, [checkedIn]);

  // Sessions with live values: the active one's timer / duration come from `elapsed`.
  const displaySessions: Session[] = sessions.map((s) => {
    const durationSec = s.active ? elapsed : s.durationSec;
    return { ...s, durationSec, timerLabel: s.active ? formatElapsed(elapsed) : formatHrMin(durationSec) };
  });
  // Per-assignee sessions. Seeded history has a tech on every session; a
  // session logged live here has none, so it belongs to the viewer (2026-09-26
  // — this used to hand EVERY session to the viewer, so a job worked by anyone
  // else showed "No time logged").
  const sessionsByUser: Record<number, Session[]> = {};
  for (const session of displaySessions) {
    (sessionsByUser[session.userId ?? viewer.id] ??= []).push(session);
  }
  // What the Assignees module shows per person (Figma 24522-63732): their total
  // tracked time — live, the running session included — and, while they are
  // checked in, the status they are working under.
  //
  // The per-session totals are ROUNDED the way the company rounds (2026-10-06,
  // when `COMPANY.roundsTimeUp` went on): the Timesheet's own group headers
  // already were, and the same person's "Tracked" total must not read 4 hr
  // 24 min beside a timesheet that adds up to 4 hr 30 min. A RUNNING session
  // is never rounded — the Timesheet does not round one either.
  const assigneeStats: Record<number, { trackedSec: number; checkedIn: boolean; status?: string }> = {};
  for (const user of assigneeUsers) {
    const list = sessionsByUser[user.id] ?? [];
    const running = list.find((s) => s.active);
    assigneeStats[user.id] = {
      trackedSec: list.reduce((acc, s) => acc + (s.active ? s.durationSec : roundUpSec(s.durationSec, COMPANY.roundsTimeUp)), 0),
      // Checked in is its own fact: with the tech statuses off a running
      // session carries no status, and the row still has to say so.
      checkedIn: running != null,
      status: running?.category,
    };
  }

  // Ends the running session (check-out / pause): stamp its end time + duration.
  const endActiveSession = () => {
    const now = new Date();
    const dur = elapsed;
    setSessions((prev) =>
      prev.map((s) =>
        s.active
          ? { ...s, active: false, endLabel: TIME_FMT.format(now), endDateLabel: FULL_DATE_FMT.format(now), endWeekdayLabel: weekdayDate(now), durationSec: dur }
          : s,
      ),
    );
  };

  // Starts a fresh time session (no toast — callers decide the feedback).
  // `category` = the check-in status ("Travelling" / "Working") when known.
  const beginSession = (category?: string) => {
    const now = new Date();
    setElapsed(0);
    setCheckedIn(true);
    setSessions((prev) => [
      ...prev,
      {
        id: prev.reduce((max, s) => Math.max(max, s.id), 0) + 1,
        startLabel: TIME_FMT.format(now),
        month: MONTH_FMT.format(now).toUpperCase(),
        day: String(now.getDate()),
        dateLabel: FULL_DATE_FMT.format(now),
        weekdayLabel: weekdayDate(now),
        active: true,
        durationSec: 0,
        category,
      },
    ]);
  };

  // Called by the Start/Cancel dialogs on submit. The "…on" timestamps are the
  // real moment of the click. Concept 7: the Start form's "Check in" card
  // decides whether a session starts; the chosen status becomes its category.
  // No sub-status on an ACTIVE job (Daniel, 2026-09-28) — the check-in status
  // says what the tech is doing, so the job is simply "Active".
  const startJob = (reason: string, checkIn: boolean, status: string, subStatus = "", checkOut = false) => {
    const ts = formatStatusTimestamp(new Date());
    setJob({
      status: "active",
      // Only a company with active sub-statuses ON ever sends one.
      subStatus: subStatus || undefined,
      statusMessage: reason || undefined,
      // The Status module names it (Figma 24048-13283).
      statusMessageLabel: "Start reason",
      everStarted: true,
      startedAt: ts,
      activeAt: ts,
    });
    pushJobStatusWithSub(JOB_GLYPH.active, "started the job", subStatus, reason, "Start reason");
    applyCheckInOut(checkIn, checkOut, status);
  };
  // The Check In / Out control's outcome, shared by every form that has it.
  const applyCheckInOut = (checkIn: boolean, checkOut: boolean, status: string) => {
    if (checkIn) {
      beginSession(status || undefined);
      pushEvent({ kind: "checkin", status });
    }
    if (checkOut) {
      setCheckedIn(false);
      endActiveSession();
      pushEvent({ kind: "checkout" });
      // Checking out from a status dialog (Hold, Pause, the Change status
      // forms) logs the session and opens the Timesheet review, like every
      // other check-out (Figma 24598-41150; the "Hold" button annotation,
      // 27267-70070, Daniel 2026-11-14). The dialog's own toast stays the
      // only toast.
      setTimesheetOpen(true);
    }
  };
  const cancelJob = (reason: string) => {
    setCheckedIn(false);
    endActiveSession();
    setJob((j) => ({ ...j, status: "cancelled", statusMessage: reason, statusMessageLabel: "Cancellation reason", cancelledAt: formatStatusTimestamp(new Date()) }));
    pushJobStatus(JOB_GLYPH.cancelled, { text: " cancelled the job", reason, reasonTitle: "Cancellation reason" });
  };
  // Pause / hold: quick-pause or on-hold, with a sub-status + reason. The tech
  // is checked out only when the form's "Check out" box is ticked (Figma
  // 24512-62825) — otherwise the job pauses and their session keeps running.
  const pauseJob = (type: string, subStatus: string, reason: string, clock: CheckInOutResult) => {
    setJob((j) => ({
      ...j,
      status: type === "quick-pause" ? "quickPaused" : "onHold",
      subStatus: subStatus || undefined,
      statusMessage: reason || undefined,
      // "Pause reason" / "Hold reason" replaces "Status message" (Figma
      // 24058-15849 annotation).
      statusMessageLabel: reason ? pauseWords(type).reasonTitle : undefined,
      pausedAt: formatStatusTimestamp(new Date()),
    }));
    // Pausing with "Check out" (or "Check in") writes TWO logs, like starting a
    // job — job action first.
    const words = pauseWords(type);
    pushJobStatusWithSub(pauseGlyph(type), words.verb, subStatus, reason, words.reasonTitle, words.label);
    applyCheckInOut(clock.checkIn, clock.checkOut, clock.status);
  };
  // "Hold" from the Detailed flow: the Summary step's drafts are applied
  // (Equipment and Charges were saved as they changed), then the job goes on
  // hold exactly as from the one-dialog flow.
  // Files uploaded inside a flow (Hold job, Complete job) join the job's Files
  // module with the same "added file / files" log as the module itself (Figma
  // 24453-26236) — the log follows the files, not the form they came from.
  const addFlowFiles = (added: ManagedFile[]) => {
    if (added.length === 0) return;
    setJobFiles((files) => [...files, ...added.map((file) => toModuleFile(file, viewer.id))]);
    logFiles({ kind: "added", names: added.map((file) => toModuleFile(file, viewer.id).name) });
  };
  const holdJobDetailed = (result: HoldJobDetailedResult) => {
    saveJobTexts(result);
    addFlowFiles(result.files);
    pauseJob("on-hold", result.subStatus, result.reason, result.clock);
  };
  // Resume back to active with a fresh sub-status (updates "Active on").
  // Like startJob (Figma 24096-19684): the form's "Check in" card decides
  // whether a session starts; the chosen status becomes its category.
  // Resuming returns the job to a plain "Active" — the pause reason goes with
  // the pause it belonged to.
  const doResume = (reason: string, checkIn: boolean, status: string, subStatus = "", checkOut = false) => {
    setJob((j) => ({ ...j, status: "active", subStatus: subStatus || undefined, statusMessage: reason || undefined, statusMessageLabel: undefined, activeAt: formatStatusTimestamp(new Date()) }));
    pushJobStatusWithSub(JOB_GLYPH.active, "resumed the job", subStatus, reason, "Resume reason");
    applyCheckInOut(checkIn, checkOut, status);
  };
  // Complete: the work is done, so the job leaves Active for "Completed" and
  // its sub-status goes with it. The SYSTEM then checks out everyone still
  // checked in — the viewer and any other tech (Daniel, 2026-11-29; it used to
  // leave them checked in). Production does not do this yet.
  const completeJob = (result: SignatureResult) => {
    // The company's DEFAULT completed sub-status is applied, else plain
    // "Completed" (the "Complete" annotation; production does the same).
    const defaultSub = subStatusesAsked("completed") ? subStatusesFor("completed").find((row) => row.isDefault)?.name : undefined;
    setJob((j) => ({
      ...j,
      status: "completed",
      subStatus: defaultSub,
      statusMessage: undefined,
      statusMessageLabel: undefined,
      completedAt: formatStatusTimestamp(new Date()),
    }));
    setSignature(result);
    // The signature is taken in the Complete flow before the job completes, so
    // its log comes first (Figma "Job Actions" 24592-40478): "collected the
    // signature", or "skipped the signature" with the reason as a sub-log.
    // A bypassed signature was never asked for, so it logs nothing.
    if (result.state === "collected") {
      pushJobStatus(moduleGlyph("signature"), { text: " collected the signature" });
    } else if (result.state === "skipped") {
      pushJobStatus(moduleGlyph("signature"), { text: " skipped the signature", reason: result.skipReason, reasonTitle: "Skip reason" });
    }
    pushJobStatusWithSub(JOB_GLYPH.completed, "completed the job", defaultSub ?? "", "", "", "Completed status");
    // The "Complete" annotation (Figma 24395-37211 / 30831-51404): the toast,
    // everyone checked out, then the Timesheet review.
    toast({ type: "success", title: "Job completed" });
    systemCheckOut();
    setTimesheetOpen(true);
  };
  // ROOPAIRS ends running sessions and logs one "checked out" naming everyone
  // (Figma "Auto Checked Out"): when a job is completed (everyone), and when a
  // checked-in tech is unassigned (only them — only assignees can be checked in).
  const systemCheckOut = (onlyUserIds?: number[]) => {
    const owner = (sess: StoredSession) => sess.userId ?? viewer.id;
    const running = sessions.filter((sess) => sess.active && (onlyUserIds == null || onlyUserIds.includes(owner(sess))));
    if (running.length === 0) return;
    const now = new Date();
    setSessions((prev) =>
      prev.map((sess) => {
        if (!running.some((r) => r.id === sess.id)) return sess;
        const start = new Date(`${sess.dateLabel} ${sess.startLabel}`);
        const durationSec = Number.isNaN(start.getTime()) ? sess.durationSec : Math.max(0, Math.round((now.getTime() - start.getTime()) / 1000));
        return { ...sess, active: false, endLabel: TIME_FMT.format(now), endDateLabel: FULL_DATE_FMT.format(now), endWeekdayLabel: weekdayDate(now), durationSec };
      }),
    );
    const ids = [...new Set(running.map(owner))];
    if (ids.includes(viewer.id)) setCheckedIn(false);
    pushEvent({ kind: "checkout", user: SYSTEM_USER, checkedOut: people(ids) });
  };
  // "Mark as invoiced" / "Mark as estimated" write TWO logs (Figma 24592-40478
  // + 24567-140255): the user's own action, then the SYSTEM's — the user never
  // finalizes the job, marking it is what makes the system finalize it.
  const finalizeJob = (how: "invoiced" | "estimated") => {
    setJob((j) => ({ ...j, status: "finalized", finalizedAt: formatStatusTimestamp(new Date()) }));
    pushEvent({
      kind: "createdFrom",
      jobStatus: { ...moduleGlyph(how === "invoiced" ? semanticIcons.invoice : semanticIcons.estimate), text: ` marked the job as ${how}` },
    });
    pushEvent({
      kind: "jobStatus",
      user: SYSTEM_USER,
      jobStatus: { ...JOB_GLYPH.finalized, text: " finalized the job" },
    });
    toast({ type: "success", title: `Marked as ${how}` });
  };
  // "Create invoice" / "Create estimate" / "Create recall" open nothing yet
  // (Daniel, 2026-08-07) — but each still writes its log, naming the object it
  // would have made (Figma 24592-40478).
  // The ids name the object the action made (Figma 24592-40478): the draft
  // invoice / estimate the job now has, and the recall job's next free number.
  const CREATED_FROM = {
    invoice: { icon: semanticIcons.invoice, text: " created related invoice ", value: () => nextDraftId("invoice") },
    estimate: { icon: semanticIcons.estimate, text: " created related estimate ", value: () => nextDraftId("estimate") },
    recall: {
      icon: semanticIcons.jobRecall,
      text: " created recall job ",
      value: () => `JOB-${Math.max(...JOBS.map((row) => Number(row.id.split("-")[1]))) + 1}`,
    },
  };
  const logCreatedFrom = (what: keyof typeof CREATED_FROM) => {
    const it = CREATED_FROM[what];
    pushEvent({
      kind: "createdFrom",
      jobStatus: { ...moduleGlyph(it.icon), text: it.text, value: it.value(), valueLink: true },
    });
  };
  // "sent the summary to <client>" (Figma 24592-40478 "Summary Sent"): one
  // sub-log per channel used, each contact on its own line, then the message.
  const logSummarySent = (sent: { text: JobContact[]; email: JobContact[]; message: string }) =>
    pushEvent({
      kind: "summarySent",
      summary: {
        client: location.client,
        text: sent.text.map((c) => ({ name: c.name, avatar: c.avatar ?? "", detail: c.phone ?? "" })),
        email: sent.email.map((c) => ({ name: c.name, avatar: c.avatar ?? "", detail: c.email ?? "" })),
        message: sent.message,
      },
    });


  // The "Forms" module's logs (Figma 24592-40934). The module owns its forms,
  // so it reports each change and the sentence is assembled here — every one on
  // the same regular `clipboard-list` glyph.
  const logForms = (log: FormsLog) => {
    const forms = moduleGlyph("clipboard-list");
    const noun = (names: string[]) => (names.length === 1 ? "form" : "forms");
    if (log.kind === "added") {
      pushEvent({
        kind: "forms",
        jobStatus: { ...forms, text: ` added ${noun(log.names)} `, value: formatNameList(log.names) },
      });
    } else if (log.kind === "removed") {
      // The removed names are struck through, like every value that is gone.
      pushEvent({
        kind: "forms",
        jobStatus: { ...forms, text: ` removed ${noun(log.names)} `, strikeValue: formatNameList(log.names) },
      });
    } else if (log.kind === "requiredAdded" || log.kind === "requiredRemoved") {
      // Roopairs adds / removes the forms a service or a piece of equipment
      // requires — the system acted, not the user who picked the trigger.
      const added = log.kind === "requiredAdded";
      pushEvent({
        kind: "forms",
        user: SYSTEM_USER,
        jobStatus: {
          ...forms,
          text: ` ${added ? "added" : "removed"} ${noun(log.names)} `,
          ...(added ? { value: formatNameList(log.names) } : { strikeValue: formatNameList(log.names) }),
          tailText: " required for ",
          tailValue: log.requiredFor,
        },
      });
    } else if (log.kind === "duplicated" || log.kind === "updated") {
      pushEvent({ kind: "forms", jobStatus: { ...forms, text: ` ${log.kind} form `, value: log.name } });
    } else if (log.kind === "visibility") {
      pushEvent({
        kind: "forms",
        jobStatus: {
          ...forms,
          text: " updated form ",
          value: log.name,
          // No trailing space: the value's icon brings its own 6px.
          tailText: " visibility to",
          tailValue: log.visibility === "private" ? "Private" : "Public",
          tailIcon: { icon: log.visibility === "private" ? "lock" : "globe", pack: "regular" },
        },
      });
    } else if (log.kind === "renamed") {
      pushEvent({ kind: "forms", jobStatus: { ...forms, text: " renamed form: ", strikeValue: log.from, value: log.to } });
    } else {
      const verb = log.kind === "completed" ? " completed form " : " saved changes to form ";
      pushEvent({ kind: "forms", jobStatus: { ...forms, text: verb, value: log.name } });
    }
  };  // Every Forms module on the page — the Summary tab AND the Complete / Hold
  // flows' Forms steps — writes through this.
  useFormsLogWriter(logForms);
  const requiredForms = useRequiredFormsSync();


  // The "Files" module's logs (Figma 24453-26236): "added file / files",
  // "removed file / files" struck through, and "updated file <name> visibility to
  // [lock] Private | [globe] Public". One `file` symbol for all (2026-11-29);
  // the visibility value carries its own icon.
  const logFiles = (log: FilesLog) => {
    if (log.kind === "added" || log.kind === "removed") {
      const noun = log.names.length === 1 ? "file" : "files";
      const names = formatNameList(log.names);
      pushEvent({
        kind: "files",
        jobStatus:
          log.kind === "added"
            ? { ...moduleGlyph("file"), text: ` added ${noun} `, value: names }
            : { ...moduleGlyph("file"), text: ` removed ${noun} `, strikeValue: names },
      });
    } else {
      pushEvent({
        kind: "files",
        jobStatus: {
          ...moduleGlyph("file"),
          text: " updated file ",
          value: log.name,
          // No trailing space: the value's icon brings its own 6px.
          tailText: " visibility to",
          tailValue: log.visibility === "private" ? "Private" : "Public",
          tailIcon: { icon: log.visibility === "private" ? "lock" : "globe", pack: "regular" },
        },
      });
    }
  };
  // The Charges modules' logs (Figma 30697-33457 / 35987 / 36034 / 36081):
  // "added / removed / updated <noun> <name>", each type on its pricebook
  // glyph. An update lists every field of the line (a record in a list).
  const CHARGE_LOOK = {
    labor: { noun: "labor rate", icon: semanticIcons.laborRate },
    product: { noun: "product", icon: semanticIcons.product },
    other: { noun: "other charge", icon: semanticIcons.other },
    discount: { noun: "discount", icon: semanticIcons.discount },
  } as const;
  const logCharge = (log: ChargeLog) => {
    const look = CHARGE_LOOK[log.kind];
    const name = formatNameList([log.name]);
    pushEvent({
      kind: "charges",
      jobStatus: {
        ...moduleGlyph(look.icon),
        text: ` ${log.action} ${look.noun} `,
        ...(log.action === "removed" ? { strikeValue: name } : { value: name }),
      },
      changes: log.changes,
    });
  };
  // Every Charges segment on the page — the Summary tab and the Hold job flow.
  useChargeLogWriter(logCharge);


  // Work summary / Notes to dispatcher(s): one TextArea property each, so they
  // take the general update-log shape (Figma 24489-50029) — the same accordion
  // Service and Job properties use for a single long-text field.
  const logTextProperty = (label: string, oldValue: string, newValue: string) =>
    pushEvent({ kind: "updated", changes: [{ label, oldValue, newValue, longText: true }] });
  // A flow's Work summary / Notes to dispatcher(s) are the job's own texts —
  // saving them is the same as editing the modules, log included.
  const saveJobTexts = (texts: { summary: string; notes: string }) => {
    if (texts.summary !== jobTexts.summary) logTextProperty("Work summary", jobTexts.summary, texts.summary);
    if (texts.notes !== jobTexts.notes) logTextProperty("Notes to dispatcher(s)", jobTexts.notes, texts.notes);
    jobTexts.setSummary(texts.summary);
    jobTexts.setNotes(texts.notes);
  };

  // Change the active sub-status / status message (stays active).
  // "Change active status" (Figma 24101-15203): the sub-status, its
  // reason as the status message, and the viewer's Check In / Out choice.
  const doChangeActive = ({ subStatus, reason, checkIn, checkOut, status }: ChangeActiveStatusResult) => {
    const was = job.subStatus ?? "";
    setJob((j) => ({ ...j, subStatus: subStatus || undefined, statusMessage: reason || undefined, statusMessageLabel: reason ? "Status change reason" : undefined }));
    // "changed Active status: ~~old~~ → new" (Figma 30697-36220).
    if (subStatus !== was || reason !== "") pushSubStatusChange(JOB_GLYPH.active, "Active status", was, subStatus, reason);
    applyCheckInOut(checkIn, checkOut, status);
  };
  // "Change completed status" (Figma 27214-62345): the sub-status, and its
  // reason as the Status module's "Status change reason". The job stays
  // Completed. Logs "changed Completed status: ~~old~~ → new" with the reason.
  const doChangeCompleted = ({ subStatus, reason }: ChangeCompletedStatusResult) => {
    const was = job.subStatus ?? "";
    setJob((j) => ({
      ...j,
      subStatus: subStatus || undefined,
      statusMessage: reason || undefined,
      statusMessageLabel: reason ? "Status change reason" : undefined,
    }));
    if (subStatus !== was || reason !== "") pushSubStatusChange(JOB_GLYPH.completed, "Completed status", was, subStatus, reason);
  };
  // Change the pause Type / sub-status / reason (stays paused; keeps "Paused on").
  const doChangePause = (type: string, subStatus: string, reason: string, clock: CheckInOutResult) => {
    const wasType = job.status === "quickPaused" ? "quick-pause" : "on-hold";
    const wasSub = job.subStatus ?? "";
    setJob((j) => ({ ...j, status: type === "quick-pause" ? "quickPaused" : "onHold", subStatus: subStatus || undefined, statusMessage: reason || undefined, statusMessageLabel: reason ? "Status change reason" : undefined }));
    const words = pauseWords(type);
    if (type !== wasType) {
      // Switching quick-pause ↔ on hold enters the OTHER status, so it reads
      // like pausing / putting on hold anew.
      pushJobStatusWithSub(pauseGlyph(type), words.verb, subStatus, reason, words.reasonTitle, words.label);
    } else if (subStatus !== wasSub || reason !== "") {
      pushSubStatusChange(pauseGlyph(type), words.label, wasSub, subStatus, reason);
    }
    applyCheckInOut(clock.checkIn, clock.checkOut, clock.status);
  };

  // Check-in — opens the Check in dialog (Figma 24194-74433); confirming
  // with a status starts the session. Only a CHOICE needs the dialog (Figma
  // 24358-37527): with the statuses off, or just ONE status, "Check in"
  // starts tracking at once — under that one status when there is one.
  const [checkInOpen, setCheckInOpen] = useState(false);
  const checkIn = () => {
    actionMenu.close();
    if (techStatuses().length > 1) setCheckInOpen(true);
    else doCheckIn(soleTechStatus());
  };
  const doCheckIn = (status: string) => {
    beginSession(status || undefined);
    // Figma 24358-37597: the success toast is DETAILED now — the status the
    // tech checked in under is its caption. No status → the plain toast.
    if (status === "") toast({ type: "success", title: "You're checked in" });
    else toast({ type: "success", variant: "detailed", title: "You're checked in", caption: status });
    // ONE log for checking in (Daniel, 2026-08-05): the session it opens is not
    // finished yet, so there is no session to log.
    pushEvent({ kind: "checkin", status });
  };
  // The running session's check-in status (drives the bar/pill identity).
  const activeCategory = sessions.find((sess) => sess.active)?.category;
  // Switching status (Figma 24192-73283): logs the running session and starts
  // a fresh one under the new status ("Your status updated" toast).
  const switchStatus = (status: string) => {
    if (status === activeCategory) return;
    endActiveSession();
    beginSession(status);
    // The switch itself is the log (Figma 24453-26403/26436/26425/26447) — the
    // session it closes and the one it opens are not logged separately.
    pushEvent({ kind: "status", status });
    // Detailed toast (Figma 24358-37727). The caption names the NEW status
    // only — Daniel, 2026-08-04, dropping the "old → new" pair.
    toast({ type: "success", variant: "detailed", title: "Your status updated", caption: status });
  };

  // Ends the running session and logs it — no Time review in this concept.
  // The bar/pill fall back to their idle state (amber on an active job,
  // neutral otherwise).
  const doCheckOut = () => {
    setCheckedIn(false);
    endActiveSession();
    toast({ type: "success", title: "Time session saved" });
    pushEvent({ kind: "checkout" });
    // Every check-out ends in the Timesheet review (Figma 24598-41150).
    setTimesheetOpen(true);
  };
  // "Check out" (bar / pill drawer / Timesheet row): an ACTIVE job opens the
  // confirm prompt first (Figma 24184-59897); any other status logs the
  // session directly (drawer annotation on Figma 24178-58902) — the prompt
  // only guards active work.
  const checkOut = () => {
    actionMenu.close();
    if (job.status === "active") setCheckOutPromptOpen(true);
    else doCheckOut();
  };
  const confirmCheckOut = () => {
    setCheckOutPromptOpen(false);
    doCheckOut();
  };

  // Time-session form actions (the Timesheet plus + the ended-row menu).
  // `userId` names the tech the new session belongs to — the Timesheet's plus
  // passes its own group's; the Timesheet review's per-day plus does not, so
  // that one stays the viewer's own.
  const openAddSession = (startDate?: Date, userId?: number) => {
    setEditingSession(undefined);
    setSessionStartDate(startDate);
    setSessionUserId(userId);
    setSessionFormOpen(true);
  };
  const openEditSession = (session: Session) => {
    setEditingSession(session);
    setSessionFormOpen(true);
  };
  // Whose session a log names — only when it is not the viewer's own.
  const sessionOwnerFor = (userId: number | undefined) => {
    const owner = users.find((u) => u.id === (userId ?? viewer.id));
    return owner == null || owner.id === viewer.id ? undefined : { name: owner.name, avatar: owner.avatar };
  };
  const confirmDeleteSession = () => {
    if (deleteTarget != null) {
      setSessions((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      // The whole session is struck through in the log (Figma 24453-26470).
      pushEvent({
        kind: "sessionDeleted",
        forPerson: sessionOwnerFor(sessions.find((row) => row.id === deleteTarget.id)?.userId),
        status: deleteTarget.category,
        sessionRange: sessionRangeLabel(
          storedMoment(deleteTarget.dateLabel, deleteTarget.startLabel),
          storedMoment(deleteTarget.endDateLabel ?? deleteTarget.dateLabel, deleteTarget.endLabel),
        ),
      });
    }
    setDeleteTarget(undefined);
    toast({ type: "success", title: "Time session deleted" });
  };
  // Save the "Time session" form: add a new row, or update the edited one.
  const saveSession = (draft: SessionDraft) => {
    const startDt = combineDateTime(draft.startDate, draft.startClock, draft.startMeridiem);
    const endDt = combineDateTime(draft.endDate, draft.endClock, draft.endMeridiem);
    const fields = {
      // "" = no status: the company has the tech statuses off.
      category: draft.category || undefined,
      startLabel: clockToLabel(draft.startClock, draft.startMeridiem),
      month: MONTH_FMT.format(draft.startDate).toUpperCase(),
      day: String(draft.startDate.getDate()),
      dateLabel: FULL_DATE_FMT.format(draft.startDate),
      weekdayLabel: weekdayDate(draft.startDate),
      active: false,
      endLabel: clockToLabel(draft.endClock, draft.endMeridiem),
      endDateLabel: FULL_DATE_FMT.format(draft.endDate),
      endWeekdayLabel: weekdayDate(draft.endDate),
      durationSec: Math.max(0, Math.round((endDt.getTime() - startDt.getTime()) / 1000)),
    };
    setSessions((prev) =>
      editingSession != null
        ? // An edit never re-files the session: it keeps whosever it already was.
          prev.map((s) => (s.id === editingSession.id ? { ...s, ...fields } : s))
        : [...prev, { id: prev.reduce((mx, s) => Math.max(mx, s.id), 0) + 1, userId: sessionUserId ?? viewer.id, ...fields }],
    );

    // The activity log (Figma 24453-26325). Adding names the whole session;
    // editing is an ACTION log: all 3 fields in FORM order (status, start,
    // end), the unchanged ones marked — always the accordion.
    const startMoment = sessionMoment(startDt);
    const endMoment = sessionMoment(endDt);
    const range = sessionRangeLabel(startMoment, endMoment);
    if (editingSession == null) {
      pushEvent({ kind: "sessionAdded", forPerson: sessionOwnerFor(sessionUserId), status: draft.category, sessionRange: range });
    } else {
      const was = editingSession;
      const changes: FieldChange[] = [
        // The status carries its icon on BOTH sides — inline and in the
        // accordion's sub-log (Figma 24509-62280 / 24511-62572).
        {
          label: "Status",
          oldValue: was.category ?? "",
          newValue: draft.category,
          oldIcon: was.category != null ? statusValueIcon(was.category) : undefined,
          newIcon: statusValueIcon(draft.category),
        },
        { label: "Start time", oldValue: storedMoment(was.dateLabel, was.startLabel), newValue: startMoment },
        { label: "End time", oldValue: storedMoment(was.endDateLabel ?? was.dateLabel, was.endLabel), newValue: endMoment },
      ].map((c) => ({ ...c, unchanged: c.oldValue === c.newValue }));
      if (changes.some((c) => !c.unchanged)) {
        pushEvent({
          kind: "sessionUpdated",
          forPerson: sessionOwnerFor(sessions.find((row) => row.id === was.id)?.userId),
          // Without tech statuses there is no Status field to list.
          changes: techStatusesEnabled() ? changes : changes.filter((c) => c.label !== "Status"),
          status: draft.category,
          sessionRange: range,
        });
      }
    }

    // Figma toast 24105-15803 — same copy as check-out.
    toast({ type: "success", title: "Time session saved" });
  };

  // The Scheduling logs (Figma 24522-89331). Which shape is written depends on
  // HOW the schedule changed (Daniel, 2026-11-27):
  //   Schedule / Reschedule action → "(re)scheduled the job", an accordion
  //     listing EVERY field of the form — Scheduled for, Est. duration,
  //     Assignees; an unchanged field shows its value only (DS "Sub-logs")
  //   Unschedule action → "unscheduled the job": Scheduled for → No value
  //     and the reason; the techs and the duration stay
  //   module edit → the DS update log ("updated Est. duration: …", or both
  //     fields as the accordion), hourglass for the duration alone
  // ONE status log per action (Daniel, 2026-11-27 — it used to be a
  // Scheduling log plus a status log with the same sentence): the status
  // glyph, then every form field as a sub-log, then the reason last.
  const people = (ids: number[]) =>
    ids
      .map((id) => users.find((u) => u.id === id))
      .filter((u): u is (typeof users)[number] => u != null)
      .map((u) => ({ name: u.name, avatar: u.avatar }));
  const logSchedulingAction = (
    how: "scheduled" | "rescheduled" | "unscheduled",
    was: Scheduling,
    next: Scheduling,
    teamWas: number[],
    teamNext: number[],
    reason?: { title: string; text: string },
  ) => {
    pushEvent({
      kind: "jobStatus",
      jobStatus: {
        ...(how === "unscheduled" ? JOB_GLYPH.unscheduled : JOB_GLYPH.scheduled),
        text: ` ${how} the job`,
        reason: reason?.text,
        reasonTitle: reason?.title,
      },
      // Unscheduled lists Scheduled for only; Scheduled / Rescheduled list the
      // whole form.
      changes: schedulingActionFields(was, next, people(teamWas), people(teamNext)).filter(
        (change) => how !== "unscheduled" || change.label === "Scheduled for",
      ),
    });
  };

  // The Assignees module (Figma 24522-89736). One log per save, naming who
  // came on and who went off: "assigned A, B", "unassigned ~~C~~", or both
  // joined by "and". The unassigned names are always struck through.
  const changeAssignees = (next: number[]) => {
    // Each name carries its avatar, like every other person in a log.
    const added = people(next.filter((id) => !assignees.includes(id)));
    const removedIds = assignees.filter((id) => !next.includes(id));
    const removed = people(removedIds);
    setAssignees(next);
    if (added.length === 0 && removed.length === 0) return;
    pushEvent({
      kind: "assignees",
      jobStatus: {
        // One `user` symbol for every Assignees log (Figma 30657-48484, 2026-11-29).
        icon: "user",
        color: "",
        // The avatars bring their own gaps, so the sentence adds no trailing space.
        text: added.length > 0 ? " assigned" : " unassigned",
        people: added.length > 0 ? added : undefined,
        tailText: added.length > 0 && removed.length > 0 ? " and unassigned" : undefined,
        // The people who left are always struck through.
        tailPeople: removed.length > 0 ? removed : undefined,
      },
    });
    // An unassigned tech who is still checked in is checked out by Roopairs.
    if (removedIds.length > 0) systemCheckOut(removedIds);
  };

  // The ONE Scheduling save (Daniel, 2026-08-05): the module's pen and the
  // Schedule / Reschedule / Unschedule actions all land here, and the job's own
  // status follows the slot — a first slot makes it Upcoming, clearing the slot
  // makes it Unscheduled, a moved slot leaves the status alone.
  // `how` says which log to write: an action names itself (its own form logs
  // its whole state), a plain module edit (`undefined`) gets the update log —
  // unless the edit itself booked or cleared the slot, which reads as that action.
  const confirmSchedule = (
    next: Scheduling,
    how?: "scheduled" | "unscheduled",
    teamNext: number[] = assignees,
    reason?: { title: string; text: string },
  ) => {
    const was = scheduling;
    setScheduling(next);
    if (next.date == null && was.date != null) {
      setJob((j) => ({ ...j, status: "unscheduled", unscheduledAt: formatStatusTimestamp(new Date()) }));
    } else if (next.date != null && was.date == null) {
      // Booking it NOW is this job's "Scheduled on".
      setJob({ status: "upcoming", everStarted: false, scheduledAt: formatStatusTimestamp(new Date()) });
    }
    const action = how ?? (next.date == null && was.date != null ? "unscheduled" : next.date != null && was.date == null ? "scheduled" : undefined);
    if (action != null) {
      logSchedulingAction(action, was, next, assignees, teamNext, reason);
      return;
    }
    const changes = diffScheduling(was, next);
    if (changes.length > 0) {
      pushEvent({
        kind: "scheduling",
        changes,
        symbolIcon: changes.length === 1 && changes[0].label === "Est. duration" ? "hourglass" : "calendar-lines-pen",
      });
    }
  };

  // "Schedule job" (Figma 27163-54879): the slot through the one Scheduling
  // save (an Unscheduled job becomes Upcoming and the slot is logged), plus
  // the team and the job's details from the same form.
  // The team rides in the "scheduled" log, so it is set without a log of its own.
  const scheduleJob = (result: RescheduleResult) => {
    confirmSchedule(result.scheduling, "scheduled", result.assignees);
    setAssignees(result.assignees);
  };

  // "Unschedule job" (Figma 27154-49578): clears "Scheduled for" through the
  // one Scheduling save (it moves the job to Unscheduled and logs the slot),
  // then keeps the reason as the status message — the Status module labels it
  // "Unschedule reason".
  // Unscheduling checks out every assignee who is checked in (Figma
  // 27245-62594) — the form's warning banner names them first.
  // Unscheduling clears ONLY "Scheduled for" — the techs and the duration stay
  // (Daniel, 2026-11-29: a job can be unscheduled and assigned at once).
  // Production differs: its Unschedule action also clears the techs.
  const unscheduleJob = (reason: string) => {
    // One status log: Scheduled for, then the reason (Figma 30657-47820).
    confirmSchedule({ ...scheduling, date: null, time: "" }, "unscheduled", assignees, { title: "Unschedule reason", text: reason });
    setJob((j) => ({ ...j, subStatus: undefined, statusMessage: reason, statusMessageLabel: "Unschedule reason" }));
    // The form checks out whoever is checked in (Figma 27245-62594) — the
    // system's doing, so the same "Auto Checked Out" log as Complete.
    systemCheckOut(assignees);
  };
  // Who the "Unschedule job" form lists: assignees with a running session, its
  // live time and check-in status.
  const checkedInAssignees: CheckedInAssignee[] = assigneeUsers.flatMap((u) => {
    const running = (sessionsByUser[u.id] ?? []).find((sess) => sess.active);
    return running == null ? [] : [{ id: u.id, name: u.name, avatar: u.avatar, status: running.category, elapsedSec: running.durationSec }];
  });

  // "Reschedule job" (Figma 27091-45839): the new slot, the job's details and
  // the team, then the job goes back to UPCOMING with the reschedule reason as
  // its status message (the Status module labels it "Reschedule reason"). It
  // keeps `everStarted` — the time already logged stays. The viewer's running
  // session ends only when they picked "Check out".
  const rescheduleJob = (result: RescheduleResult) => {
    const was = scheduling;
    setScheduling(result.scheduling);
    logSchedulingAction("rescheduled", was, result.scheduling, assignees, result.assignees, {
      title: "Reschedule reason",
      text: result.rescheduleReason,
    });
    setAssignees(result.assignees);
    setJob((j) => ({
      ...j,
      status: "upcoming",
      subStatus: undefined,
      statusMessage: result.rescheduleReason,
      statusMessageLabel: "Reschedule reason",
      // Booking the new visit NOW is this job's "Scheduled on".
      scheduledAt: formatStatusTimestamp(new Date()),
    }));
    if (result.checkOut) {
      setCheckedIn(false);
      endActiveSession();
      pushEvent({ kind: "checkout" });
    }
  };

  // A completed job's items live in THREE menus (the overflow + the two button
  // menus), so every one of its actions closes all three.
  const closeActionMenus = () => {
    actionMenu.close();
    markAsMenu.close();
    createMenu.close();
  };

  const actions: JobActions = {
    onDeleteJobDraft: () => setDeleteDraftOpen(true),
    // The app opens its "New job" form with the draft's values; inert in a
    // standalone story.
    onResumeJobDraft: () => onResumeDraft?.(),
    onStart: () => {
      actionMenu.close();
      setStartOpen(true);
    },
    onSchedule: () => {
      actionMenu.close();
      setScheduleOpen(true);
    },
    onPause: () => {
      actionMenu.close();
      setPauseFormType("quick-pause");
      setPauseOpen(true);
    },
    onHold: () => {
      actionMenu.close();
      // Read at use time — the Demo settings page changes it.
      if (COMPANY.holdJobType === "detailed") {
        setHoldDetailedOpen(true);
        return;
      }
      setPauseFormType("on-hold");
      setPauseOpen(true);
    },
    onResume: () => {
      closeActionMenus();
      setResumeOpen(true);
    },
    onChangeActive: () => {
      actionMenu.close();
      setChangeActiveOpen(true);
    },
    onChangePause: () => {
      actionMenu.close();
      setChangePauseOpen(true);
    },
    onChangeCompleted: () => {
      actionMenu.close();
      setChangeCompletedOpen(true);
    },
    // Complete job → the 5-step Complete flow (Equipment · Forms · Summary ·
    // Charges · Signature).
    onComplete: () => {
      actionMenu.close();
      setCompleteOpen(true);
    },
    onCheckIn: checkIn,
    onCheckOut: checkOut,
    // Reschedule has its OWN form now (Figma 27091-45839, 2026-10-22): a new
    // slot, the job's details and a required reason. Unschedule is a Prompt.
    onReschedule: () => {
      actionMenu.close();
      setRescheduleOpen(true);
    },
    // Unschedule opens its own dialog (Figma 27154-49578): a required reason.
    onUnschedule: () => {
      actionMenu.close();
      setUnscheduleOpen(true);
    },
    onCancel: () => {
      actionMenu.close();
      setCancelOpen(true);
    },
    onMarkInvoiced: () => {
      closeActionMenus();
      setMarkInvoicedOpen(true);
    },
    onMarkEstimated: () => {
      closeActionMenus();
      setMarkEstimatedOpen(true);
    },
    onResendSummary: () => {
      closeActionMenus();
      setSendSummaryAfterCompletion(false);
      setSendSummaryOpen(true);
    },
    onCreateInvoice: () => {
      closeActionMenus();
      logCreatedFrom("invoice");
      createDraft("invoice");
    },
    onCreateEstimate: () => {
      closeActionMenus();
      logCreatedFrom("estimate");
      createDraft("estimate");
    },
    onResumeDraft: () => {
      closeActionMenus();
    },
    onCreateRecall: () => {
      closeActionMenus();
      // In the app: the "New job" form, as a recall of this job. Outside it
      // (module stories): the old simulation — logged and marked at once.
      if (openRecallForm != null) {
        openRecallForm(record.id);
        return;
      }
      logCreatedFrom("recall");
      setHasRecall(true);
    },
    onDownloadPdf: () => {
      closeActionMenus();
      setDownloadPdfOpen(true);
    },
  };

  return {
    jobId: record.id,
    isDraft,
    deleteDraftOpen,
    setDeleteDraftOpen,
    hasRecall,
    draftChild,
    // Read at every render: the Demo settings and the Service module's type
    // can change it.
    billingButtons: billingButtons(
      jobWalk != null
        ? serviceValues.type === "jobWalk"
          ? "estimate"
          : "invoice"
        : hasParentEstimate || serviceValues.type === "recall"
          ? "invoice"
          : "both",
      draftChild,
    ),
    // A job has one recall at most, and a Job walk cannot be recalled
    // (job walk stories, Figma 30898-53476 / 30898-55283).
    canCreateRecall: !hasRecall && !(jobWalk != null && serviceValues.type === "jobWalk"),
    convertedInto,
    charges,
    chargesSubtotal,
    actionMenu,
    markAsMenu,
    createMenu,
    scheduling,
    setScheduling,
    serviceValues,
    setServiceValues,
    equipmentIds,
    isEquipmentRequired,
    // Would a location change take required forms along? (the prompt lists "Forms")
    hasLocationForms: requiredForms.leavingWith(equipmentIds).length > 0,
    setEquipmentIds,
    changeEquipmentIds,
    saveEquipment,
    equipmentPool,
    createEquipment,
    jobEquipment,
    lineEquipment,
    jobProperties,
    changeJobProperties,
    billing,
    changeBilling,
    lastModified,
    draftContacts,
    touchJob,
    logContactChange,
    logLabelsChange,
    location,
    changeLocation,
    locations,
    addLocation,
    job,
    viewer,
    lifecycle,
    activityEvents,
    changeServiceValues,
    startOpen,
    setStartOpen,
    cancelOpen,
    setCancelOpen,
    unscheduleOpen,
    setUnscheduleOpen,
    rescheduleOpen,
    setRescheduleOpen,
    rescheduleJob,
    unscheduleJob,
    checkedInAssignees,
    // The Check In / Out control (Figma 27163-52433) is for an ASSIGNEE, in
    // both states — Start / Resume and Change active status.
    viewerIsAssignee: assignees.includes(viewer.id),
    assigneeIds: assignees,
    // Reschedule's clock choice: only for an ASSIGNEE whose clock runs
    // (Figma 27163-54380) — its status and tracked time.
    // No status (the company has them off) → the tracked time alone.
    runningSession:
      checkedIn && assignees.includes(viewer.id)
        ? activeCategory != null
          ? `${activeCategory}: ${formatElapsedFull(elapsed)}`
          : formatElapsedFull(elapsed)
        : null,
    scheduleOpen,
    setScheduleOpen,
    scheduleJob,
    confirmSchedule,
    pauseOpen,
    setPauseOpen,
    pauseFormType,
    holdDetailedOpen,
    setHoldDetailedOpen,
    holdJobDetailed,
    resumeOpen,
    setResumeOpen,
    completeOpen,
    setCompleteOpen,
    sendSummaryOpen,
    setSendSummaryOpen,
    downloadPdfOpen,
    setDownloadPdfOpen,
    hasParentEstimate,
    sendSummaryAfterCompletion,
    setSendSummaryAfterCompletion,
    setSummaryAfterTimesheet,
    closeTimesheet,
    addFlowFiles,
    markInvoicedOpen,
    setMarkInvoicedOpen,
    markEstimatedOpen,
    setMarkEstimatedOpen,
    completeJob,
    finalizeJob,
    signature,
    logForms,
    logFiles,
    logSummarySent,
    logTextProperty,
    saveJobTexts,
    changeActiveOpen,
    setChangeActiveOpen,
    changeCompletedOpen,
    setChangeCompletedOpen,
    doChangeCompleted,
    changePauseOpen,
    setChangePauseOpen,
    sessionFormOpen,
    setSessionFormOpen,
    editingSession,
    deleteTarget,
    setDeleteTarget,
    checkedIn,
    elapsed,
    activeCategory,
    switchStatus,
    checkOutPromptOpen,
    setCheckOutPromptOpen,
    confirmCheckOut,
    timesheetOpen,
    setTimesheetOpen,
    sessionStartDate,
    checkInOpen,
    setCheckInOpen,
    doCheckIn,
    displaySessions,
    sessionsByUser,
    assignees,
    assigneeStats,
    changeAssignees,
    avatarStatus,
    caption,
    locked,
    readOnly,
    finalizedEdit,
    chargesReadOnly,
    filesReadOnly,
    // Figma "Add Public / Private Form": not shown on Completed either.
    formsAddLocked: job.status === "completed",
    assigneeUsers,
    canTrackTime,
    canAddSessions,
    canManageTimesheet,
    timesheetFrozen,
    startJob,
    cancelJob,
    pauseJob,
    doResume,
    doChangeActive,
    doChangePause,
    saveSession,
    confirmDeleteSession,
    openEditSession,
    openAddSession,
    actions,
  };
}

type ShellState = ReturnType<typeof useJobShell>;

// All the lifecycle + time-session forms, shared by both shells (they differ
// only by the mobile flag / Prompt breakpoint). Rendered once per shell.
const JobForms = ({
  s,
  mobile = false,
  laborRates,
  onAddLaborRate,
  onDraftDeleted,
}: {
  s: ShellState;
  mobile?: boolean;
  laborRates?: LaborItem[];
  onAddLaborRate?: () => void;
  onDraftDeleted?: () => void;
}) => (
  <>
    {/* "Delete draft?" (Figma 30866-58021 / 30866-58023). The danger button
        deletes the draft and shows "Job draft deleted" (Figma 30872-60207);
        the app then removes the job and returns to the list. The designed
        error toast ("Couldn't delete the job draft") has no trigger in the
        demo — nothing here can fail. */}
    <Prompt
      open={s.deleteDraftOpen}
      title="Delete draft?"
      body="The draft job will be permanently deleted. This action cannot be undone."
      actionLabel="Delete draft"
      actionVariant="danger"
      actionIcon="trash-can"
      onAction={() => {
        s.setDeleteDraftOpen(false);
        toast({ type: "success", title: "Job draft deleted" });
        onDraftDeleted?.();
      }}
      onCancel={() => s.setDeleteDraftOpen(false)}
      breakpoint={mobile ? "mobile" : "desktop"}
    />
    <PauseJobForm open={s.pauseOpen} onClose={() => s.setPauseOpen(false)} onPause={s.pauseJob} type={s.pauseFormType} showCheckIn={s.viewerIsAssignee} runningSession={s.runningSession} mobile={mobile} />
    {/* "Hold job" — the Detailed flow (Figma 27210-61490), opened instead of
        the one dialog when the company's setting is "Detailed". */}
    <HoldJobDetailedForm
      open={s.holdDetailedOpen}
      onClose={() => s.setHoldDetailedOpen(false)}
      onHold={s.holdJobDetailed}
      job={jobById(s.jobId)!}
      equipmentIds={s.equipmentIds}
      onEquipmentIdsChange={s.changeEquipmentIds}
      equipmentPool={s.equipmentPool}
      isEquipmentRequired={s.isEquipmentRequired}
      onCreateEquipment={s.createEquipment}
      locationLabel={s.location.name}
      laborRates={laborRates}
      onAddLaborRate={onAddLaborRate}
      showCheckIn={s.viewerIsAssignee}
      runningSession={s.runningSession}
      mobile={mobile}
    />
    {/* Complete job — the 5-step flow (Equipment shares the live equipment list;
        the rest is a snapshot). Figma section 24106-16424. */}
    <CompleteJobForm
      job={jobById(s.jobId)!}
      laborRates={laborRates}
      onAddLaborRate={onAddLaborRate}
      open={s.completeOpen}
      onClose={() => s.setCompleteOpen(false)}
      // Completing moves the job to "Completed" (stamping "Completed on"),
      // files the signature into the Summary tab's Signature module, shows the
      // "Job completed" toast and opens the Timesheet review; closing that
      // hands over to the Send-summary form (Daniel, 2026-08-07).
      onTextsSave={s.saveJobTexts}
      onFilesSave={s.addFlowFiles}
      onCompleted={(signature) => {
        s.setCompleteOpen(false);
        s.completeJob(signature);
        s.setSummaryAfterTimesheet(true);
      }}
      equipmentIds={s.equipmentIds}
      onEquipmentIdsChange={s.changeEquipmentIds}
      equipmentPool={s.equipmentPool}
      // The Signature step recaps the job: Type / Recall to / Service belong to
      // the Service module, Source ID to Job properties (and only shows when
      // the source provides one).
      jobFacts={{
        jobId: s.jobProperties.jobId,
        source: jobSourceNameById(s.jobProperties.sourceId),
        sourceId: sourceRequiresId(s.jobProperties.sourceId) ? s.jobProperties.sourceRef : undefined,
        isRecall: s.serviceValues.type === "recall",
        recallTo: s.serviceValues.recallTo,
        service: s.serviceValues.service,
      }}
      mobile={mobile}
    />
    {/* Send job summary — opens right after the job is completed
        (Figma 24576-152451), and again from "Resend summary". The hand-over
        from the Complete flow is a step of it, so its leading button says
        "Skip"; opened by hand it says "Cancel". */}
    <SendSummaryForm
      open={s.sendSummaryOpen}
      onClose={() => s.setSendSummaryOpen(false)}
      afterCompletion={s.sendSummaryAfterCompletion}
      mobile={mobile}
      onSent={s.logSummarySent}
    />
    {/* "Download PDF" (Figma 24592-39416) — every Download PDF action opens it. */}
    <DownloadPdfForm
      open={s.downloadPdfOpen}
      onClose={() => s.setDownloadPdfOpen(false)}
      hasParentEstimate={s.hasParentEstimate}
      mobile={mobile}
    />
    {/* "Schedule job" (Figma 27163-54879) and "Reschedule job" (27091-45839):
        one form in two modes. */}
    <RescheduleJobForm
      mode="schedule"
      open={s.scheduleOpen}
      onClose={() => s.setScheduleOpen(false)}
      scheduling={s.scheduling}
      assignees={s.assigneeIds}
      onReschedule={s.scheduleJob}
      mobile={mobile}
    />
    <RescheduleJobForm
      open={s.rescheduleOpen}
      onClose={() => s.setRescheduleOpen(false)}
      scheduling={s.scheduling}
      assignees={s.assigneeIds}
      runningSession={s.runningSession}
      onReschedule={s.rescheduleJob}
      mobile={mobile}
    />
    {/* Resume job (Figma 24096-19684): the Start-job form shape — sub-status,
        optional Resume reason, and the Check in card. Resuming a PAUSED job has
        no banner; resuming a COMPLETED one warns that the signature is void
        (Figma 24567-140277). */}
    <StartJobForm
      open={s.resumeOpen}
      onClose={() => s.setResumeOpen(false)}
      onStart={s.doResume}
      {...startFormRules(s.viewerIsAssignee, s.runningSession)}
      title="Resume job"
      // "Resume", not "Resume job" (Daniel, 2026-10-05) — the dialog's title
      // already names the job, the same trim Start / Cancel / Schedule took.
      submitLabel="Resume"
      reasonLabel="Resume reason"
      action="resume"
      // No job ID in the toast (Figma 24096-19695, 2026-10-22).
      toastTitle="Job resumed"
      banner={
        s.job.status === "completed"
          ? "Resuming this job will return it to Active status. A new signature will need to be collected to complete this job."
          : undefined
      }
      mobile={mobile}
    />
    {/* The two "Mark as" confirmations — both finalize the job
        (Figma 24567-139607 / 24567-140732). The primary carries the SAME
        leading icon as its menu item, so the action is recognisable from the
        row you picked to the button you press (2026-10-06). */}
    {/* "Unschedule job" (Figma 27154-49578) — the menu item's dialog: a
        required reason, then the slot is cleared (the duration stays) and the
        job is Unscheduled with that reason as its status message. */}
    <UnscheduleJobForm
      open={s.unscheduleOpen}
      onClose={() => s.setUnscheduleOpen(false)}
      onUnschedule={s.unscheduleJob}
      checkedIn={s.checkedInAssignees}
      mobile={mobile}
    />
    <Prompt
      open={s.markInvoicedOpen}
      title="Mark the job as invoiced?"
      body="This action can not be undone"
      actionLabel="Mark as invoiced"
      actionIcon="circle-dollar"
      onAction={() => {
        s.setMarkInvoicedOpen(false);
        s.finalizeJob("invoiced");
      }}
      onCancel={() => s.setMarkInvoicedOpen(false)}
      breakpoint={mobile ? "mobile" : "desktop"}
    />
    <Prompt
      open={s.markEstimatedOpen}
      title="Mark the job as estimated?"
      body="This action can not be undone"
      actionLabel="Mark as estimated"
      actionIcon="clock"
      onAction={() => {
        s.setMarkEstimatedOpen(false);
        s.finalizeJob("estimated");
      }}
      onCancel={() => s.setMarkEstimatedOpen(false)}
      breakpoint={mobile ? "mobile" : "desktop"}
    />
    <ChangeActiveStatusForm
      open={s.changeActiveOpen}
      onClose={() => s.setChangeActiveOpen(false)}
      initialSubStatus={s.job.subStatus ?? ""}
      onSubmit={s.doChangeActive}
      activeSubStatuses={subStatusesFor("active")}
      activeStatusRequired
      showCheckIn={s.viewerIsAssignee}
      runningSession={s.runningSession}
      mobile={mobile}
    />
    <ChangeCompletedStatusForm
      open={s.changeCompletedOpen}
      onClose={() => s.setChangeCompletedOpen(false)}
      initialSubStatus={s.job.subStatus ?? ""}
      onSubmit={s.doChangeCompleted}
      completedSubStatuses={subStatusesFor("completed")}
      mobile={mobile}
    />
    <ChangePauseStatusForm
      open={s.changePauseOpen}
      onClose={() => s.setChangePauseOpen(false)}
      initialType={s.job.status === "onHold" ? "on-hold" : "quick-pause"}
      initialSubStatus={s.job.subStatus ?? ""}
      onSubmit={s.doChangePause}
      showCheckIn={s.viewerIsAssignee}
      runningSession={s.runningSession}
      mobile={mobile}
    />
    <SessionForm
      open={s.sessionFormOpen}
      onClose={() => s.setSessionFormOpen(false)}
      session={s.editingSession}
      startDate={s.sessionStartDate}
      onSave={s.saveSession}
      mobile={mobile}
    />
    {/* The Timesheet review — opens on EVERY check-out (Figma 24598-41150 /
        24598-41148). It confirms nothing: "It's correct", Cancel and the ✕ all
        just close it; the session was already logged by the check-out. */}
    <TimesheetForm
      open={s.timesheetOpen}
      onClose={s.closeTimesheet}
      sessions={s.displaySessions}
      onAddSession={(dayLabel) => s.openAddSession(dayLabel != null ? new Date(dayLabel) : undefined)}
      onEditSession={s.openEditSession}
      onDeleteSession={s.setDeleteTarget}
      mobile={mobile}
    />
    {/* Check-in dialog (Figma 24194-74433 / 74815): pick a status, check in. */}
    <CheckInDialog open={s.checkInOpen} onClose={() => s.setCheckInOpen(false)} onCheckIn={s.doCheckIn} mobile={mobile} />
    {/* Check-out confirm (Figma 24184-59897) — the danger action logs the
        session ("Time session saved"). Same copy on both breakpoints. */}
    <Prompt
      open={s.checkOutPromptOpen}
      title="Check out?"
      body="The job is still in progress. Are you sure you want to stop tracking your time and check out?"
      actionLabel="Check out"
      actionVariant="danger"
      actionIcon="arrow-left-from-arc"
      onAction={s.confirmCheckOut}
      onCancel={() => s.setCheckOutPromptOpen(false)}
      breakpoint={mobile ? "mobile" : "desktop"}
    />
    <Prompt
      open={s.deleteTarget != null}
      title="Delete time session?"
      body="Time session will be permanently deleted. This action can not be undone."
      actionLabel="Delete"
      actionVariant="danger"
      // `trash-can`, the token every other delete uses — this one said
      // `trash`, a different glyph (Daniel, 2026-10-06).
      actionIcon="trash-can"
      onAction={s.confirmDeleteSession}
      onCancel={() => s.setDeleteTarget(undefined)}
      breakpoint={mobile ? "mobile" : "desktop"}
    />
  </>
);

// ---- layouts --------------------------------------------------------------

interface ShellProps {
  chargesConcept?: ChargesConceptNumber;
  chargesTest?: ChargesTestSetup;
  roundsTimeUp: boolean;
  record: ListJob;
  onBack?: () => void;
  onOpenJob?: (id: string) => void;
  onAddLaborRate?: () => void;
  laborRates?: LaborItem[];
  isPublicView: boolean;
  companyHasLogo: boolean;
  onDraftDeleted?: () => void;
  onResumeDraft?: () => void;
}

const DesktopShell = ({ roundsTimeUp, record, onBack, onOpenJob, onAddLaborRate, laborRates, isPublicView, companyHasLogo, chargesConcept, chargesTest, onDraftDeleted, onResumeDraft }: ShellProps) => {
  const s = useJobShell(true, record, onResumeDraft);
  // Desktop tabs switch the main content column; Details is the persistent
  // sidebar, so the tabs are Service / Timesheet / … (default Service).
  const [tab, setTab] = useState(chargesConcept != null || chargesTest != null ? "summary" : "service");
  return (
    <div className={styles.workArea}>
        {/* The job's actions sit in the TOP BAR on desktop now — there is no
            action bar in the sidebar any more (Daniel, 2026-10-04). */}
        <TopBar
          // Public view: no back button and no live users (the node's annotation).
          onBack={isPublicView ? undefined : onBack}
          liveUsers={isPublicView ? [] : liveUsersFor(record)}
          isDraft={s.isDraft}
          actions={
            isPublicView ? (
              <PublicActionButtons onDownloadPdf={s.actions.onDownloadPdf} />
            ) : (
            <ActionButtons
              status={s.job.status}
              onMenu={s.actionMenu.onActions}
              menuPressed={s.actionMenu.open}
              actions={s.actions}
              markAsMenu={s.markAsMenu}
              createMenu={s.createMenu}
              canCreateRecall={s.canCreateRecall}
              billing={s.billingButtons}
            />
            )
          }
        />
        <div className={styles.contentRow}>
          {/* The section tabs belong to the CONTENT AREA, so the bar stops at
              the sidebar's divider instead of running across it. */}
          <div className={styles.mainColumn}>
          <SectionTabs isPublicView={isPublicView} isDraft={s.isDraft} value={tab} onChange={setTab} />
          <ScrollArea wrapperClassName={styles.mainArea} className={styles.mainAreaScroll}>
            {/* The main column is capped at 560px (Figma: never edge-to-edge) —
                the Service panel gets the same cap as the Placeholder. */}
            {tab === "service" ? (
              <div className={styles.mainContent}>
                <ServicePanel isPublicView={isPublicView} readOnly={s.readOnly} filesReadOnly={s.filesReadOnly} serviceValues={s.serviceValues} onServiceChange={s.changeServiceValues} equipmentIds={s.equipmentIds} isEquipmentRequired={s.isEquipmentRequired} onEquipmentSave={s.saveEquipment} equipmentPool={s.equipmentPool} onCreateEquipment={s.createEquipment} locationName={s.location.name} onOpenJob={onOpenJob} onFilesLog={s.logFiles} hasInventoryProducts={inventoryProductsOf(s.charges).length > 0} typeLockChild={s.convertedInto[0] ?? (s.hasRecall ? { kind: "recall", id: recallOf(s.jobId)?.id } : undefined)} />
              </div>
            ) : tab === "timesheet" ? (
              <div className={styles.mainContent}>
                <TimesheetPanel
                  assignees={s.assigneeUsers}
                  viewerId={s.viewer.id}
                  canEditOthers={s.canManageTimesheet}
                  readOnly={s.timesheetFrozen}
                  sessionsByUser={s.sessionsByUser}
                  onStopSession={s.actions.onCheckOut}
                  onSwitchStatus={s.switchStatus}
                  onEditSession={s.openEditSession}
                  onDeleteSession={s.setDeleteTarget}
                  onAddSession={(userId) => s.openAddSession(undefined, userId)}
                  canAddSessions={s.canAddSessions}
                  started={false}
                  roundsTimeUp={roundsTimeUp}
                />
              </div>
            ) : tab === "summary" ? (
              <div className={styles.mainContent}>
                <SummaryPanel
                  readOnly={s.readOnly}
                  chargesReadOnly={s.chargesReadOnly}
                  finalizedEdit={s.finalizedEdit}
                  formsAddLocked={s.formsAddLocked}
                  isDraft={s.isDraft}
                  isPublicView={isPublicView}
                  charges={s.charges}
                  chargesTotal={s.chargesSubtotal}
                  chargesConcept={chargesConcept}
                  chargesTest={chargesTest}
                  onAddLaborRate={onAddLaborRate}
                 
                  laborRates={laborRates}
                  jobEquipment={s.jobEquipment}
                  lineEquipment={s.lineEquipment}
                  signature={s.signature}
                  onFormsLog={s.logForms}
                  onTextLog={s.logTextProperty}
                />
              </div>
            ) : tab === "activity" ? (
              <div className={styles.mainContent}>
                <ActivityPanel
                  onOpenJob={onOpenJob}
                  billableSec={s.lifecycle.billableSec}
                  lifecycleSec={s.lifecycle.lifecycleSec}
                  breakdown={s.lifecycle.breakdown}
                  events={s.activityEvents}
                  isDraft={s.isDraft}
                />
              </div>
            ) : (
              <Placeholder className={styles.mainContent} />
            )}
          </ScrollArea>
          </div>
          {/* The details sidebar's left edge — MEDIUM, like SidebarNav's right
              edge on the other side of the page (Daniel, 2026-10-04). */}
          <Divider orientation="vertical" contrast="medium" />
          <ScrollArea wrapperClassName={styles.sidebar} className={styles.sidebarScroll}>
            {/* The ACTION BAR is gone from the desktop sidebar (Daniel,
                2026-10-04) — the job's actions are in the top bar. What stays
                pinned here is time tracking, which is separate from the job
                lifecycle: the bar shows on every status except Unscheduled /
                Cancelled, in three states — running session, amber idle
                (active job) or the neutral "Check in to track your time". */}
            {!s.locked && !isPublicView && s.canTrackTime && (
              <div className={styles.sidebarHeader}>
                {/* No Divider after it — the bar draws its own inner bottom
                    stroke (Daniel, 2026-10-04). */}
                <SessionBar
                  checkedIn={s.checkedIn}
                  jobActive={s.job.status === "active"}
                  elapsed={s.elapsed}
                  category={s.activeCategory}
                  onCheckIn={s.actions.onCheckIn}
                  onCheckOut={s.actions.onCheckOut}
                  onSwitchStatus={s.switchStatus}
                />
              </div>
            )}
            <DetailsPanel isPublicView={isPublicView} companyHasLogo={companyHasLogo} scheduling={s.scheduling} onSchedulingChange={s.confirmSchedule} onReschedule={() => s.setRescheduleOpen(true)}
          assignees={s.assignees}
          onAssigneesChange={s.changeAssignees}
          assigneeStats={s.assigneeStats} job={s.job} locked={s.readOnly} finalizedEdit={s.finalizedEdit} recallTo={s.serviceValues.type === "recall" ? s.serviceValues.recallTo : null} location={s.location} onLocationChange={s.changeLocation} hasLocationForms={s.hasLocationForms} locations={s.locations} onAddLocation={s.addLocation} equipmentCount={s.jobEquipment.length} jobProperties={s.jobProperties} onJobPropertiesChange={s.changeJobProperties} billing={s.billing} onBillingChange={s.changeBilling} lastModified={s.lastModified} initialContacts={s.draftContacts} onJobChange={s.touchJob} onContactChange={s.logContactChange} onLabelsChange={s.logLabelsChange} onOpenJob={onOpenJob} convertedInto={s.convertedInto} />
          </ScrollArea>
        </div>
      {/* The actions overflow menu card — it leads with Download PDF on every
          status. A CANCELLED job has no "Actions" button, so this never opens
          there: Download PDF is its bar button instead. */}
      {s.actionMenu.pos != null && (
        <div ref={s.actionMenu.cardRef} className={styles.contextMenu} style={{ left: s.actionMenu.pos.left, top: s.actionMenu.pos.top }}>
          <Menu open={s.actionMenu.open} onClose={s.actionMenu.close} breakpoint="desktop">
            {jobActionMenuItems({ status: s.job.status, actions: s.actions, onClose: s.actionMenu.close, canCreateRecall: s.canCreateRecall, hasDraftChild: s.draftChild != null })}
          </Menu>
        </div>
      )}
      {/* A completed job's two button menus (Figma 24590-203979 / 24590-204302). */}
      {s.markAsMenu.pos != null && (
        <div ref={s.markAsMenu.cardRef} className={styles.contextMenu} style={{ left: s.markAsMenu.pos.left, top: s.markAsMenu.pos.top }}>
          <Menu open={s.markAsMenu.open} onClose={s.markAsMenu.close} breakpoint="desktop">
            {markAsMenuItems(s.actions)}
          </Menu>
        </div>
      )}
      {s.createMenu.pos != null && (
        <div ref={s.createMenu.cardRef} className={styles.contextMenu} style={{ left: s.createMenu.pos.left, top: s.createMenu.pos.top }}>
          <Menu open={s.createMenu.open} onClose={s.createMenu.close} breakpoint="desktop">
            {createMenuItems(s.actions)}
          </Menu>
        </div>
      )}
      <StartJobForm open={s.startOpen} onClose={() => s.setStartOpen(false)} onStart={s.startJob} {...startFormRules(s.viewerIsAssignee, s.runningSession)} />
      <CancelJobForm inventoryProducts={inventoryProductsOf(s.charges)} open={s.cancelOpen} onClose={() => s.setCancelOpen(false)} scheduling={s.scheduling} onCancel={s.cancelJob} />
      <JobForms s={s} laborRates={laborRates} onAddLaborRate={onAddLaborRate} onDraftDeleted={onDraftDeleted} />
      <Toaster breakpoint="desktop" />
    </div>
  );
};


// ---- mobile tab pager -------------------------------------------------------

const MOBILE_TABS = ["details", "service", "timesheet", "summary", "activity"];
const PUBLIC_MOBILE_TABS = ["details", "service", "summary"];
// A draft has no Timesheet (Figma 23821-17148).
const DRAFT_MOBILE_TABS = ["details", "service", "summary", "activity"];
const PAGER_SETTLE_MS = 240;

// A real-time swipe pager (Daniel, 2026-07-22): dragging the content moves the
// CURRENT tab with the finger and reveals the neighbor beside it; releasing
// past ~1/3 width (or flicking) settles onto it, otherwise springs back. Tab
// taps reuse the same settle motion (the `tab` prop change starts a settle
// toward the tapped tab). While idle only the current panel is mounted.
const SwipePager = ({
  tabs = MOBILE_TABS,
  tab,
  onTabChange,
  render,
}: {
  /** The tabs in their swipe order. Default every tab; the public view has three. */
  tabs?: string[];
  tab: string;
  onTabChange: (t: string) => void;
  render: (t: string) => JSX.Element;
}) => {
  // `shown` lags the prop during the settle animation.
  const [shown, setShown] = useState(tab);
  const [drag, setDrag] = useState<number | null>(null); // finger dx in px
  const [settle, setSettle] = useState<{ toTab: string; shift: -1 | 1; started: boolean } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ x: number; y: number; captured: boolean; skip: boolean } | null>(null);
  const settleTimer = useRef<number | undefined>(undefined);

  const index = tabs.indexOf(shown);
  const prevTab = index > 0 ? tabs[index - 1] : null;
  const nextTab = index < tabs.length - 1 ? tabs[index + 1] : null;

  const beginSettle = (toTab: string, shift: -1 | 1, fromDx: number | null) => {
    window.clearTimeout(settleTimer.current);
    setDrag(fromDx); // keep the track at the finger's last offset for this frame
    setSettle({ toTab, shift, started: false });
    // Next frame: enable the transition and move to the target slot.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setDrag(null);
        setSettle((cur) => (cur == null ? null : { ...cur, started: true }));
      }),
    );
    settleTimer.current = window.setTimeout(() => {
      setShown(toTab);
      setSettle(null);
    }, PAGER_SETTLE_MS + 20);
  };

  // An outside tab change (tab-bar tap) settles toward the new tab.
  useEffect(() => {
    if (tab === shown || settle != null) return;
    const shift: -1 | 1 = tabs.indexOf(tab) > index ? 1 : -1;
    beginSettle(tab, shift, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (settle != null) return; // let the current settle finish
    const t = e.touches[0];
    // A gesture starting inside a horizontal scroller (e.g. nothing in the
    // content today, but future-proof) never drags the pager.
    let el = e.target as HTMLElement | null;
    let skip = false;
    while (el != null && el !== rootRef.current) {
      // The pager's own track is horizontally overflowing by design — only
      // OTHER horizontal scrollers opt a gesture out.
      if (el.dataset.pagerTrack == null && el.scrollWidth > el.clientWidth + 1) {
        skip = true;
        break;
      }
      el = el.parentElement;
    }
    gesture.current = { x: t.clientX, y: t.clientY, captured: false, skip };
  };

  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (g == null || g.skip || settle != null || isRowDragActive()) return;
    const t = e.touches[0];
    const dx = t.clientX - g.x;
    const dy = t.clientY - g.y;
    if (!g.captured) {
      // Capture only a decisively horizontal move; a vertical start opts out.
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        g.skip = true;
        return;
      }
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      g.captured = true;
    }
    // No neighbor on that side → rubber-band resistance.
    const damped = (dx < 0 && nextTab == null) || (dx > 0 && prevTab == null) ? dx * 0.25 : dx;
    setDrag(damped);
  };

  const onTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const g = gesture.current;
    gesture.current = null;
    if (g == null || !g.captured || settle != null) {
      setDrag(null);
      return;
    }
    const dx = e.changedTouches[0].clientX - g.x;
    const width = rootRef.current?.clientWidth ?? window.innerWidth;
    const toTab = dx < 0 ? nextTab : prevTab;
    if (toTab != null && Math.abs(dx) > Math.min(width / 3, 120)) {
      const shift: -1 | 1 = dx < 0 ? 1 : -1;
      onTabChange(toTab);
      beginSettle(toTab, shift, drag);
    } else {
      // Spring back to the current tab.
      beginSettle(shown, 0 as never as -1 | 1, drag);
    }
  };

  const active = drag != null || settle != null;
  // Track slots: [left?, CURRENT, right?] — the CURRENT page is ALWAYS mounted
  // with a stable key, so mounting the neighbors mid-gesture never unmounts the
  // element the finger touched (an unmounted touch target kills the rest of
  // the touch stream — the original "drag sticks" bug). During a settle toward
  // a non-adjacent tab (tab-bar tap), the target takes the travel-side slot.
  const leftSlot = settle != null && settle.shift === -1 ? settle.toTab : prevTab;
  const rightSlot = settle != null && settle.shift === 1 ? settle.toTab : nextTab;
  const leftMounted = active && leftSlot != null;
  const rightMounted = active && rightSlot != null;
  const basePercent = leftMounted ? -100 : 0;
  const settleDelta = settle != null && settle.started && settle.toTab !== shown ? (settle.shift === 1 ? -100 : 100) : 0;

  return (
    <div ref={rootRef} className={styles.pager} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
      <div
        data-pager-track
        className={styles.pagerTrack}
        style={{
          transform: `translateX(calc(${basePercent + settleDelta}% + ${drag ?? 0}px))`,
          transition: settle != null && settle.started ? `transform ${PAGER_SETTLE_MS}ms cubic-bezier(0.32, 0.72, 0, 1)` : "none",
        }}
      >
        {leftMounted && (
          <div className={styles.page} key={leftSlot}>
            {render(leftSlot!)}
          </div>
        )}
        <div className={styles.page} key={shown}>
          {render(shown)}
        </div>
        {rightMounted && (
          <div className={styles.page} key={rightSlot}>
            {render(rightSlot!)}
          </div>
        )}
      </div>
    </div>
  );
};

const MobileShell = ({ roundsTimeUp, record, onBack, onOpenJob, onAddLaborRate, laborRates, isPublicView, companyHasLogo, chargesConcept, chargesTest, onDraftDeleted, onResumeDraft }: ShellProps) => {
  const s = useJobShell(false, record, onResumeDraft);
  // The Details tab (the desktop right sidebar) is the only tab with real
  // content so far; the others keep the placeholder.
  const [tab, setTab] = useState(chargesConcept != null || chargesTest != null ? "summary" : "details");
  // The active pill opens the session drawer (mobile only).
  const [sessionDrawerOpen, setSessionDrawerOpen] = useState(false);
  return (
    <div className={styles.mobile}>
      {/* The top bar is OUTSIDE the scroller, so it stays fixed while the page
          scrolls (Daniel, 2026-10-04). The tabs bar is INSIDE it and scrolls
          away with the content. */}
      <TopBar mobile onBack={isPublicView ? undefined : onBack} liveUsers={isPublicView ? [] : liveUsersFor(record)} isDraft={s.isDraft} />
      <ScrollArea wrapperClassName={styles.mobileScroll} className={styles.mobileScrollInner}>
        {/* The tabs are their own bar here too — a row under the top bar, not
            a part of it (Daniel, 2026-10-04). The ActionBar still owns the
            job's actions at the bottom of the screen. */}
        <SectionTabs withDetails isPublicView={isPublicView} isDraft={s.isDraft} hideOnScroll value={tab} onChange={setTab} />
        {/* Swipe-to-switch-tabs listens ONLY here (the tab content) — not on
            the TopBarNav, the tabs bar or the ActionBar (Daniel, 2026-07-22). */}
        {/* Real-time swipe pager: drag the content to pull the next tab in. */}
        <SwipePager
          // The "Charges only" test has no neighbours to swipe to.
          tabs={chargesTest != null ? ["summary"] : isPublicView ? PUBLIC_MOBILE_TABS : s.isDraft ? DRAFT_MOBILE_TABS : MOBILE_TABS}
          tab={tab}
          onTabChange={setTab}
          render={(t) =>
            t === "details" ? (

          <DetailsPanel mobile isPublicView={isPublicView} companyHasLogo={companyHasLogo} scheduling={s.scheduling} onSchedulingChange={s.confirmSchedule} onReschedule={() => s.setRescheduleOpen(true)}
          assignees={s.assignees}
          onAssigneesChange={s.changeAssignees}
          assigneeStats={s.assigneeStats} job={s.job} locked={s.readOnly} finalizedEdit={s.finalizedEdit} recallTo={s.serviceValues.type === "recall" ? s.serviceValues.recallTo : null} location={s.location} onLocationChange={s.changeLocation} hasLocationForms={s.hasLocationForms} locations={s.locations} onAddLocation={s.addLocation} equipmentCount={s.jobEquipment.length} jobProperties={s.jobProperties} onJobPropertiesChange={s.changeJobProperties} billing={s.billing} onBillingChange={s.changeBilling} lastModified={s.lastModified} initialContacts={s.draftContacts} onJobChange={s.touchJob} onContactChange={s.logContactChange} onLabelsChange={s.logLabelsChange} onOpenJob={onOpenJob} convertedInto={s.convertedInto} />
            ) : t === "service" ? (
              <ServicePanel mobile isPublicView={isPublicView} readOnly={s.readOnly} filesReadOnly={s.filesReadOnly} serviceValues={s.serviceValues} onServiceChange={s.changeServiceValues} equipmentIds={s.equipmentIds} isEquipmentRequired={s.isEquipmentRequired} onEquipmentSave={s.saveEquipment} equipmentPool={s.equipmentPool} onCreateEquipment={s.createEquipment} locationName={s.location.name} onOpenJob={onOpenJob} onFilesLog={s.logFiles} hasInventoryProducts={inventoryProductsOf(s.charges).length > 0} typeLockChild={s.convertedInto[0] ?? (s.hasRecall ? { kind: "recall", id: recallOf(s.jobId)?.id } : undefined)} />
            ) : t === "timesheet" ? (
          <TimesheetPanel
            assignees={s.assigneeUsers}
            viewerId={s.viewer.id}
            canEditOthers={s.canManageTimesheet}
            readOnly={s.timesheetFrozen}
            sessionsByUser={s.sessionsByUser}
            onStopSession={s.actions.onCheckOut}
            onSwitchStatus={s.switchStatus}
            onEditSession={s.openEditSession}
            onDeleteSession={s.setDeleteTarget}
            onAddSession={(userId) => s.openAddSession(undefined, userId)}
            canAddSessions={s.canAddSessions}
            started={false}
            roundsTimeUp={roundsTimeUp}
            mobile
          />
            ) : t === "summary" ? (
              <SummaryPanel
                readOnly={s.readOnly}
                chargesReadOnly={s.chargesReadOnly}
                finalizedEdit={s.finalizedEdit}
                formsAddLocked={s.formsAddLocked}
                isDraft={s.isDraft}
                isPublicView={isPublicView}
                charges={s.charges}
                chargesTotal={s.chargesSubtotal}
                chargesConcept={chargesConcept}
                chargesTest={chargesTest}
                onAddLaborRate={onAddLaborRate}
               
                laborRates={laborRates}
                mobile
                jobEquipment={s.jobEquipment}
                lineEquipment={s.lineEquipment}
                signature={s.signature}
                onFormsLog={s.logForms}
                onTextLog={s.logTextProperty}
              />
            ) : t === "activity" ? (
              <ActivityPanel
                  onOpenJob={onOpenJob}
            mobile
            billableSec={s.lifecycle.billableSec}
            lifecycleSec={s.lifecycle.lifecycleSec}
            breakdown={s.lifecycle.breakdown}
            events={s.activityEvents}
            isDraft={s.isDraft}
          />
            ) : (
              <Placeholder className={styles.mobileContent} />
            )
          }
        />
      </ScrollArea>
      {/* The session pill floats 12px above the action bar, on every status
          except Unscheduled / Cancelled (time tracking is separate from the
          job lifecycle). Running session: tap opens the session drawer;
          otherwise: tap opens the Check in dialog. A zero-height anchor keeps
          it glued to the action bar's top edge regardless of the safe-area
          inset. */}
      {s.canTrackTime && !isPublicView && (
        <div className={styles.pillAnchor}>
          <SessionPill
            checkedIn={s.checkedIn}
            jobActive={s.job.status === "active"}
            elapsed={s.elapsed}
            category={s.activeCategory}
            onClick={s.checkedIn ? () => setSessionDrawerOpen(true) : s.actions.onCheckIn}
          />
        </div>
      )}
      {/* The bottom action bar stays on mobile. A cancelled job keeps it too:
          Download PDF IS its button now (Figma 24972-52200, 2026-10-06), so
          nothing it can still do is hidden behind a menu. */}
      <ActionBar placement="bottom">
        {isPublicView ? (
          <PublicActionButtons onDownloadPdf={s.actions.onDownloadPdf} mobile />
        ) : (
        <ActionButtons
          status={s.job.status}
          onMenu={s.actionMenu.onActions}
          menuPressed={s.actionMenu.open}
          actions={s.actions}
          markAsMenu={s.markAsMenu}
          createMenu={s.createMenu}
          canCreateRecall={s.canCreateRecall}
          billing={s.billingButtons}
          mobile
        />
        )}
      </ActionBar>
      <SessionDrawer
        open={sessionDrawerOpen && s.checkedIn}
        elapsed={s.elapsed}
        category={s.activeCategory}
        onSwitchStatus={s.switchStatus}
        onClose={() => setSessionDrawerOpen(false)}
        onCheckOut={() => {
          setSessionDrawerOpen(false);
          s.actions.onCheckOut();
        }}
      />
      <Menu
        open={s.actionMenu.open}
        onClose={s.actionMenu.close}
        drawerHeader={<JobMenuHeader />}
        breakpoint="mobile"
      >
        {jobActionMenuItems({ status: s.job.status, actions: s.actions, onClose: s.actionMenu.close, canCreateRecall: s.canCreateRecall, hasDraftChild: s.draftChild != null })}
      </Menu>
      {/* A completed job's two button menus become drawers on mobile, under the
          same job header as the overflow menu (Figma 24590-203977 / 24590-204300). */}
      <Menu
        open={s.markAsMenu.open}
        onClose={s.markAsMenu.close}
        drawerHeader={<JobMenuHeader />}
        breakpoint="mobile"
      >
        {markAsMenuItems(s.actions)}
      </Menu>
      <Menu
        open={s.createMenu.open}
        onClose={s.createMenu.close}
        drawerHeader={<JobMenuHeader />}
        breakpoint="mobile"
      >
        {createMenuItems(s.actions)}
      </Menu>
      <StartJobForm open={s.startOpen} onClose={() => s.setStartOpen(false)} onStart={s.startJob} {...startFormRules(s.viewerIsAssignee, s.runningSession)} mobile />
      <CancelJobForm inventoryProducts={inventoryProductsOf(s.charges)} open={s.cancelOpen} onClose={() => s.setCancelOpen(false)} scheduling={s.scheduling} onCancel={s.cancelJob} mobile />
      <JobForms s={s} mobile laborRates={laborRates} onAddLaborRate={onAddLaborRate} onDraftDeleted={onDraftDeleted} />
      <Toaster breakpoint="mobile" />
    </div>
  );
};

export default function JobDetails({ record, breakpoint = "auto", roundsTimeUp = COMPANY.roundsTimeUp, onBack, onDraftDeleted, onResumeDraft, onOpenJob, onAddLaborRate, laborRates, isPublicView = false, companyHasLogo = COMPANY.logo != null, chargesConcept, chargesTest }: JobDetailsProps) {
  const isDesktop = useIsDesktop(breakpoint);
  // A DRAFT also remounts on every save, and once it becomes a job ("Resume
  // draft" → the "New job" form → Save as draft / Create): a draft page holds
  // no edits of its own, and its status, values and logs come from the record.
  const pageKey = record.status === "draft" ? `${record.id}:draft:${record.lastModifiedAt}` : record.id;
  // Remounting on the job id is deliberate: every module seeds its state from
  // the record, so opening another job has to start those modules over rather
  // than carry the previous job's edits across.
  return (
    <CurrentJobIdProvider id={record.id}>
      {/* The job's forms, shared by the Summary tab and the flows (FormsModule). Keyed like the shells. */}
      <JobFormsProvider key={pageKey}>
      <ChargeLogProvider>
        {isDesktop ? (
          <DesktopShell key={pageKey} roundsTimeUp={roundsTimeUp} record={record} onBack={onBack} onOpenJob={onOpenJob} onAddLaborRate={onAddLaborRate} laborRates={laborRates} isPublicView={isPublicView} companyHasLogo={companyHasLogo} chargesConcept={chargesConcept} chargesTest={chargesTest} onDraftDeleted={onDraftDeleted} onResumeDraft={onResumeDraft} />
        ) : (
          <MobileShell key={pageKey} roundsTimeUp={roundsTimeUp} record={record} onBack={onBack} onOpenJob={onOpenJob} onAddLaborRate={onAddLaborRate} laborRates={laborRates} isPublicView={isPublicView} companyHasLogo={companyHasLogo} chargesConcept={chargesConcept} chargesTest={chargesTest} onDraftDeleted={onDraftDeleted} onResumeDraft={onResumeDraft} />
        )}
      </ChargeLogProvider>
      </JobFormsProvider>
    </CurrentJobIdProvider>
  );
}

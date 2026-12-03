import { ReactNode, useRef, useState } from "react";

import AlertBanner from "../components/AlertBanner/AlertBanner";
import Avatar from "../components/Avatar/Avatar";
import AvatarUser from "../components/Avatar/AvatarUser";
import { BadgeJobStatusStatus, STATUS as JOB_STATUS } from "../components/Badge/BadgeJobStatus";
import TextField from "../components/Fields/TextField/TextField";
import FormModule from "../components/FormModule/FormModule";
import DisplayModule from "../components/DisplayModule/DisplayModule";
import FormModuleGroup from "../components/FormModule/FormModuleGroup";
import Input from "../components/Input/Input";
import ItemGroup from "../components/ItemGroup/ItemGroup";
import ListItem from "../components/ListItem/ListItem";
import ListItemSlotIcon from "../components/ListItem/ListItemSlotIcon";
import ToggleItem from "../components/Toggle/ToggleItem";
import {
  CompanySettings,
  FORM_TEMPLATES,
  QUICKBOOKS_ASSET_ACCOUNTS,
  QUICKBOOKS_COGS_ACCOUNTS,
  QuickbooksAccount,
  TODAY,
  ViewerPermissions,
} from "../data/db";
import { users } from "../data/users";
import { semanticIcons } from "../styles/semanticIcons";
import { joinWithSeparator } from "../utils/textSeparator";

import SubStatusList, { GenericRulesFields, SUB_STATUS_PARENTS, SubStatusKind } from "./SubStatusesSettings";
import ChoiceField from "./ChoiceField";
import InventoryLocationsSettings from "./InventoryLocationsSettings";
import TechStatusesSettings from "./TechStatusesSettings";
import { useCompanySettings } from "./store/CompanySettingsStore";

import styles from "./DemoSettingsPage.module.scss";

// The PAGES of "Demo settings" (Daniel, 2026-12-03). The one long form was
// split by OBJECT — Jobs, Estimates, Invoices, Pricebook — and the settings
// that belong to no object went to Company, Members and Accounting. The bar
// that lists them, and both resets, live in `DemoSettingsPage`.

// ---- the pages -------------------------------------------------------------

export type SettingsSectionId = "jobs" | "estimates" | "invoices" | "pricebook" | "company" | "members" | "accounting";

export interface SettingsSection {
  id: SettingsSectionId;
  label: string;
  icon: string;
  /** The settings this page shows — what its own "Reset to defaults" puts back. */
  keys: (keyof CompanySettings)[];
}

/** The bar's groups, in order. Every setting belongs to exactly one page. */
export const SETTINGS_GROUPS: { title: string; sections: SettingsSection[] }[] = [
  {
    title: "Workspace",
    sections: [
      {
        id: "company",
        label: "Company",
        icon: "building",
        keys: [
          "name",
          "logo",
          "email",
          "phone",
          "phoneExtension",
          "maxFileUploads",
          "maxFileUploadSizeMb",
          "featureCustomSubStatusesEnabled",
        ],
      },
      { id: "members", label: "Members", icon: "users", keys: ["viewerPermissions", "memberPermissions"] },
      {
        id: "accounting",
        label: "Accounting",
        icon: "receipt",
        keys: [
          "accountingIntegration",
          "quickbooksLineItemScheme",
          "quickbooksDefaultCogsAccountId",
          "quickbooksDefaultAssetAccountId",
        ],
      },
    ],
  },
  {
    title: "Objects",
    sections: [
      { id: "estimates", label: "Estimates", icon: semanticIcons.estimate, keys: ["featureEstimatesEnabled"] },
      {
        id: "jobs",
        label: "Jobs",
        icon: semanticIcons.job,
        keys: [
          "jobCustomIdGenerationMode",
          "jobCustomIdCurrentSequence",
          "jobCustomIdFormat",
          "jobSubStatuses",
          "holdJobType",
          "bypassJobSignature",
          "minimumAttachmentsPerJob",
          "featureFormsEnabled",
          "roundsTimeUp",
          "timeRoundingStepMinutes",
          "techStatusesEnabled",
          "techStatuses",
          "checkInAfter",
        ],
      },
      { id: "invoices", label: "Invoices", icon: semanticIcons.invoice, keys: ["featureInvoicesEnabled"] },
      {
        id: "pricebook",
        label: "Pricebook",
        icon: semanticIcons.pricebook,
        keys: [
          "requireSubtypes",
          "pricebookDefaultTaxableLabor",
          "pricebookDefaultTaxableProduct",
          "pricebookDefaultTaxableOther",
          "featureInventoryEnabled",
          "defaultTrackInventory",
          "inventoryLocations",
          "useTaxes",
        ],
      },
    ],
  },
];

export const SETTINGS_SECTIONS: SettingsSection[] = SETTINGS_GROUPS.flatMap((group) => group.sections);

/**
 * The Jobs page's TABS (Daniel, 2026-12-03) — one module each, under the same
 * section tabs bar the job details page has (Details · Service · Summary ·
 * Activity). Only Jobs has tabs so far.
 */
export const SECTION_TABS: Partial<Record<SettingsSectionId, { value: string; label: string }[]>> = {
  jobs: [
    { value: "general", label: "General" },
    { value: "subStatuses", label: "Sub-statuses" },
    { value: "forms", label: "Forms" },
    { value: "timeTracking", label: "Time tracking" },
    { value: "techStatuses", label: "Tech check-in statuses" },
  ],
};

export const sectionById = (id: string | null | undefined): SettingsSection | undefined =>
  SETTINGS_SECTIONS.find((section) => section.id === id);

// ---- option lists ----------------------------------------------------------

/**
 * The job statuses that can carry sub-statuses, in the Sub-statuses tab's
 * overview list (Daniel, 2026-12-03: one row each, a click opens the
 * status's own inner page — built to grow to all eight job statuses). Only
 * the statuses the demo supports are listed; a row is added when a status
 * gets support.
 */
export const SUB_STATUS_ROWS: {
  key: SubStatusKind;
  /** The job status whose icon + color the row's avatar carries. */
  status: BadgeJobStatusStatus;
  /** The overview row's title. */
  label: string;
  /** The inner page's title. */
  pageTitle: string;
  /** Which dialogs ask — the rules module's caption. */
  caption: string;
}[] = [
  {
    key: "active",
    status: "active",
    label: "Active",
    pageTitle: "Active sub-statuses",
    caption: "The Start and Resume dialogs ask for an active status",
  },
  {
    key: "quickPaused",
    status: "quickPaused",
    label: "Paused",
    pageTitle: "Paused sub-statuses",
    caption: "The Pause dialog asks for a pause status",
  },
  {
    key: "onHold",
    status: "onHoldExternal",
    label: "On hold",
    pageTitle: "On hold sub-statuses",
    caption: "The Hold dialog asks for an on hold status",
  },
  {
    // Production supports it; the demo builds its flows next (Daniel,
    // 2026-12-03). No dialog asks yet, so no rules.
    key: "completed",
    status: "completed",
    label: "Completed",
    pageTitle: "Completed sub-statuses",
    caption: "",
  },
];

/** A status row's avatar: the job status icon, tinted in its color (the AvatarWarning recipe: a3 fill, a11 icon). */
const statusAvatar = (status: BadgeJobStatusStatus) => {
  const def = JOB_STATUS[status];
  return (
    <Avatar
      shape="square"
      content="icon"
      size="xl"
      icon={def.icon}
      backgroundColor={`var(--${def.scheme}-a3)`}
      iconColor={`var(--${def.scheme}-a11)`}
    />
  );
};

const PERMISSION_ROWS: { key: keyof ViewerPermissions; label: string; caption: string }[] = [
  { key: "editJobsFull", label: "Edit jobs (full)", caption: 'Off: a completed job has no "Mark as invoiced" or "Mark as estimated", and the Hold job flow cannot skip the minimum attachments' },
  { key: "createJobs", label: "Create jobs", caption: 'Off: no "Create recall"' },
  { key: "createEstimates", label: "Create estimates", caption: 'Off: a completed job has no "Create estimate"' },
  { key: "editEstimates", label: "Edit estimates", caption: 'Off: a completed job has no "Resume draft estimate"' },
  { key: "createInvoices", label: "Create invoices", caption: 'Off: a completed job has no "Create invoice"' },
  { key: "editInvoices", label: "Edit invoices", caption: 'Off: a completed job has no "Resume draft invoice"' },
];

const JOB_ID_MODES: { value: CompanySettings["jobCustomIdGenerationMode"]; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "manual", label: "Manual" },
  { value: "automatic", label: "Automatic" },
];

const INTEGRATIONS: { value: CompanySettings["accountingIntegration"]; label: string }[] = [
  { value: "none", label: "None" },
  { value: "apideck", label: "APIDeck" },
  { value: "quickbooksDesktop", label: "QuickBooks Desktop" },
];

// Production's own names for the two schemes (`QuickbooksLineItemScheme`).
const LINE_ITEM_SCHEMES: { value: CompanySettings["quickbooksLineItemScheme"]; label: string }[] = [
  { value: "splitGeneric", label: "Generic split line items" },
  { value: "splitDetailed", label: "Detailed split line items" },
];

/** 5 to 60 minutes in steps of 5 (Daniel, 2026-11-12). The Demo's duration format: "55 min", "1 hr". */
const ROUNDING_STEPS = Array.from({ length: 12 }, (_, i) => (i + 1) * 5).map((minutes) => ({
  value: String(minutes),
  label: minutes === 60 ? "1 hr" : `${minutes} min`,
}));

/** Production's limits: up to 100 files per upload. The size has no upper limit there. */
const MAX_FILES_LIMIT = 100;

const accountLabel = (account: QuickbooksAccount) =>
  account.number != null ? `${account.number} · ${account.name}` : account.name;

// ---- fields ----------------------------------------------------------------

/**
 * A text setting. It keeps its own DRAFT, so a value that is not valid yet (an
 * empty required name, "0" files) can be typed through without reaching the
 * Demo; the setting changes only while the draft is valid.
 */
function TextSetting({
  label,
  labelCondition,
  helpText,
  value,
  onCommit,
  validate,
  keyboard,
  suffix,
}: {
  label: string;
  labelCondition?: "optional";
  helpText?: ReactNode;
  value: string;
  onCommit: (next: string) => void;
  /** An error message for a draft that must not be saved, or undefined. */
  validate?: (draft: string) => string | undefined;
  keyboard?: "text" | "email" | "tel" | "numeric";
  suffix?: ReactNode;
}) {
  const [draft, setDraft] = useState(value);
  const error = validate?.(draft);
  return (
    <Input label={label} labelCondition={labelCondition} helpText={helpText}>
      <TextField
        value={draft}
        keyboard={keyboard}
        suffix={suffix}
        isValid={error == null}
        errorMessage={error}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          if (validate?.(next) == null) onCommit(next);
        }}
      />
    </Input>
  );
}

const required = (what: string) => (draft: string) => (draft.trim() === "" ? `Enter ${what}` : undefined);

const wholeNumber = (min: number, max?: number) => (draft: string) => {
  if (!/^\d+$/.test(draft.trim())) return "Enter a whole number";
  const n = Number(draft);
  if (n < min) return `Enter ${min} or more`;
  if (max != null && n > max) return `Enter ${max} or less`;
  return undefined;
};


// ---- automatic job IDs -----------------------------------------------------

/** Production `CUSTOM_ID_MAX_LENGTH`: a generated ID longer than this is refused. */
const CUSTOM_ID_MAX_LENGTH = 15;

const pad = (n: number, width: number) => String(n).padStart(width, "0");

/** The `strftime` codes the preview understands — the ones an ID would use. */
const DATE_CODES: Record<string, (date: Date) => string> = {
  Y: (date) => String(date.getFullYear()),
  y: (date) => pad(date.getFullYear() % 100, 2),
  m: (date) => pad(date.getMonth() + 1, 2),
  d: (date) => pad(date.getDate(), 2),
};

/**
 * Writes an automatic job ID the way production's `save_with_custom_id` does
 * (Python `str.format`), for the parts an ID template uses: `{sequence}`,
 * `{sequence:04d}`, `{date:%Y}` and doubled braces. Returns null for a
 * template the preview cannot read.
 */
function formatCustomId(template: string, sequence: number, date: Date): string | null {
  let out = "";
  for (let i = 0; i < template.length; i++) {
    const char = template[i];
    if ((char === "{" || char === "}") && template[i + 1] === char) {
      out += char;
      i++;
      continue;
    }
    if (char === "}") return null;
    if (char !== "{") {
      out += char;
      continue;
    }
    const end = template.indexOf("}", i);
    if (end < 0) return null;
    const [field, spec = ""] = template.slice(i + 1, end).split(/:(.*)/s);
    i = end;
    if (field === "sequence") {
      const match = /^(0?)(\d*)d?$/.exec(spec);
      if (match == null) return null;
      out += match[1] === "0" ? pad(sequence, Number(match[2] || 0)) : String(sequence).padStart(Number(match[2] || 0), " ");
    } else if (field === "date") {
      let ok = true;
      out += spec.replace(/%(.)/g, (_all, code: string) => {
        const write = DATE_CODES[code];
        if (write == null) ok = false;
        return write?.(date) ?? "";
      });
      if (!ok) return null;
    } else {
      return null;
    }
  }
  return out;
}

const validateIdFormat = (sequence: number) => (draft: string) => {
  if (draft.trim() === "") return "Enter an ID format";
  if (!/\{sequence(:[^}]*)?\}/.test(draft)) return "Add {sequence} to the format";
  const id = formatCustomId(draft, sequence, TODAY);
  if (id == null) return "The server cannot read this format";
  if (id.length > CUSTOM_ID_MAX_LENGTH) return `The ID is ${id.length} characters. The maximum is ${CUSTOM_ID_MAX_LENGTH}`;
  return undefined;
};

// ---- Jobs ------------------------------------------------------------------

function JobsSettings({
  mobile,
  tab,
  inner,
  onOpenInner,
}: {
  mobile: boolean;
  tab: string;
  inner?: string;
  onOpenInner?: (id: string | undefined) => void;
}) {
  const { settings, update } = useCompanySettings();
  // The Sub-statuses tab's open status, if any (its inner page).
  const openRow = tab === "subStatuses" ? SUB_STATUS_ROWS.find((row) => row.key === inner) : undefined;
  // The number to restore when the card is ticked again (1 the first time).
  const lastMinimumAttachments = useRef(settings.minimumAttachmentsPerJob > 0 ? settings.minimumAttachmentsPerJob : 1);

  return (
    <>
      {tab === "general" && (
      <div className={styles.tabBody}>
        <ChoiceField
          label="Custom job ID"
          helpText={
            settings.jobCustomIdGenerationMode === "manual"
              ? "The New job form shows the Job ID field and requires a value"
              : settings.jobCustomIdGenerationMode === "automatic"
                ? "Each new job gets an ID from the format and the sequence below"
                : "Jobs have no custom ID and show their internal number"
          }
          value={settings.jobCustomIdGenerationMode}
          options={JOB_ID_MODES}
          onChange={(next) => next != null && update({ jobCustomIdGenerationMode: next })}
          mobile={mobile}
        />
        {/* Automatic mode's two values (Daniel, 2026-12-03), set by Roopairs
            staff in production's Django admin ("Job Settings"). The Demo's
            New job form adds no job, so nothing reads them yet. */}
        {settings.jobCustomIdGenerationMode === "automatic" && (
          <>
            <TextSetting
              label="Current sequence"
              keyboard="numeric"
              helpText="The number the next job uses. It goes up by 1 with every new job"
              value={String(settings.jobCustomIdCurrentSequence)}
              validate={wholeNumber(1)}
              onCommit={(next) => update({ jobCustomIdCurrentSequence: Number(next) })}
            />
            <TextSetting
              label="ID format"
              helpText={
                <>
                  {"{sequence}"} is the number, {"{sequence:04d}"} fills it to 4 digits with zeros, {"{date:%Y}"} is the
                  year of the job&apos;s start. Next job ID:{" "}
                  {formatCustomId(settings.jobCustomIdFormat, settings.jobCustomIdCurrentSequence, TODAY) ?? "—"}
                </>
              }
              value={settings.jobCustomIdFormat}
              validate={validateIdFormat(settings.jobCustomIdCurrentSequence)}
              onCommit={(next) => update({ jobCustomIdFormat: next })}
            />
          </>
        )}
        {/* ONE DisplayModule for the two job-completion rules (Daniel,
            2026-12-03): "Bypass job signature" on top, then "Minimum
            attachments per job" — two ItemGroups, separated by the first
            one's own bottom divider (ItemGroup defaults, gap 0). Both are toggle
            ListItems. Minimum attachments: off = 0, the rule is off; on
            shows the number INSIDE the module, under its row, so the two
            read as one setting. It must be 1 or more; switching on again
            restores the last number. */}
        <DisplayModule
          variant="bodyOnly"
          bodyPadded={false}
          content={
            // ONE child, so the module body's 16px gap never applies: the rows
            // sit flush (gap 0), and the attachments row + its field are a
            // group with no gap (Daniel, 2026-12-03).
            <div className={styles.moduleStack}>
              <ItemGroup divider>
                <ListItem
                  isClickable
                  toggle
                  checked={settings.bypassJobSignature}
                  onCheckedChange={(on) => update({ bypassJobSignature: on })}
                  variant="titleCaption"
                  title="Bypass job signature"
                  caption="Jobs are completed without a signature"
                  captionLines="wrap"
                />
              </ItemGroup>
              {/* Moved here from its own "Hold job" tab (Daniel, 2026-12-03):
                  on = the Detailed flow, off = the Default one-dialog flow. It
                  sits right above Minimum attachments, which only that flow
                  uses. */}
              <ItemGroup divider>
                <ListItem
                  isClickable
                  toggle
                  checked={settings.holdJobType === "detailed"}
                  onCheckedChange={(on) => update({ holdJobType: on ? "detailed" : "default" })}
                  variant="titleCaption"
                  title="Detailed on hold"
                  caption={
                    settings.featureFormsEnabled
                      ? "Five steps: Equipment, Forms, Summary, Charges and Status"
                      : "Four steps: Equipment, Summary, Charges and Status"
                  }
                  captionLines="wrap"
                />
              </ItemGroup>
              <div className={styles.moduleGroup}>
                <ItemGroup>
                  <ListItem
                    isClickable
                    toggle
                    checked={settings.minimumAttachmentsPerJob > 0}
                    onCheckedChange={(on) => update({ minimumAttachmentsPerJob: on ? lastMinimumAttachments.current : 0 })}
                    variant="titleCaption"
                    title="Minimum attachments per job"
                    caption="The Detailed Hold job flow asks for this many files on the job"
                    captionLines="wrap"
                  />
                </ItemGroup>
                {settings.minimumAttachmentsPerJob > 0 && (
                  <div className={styles.moduleField}>
                    <TextSetting
                      label="Minimum attachments"
                      keyboard="numeric"
                      value={String(settings.minimumAttachmentsPerJob)}
                      validate={wholeNumber(1)}
                      onCommit={(next) => {
                        lastMinimumAttachments.current = Number(next);
                        update({ minimumAttachmentsPerJob: Number(next) });
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          }
        />
      </div>
      )}

      {tab === "subStatuses" && (
      <div className={styles.tabBody}>
        {/* ONE company switch, on the Company page (Daniel, 2026-12-03 —
            production has one feature flag, not one per status). A status
            asks for a sub-status when the switch is on and it has any. */}
        {!settings.featureCustomSubStatusesEnabled && (
          <AlertBanner status="info" orientation="vertical">
            Job sub-statuses are off on the Company page, so no job asks for one
          </AlertBanner>
        )}
        {openRow == null ? (
          // The OVERVIEW (Daniel, 2026-12-03): one row per status, in the
          // General tab's module build — each row its own ItemGroup, the
          // default divider between them, 0 gap. The avatar is the status's
          // icon in its color, so the list scans like the badges.
          <DisplayModule
            variant="bodyOnly"
            bodyPadded={false}
            content={
              <div className={styles.moduleStack}>
                {SUB_STATUS_ROWS.map((row, index) => {
                  const count = settings.jobSubStatuses.filter((s) => SUB_STATUS_PARENTS[row.key].includes(s.status)).length;
                  return (
                    <ItemGroup key={row.key} divider={index < SUB_STATUS_ROWS.length - 1}>
                      <ListItem
                        isClickable
                        onClick={() => onOpenInner?.(row.key)}
                        variant="titleCaption"
                        avatar={statusAvatar(row.status)}
                        title={row.label}
                        caption={count === 0 ? "No sub-statuses" : `${count} sub-status${count === 1 ? "" : "es"}`}
                        slotRight={<ListItemSlotIcon icon="angle-right" />}
                      />
                    </ItemGroup>
                  );
                })}
              </div>
            }
          />
        ) : (
          // The status's INNER page (Daniel, 2026-12-03): its Rules first,
          // then the "Sub-statuses" module.
          <>
            {/* No "Required" switch (removed 2026-12-03): like production, a
                status with sub-statuses always requires one while the
                Company switch is on. */}
            {openRow.key !== "completed" && (
              <FormModule title="Rules">
                <div className={styles.ruleFields}>
                  {/* The dialogs' check-in rules (2026-11-14). */}
                  <GenericRulesFields kind={openRow.key} mobile={mobile} />
                </div>
              </FormModule>
            )}
            <SubStatusList kind={openRow.key} mobile={mobile} />
          </>
        )}
      </div>
      )}

      {/* Forms (Daniel, 2026-11-16): the whole feature on or off, and the
          company's forms. Forms are built on the backend on a customer's
          request, so the list is READ-ONLY — no add, edit or remove. */}
      {tab === "forms" && (
      <div className={styles.tabBody}>
        <ToggleItem
          label="Forms"
          caption="Forms are built on the backend on a customer's request, so the list below is read-only. Off: no Forms module on a job, no Forms step when completing or holding a job, and no Generate in Work summary"
          checked={settings.featureFormsEnabled}
          onChange={(event) => update({ featureFormsEnabled: event.target.checked })}
        />
        {settings.featureFormsEnabled && (
          <DisplayModule
            variant="bodyOnly"
            bodyPadded={false}
            content={
              <ItemGroup>
                {FORM_TEMPLATES.map((name) => (
                  <ListItem key={name} variant="title" title={name} />
                ))}
              </ItemGroup>
            }
          />
        )}
      </div>
      )}

      {tab === "timeTracking" && (
      <div className={styles.tabBody}>
        <ToggleItem
          label="Round time up"
          caption="Logged time rounds up to the rounding step, and the Timesheet shows the exact time on hover. Production does not have this setting yet"
          checked={settings.roundsTimeUp}
          onChange={(event) => update({ roundsTimeUp: event.target.checked })}
        />
        <ChoiceField
          label="Rounding step"
          helpText={settings.roundsTimeUp ? undefined : "Used only when Round time up is on"}
          value={String(settings.timeRoundingStepMinutes)}
          options={ROUNDING_STEPS}
          onChange={(next) => next != null && update({ timeRoundingStepMinutes: Number(next) })}
          mobile={mobile}
        />
      </div>
      )}

      {tab === "techStatuses" && (
      <TechStatusesSettings mobile={mobile} />
      )}
    </>
  );
}

// ---- Estimates + Invoices --------------------------------------------------

// Two pages with one switch each for now (Daniel, 2026-12-03: "More settings
// will come later").

function EstimatesSettings() {
  const { settings, update } = useCompanySettings();
  return (
    <FormModuleGroup>
      <FormModule title="General">
        <ToggleItem
          label="Estimates"
          caption={'Off: a completed job has no "Create estimate" or "Resume draft estimate". "Mark as estimated" stays'}
          checked={settings.featureEstimatesEnabled}
          onChange={(event) => update({ featureEstimatesEnabled: event.target.checked })}
        />
      </FormModule>
    </FormModuleGroup>
  );
}

function InvoicesSettings() {
  const { settings, update } = useCompanySettings();
  return (
    <FormModuleGroup>
      <FormModule title="General">
        <ToggleItem
          label="Invoices"
          caption={'Off: a completed job has no "Create invoice" or "Resume draft invoice". "Mark as invoiced" stays'}
          checked={settings.featureInvoicesEnabled}
          onChange={(event) => update({ featureInvoicesEnabled: event.target.checked })}
        />
      </FormModule>
    </FormModuleGroup>
  );
}

// ---- Pricebook -------------------------------------------------------------

// One page, one module per pricebook type (Daniel, 2026-12-03). Discounts have
// no setting yet, so they have no module. "Require subtypes" applies to every
// type, so it sits in a General module on top — FLAGGED: placement not
// confirmed.

function PricebookSettings({ mobile }: { mobile: boolean }) {
  const { settings, update } = useCompanySettings();
  return (
    <FormModuleGroup>
      <FormModule title="General">
        <ToggleItem
          label="Require subtypes"
          caption="Off: the Subtype field is optional and offers a No subtype row"
          checked={settings.requireSubtypes}
          onChange={(event) => update({ requireSubtypes: event.target.checked })}
        />
      </FormModule>

      <FormModule title="Labor rates">
        <ToggleItem
          label="New labor rates are taxable"
          caption={settings.useTaxes ? "What the Taxability field opens on" : "Used only when Use taxes is on"}
          checked={settings.pricebookDefaultTaxableLabor}
          disabled={!settings.useTaxes}
          onChange={(event) => update({ pricebookDefaultTaxableLabor: event.target.checked })}
        />
      </FormModule>

      <FormModule
        title="Products"
        caption="Inventory locations are created by Roopairs support in production. Here they can be added and edited"
      >
        <ToggleItem
          label="New products are taxable"
          caption={settings.useTaxes ? "What the Taxability field opens on" : "Used only when Use taxes is on"}
          checked={settings.pricebookDefaultTaxableProduct}
          disabled={!settings.useTaxes}
          onChange={(event) => update({ pricebookDefaultTaxableProduct: event.target.checked })}
        />
        <ToggleItem
          label="Inventory"
          caption="Off: the New product form has no Stock type"
          checked={settings.featureInventoryEnabled}
          onChange={(event) => update({ featureInventoryEnabled: event.target.checked })}
        />
        <ToggleItem
          label="New products track inventory"
          caption="What the Stock type opens on"
          checked={settings.defaultTrackInventory}
          disabled={!settings.featureInventoryEnabled}
          onChange={(event) => update({ defaultTrackInventory: event.target.checked })}
        />
        {/* The company's locations, while the feature is on (2026-11-16).
            With none active, a new product is locked on Non-inventory. */}
        {settings.featureInventoryEnabled && <InventoryLocationsSettings mobile={mobile} />}
      </FormModule>

      <FormModule title="Other charges">
        <ToggleItem
          label="New other charges are taxable"
          caption={settings.useTaxes ? "What the Taxability field opens on" : "Used only when Use taxes is on"}
          checked={settings.pricebookDefaultTaxableOther}
          disabled={!settings.useTaxes}
          onChange={(event) => update({ pricebookDefaultTaxableOther: event.target.checked })}
        />
      </FormModule>

      <FormModule title="Tax rates">
        <ToggleItem
          label="Use taxes"
          caption="Off: every Taxability field and row disappears"
          checked={settings.useTaxes}
          onChange={(event) => update({ useTaxes: event.target.checked })}
        />
      </FormModule>
    </FormModuleGroup>
  );
}

// ---- Company ---------------------------------------------------------------

function CompanySettingsForm() {
  const { settings, update } = useCompanySettings();
  return (
    <FormModuleGroup>
      <FormModule title="Details" caption="Shown in the sidebar and in a job's public view">
        <TextSetting
          label="Company name"
          value={settings.name}
          validate={required("company name")}
          onCommit={(next) => update({ name: next })}
        />
        <ToggleItem
          label="Company logo"
          caption="Off: the first letter of the company name shows instead"
          checked={settings.logo != null}
          onChange={(event) =>
            update({
              logo: event.target.checked ? { light: "roopairs-light.svg", dark: "roopairs-dark.svg" } : undefined,
            })
          }
        />
        <TextSetting
          label="Email"
          keyboard="email"
          value={settings.email}
          validate={required("email")}
          onCommit={(next) => update({ email: next })}
        />
        <TextSetting
          label="Phone"
          labelCondition="optional"
          keyboard="tel"
          value={settings.phone ?? ""}
          onCommit={(next) => update({ phone: next.trim() === "" ? undefined : next })}
        />
        <TextSetting
          label="Phone extension"
          labelCondition="optional"
          keyboard="numeric"
          value={settings.phoneExtension ?? ""}
          onCommit={(next) => update({ phoneExtension: next.trim() === "" ? undefined : next })}
        />
      </FormModule>

      {/* Production's company feature flag (Django: Service company → Feature
          Flags). Moved here from the Jobs page, one switch instead of three
          (Daniel, 2026-12-03). */}
      {/* The same build as the Jobs page's Bypass / Minimum attachments
          (Daniel, 2026-12-03): a clickable ListItem with a toggle in a
          body-only DisplayModule. */}
      <FormModule title="Features">
        <DisplayModule
          variant="bodyOnly"
          bodyPadded={false}
          content={
            <ItemGroup>
              <ListItem
                isClickable
                toggle
                checked={settings.featureCustomSubStatusesEnabled}
                onCheckedChange={(on) => update({ featureCustomSubStatusesEnabled: on })}
                variant="titleCaption"
                title="Job sub-statuses"
                caption="Jobs ask for a sub-status when they start, pause or go on hold. The statuses are set on the Jobs page."
                captionLines="wrap"
              />
            </ItemGroup>
          }
        />
      </FormModule>

      <FormModule title="Files">
        <TextSetting
          label="Max files per upload"
          keyboard="numeric"
          helpText={`Production allows up to ${MAX_FILES_LIMIT}`}
          value={String(settings.maxFileUploads)}
          validate={wholeNumber(1, MAX_FILES_LIMIT)}
          onCommit={(next) => update({ maxFileUploads: Number(next) })}
        />
        <TextSetting
          label="Max file size"
          keyboard="numeric"
          suffix="MB"
          value={String(settings.maxFileUploadSizeMb)}
          validate={wholeNumber(1)}
          onCommit={(next) => update({ maxFileUploadSizeMb: Number(next) })}
        />
      </FormModule>
    </FormModuleGroup>
  );
}

// ---- Members ---------------------------------------------------------------

// Every company member with their permissions (Daniel, 2026-12-03 — replaces
// the old "Viewer permissions" module). Lorne Riddle is the signed-in user:
// only HIS permissions change what the Demo shows. The others are saved, but
// nothing in the Demo acts as them yet.

const VIEWER_ID = 1;

function MembersSettings() {
  const { settings, update } = useCompanySettings();
  const [openId, setOpenId] = useState<number | null>(null);

  const permissionsOf = (id: number): ViewerPermissions =>
    id === VIEWER_ID ? settings.viewerPermissions : settings.memberPermissions[String(id)];

  const setPermission = (id: number, key: keyof ViewerPermissions, value: boolean) => {
    const next = { ...permissionsOf(id), [key]: value };
    if (id === VIEWER_ID) update({ viewerPermissions: next });
    else update({ memberPermissions: { ...settings.memberPermissions, [String(id)]: next } });
  };

  const members = users.filter((user) => user.id === VIEWER_ID || settings.memberPermissions[String(user.id)] != null);

  return (
    <FormModuleGroup>
      <FormModule
        title="Members"
        caption="Only the signed-in user's permissions change the Demo. The other members' permissions are saved, but the Demo never acts as them"
      >
        <DisplayModule
          variant="bodyOnly"
          bodyPadded={false}
          content={
            <ItemGroup>
              {members.map((user) => {
                const permissions = permissionsOf(user.id);
                const on = PERMISSION_ROWS.filter((row) => permissions[row.key]).length;
                return (
                  <ListItem
                    key={user.id}
                    isAccordion
                    variant="titleCaption"
                    title={user.id === VIEWER_ID ? `${user.name} (you)` : user.name}
                    caption={on === PERMISSION_ROWS.length ? "All permissions" : `${on} of ${PERMISSION_ROWS.length} permissions`}
                    avatar={<AvatarUser size="xl" content="image" imageSrc={user.avatar} />}
                    open={openId === user.id}
                    onOpenChange={(open) => setOpenId(open ? user.id : null)}
                  >
                    <div className={styles.permissions}>
                      {PERMISSION_ROWS.map((row) => (
                        <ToggleItem
                          key={row.key}
                          label={row.label}
                          caption={user.id === VIEWER_ID ? row.caption : undefined}
                          checked={permissions[row.key]}
                          onChange={(event) => setPermission(user.id, row.key, event.target.checked)}
                        />
                      ))}
                    </div>
                  </ListItem>
                );
              })}
            </ItemGroup>
          }
        />
      </FormModule>
    </FormModuleGroup>
  );
}

// ---- Accounting ------------------------------------------------------------

function AccountingSettings({ mobile }: { mobile: boolean }) {
  const { settings, update } = useCompanySettings();
  const onQuickbooks = settings.accountingIntegration === "quickbooksDesktop";
  return (
    <FormModuleGroup>
      <FormModule title="Integration">
        <ChoiceField
          label="Accounting integration"
          helpText="QuickBooks Desktop gives tax rates a collection agency and a sync state"
          value={settings.accountingIntegration}
          options={INTEGRATIONS}
          onChange={(next) => next != null && update({ accountingIntegration: next })}
          mobile={mobile}
        />
        <ChoiceField
          label="QuickBooks line item scheme"
          helpText={
            onQuickbooks
              ? "Detailed gives labor rates and products their own revenue account"
              : "Used only with QuickBooks Desktop"
          }
          value={settings.quickbooksLineItemScheme}
          options={LINE_ITEM_SCHEMES}
          onChange={(next) => next != null && update({ quickbooksLineItemScheme: next })}
          mobile={mobile}
        />
      </FormModule>
      <FormModule title="Inventory accounts">
        <ChoiceField
          label="Default cost of goods account"
          helpText="A new inventory product opens with it"
          value={settings.quickbooksDefaultCogsAccountId}
          options={QUICKBOOKS_COGS_ACCOUNTS.map((account) => ({ value: account.id, label: accountLabel(account) }))}
          onChange={(next) => update({ quickbooksDefaultCogsAccountId: next })}
          mobile={mobile}
          noneLabel="No default"
        />
        <ChoiceField
          label="Default asset account"
          helpText="A new inventory product opens with it"
          value={settings.quickbooksDefaultAssetAccountId}
          options={QUICKBOOKS_ASSET_ACCOUNTS.map((account) => ({ value: account.id, label: accountLabel(account) }))}
          onChange={(next) => update({ quickbooksDefaultAssetAccountId: next })}
          mobile={mobile}
          noneLabel="No default"
        />
      </FormModule>
    </FormModuleGroup>
  );
}

// ---- dispatch --------------------------------------------------------------

export function SettingsSectionForm({
  id,
  mobile,
  tab,
  inner,
  onOpenInner,
}: {
  id: SettingsSectionId;
  mobile: boolean;
  tab?: string;
  /** An inner page of the tab (a sub-statuses status). */
  inner?: string;
  onOpenInner?: (id: string | undefined) => void;
}) {
  switch (id) {
    case "jobs":
      return <JobsSettings mobile={mobile} tab={tab ?? "general"} inner={inner} onOpenInner={onOpenInner} />;
    case "estimates":
      return <EstimatesSettings />;
    case "invoices":
      return <InvoicesSettings />;
    case "pricebook":
      return <PricebookSettings mobile={mobile} />;
    case "company":
      return <CompanySettingsForm />;
    case "members":
      return <MembersSettings />;
    case "accounting":
      return <AccountingSettings mobile={mobile} />;
  }
}

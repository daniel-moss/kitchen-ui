import { MouseEvent, useRef, useState } from "react";

import AvatarUser from "../../components/Avatar/AvatarUser";
import EmptyState from "../../components/EmptyState/EmptyState";
import DateField from "../../components/Fields/DateField/DateField";
import SelectField from "../../components/Fields/SelectField/SelectField";
import TextField from "../../components/Fields/TextField/TextField";
import ValueDisplay from "../../components/ValueDisplay/ValueDisplay";
import ValueDisplayGroup from "../../components/ValueDisplay/ValueDisplayGroup";
import { Icon } from "../../components/Icon/Icon";
import Input from "../../components/Input/Input";
import MenuItem from "../../components/Menu/MenuItem";
import SelectListFooter from "../../components/SelectList/SelectListFooter";
import SelectListItem from "../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../components/SelectList/SelectListItemGroup";
import { BRANCHES } from "../../data/db";
import { Branch } from "../../data/db/types";
import { users } from "../../data/users";

import {
  BranchMode,
  DATE_RECEIVED_FORMAT,
  isJobIdDuplicate,
  JOB_ID_MAX_LENGTH,
  JobProperties,
  showsJobId,
  SOURCE_REF_MAX_LENGTH,
  sourceRequiresId,
} from "./jobProperties";
import { inheritedHelpText } from "./inheritedFrom";
import { addJobSource, jobSourceAvatar, jobSourceById, jobSourceSearchText, useJobSourceGroups } from "./jobSources";
import NewSourceForm from "./NewSourceForm";
import { SelectPopoverList, useSelectPopover } from "./selectPopover";
import { staffSelectLabel, usersSorted } from "./staff";

import styles from "./JobPropertiesFields.module.scss";

// The "Job properties" fields — THE one build (Figma 17166-48347), used by the
// New job form's module and the Job Details edit form.
//
// - Job ID: only when the company types its own job IDs. The duplicate check
//   runs when the field loses the focus (and on Next / Save).
// - Branch: only when the company has branches; a single one is pre-selected
//   and read-only. A job created from an estimate takes the estimate's branch,
//   locked — or hides the field when the estimate has none (Figma 24213-36772).
// - Source ID: only when the picked source requires one; it then shares the
//   row with Source. A recall created from a job takes both from that job,
//   locked; Source ID then shows only if the recalled job has it (Figma
//   24662-31817).
// - The three lists show a search only with more than 8 options.

const DATE_HINT = "When did you first hear from the customer about this request?";
const SEARCH_FROM = 9;

const branchAddress = (branch: Branch) => `${branch.street}, ${branch.city}, ${branch.state} ${branch.postalCode}`;

interface JobPropertiesFieldsProps {
  value: JobProperties;
  onChange: (value: JobProperties) => void;
  /** Show the errors. Flipped by a blocked Next / Save. */
  showErrors: boolean;
  /** Default "editable". The other two belong to a job created from an estimate. */
  branchMode?: BranchMode;
  /** A recall created from a job: Source and Source ID are that job's, read-only. Default false. */
  isSourceInherited?: boolean;
  /**
   * A FINALIZED job (Figma "Job Details" → Job Properties → Edit Form →
   * "Finalized", 31466-7810): only the Job ID is an input; the other
   * properties read as ValueDisplays. Default false.
   */
  jobIdOnly?: boolean;
  mobile: boolean;
}

export default function JobPropertiesFields({
  value,
  onChange,
  showErrors,
  branchMode = "editable",
  isSourceInherited = false,
  jobIdOnly = false,
  mobile,
}: JobPropertiesFieldsProps) {
  const branchPop = useSelectPopover(mobile);
  const sourcePop = useSelectPopover(mobile);
  const receivedPop = useSelectPopover(mobile);
  const [newSourceOpen, setNewSourceOpen] = useState(false);
  const [jobIdChecked, setJobIdChecked] = useState(false);
  // The ID typed for each source, so switching back to a source restores it.
  const sourceRefs = useRef<Record<string, string>>({});

  const sourceGroups = useJobSourceGroups();
  const source = jobSourceById(value.sourceId);
  const branch = BRANCHES.find((row) => row.id === value.branchId);
  const receivedBy = users.find((user) => user.id === value.receivedById);
  const staff = usersSorted();

  const needsSourceRef = isSourceInherited ? value.sourceRef !== "" : sourceRequiresId(value.sourceId);
  const sourceHelpText = isSourceInherited ? inheritedHelpText("recalledJob") : undefined;
  const branchLocked = BRANCHES.length === 1 || branchMode === "inherited";
  const jobIdDuplicate = (jobIdChecked || showErrors) && isJobIdDuplicate(value.jobId, value.ownJobId);

  const set = (patch: Partial<JobProperties>) => onChange({ ...value, ...patch });

  const pickSource = (sourceId: string) => {
    sourceRefs.current[value.sourceId] = value.sourceRef;
    set({ sourceId, sourceRef: sourceRefs.current[sourceId] ?? "" });
  };

  const row = mobile ? styles.fields : styles.row;

  return (
    <>
      <div className={styles.fields}>
        {showsJobId() && (
          <Input label="Job ID">
            <TextField
              value={value.jobId}
              onChange={(event) => {
                setJobIdChecked(false);
                set({ jobId: event.target.value });
              }}
              onBlur={() => setJobIdChecked(true)}
              maxLength={JOB_ID_MAX_LENGTH}
              isValid={!jobIdDuplicate && !(showErrors && value.jobId.trim() === "")}
              errorMessage={jobIdDuplicate ? "Job with this ID already exists" : undefined}
            />
          </Input>
        )}

        {jobIdOnly ? (
          <ValueDisplayGroup>
            {BRANCHES.length > 0 && <ValueDisplay label="Branch" value={branch?.name} />}
            <ValueDisplay label="Source" value={source?.name} slotLeft={jobSourceAvatar(value.sourceId)} />
            {needsSourceRef && <ValueDisplay label="Source ID" value={value.sourceRef} />}
            <ValueDisplay label="Date received" value={value.dateReceived != null ? DATE_RECEIVED_FORMAT.format(value.dateReceived) : undefined} />
            <ValueDisplay
              label="Received by"
              value={receivedBy?.name}
              slotLeft={receivedBy != null ? <AvatarUser size="xs" imageSrc={receivedBy.avatar} /> : undefined}
            />
          </ValueDisplayGroup>
        ) : (
          <>
        {BRANCHES.length > 0 && branchMode !== "hidden" && (
          <Input
            label="Branch"
            helpText={branchMode === "inherited" ? inheritedHelpText("estimate") : undefined}
          >
            <SelectField
              value={branch?.name}
              open={branchPop.open}
              readOnly={branchLocked || undefined}
              isValid={!(showErrors && value.branchId == null)}
              onClick={branchLocked ? undefined : (event: MouseEvent<HTMLDivElement>) => branchPop.toggle(event.currentTarget)}
            />
          </Input>
        )}

        <div className={row}>
          <Input label="Source" helpText={sourceHelpText}>
            <SelectField
              value={source?.name}
              slotLeft={jobSourceAvatar(value.sourceId)}
              open={sourcePop.open}
              readOnly={isSourceInherited || undefined}
              onClick={isSourceInherited ? undefined : (event: MouseEvent<HTMLDivElement>) => sourcePop.toggle(event.currentTarget)}
            />
          </Input>
          {needsSourceRef && (
            <Input label="Source ID" helpText={sourceHelpText}>
              <TextField
                value={value.sourceRef}
                readOnly={isSourceInherited || undefined}
                onChange={(event) => set({ sourceRef: event.target.value })}
                maxLength={SOURCE_REF_MAX_LENGTH}
                isValid={!(showErrors && value.sourceRef.trim() === "")}
              />
            </Input>
          )}
        </div>

        <div className={row}>
          <Input label="Date received" labelHintContent={DATE_HINT}>
            <DateField
              value={value.dateReceived}
              onDateChange={(date) => set({ dateReceived: date })}
              formatValue={(date) => DATE_RECEIVED_FORMAT.format(date)}
              breakpoint={mobile ? "mobile" : "desktop"}
              isValid={!(showErrors && value.dateReceived == null)}
            />
          </Input>
          <Input label="Received by">
            <SelectField
              value={receivedBy?.name}
              slotLeft={receivedBy ? <AvatarUser size="xs" imageSrc={receivedBy.avatar} /> : undefined}
              open={receivedPop.open}
              isValid={!(showErrors && value.receivedById == null)}
              onClick={(event: MouseEvent<HTMLDivElement>) => receivedPop.toggle(event.currentTarget)}
            />
          </Input>
        </div>
          </>
        )}
      </div>

      {/* Branches (Figma "Select Lists" 13058-22910): name + address, A→Z. */}
      <SelectPopoverList
        pop={branchPop}
        mobile={mobile}
        title="Branch"
        searchable={BRANCHES.length >= SEARCH_FROM}
        searchPlaceholder="Branch..."
        noResultsState={<EmptyState caption="No branches match" />}
      >
        <SelectListItemGroup>
          {[...BRANCHES]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((option) => (
              <SelectListItem
                key={option.id}
                variant="default"
                label={option.name}
                caption={branchAddress(option)}
                searchText={`${option.name} ${branchAddress(option)}`}
                selected={value.branchId === option.id}
                onClick={() => {
                  set({ branchId: option.id });
                  branchPop.close();
                }}
              />
            ))}
        </SelectListItemGroup>
      </SelectPopoverList>

      {/* Sources (Figma "Select Lists" 13058-25181): three groups. */}
      <SelectPopoverList
        pop={sourcePop}
        mobile={mobile}
        title="Source"
        searchable={sourceGroups.flat().length >= SEARCH_FROM}
        searchPlaceholder="Source..."
        noResultsState={<EmptyState caption="No sources match" />}
        footer={
          <SelectListFooter>
            <MenuItem
              label="Add source"
              slotLeft={<Icon icon="plus" pack="regular" size={14} container="square" />}
              onClick={() => {
                sourcePop.close();
                setNewSourceOpen(true);
              }}
            />
          </SelectListFooter>
        }
      >
        {sourceGroups.map((group) => (
          <SelectListItemGroup key={group[0].id}>
            {group.map((option) => (
              <SelectListItem
                key={option.id}
                variant="default"
                label={option.name}
                searchText={jobSourceSearchText(option)}
                slotLeft={jobSourceAvatar(option.id, false)}
                selected={value.sourceId === option.id}
                onClick={() => {
                  pickSource(option.id);
                  sourcePop.close();
                }}
              />
            ))}
          </SelectListItemGroup>
        ))}
      </SelectPopoverList>

      {/* Received by (Figma 24641-45982): the company's users, A→Z. */}
      <SelectPopoverList
        pop={receivedPop}
        mobile={mobile}
        title="Received by"
        searchable={staff.length >= SEARCH_FROM}
        searchPlaceholder="User..."
        noResultsState={<EmptyState caption="No users match" />}
      >
        <SelectListItemGroup>
          {staff.map((user) => (
            <SelectListItem
              key={user.id}
              variant="default"
              label={staffSelectLabel(user)}
              slotLeft={<AvatarUser size="xs" imageSrc={user.avatar} />}
              selected={value.receivedById === user.id}
              onClick={() => {
                set({ receivedById: user.id });
                receivedPop.close();
              }}
            />
          ))}
        </SelectListItemGroup>
      </SelectPopoverList>

      <NewSourceForm
        open={newSourceOpen}
        onClose={() => setNewSourceOpen(false)}
        onCreated={(source) => {
          addJobSource(source);
          pickSource(source.id);
        }}
        breakpoint={mobile ? "mobile" : "desktop"}
      />
    </>
  );
}

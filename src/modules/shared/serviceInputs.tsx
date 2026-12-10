import { MouseEvent, useState } from "react";

import EmptyState from "../../components/EmptyState/EmptyState";
import SelectField from "../../components/Fields/SelectField/SelectField";
import TextArea from "../../components/Fields/TextArea/TextArea";
import { Icon } from "../../components/Icon/Icon";
import Input from "../../components/Input/Input";
import MenuItem from "../../components/Menu/MenuItem";
import SelectListFooter from "../../components/SelectList/SelectListFooter";
import SelectListItem from "../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../components/SelectList/SelectListItemGroup";
import { SERVICES } from "../../data/db";
import { Service } from "../../data/db/types";
import NewServiceForm from "../NewServiceForm/NewServiceForm";
import { InheritedFrom, inheritedHelpText } from "./inheritedFrom";
import { PRIORITY_OPTIONS, priorityOf } from "./priority";
import { SelectPopoverList, useSelectPopover } from "./selectPopover";

import styles from "./serviceInputs.module.scss";

/** A job priority: 1 Urgent … 4 Low; null = "No priority". */
export type Priority = 1 | 2 | 3 | 4;

// The job's "Details" inputs — ONE build for the New job form's "Details"
// module (Figma 17204-60160) and the Job Details "Service" edit Dialog, both
// versions (original 21745-41443 and job walk 30898-52391). Daniel,
// 2026-12-04: "Job Details should inherit all these inputs". Type is not here:
// it is TypeInput (NewJobSeriesForm/Job), and the job walk has its own options.
//
// 1. Reason for call — required TextArea, no limit, autocorrect ON (24317-18443).
// 2. Service — required single select over the shared "Services" list
//    (Select-Lists 13008-1643): A→Z, search only past 8 services, caption-only
//    "No services match" / "No services", "Add service" footer → the shared
//    New service form; the created service is picked (24317-18594).
// 3. Priority — the shared Priority list (13012-3474); pre-filled from the
//    service's default with a help text that hides once the user changes it
//    (21162-48794).
// 4. Tech instructions — optional TextArea with a hint (19146-101220).

/** The Services list shows its search only with MORE than this many services. */
const SERVICE_SEARCH_AFTER = 8;

// Services created in the session (any form) — module scope, like sources and
// labels, so a service added in one form is listed in the other.
const sessionServices: Service[] = [];

/** Every service: the database's plus the ones created in this session, A→Z. */
export const allServices = (): Service[] => [...SERVICES, ...sessionServices].sort((a, b) => a.name.localeCompare(b.name));

/** The whole service record (db or session-created). */
export const serviceOf = (serviceId: string | null): Service | undefined =>
  serviceId != null ? allServices().find((row) => row.id === serviceId) : undefined;

/** A service's name (db or session-created). */
export const serviceNameOf = (serviceId: string | null): string | undefined => serviceOf(serviceId)?.name;

/** The service with this NAME — Job Details keeps the service by name. */
export const serviceByName = (name: string): Service | undefined => allServices().find((row) => row.name === name);

export const TECH_INSTRUCTIONS_HINT =
  "Notes specific to this service. e.g. 'Ask client about replacing the unit.' or 'Make sure to collect payment on site.'";

/** Figma 21162-48794 (exact copy). */
export const PRIORITY_PREFILLED_HELP = "Pre-filled based on the service default priority";

/** A priority's icon — every glyph in the same 14×14 box; only Urgent is tinted. */
export function PriorityIcon({ priority }: { priority: Priority | null }) {
  const def = priorityOf(priority);
  return (
    <Icon icon={def.icon} pack={def.pack} size={14} container="square" className={def.isUrgent ? styles.urgent : undefined} />
  );
}

export function ReasonForCallInput({
  value,
  onChange,
  showErrors = false,
}: {
  value: string;
  onChange: (value: string) => void;
  showErrors?: boolean;
}) {
  return (
    <Input label="Reason for call">
      <TextArea value={value} onChange={(event) => onChange(event.target.value)} isValid={!(showErrors && value.trim() === "")} />
    </Input>
  );
}

export function TechInstructionsInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Input label="Tech instructions" labelCondition="optional" labelHintContent={TECH_INSTRUCTIONS_HINT}>
      <TextArea value={value} onChange={(event) => onChange(event.target.value)} />
    </Input>
  );
}

export function ServiceInput({
  value,
  onPick,
  inheritedFrom,
  mobile,
  showErrors = false,
}: {
  /** The picked service's id, or null. */
  value: string | null;
  /** A service was picked from the list, or created with "Add service". */
  onPick: (service: Service) => void;
  /** The service is the parent estimate's or the recalled job's: read-only, with a help text. */
  inheritedFrom?: InheritedFrom;
  mobile: boolean;
  showErrors?: boolean;
}) {
  const pop = useSelectPopover(mobile);
  const [newServiceOpen, setNewServiceOpen] = useState(false);
  const services = allServices();
  const service = serviceOf(value);

  const openNewService = () => {
    pop.close();
    setNewServiceOpen(true);
  };

  if (inheritedFrom != null) {
    return (
      <Input label="Service" helpText={inheritedHelpText(inheritedFrom)}>
        <SelectField value={service?.name} readOnly />
      </Input>
    );
  }

  return (
    <>
      <Input label="Service">
        <SelectField
          value={service?.name}
          open={pop.open}
          isValid={!(showErrors && service == null)}
          onClick={(event: MouseEvent<HTMLDivElement>) => pop.toggle(event.currentTarget)}
        />
      </Input>

      {/* The drawer title follows the field label ("Service"), not the
          list doc's "Services". */}
      <SelectPopoverList
        pop={pop}
        mobile={mobile}
        title="Service"
        searchable={services.length > SERVICE_SEARCH_AFTER}
        searchPlaceholder="Service..."
        noResultsState={<EmptyState caption="No services match" />}
        state={services.length === 0 ? "empty" : "default"}
        emptyState={{ caption: "No services" }}
        footer={
          <SelectListFooter>
            <MenuItem
              label="Add service"
              slotLeft={<Icon icon="plus" pack="regular" size={14} container="square" />}
              onClick={openNewService}
            />
          </SelectListFooter>
        }
      >
        <SelectListItemGroup>
          {services.map((row) => (
            <SelectListItem
              key={row.id}
              variant="default"
              label={row.name}
              selected={value === row.id}
              onClick={() => {
                onPick(row);
                pop.close();
              }}
            />
          ))}
        </SelectListItemGroup>
      </SelectPopoverList>

      <NewServiceForm
        open={newServiceOpen}
        onClose={() => setNewServiceOpen(false)}
        onCreated={(created) => {
          sessionServices.push(created);
          onPick(created);
        }}
        breakpoint={mobile ? "mobile" : "desktop"}
      />
    </>
  );
}

export function PriorityInput({
  value,
  onChange,
  isPrefilled,
  mobile,
}: {
  value: Priority | null;
  onChange: (value: Priority | null) => void;
  /** Still the service's default, never changed by the user → the help text. */
  isPrefilled: boolean;
  mobile: boolean;
}) {
  const pop = useSelectPopover(mobile);
  return (
    <>
      <Input label="Priority" helpText={isPrefilled ? PRIORITY_PREFILLED_HELP : undefined}>
        <SelectField
          value={priorityOf(value).label}
          slotLeft={<PriorityIcon priority={value} />}
          open={pop.open}
          onClick={(event: MouseEvent<HTMLDivElement>) => pop.toggle(event.currentTarget)}
        />
      </Input>
      <SelectPopoverList pop={pop} mobile={mobile} title="Priority">
        <SelectListItemGroup>
          {PRIORITY_OPTIONS.map((option) => (
            <SelectListItem
              key={priorityOf(option).label}
              variant="default"
              label={priorityOf(option).label}
              slotLeft={<PriorityIcon priority={option} />}
              selected={value === option}
              onClick={() => {
                onChange(option);
                pop.close();
              }}
            />
          ))}
        </SelectListItemGroup>
      </SelectPopoverList>
    </>
  );
}

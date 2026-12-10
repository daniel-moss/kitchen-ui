import { MouseEvent } from "react";

import Card from "../../../components/Card/Card";
import SelectField from "../../../components/Fields/SelectField/SelectField";
import FormModule from "../../../components/FormModule/FormModule";
import IconButton from "../../../components/IconButton/IconButton";
import Input from "../../../components/Input/Input";
import ListItem from "../../../components/ListItem/ListItem";
import HoverTooltip from "../../../components/Tooltip/HoverTooltip";
import { clientById, clientContactsOf, locationById, locationContactsOf } from "../../../data/db";
import { ContactRecord } from "../../../data/db/types";
import ContactsSelectList, {
  ContactOption,
  ContactOptionGroup,
  contactAvatar,
  contactCaption,
  contactPlaceholder,
  sortContacts,
} from "../../shared/ContactsSelectList";
import { useSelectPopover } from "../../shared/selectPopover";

import { JobContactsModuleProps, SelectedContact } from "./JobContactsModule.types";
import styles from "./JobContactsModule.module.scss";

// The "Job Contacts" module of the "New Job" form (Figma 19088-101057): two
// optional contact picks. The list is the shared ContactsSelectList — the one
// build Job Details and Send summary use too, so a change to it reaches them.
// Job reporter gets the Billing client group (when billing differs); Site
// supervisor never does. The selected CARD is the interactive surface (Contact
// side panel — no-op); a contact missing BOTH phone and email gets the warning
// treatment, its "Edit" opening the same panel (no-op).

type ContactRow = ContactOption & SelectedContact;

const hasIssues = (contact: SelectedContact) => !contact.phone && !contact.email;

/** A db group → the list rows, sorted the shared way. */
const toRows = (rows: ContactRecord[], primaryId?: string): ContactRow[] =>
  sortContacts(rows, primaryId).map((row) => ({
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    avatar: row.avatar,
    isPrimary: row.id === primaryId,
  }));

type ContactGroup = ContactOptionGroup<ContactRow>;

function ContactField({
  label,
  value,
  onChange,
  groups,
  mobile,
}: {
  label: string;
  value: SelectedContact | null;
  onChange: (contact: SelectedContact | null) => void;
  groups: ContactGroup[];
  mobile: boolean;
}) {
  // The contact fields sit low in the form — the list opens ABOVE the field
  // (Daniel, 2026-09-08).
  const pop = useSelectPopover(mobile, "above");
  const issues = value ? hasIssues(value) : false;

  return (
    <>
      <div className={styles.stack}>
        <Input label={label} labelCondition="optional">
          <SelectField
            value={value?.name}
            slotLeft={value ? contactAvatar(value, "xs") : undefined}
            open={pop.open}
            onClick={(event: MouseEvent<HTMLDivElement>) => pop.toggle(event.currentTarget)}
          />
        </Input>
        {value && (
          <Card
            padding={4}
            onClick={() => {}}
            status={issues ? "warning" : undefined}
            banner={issues ? { children: "No contact methods", ctaLabel: "Edit" } : undefined}
          >
            <ListItem
              variant="titleCaption"
              title={value.name || contactPlaceholder("No Name")}
              caption={contactCaption(value)}
              avatar={contactAvatar(value, "xl")}
              slotRight={
                <HoverTooltip text="Remove">
                  <IconButton
                    icon="xmark"
                    variant="muted"
                    size="md"
                    aria-label={`Remove ${value.name ?? "contact"}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onChange(null);
                    }}
                  />
                </HoverTooltip>
              }
            />
          </Card>
        )}
      </div>

      <ContactsSelectList
        presentation={{ kind: "popover", pop }}
        mobile={mobile}
        title={label}
        groups={groups}
        isSelected={(contact) => value?.id != null && value.id === contact.id}
        onPick={(contact) => onChange(contact)}
      />
    </>
  );
}

export default function JobContactsModule({
  value,
  onChange,
  locationId,
  clientId,
  billingClientId,
  mobile,
}: JobContactsModuleProps) {
  const client = clientId ? clientById(clientId) : undefined;
  const location = locationId ? locationById(locationId) : undefined;
  const billingClient = billingClientId && billingClientId !== clientId ? clientById(billingClientId) : undefined;

  const clientGroup: ContactGroup = {
    label: "Service client",
    contacts: clientId ? toRows(clientContactsOf(clientId), client?.primaryContactId) : [],
  };
  const locationGroup: ContactGroup = {
    label: "Service location",
    contacts: locationId ? toRows(locationContactsOf(locationId), location?.primaryContactId) : [],
  };
  // Billing-client contacts join the JOB REPORTER list only, and only when
  // the payer differs from the service client (the dev notes).
  const billingGroup: ContactGroup | null = billingClient
    ? { label: "Billing client", contacts: toRows(clientContactsOf(billingClient.id), billingClient.primaryContactId) }
    : null;

  const reporterGroups = billingGroup ? [clientGroup, locationGroup, billingGroup] : [clientGroup, locationGroup];
  const supervisorGroups = [clientGroup, locationGroup];

  return (
    <FormModule title="Job contacts">
      <div className={styles.fields}>
        <ContactField
          label="Job reporter"
          value={value.reporter}
          onChange={(contact) => onChange({ ...value, reporter: contact })}
          groups={reporterGroups}
          mobile={mobile}
        />
        <ContactField
          label="Site supervisor"
          value={value.siteSupervisor}
          onChange={(contact) => onChange({ ...value, siteSupervisor: contact })}
          groups={supervisorGroups}
          mobile={mobile}
        />
      </div>
    </FormModule>
  );
}

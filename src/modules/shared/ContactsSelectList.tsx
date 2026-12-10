import { ReactNode } from "react";

import AvatarUser from "../../components/Avatar/AvatarUser";
import EmptyState from "../../components/EmptyState/EmptyState";
import GroupLabel from "../../components/GroupLabel/GroupLabel";
import { Icon } from "../../components/Icon/Icon";
import IconButton from "../../components/IconButton/IconButton";
import MenuItem from "../../components/Menu/MenuItem";
import SelectList from "../../components/SelectList/SelectList";
import SelectListFooter from "../../components/SelectList/SelectListFooter";
import SelectListItem from "../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../components/SelectList/SelectListItemGroup";
import HoverTooltip from "../../components/Tooltip/HoverTooltip";
import { TEXT_SEPARATOR } from "../../utils/textSeparator";

import { SelectPopover, SelectPopoverList } from "./selectPopover";
import styles from "./ContactsSelectList.module.scss";

// The contacts picker — THE one build of the job-contact SelectList. Its
// source is the New Job form's "Job contacts" module (Figma file
// QtcqFYKY3rwgAS9QTxEHlU, section 19088-101057; list 17184-50026). Every
// place that picks job contacts opens it, so a change here reaches all of
// them (Daniel, 2026-12-05):
// - New Job form — "Job reporter" / "Site supervisor" fields (inline card on
//   desktop, drawer on mobile), single-select.
// - Job Details — "Change …" / "Add" on a contact role (dialog on desktop,
//   drawer on mobile), single-select.
// - Send summary — "Contacts" per channel, multi-select; the row caption
//   shows only that channel's detail (the caller's `caption`).
//
// The list itself, the same everywhere:
// - groups in the caller's order (Service client, Service location, and the
//   Billing client only when it differs — the caller decides which groups);
// - inside a group: the primary contact on top (crown), the rest A→Z,
//   nameless contacts last — `sortContacts`;
// - each group header has a "+" ("Add contact" tooltip) that opens a New
//   contact form, and the footer "Add job contact" opens the New ephemeral
//   contact form — both forms live in another design file, so no-ops;
// - an empty group reads "No contacts"; an unmatched search reads "No
//   contacts match"; with no contacts in ANY group there is nothing to
//   search, so the search bar is hidden (Figma "No Results").

export interface ContactOption {
  /** db contact id. */
  id: string;
  name?: string;
  phone?: string;
  email?: string;
  /** Portrait path; without one the avatar shows initials. */
  avatar?: string;
  isPrimary?: boolean;
}

export interface ContactOptionGroup<T extends ContactOption> {
  /** The GroupLabel copy — "Service client", "Service location", "Billing client". */
  label: string;
  /** Already sorted — build it with `sortContacts`. */
  contacts: T[];
}

/** Primary contact on top, the rest A→Z, nameless contacts last (Figma dev note on 17184-50566). */
export function sortContacts<T extends { id: string; name?: string }>(rows: T[], primaryId?: string): T[] {
  return [...rows].sort((a, b) => {
    if (a.id === primaryId) return -1;
    if (b.id === primaryId) return 1;
    if (!a.name !== !b.name) return a.name ? -1 : 1;
    return (a.name ?? "").localeCompare(b.name ?? "");
  });
}

export const contactInitials = (name?: string) =>
  (name ?? "")
    .split(" ")
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2) || "?";

/** The contact's avatar — photo, or initials without one; the crown on the primary. */
export const contactAvatar = (contact: Pick<ContactOption, "name" | "avatar" | "isPrimary">, size: "xs" | "xl") =>
  contact.avatar ? (
    <AvatarUser size={size} imageSrc={contact.avatar} isPrimary={contact.isPrimary} />
  ) : (
    <AvatarUser size={size} content="letters" characters={contactInitials(contact.name)} isPrimary={contact.isPrimary} />
  );

/** A missing value in a row, in the placeholder colour (the ListItem Template copy doc). */
export const contactPlaceholder = (text: string): ReactNode => <span className={styles.placeholder}>{text}</span>;

/** "phone · email", with "No Phone number" / "No Email address" for a missing one. */
export const contactCaption = (contact: Pick<ContactOption, "phone" | "email">): ReactNode => (
  <>
    {contact.phone ?? contactPlaceholder("No Phone number")}
    {TEXT_SEPARATOR}
    {contact.email ?? contactPlaceholder("No Email address")}
  </>
);

type Presentation =
  /** Opened from a field: inline card on desktop, drawer on mobile. */
  | { kind: "popover"; pop: SelectPopover }
  /** Opened from a menu or button: dialog on desktop, drawer on mobile. */
  | { kind: "dialog"; open: boolean; onClose: () => void };

interface ContactsSelectListProps<T extends ContactOption> {
  presentation: Presentation;
  mobile: boolean;
  title: string;
  groups: ContactOptionGroup<T>[];
  isSelected: (contact: T) => boolean;
  onPick: (contact: T) => void;
  multiSelect?: boolean;
  /** Row caption. Default "phone · email" (`contactCaption`). */
  caption?: (contact: T) => ReactNode;
  /** Default "Contact...". */
  searchPlaceholder?: string;
  /** Text the search matches. Default name, phone and email. */
  searchText?: (contact: T) => string;
}

export default function ContactsSelectList<T extends ContactOption>({
  presentation,
  mobile,
  title,
  groups,
  isSelected,
  onPick,
  multiSelect,
  caption = contactCaption,
  searchPlaceholder = "Contact...",
  searchText = (c) => [c.name, c.phone, c.email].filter(Boolean).join(" "),
}: ContactsSelectListProps<T>) {
  const hasContacts = groups.some((group) => group.contacts.length > 0);

  const footer = (
    <SelectListFooter>
      <MenuItem
        label="Add job contact"
        slotLeft={<Icon icon="plus" pack="regular" size={14} container="square" />}
        onClick={() => {}}
      />
    </SelectListFooter>
  );

  const body = groups.map((group, index) => (
    <SelectListItemGroup
      key={group.label}
      emptyCaption="No contacts"
      divider={index < groups.length - 1}
      label={
        <GroupLabel
          variant="primary"
          label={group.label}
          slotRight={
            <HoverTooltip text="Add contact">
              <IconButton icon="plus" variant="ghost" size="md" aria-label={`Add ${group.label} contact`} onClick={() => {}} />
            </HoverTooltip>
          }
        />
      }
    >
      {group.contacts.map((contact) => (
        <SelectListItem
          key={contact.id}
          variant="object"
          multiSelect={multiSelect}
          label={contact.name || contactPlaceholder("No Name")}
          caption={caption(contact)}
          avatar={contactAvatar(contact, "xl")}
          searchText={searchText(contact)}
          selected={isSelected(contact)}
          onClick={() => onPick(contact)}
        />
      ))}
    </SelectListItemGroup>
  ));

  const shared = {
    title,
    multiSelect,
    searchable: hasContacts,
    searchPlaceholder,
    noResultsState: <EmptyState caption="No contacts match" />,
    footer,
  };

  return presentation.kind === "popover" ? (
    <SelectPopoverList pop={presentation.pop} mobile={mobile} {...shared}>
      {body}
    </SelectPopoverList>
  ) : (
    <SelectList
      variant="dialog"
      breakpoint={mobile ? "mobile" : "desktop"}
      open={presentation.open}
      onClose={presentation.onClose}
      {...shared}
    >
      {body}
    </SelectList>
  );
}

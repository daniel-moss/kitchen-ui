import AvatarClient from "../../components/Avatar/AvatarClient";
import AvatarLocation from "../../components/Avatar/AvatarLocation";
import GroupLabel from "../../components/GroupLabel/GroupLabel";
import { Icon } from "../../components/Icon/Icon";
import IconButton from "../../components/IconButton/IconButton";
import MenuItem from "../../components/Menu/MenuItem";
import SelectListFooter from "../../components/SelectList/SelectListFooter";
import HoverTooltip from "../../components/Tooltip/HoverTooltip";
import { CLIENTS, LOCATIONS } from "../../data/db";
import { Client, Location } from "../../data/db/types";
import { locationAddress } from "../NewJobSeriesForm/Job/newJobData";

import ActiveInactiveList, { ActiveInactivePresentation } from "./ActiveInactiveList";
import { contactPlaceholder } from "./ContactsSelectList";

// The "Locations" picker — THE one build of the service-location SelectList
// (Figma file XBFKW2ThcuVxPbQQHw1XY2, 13031-14945). Daniel, 2026-12-05: it is
// reused across the app.
//
// - Locations grouped by their client; clients A→Z, locations A→Z by
//   address. Only service clients (the demo db has no billing-only clients).
// - A location has no active state of its own: it is inactive when its CLIENT
//   is (Daniel). An inactive client's group carries the "Inactive" caption
//   and no "+"; its rows are disabled. When they show: ActiveInactiveList.
// - Row: the address as the title, the location name as the caption ("No
//   Location name" placeholder when it has none).
// - With the create permission: each active group's "+" ("Add location"
//   tooltip) opens the New location form for that client, and the footer
//   "Add location" first asks which client (the "Service clients" list).

/** The list row sort key: the address, falling back to the name. */
const sortKey = (location: Location) => locationAddress(location) || location.name || "";

interface LocationsSelectListProps {
  presentation: ActiveInactivePresentation;
  mobile: boolean;
  /** Default "Locations". A form passes the label of the field that opens it. */
  title?: string;
  /** The pool. Default: the database's — a page that creates locations passes its own. */
  locations?: Location[];
  selectedId?: string;
  onPick: (location: Location, client: Client) => void;
  /** A group's "+". Undefined = no create permission (with `onAddLocation`). */
  onAddForClient?: (client: Client) => void;
  /** The footer's "Add location". Undefined = no create permission. */
  onAddLocation?: () => void;
}

export default function LocationsSelectList({
  presentation,
  mobile,
  title = "Locations",
  locations = LOCATIONS,
  selectedId,
  onPick,
  onAddForClient,
  onAddLocation,
}: LocationsSelectListProps) {
  const clients = [...CLIENTS].sort((a, b) => a.name.localeCompare(b.name));

  const groups = clients.map((client) => ({
    key: client.id,
    isActive: client.isActive,
    label: (
      <GroupLabel
        variant="primary"
        label={client.name}
        slotLeft={<AvatarClient size="sm" />}
        caption={client.isActive ? undefined : "Inactive"}
        slotRight={
          client.isActive && onAddForClient ? (
            <HoverTooltip text="Add location">
              <IconButton
                icon="plus"
                variant="ghost"
                size="md"
                aria-label={`Add location for ${client.name}`}
                onClick={() => onAddForClient(client)}
              />
            </HoverTooltip>
          ) : undefined
        }
      />
    ),
    options: locations
      .filter((location) => location.clientId === client.id)
      .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
      .map((location) => ({
        id: location.id,
        label: locationAddress(location),
        caption: location.name ?? contactPlaceholder("No Location name"),
        avatar: <AvatarLocation size="xl" />,
        searchText: `${client.name} ${location.name ?? ""} ${locationAddress(location)}`,
      })),
  }));

  const pick = (id: string) => {
    const location = locations.find((row) => row.id === id);
    const client = clients.find((row) => row.id === location?.clientId);
    if (location && client) onPick(location, client);
  };

  return (
    <ActiveInactiveList
      presentation={presentation}
      mobile={mobile}
      title={title}
      searchPlaceholder="Location..."
      noun="locations"
      noPermissionSuffix=". Ask an admin to add a location."
      groups={groups}
      selectedId={selectedId}
      onPick={pick}
      footer={
        onAddLocation ? (
          <SelectListFooter>
            <MenuItem
              label="Add location"
              slotLeft={<Icon icon="plus" pack="regular" size={14} container="square" />}
              onClick={onAddLocation}
            />
          </SelectListFooter>
        ) : undefined
      }
    />
  );
}

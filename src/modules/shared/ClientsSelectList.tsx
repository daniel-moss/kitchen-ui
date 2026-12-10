import AvatarClient from "../../components/Avatar/AvatarClient";
import GroupLabel from "../../components/GroupLabel/GroupLabel";
import { Icon } from "../../components/Icon/Icon";
import MenuItem from "../../components/Menu/MenuItem";
import SelectListFooter from "../../components/SelectList/SelectListFooter";
import { CLIENTS } from "../../data/db";
import { Client } from "../../data/db/types";
import { joinWithSeparator } from "../../utils/textSeparator";

import ActiveInactiveList, { ActiveInactivePresentation } from "./ActiveInactiveList";

// The "Clients" picker — THE one build of the client SelectList (Figma file
// XBFKW2ThcuVxPbQQHw1XY2, 13031-15457). Daniel, 2026-12-05: it is reused
// across the app.
//
// - Clients A→Z; row = name + "Type  ·  Industry", the client avatar.
// - Inactive clients show under an "Inactive" group, disabled, only when no
//   active client exists or matches the search (ActiveInactiveList).
// - The caller names the list and its footer: the plain list is "Clients" /
//   "Add client"; the Locations list's "Add location" opens it as "Service
//   clients" with a caption and "Add service client".
// - `excludeIds` leaves clients out of the list (the Billing client list
//   leaves out the service client).

interface ClientsSelectListProps {
  presentation: ActiveInactivePresentation;
  mobile: boolean;
  /** Default "Clients". */
  title?: string;
  caption?: string;
  /** Default "Add client". */
  addLabel?: string;
  /** The footer action. Undefined = no create permission. */
  onAdd?: () => void;
  /** Clients left out of the list. */
  excludeIds?: Iterable<string>;
  selectedId?: string;
  onPick: (client: Client) => void;
}

export default function ClientsSelectList({
  presentation,
  mobile,
  title = "Clients",
  caption,
  addLabel = "Add client",
  onAdd,
  excludeIds = [],
  selectedId,
  onPick,
}: ClientsSelectListProps) {
  const excluded = new Set(excludeIds);
  const sorted = CLIENTS.filter((client) => !excluded.has(client.id)).sort((a, b) => a.name.localeCompare(b.name));
  const option = (client: Client) => ({
    id: client.id,
    label: client.name,
    caption: joinWithSeparator(client.clientType, client.industryType),
    avatar: <AvatarClient size="xl" />,
    searchText: client.name,
  });

  return (
    <ActiveInactiveList
      presentation={presentation}
      mobile={mobile}
      title={title}
      caption={caption}
      searchPlaceholder="Client..."
      noun="clients"
      noPermissionSuffix=". Ask an admin to add a client."
      groups={[
        { key: "active", isActive: true, options: sorted.filter((c) => c.isActive).map(option) },
        {
          key: "inactive",
          isActive: false,
          label: <GroupLabel variant="primary" label="Inactive" />,
          options: sorted.filter((c) => !c.isActive).map(option),
        },
      ]}
      selectedId={selectedId}
      onPick={(id) => {
        const client = CLIENTS.find((row) => row.id === id);
        if (client) onPick(client);
      }}
      footer={
        onAdd ? (
          <SelectListFooter>
            <MenuItem label={addLabel} slotLeft={<Icon icon="plus" pack="regular" size={14} container="square" />} onClick={onAdd} />
          </SelectListFooter>
        ) : undefined
      }
    />
  );
}

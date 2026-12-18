import { MouseEvent, useState } from "react";

import AlertBanner from "../../../components/AlertBanner/AlertBanner";
import AvatarClient from "../../../components/Avatar/AvatarClient";
import Card from "../../../components/Card/Card";
import SelectField from "../../../components/Fields/SelectField/SelectField";
import Input from "../../../components/Input/Input";
import FormModule from "../../../components/FormModule/FormModule";
import ListItem from "../../../components/ListItem/ListItem";
import ListItemSlotIcon from "../../../components/ListItem/ListItemSlotIcon";
import { clientById } from "../../../data/db";
import { Client } from "../../../data/db/types";
import NewLocationForm from "../../NewLocationForm/NewLocationForm";
import { NewLocation } from "../../NewLocationForm/NewLocationForm.types";
import ChangeLocationPrompt from "../../shared/ChangeLocationPrompt";
import ClientsSelectList from "../../shared/ClientsSelectList";
import LocationsSelectList from "../../shared/LocationsSelectList";
import { inheritedHelpText } from "../../shared/inheritedFrom";
import { useSelectPopover } from "../../shared/selectPopover";

import { LocationModuleProps, SelectedLocation } from "./LocationModule.types";
import { clientIssues, locationAddress, locationLine } from "./newJobData";
import styles from "./LocationModule.module.scss";

// The "Service location" module of the "New Job" form (Figma
// QtcqFYKY3rwgAS9QTxEHlU, section 15504-55246, redesigned 2026-12-05):
// - an info AlertBanner in the header; dismissing it is remembered and
//   brings the title's hint trigger instead;
// - the field opens the shared "Locations" list (modules/shared) — inline on
//   desktop, drawer on mobile; its "Add location" first asks which client
//   (the shared "Clients" list, as "Service clients"); a created location is
//   selected automatically;
// - the field reads "Name  ·  Address"; the Card under it shows the client
//   as the title and "Name  ·  Address" as the caption (wraps). A client with
//   issues turns it into the warning Card. The Card and its "Review" open the
//   Location side panel, which Kitchen UI does not have yet — non-interactive;
// - changing a location asks "Change location?" ONLY when the change would
//   update or clear something (the form's `updatedBy`).

const TIP = "Pick the location where the work happens. You can add who called and who pays later.";

// Dismissing the tip hides it FOREVER (Daniel, 2026-09-07) — it is a lasting
// user choice, not form data. Module scope survives step switches (the module
// unmounts between steps) and form reopens; a page reload starts fresh, which
// is right for user-testing sessions.
let tipDismissedForever = false;

export default function LocationModule({ value, onChange, updatedBy, isValid = true, inheritedFrom, mobile }: LocationModuleProps) {
  const [tipDismissed, setTipDismissed] = useState(tipDismissedForever);
  const pop = useSelectPopover(mobile);
  const [clientPickerOpen, setClientPickerOpen] = useState(false);
  const [newLocationClient, setNewLocationClient] = useState<Client | null>(null);
  const [pending, setPending] = useState<{ next: SelectedLocation; fields: string[] } | null>(null);

  const valueClient = value?.clientId ? clientById(value.clientId) : undefined;
  const issues = valueClient ? clientIssues(valueClient) : [];

  // The Prompt is the LAST step of changing a location — and only when the
  // change would update or clear filled fields. Otherwise the pick applies.
  const requestChange = (next: SelectedLocation) => {
    const fields = value && next.id !== value.id ? (updatedBy?.(next) ?? []) : [];
    if (fields.length > 0) setPending({ next, fields });
    else onChange(next);
  };

  const openNewLocation = (client: Client) => {
    pop.close();
    setClientPickerOpen(false);
    setNewLocationClient(client);
  };

  // A location created in the flow is selected automatically (Input rules, 7).
  const handleCreated = (created: NewLocation) => {
    const client = newLocationClient;
    if (!client) return;
    requestChange({
      name: created.name || undefined,
      address: locationAddress({
        street: created.street || undefined,
        unit: created.suite || undefined,
        city: created.city || undefined,
        state: created.state || undefined,
        postalCode: created.postal || undefined,
      }),
      clientId: client.id,
      clientName: client.name,
    });
  };

  const selectedCard = value && (
    <Card
      padding={4}
      onClick={() => {}}
      status={issues.length > 0 ? "warning" : undefined}
      banner={issues.length > 0 ? { children: "Your attention required", ctaLabel: "Review" } : undefined}
    >
      {/* Demo clients carry no logo, so AvatarClient falls back to its
          building icon. */}
      <ListItem
        variant="titleCaption"
        title={value.clientName}
        caption={locationLine(value.name, value.address)}
        captionLines="wrap"
        avatar={<AvatarClient size="xl" />}
        slotRight={<ListItemSlotIcon icon="angle-right" />}
      />
    </Card>
  );

  return (
    <>
      <FormModule
        title="Service location"
        titleHintContent={tipDismissed || inheritedFrom != null ? TIP : undefined}
        banner={
          !tipDismissed &&
          inheritedFrom == null && (
            <AlertBanner
              type="card"
              orientation="vertical"
              status="info"
              onDismiss={() => {
                tipDismissedForever = true;
                setTipDismissed(true);
              }}
            >
              {TIP}
            </AlertBanner>
          )
        }
      >
        <div className={styles.stack}>
          {inheritedFrom != null ? (
            <Input helpText={inheritedHelpText(inheritedFrom)}>
              <SelectField value={value ? locationLine(value.name, value.address) : undefined} readOnly />
            </Input>
          ) : (
            <SelectField
              value={value ? locationLine(value.name, value.address) : undefined}
              open={pop.open}
              isValid={isValid}
              errorMessage="Choose Service location"
              onClick={(event: MouseEvent<HTMLDivElement>) => pop.toggle(event.currentTarget)}
            />
          )}
          {selectedCard}
        </div>
      </FormModule>

      <LocationsSelectList
        presentation={{ kind: "popover", pop }}
        mobile={mobile}
        title="Service location"
        selectedId={value?.id}
        onPick={(location, client) =>
          requestChange({
            id: location.id,
            name: location.name,
            address: locationAddress(location),
            clientId: client.id,
            clientName: client.name,
          })
        }
        onAddForClient={openNewLocation}
        onAddLocation={() => {
          pop.close();
          setClientPickerOpen(true);
        }}
      />

      {/* "Add location" → which client? (the Locations list's annotation).
          "Add service client" opens the New service client form, which lives
          in another design file — a no-op here. */}
      <ClientsSelectList
        presentation={{ kind: "dialog", open: clientPickerOpen, onClose: () => setClientPickerOpen(false) }}
        mobile={mobile}
        title="Service clients"
        caption="Select client for a new service location"
        addLabel="Add service client"
        onAdd={() => {}}
        onPick={openNewLocation}
      />

      <NewLocationForm
        open={newLocationClient != null}
        onClose={() => setNewLocationClient(null)}
        client={newLocationClient?.name ?? ""}
        onCreated={handleCreated}
        breakpoint={mobile ? "mobile" : "desktop"}
      />

      <ChangeLocationPrompt
        open={pending != null}
        mobile={mobile}
        fields={pending?.fields ?? []}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) onChange(pending.next);
          setPending(null);
        }}
      />
    </>
  );
}

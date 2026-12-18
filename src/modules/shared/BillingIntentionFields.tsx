import { MouseEvent, useEffect } from "react";

import AvatarClient from "../../components/Avatar/AvatarClient";
import AvatarLocation from "../../components/Avatar/AvatarLocation";
import AvatarWarning from "../../components/Avatar/AvatarWarning";
import Card from "../../components/Card/Card";
import SelectField from "../../components/Fields/SelectField/SelectField";
import HintTrigger from "../../components/Hint/HintTrigger";
import Input from "../../components/Input/Input";
import InputHelpText from "../../components/InputHelpText/InputHelpText";
import ListItem from "../../components/ListItem/ListItem";
import ListItemSlotIcon from "../../components/ListItem/ListItemSlotIcon";
import RadioGroup from "../../components/Radio/RadioGroup";
import RadioItem from "../../components/Radio/RadioItem";
import HoverTooltip from "../../components/Tooltip/HoverTooltip";
import { clientById } from "../../data/db";
import { BillingIntention, Client } from "../../data/db/types";
import { joinWithSeparator } from "../../utils/textSeparator";

import { clientIssues, hasBillingAddress, JobBilling } from "./billing";
import ClientsSelectList from "./ClientsSelectList";
import { useSelectPopover } from "./selectPopover";

import styles from "./BillingIntentionFields.module.scss";

// THE one build of the "Billing intention" input (Figma file
// QtcqFYKY3rwgAS9QTxEHlU, 24635-42247): the New job form's module and the Job
// Details edit form both render it (Daniel, 2026-12-10). The heading, caption
// and tip belong to the New job form only.
//
// - Each option shows who it bills: the location, the service client, or the
//   "Billing client" field + the picked client's card.
// - Warnings (amber) show as soon as the client has an issue; errors (red)
//   wait for the blocked "Next" / "Save" (`showErrors`). An error marks ONE
//   option, with its text under the group — only a missing choice marks all.
// - "Bill to client" warns about a missing billing address only; the credit
//   limit counts for a different client's card.
// - The rows' side panels and "Add client" are not built yet (no-ops).

export const BILLING_INTENTION_LABELS: Record<BillingIntention | "inheritLocation", string> = {
  inheritLocation: "Inherit from location",
  location: "Bill to this location",
  client: "Bill to client",
  differentClient: "Bill to different client",
};

const TOOLTIPS: Record<BillingIntention, string> = {
  location: "The location will be responsible for the payment",
  client: "The service client will be responsible for the payment",
  differentClient: "A different client will handle the payment",
};

const optionLabel = (intention: BillingIntention) => (
  <span className={styles.labelRow}>
    {BILLING_INTENTION_LABELS[intention]}
    <span className={styles.hintBox}>
      <HoverTooltip text={TOOLTIPS[intention]} tapToShow>
        <HintTrigger />
      </HoverTooltip>
    </span>
  </span>
);

interface BillingIntentionFieldsProps<Value extends JobBilling> {
  value: Value;
  onChange: (value: Value) => void;
  /** The job's service location — drives the rows; its client is never on the Billing client list. */
  location: { address: string; name?: string; clientId?: string };
  /**
   * Adds the "Inherit from location" option with this caption — what the
   * location's default resolves to ("Bill to client"). Job Details only.
   */
  inheritCaption?: string;
  /** Show the errors — flipped by a blocked "Next" / "Save". */
  showErrors?: boolean;
  /** false closes the open Billing client list — the surrounding dialog is closing. Default true. */
  isActive?: boolean;
  /** Mobile presentation (drawer lists). */
  mobile: boolean;
}

export default function BillingIntentionFields<Value extends JobBilling>({
  value,
  onChange,
  location,
  inheritCaption,
  showErrors = false,
  isActive = true,
  mobile,
}: BillingIntentionFieldsProps<Value>) {
  const pop = useSelectPopover(mobile);
  useEffect(() => {
    if (!isActive) pop.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  const serviceClient = location.clientId ? clientById(location.clientId) : undefined;
  const noServiceAddress = serviceClient != null && !hasBillingAddress(serviceClient);
  const billingClient = value.billingClientId ? clientById(value.billingClientId) : undefined;
  const billingIssues = billingClient ? clientIssues(billingClient) : [];

  const change = (intention: Value["intention"], billingClientId: string | null) =>
    onChange({ ...value, intention, billingClientId });

  const clientError = showErrors && value.intention === "client" && noServiceAddress;
  const missingClient = showErrors && value.intention === "differentClient" && billingClient == null;
  const unfixedIssues = showErrors && value.intention === "differentClient" && billingIssues.length > 0;
  const groupError = clientError
    ? "Selected client doesn't have billing address"
    : unfixedIssues
      ? "Fix the issues or select another client"
      : undefined;

  const clientCaption = (client: Client) => joinWithSeparator(client.clientType, client.industryType);

  const options = [
    ...(inheritCaption != null
      ? [
          <RadioItem
            key="inheritLocation"
            value="inheritLocation"
            label={BILLING_INTENTION_LABELS.inheritLocation}
            caption={inheritCaption}
          />,
        ]
      : []),
    <RadioItem
      key="location"
      value="location"
      label={optionLabel("location")}
      contentPadded={false}
      content={
        <div className={styles.rowPad}>
          <ListItem
            variant="titleCaption"
            title={location.address}
            titleLines="wrap"
            caption={location.name || <span className={styles.placeholderText}>No Location name</span>}
            avatar={<AvatarLocation size="xl" />}
            slotRight={<ListItemSlotIcon icon="angle-right" />}
            isClickable
            onClick={() => {}}
          />
        </div>
      }
    />,
    <RadioItem
      key="client"
      value="client"
      label={optionLabel("client")}
      error={clientError}
      contentPadded={false}
      content={
        serviceClient && (
          <div className={styles.rowPad}>
            <ListItem
              variant="titleCaption"
              title={serviceClient.name}
              caption={
                noServiceAddress ? (
                  <span className={styles.warningText}>No billing address</span>
                ) : (
                  clientCaption(serviceClient)
                )
              }
              avatar={noServiceAddress ? <AvatarWarning size="xl" /> : <AvatarClient size="xl" />}
              slotRight={<ListItemSlotIcon icon="angle-right" />}
              isClickable
              onClick={() => {}}
            />
          </div>
        )
      }
    />,
    <RadioItem
      key="differentClient"
      value="differentClient"
      label={optionLabel("differentClient")}
      error={missingClient || unfixedIssues}
      content={
        <div className={styles.stack}>
          <Input label="Billing client">
            <SelectField
              value={billingClient?.name}
              open={pop.open}
              isValid={!missingClient}
              onClick={(event: MouseEvent<HTMLDivElement>) => pop.toggle(event.currentTarget)}
            />
          </Input>
          {billingClient && (
            <Card
              padding={4}
              onClick={() => {}}
              status={billingIssues.length > 0 ? "warning" : undefined}
              banner={billingIssues.length > 0 ? { children: "Your attention required", ctaLabel: "Review" } : undefined}
            >
              <ListItem
                variant="titleCaption"
                title={billingClient.name}
                caption={clientCaption(billingClient)}
                avatar={<AvatarClient size="xl" />}
                slotRight={<ListItemSlotIcon icon="angle-right" />}
              />
            </Card>
          )}
        </div>
      }
    />,
  ];

  return (
    <>
      <div className={styles.group}>
        <RadioGroup
          value={value.intention ?? ""}
          onChange={(next) => change(next as Value["intention"], next === "differentClient" ? value.billingClientId : null)}
          isValid={!(showErrors && value.intention == null)}
          errorMessage="Choose who will be billed for the service"
        >
          {options}
        </RadioGroup>
        {groupError && (
          <InputHelpText status="error" slotLeft>
            {groupError}
          </InputHelpText>
        )}
      </div>

      {/* The "Billing client" list — the shared Clients list (Figma
          XBFKW2ThcuVxPbQQHw1XY2 13031-15457) without the service client.
          "Add client" waits for the New Client form (out of scope). */}
      <ClientsSelectList
        presentation={{ kind: "popover", pop }}
        mobile={mobile}
        title="Billing client"
        excludeIds={location.clientId ? [location.clientId] : []}
        selectedId={value.billingClientId ?? undefined}
        onPick={(client) => change("differentClient", client.id)}
        onAdd={() => {}}
      />
    </>
  );
}

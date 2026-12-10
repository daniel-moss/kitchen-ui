import { useEffect, useState } from "react";

import Button from "../../components/Button/Button";
import Dialog from "../../components/Dialog/Dialog";
import PopoverFooter from "../../components/Popover/PopoverFooter";
import { toast } from "../../components/Toast/Toaster";
import { clientById } from "../../data/db";
import { BillingIntention as DbBillingIntention } from "../../data/db/types";
import { joinWithSeparator } from "../../utils/textSeparator";
import { defaultBillingOf, isBillingValid, JobBilling } from "../shared/billing";
import BillingIntentionFields from "../shared/BillingIntentionFields";
import { JobLocation, locationCaption } from "./jobData";

// The "Billing intention" edit form of Job Details. Its options, warnings and
// errors are the New job form's (the shared BillingIntentionFields — Daniel,
// 2026-12-10: "inherited by Job details"). Two differences: the extra
// "Inherit from location" option ("Keep it for now"), and no caption or tip —
// the Dialog already has the title.

export type BillingIntention = DbBillingIntention | "inheritLocation";
export type Billing = JobBilling<BillingIntention>;

/** The picked client's name ("Bill to different client" only). */
export const billingClientName = (clientId: string | null) => (clientId == null ? "" : (clientById(clientId)?.name ?? ""));

/** What "Inherit from location" stands for: the location's default, then its client's. */
const inheritedBilling = (location: JobLocation) => defaultBillingOf(location.record.id, location.record.clientId);

/** The "Inherit from location" caption (Figma Job Details 23862-11368). */
const inheritCaptionOf = (location: JobLocation): string => {
  const { intention, billingClientId } = inheritedBilling(location);
  if (intention === "differentClient") return `Bill to ${billingClientName(billingClientId) || "different client"}`;
  return intention === "client" ? "Bill to client" : "Bill to location";
};

/**
 * The biller shown in the Details panel's Billing intention module. `kind`
 * decides the avatar (location vs client):
 *  - location        → the job's service LOCATION (the Location module's pick)
 *  - client          → the location's own client
 *  - differentClient → the chosen client
 *  - inheritLocation → whichever of those the location's default resolves to
 */
export function billingSummary(
  billing: Billing,
  location: JobLocation,
): { kind: "location" | "client"; name: string; caption: string } {
  const { intention, billingClientId } = billing.intention === "inheritLocation" ? inheritedBilling(location) : billing;
  const clientId =
    intention === "client" ? location.record.clientId : intention === "differentClient" ? billingClientId : null;
  const client = clientId == null ? undefined : clientById(clientId);
  if (client != null) {
    return { kind: "client", name: client.name, caption: joinWithSeparator(client.clientType, client.industryType) };
  }
  return { kind: "location", name: location.client, caption: locationCaption(location) };
}

interface BillingFormProps {
  open: boolean;
  onClose: () => void;
  initial: Billing;
  /** The job's service location. */
  location: JobLocation;
  onSave: (next: Billing) => void;
  mobile?: boolean;
}

export default function BillingForm({ open, onClose, initial, location, onSave, mobile = false }: BillingFormProps) {
  const [value, setValue] = useState<Billing>(initial);
  // Flipped by a blocked Save; the fields then show their errors live.
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValue(initial);
    setShowErrors(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const dirty = value.intention !== initial.intention || value.billingClientId !== initial.billingClientId;

  const save = () => {
    if (!isBillingValid(value, location.record.clientId)) {
      setShowErrors(true);
      return;
    }
    onSave(value);
    toast({ type: "success", title: '"Billing intention" module updated' });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Billing intention"
      breakpoint={mobile ? "mobile" : "desktop"}
      confirmOnDismiss={dirty}
      footer={
        <PopoverFooter
          leadingButton={
            <Button size="lg" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
        >
          <Button size="lg" variant="solid" onClick={save}>
            Save
          </Button>
        </PopoverFooter>
      }
    >
      <BillingIntentionFields
        value={value}
        onChange={setValue}
        location={{ address: location.address, name: location.name, clientId: location.record.clientId }}
        inheritCaption={inheritCaptionOf(location)}
        showErrors={showErrors}
        isActive={open}
        mobile={mobile}
      />
    </Dialog>
  );
}

import { useState } from "react";

import AlertBanner from "../../../components/AlertBanner/AlertBanner";
import FormModule from "../../../components/FormModule/FormModule";
import BillingIntentionFields from "../../shared/BillingIntentionFields";

import { BillingIntentionModuleProps } from "./BillingIntentionModule.types";

// The "Billing intention" module of the "New Job" form (Figma 17157-42112):
// who will likely be billed. Auto-populated from the picked location (wired in
// NewJobForm). The options, their warnings and errors are the shared
// BillingIntentionFields — Job Details' edit form renders the same ones; this
// module adds the heading, the caption and the tip.

const TIP =
  "Consider this a starting point for billing — it can be revised anytime during the job or when invoicing.";

// Dismissing the tip hides it forever, like the Location module's.
let tipDismissedForever = false;

export default function BillingIntentionModule({
  value,
  onChange,
  location,
  showErrors = false,
  mobile,
}: BillingIntentionModuleProps) {
  const [tipDismissed, setTipDismissed] = useState(tipDismissedForever);

  return (
    <FormModule
      title="Billing intention"
      caption="Select who will likely be billed for this service"
      titleHintContent={tipDismissed ? TIP : undefined}
      banner={
        !tipDismissed && (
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
      <BillingIntentionFields
        value={value}
        onChange={onChange}
        location={location}
        showErrors={showErrors}
        mobile={mobile}
      />
    </FormModule>
  );
}

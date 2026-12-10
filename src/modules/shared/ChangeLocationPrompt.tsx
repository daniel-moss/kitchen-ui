import Prompt from "../../components/Prompt/Prompt";

import styles from "./ChangeLocationPrompt.module.scss";

// The "Change location?" prompt — one build for the New job form and Job
// Details (Figma QtcqFYKY3rwgAS9QTxEHlU, 23809-16985). "Updated", not
// "cleared": the billing intention is re-picked, the rest is cleared (Daniel,
// 2026-12-05). The caller lists only the fields the change really affects,
// and skips the prompt when there are none.

interface ChangeLocationPromptProps {
  open: boolean;
  mobile: boolean;
  /** The affected fields, in the Figma order. */
  fields: string[];
  onCancel: () => void;
  onConfirm: () => void;
}

export default function ChangeLocationPrompt({ open, mobile, fields, onCancel, onConfirm }: ChangeLocationPromptProps) {
  return (
    <Prompt
      open={open}
      title="Change location?"
      body={
        <div className={styles.body}>
          <p>Changing the location will update data that belongs to the current location.</p>
          <p>Will be updated</p>
          <ul>
            {fields.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      }
      cancelLabel="Cancel"
      actionLabel="Change location"
      onCancel={onCancel}
      onAction={onConfirm}
      breakpoint={mobile ? "mobile" : "desktop"}
    />
  );
}

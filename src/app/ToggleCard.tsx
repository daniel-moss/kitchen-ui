import Card from "../components/Card/Card";
import ListItem from "../components/ListItem/ListItem";
import ToggleSwitch from "../components/Toggle/ToggleSwitch";
import switchStyles from "../components/Toggle/ToggleSwitch.module.scss";

// A feature switch on the Demo settings page (Daniel, 2026-12-24): a Card
// holding a static ListItem — title, wrapping caption, the switch visual in
// the right slot. The CARD handles the interaction (a click anywhere flips
// it); the card body carries the switch's `.control` class so the card's
// hover / press drive the switch visual too, like a toggle ListItem's row.
export default function ToggleCard({
  title,
  caption,
  checked,
  onChange,
}: {
  title: string;
  caption?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Card padding={4} bodyClassName={switchStyles.control} onClick={() => onChange(!checked)}>
      <ListItem
        variant={caption != null ? "titleCaption" : "title"}
        title={title}
        {...(caption != null ? { caption, captionLines: "wrap" as const } : {})}
        slotRight={<ToggleSwitch checked={checked} />}
      />
    </Card>
  );
}

import AvatarJob from "../../../components/Avatar/AvatarJob";
import { AvatarJobStatus } from "../../../components/Avatar/AvatarJob.types";
import Card from "../../../components/Card/Card";
import ListItem from "../../../components/ListItem/ListItem";
import ListItemSlotIcon from "../../../components/ListItem/ListItemSlotIcon";
import { Job } from "../../../data/db/types";

// The "Job" Card (Figma 24662-31817): the job a recall is created from, on top
// of the Details step. It opens the Job details page in a new tab — a
// clickable no-op here, like the other cards.
export default function RecalledJobCard({ job }: { job: Job }) {
  return (
    <Card padding={4} onClick={() => {}}>
      <ListItem
        variant="titleCaptionReversed"
        caption="Recall to"
        title={job.id}
        avatar={<AvatarJob size="xl" status={job.status as AvatarJobStatus} />}
        slotRight={<ListItemSlotIcon icon="arrow-up-right" />}
      />
    </Card>
  );
}

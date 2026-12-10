import AvatarEstimate from "../../../components/Avatar/AvatarEstimate";
import { AvatarEstimateStatus } from "../../../components/Avatar/AvatarEstimate.types";
import Card from "../../../components/Card/Card";
import { CardBanner, CardStatus } from "../../../components/Card/Card.types";
import ItemTextBlock from "../../../components/ItemText/ItemText/ItemTextBlock";
import ListItem from "../../../components/ListItem/ListItem";
import ListItemSlotIcon from "../../../components/ListItem/ListItemSlotIcon";
import { downPaymentAmountsOf } from "../../../data/db";
import { Estimate } from "../../../data/db/types";
import { money } from "../../NewLaborRateForm/rateMath";

// The "Estimate" Card (Figma 24647-15619): the estimate a job is created from,
// on top of the Details step. The banner tells the down payment's state; an
// estimate that asks for none has no banner. The card opens the Estimate
// details page in a new tab — a clickable no-op here, like the other cards.

const bannerOf = (estimate: Estimate): { status: CardStatus; banner: CardBanner } | null => {
  const amounts = downPaymentAmountsOf(estimate);
  if (amounts == null) return null;
  const requested = money(amounts.requested);
  if (estimate.downPayment === "paid") {
    return { status: "success", banner: { children: `Down payment of ${requested} is paid` } };
  }
  if (estimate.downPayment === "partiallyPaid") {
    return {
      status: "warning",
      banner: { children: `Down payment is partially paid: ${money(amounts.paid)} of ${requested}` },
    };
  }
  return { status: "error", banner: { children: `Down payment of ${requested} is not paid` } };
};

export default function EstimateCard({ estimate }: { estimate: Estimate }) {
  return (
    <Card padding={4} {...bannerOf(estimate)} onClick={() => {}}>
      <ListItem
        variant="titleCaptionReversed"
        caption="From estimate"
        title={estimate.id}
        avatar={<AvatarEstimate size="xl" status={estimate.status as AvatarEstimateStatus} />}
        right={<ItemTextBlock align="right" variant="title" title={money(estimate.total)} />}
        slotRight={<ListItemSlotIcon icon="arrow-up-right" />}
      />
    </Card>
  );
}

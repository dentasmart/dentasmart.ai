import CostPageTemplate from "./CostPageTemplate";
import { targetedCostGuides } from "@shared/existingEstimateGuides";

export default function DenturesCostPage() {
  return <CostPageTemplate estimateGuide={targetedCostGuides["dentures-cost"]} />;
}

import CostPageTemplate from "./CostPageTemplate";
import { targetedCostGuides } from "@shared/existingEstimateGuides";

export default function RootCanalCostPage() {
  return <CostPageTemplate estimateGuide={targetedCostGuides["root-canal-cost"]} />;
}

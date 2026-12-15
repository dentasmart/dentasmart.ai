import CostPageTemplate from "./CostPageTemplate";
import { targetedCostGuides } from "@shared/existingEstimateGuides";

export default function DentalCrownCostPage() {
  return <CostPageTemplate estimateGuide={targetedCostGuides["dental-crown-cost"]} />;
}

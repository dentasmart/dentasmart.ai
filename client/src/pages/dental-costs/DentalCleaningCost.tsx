import CostPageTemplate from "./CostPageTemplate";
import { targetedCostGuides } from "@shared/existingEstimateGuides";

export default function DentalCleaningCostPage() {
  return <CostPageTemplate estimateGuide={targetedCostGuides["dental-cleaning-cost"]} />;
}

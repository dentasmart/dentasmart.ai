import CostPageTemplate from "./CostPageTemplate";
import { targetedCostGuides } from "@shared/existingEstimateGuides";

export default function DentalImplantCostPage() {
  return <CostPageTemplate estimateGuide={targetedCostGuides["dental-implant-cost"]} />;
}

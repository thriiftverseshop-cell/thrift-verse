export interface ProgressStepsProps {
  /** Step labels, shown in caps ("Placed", "Packed", "Shipped", "Delivered"). */
  steps: string[];
  /** Index of the step in progress; steps.length when all are done. */
  current: number;
}

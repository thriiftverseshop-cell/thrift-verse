export interface TopProductRowProps {
  /** 1 for the best seller. */
  rank: number;
  /** Product photo URL. */
  thumb?: string;
  title: string;
  /** "3 sold". */
  meta: string;
  /** Net it brought in, already formatted. */
  amount: string;
  onPress: () => void;
}

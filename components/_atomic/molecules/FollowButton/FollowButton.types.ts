export interface FollowButtonProps {
  following: boolean;
  onPress: () => void;
  /** Store name, for the spoken label ("Follow Rima Thrift"). */
  name: string;
}

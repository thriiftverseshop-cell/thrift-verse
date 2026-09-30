export interface FollowButtonProps {
  following: boolean;
  /** They already follow the viewer — reads "Follow back". */
  followsYou?: boolean;
  onPress: () => void;
  /** Store name, for the spoken label ("Follow Rima Thrift"). */
  name: string;
}

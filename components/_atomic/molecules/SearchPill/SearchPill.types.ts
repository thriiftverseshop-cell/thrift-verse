export interface SearchPillProps {
  placeholder: string;
  /** Opens the real search screen; this pill is not a text field. */
  onPress: () => void;
  accessibilityLabel?: string;
}

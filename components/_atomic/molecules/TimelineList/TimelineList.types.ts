export interface TimelineEvent {
  key: string;
  label: string;
  /** Formatted time ("Sep 12, 3:40 PM"). */
  time: string;
}

export interface TimelineListProps {
  /** Newest first. */
  events: TimelineEvent[];
}

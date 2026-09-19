export interface ReelsFeedScreenProps {
  /**
   * Open on this reel, then continue into For You. Set when the viewer tapped
   * a reel somewhere else — a profile grid, the Home rail — so one tap gets
   * them into the endless feed rather than a short scoped list.
   */
  startId?: string;
}

export interface ItemStatsLike {
  done: number;
  total: number;
  isDone: boolean;
  /** Either/or tag text ("Pick one" / "Picked: …"), if the item is an either/or. */
  choice?: string;
  /** An option its either/or did not pick (drawn faded). */
  aside?: boolean;
}

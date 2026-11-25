/**
 * The game is built for landscape (the isometric world is twice as wide as it is tall). On a phone
 * held upright we ask the player to turn it, and pause the game until they do (Shahar 25.11).
 */
export interface ViewportInfo {
  /** A touch screen is the main pointer (phone / tablet), from `(pointer: coarse)`. */
  coarsePointer: boolean;
  width: number;
  height: number;
}

export function shouldAskToRotate(v: ViewportInfo): boolean {
  return v.coarsePointer && v.height > v.width;
}

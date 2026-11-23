/** One thing to draw in the depth-sorted scene: drawn in ascending sortY order. */
export interface Drawable {
  sortY: number;
  draw: () => void;
}

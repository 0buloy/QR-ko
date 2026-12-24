/**
 * Lets the pet pull the dark mode wire. LightSwitch.tsx fills this in once the
 * wire hangs; Pet.tsx uses it.
 */
export interface Cord {
  /** The middle of the bulb, in viewport pixels. */
  bulb(): { x: number; y: number };
  /** Takes hold of the bulb. False when somebody else is pulling it. */
  grab(): boolean;
  /** Pulls it this far from where it was grabbed. */
  pull(dx: number, dy: number): void;
  /** Lets go, which flips the switch if it was pulled far enough. */
  letGo(): void;
}

export const shared: { cord?: Cord } = {};

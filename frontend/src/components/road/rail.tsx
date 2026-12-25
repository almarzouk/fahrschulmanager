import type { CSSProperties } from "react";
import { TopCar } from "./vehicles";

/** A piece of vertical road beside a list entry, painted as far as it has been driven. */
export function Rail({ fill, car, color }: { fill: number; car?: boolean; color?: string }) {
  return (
    <span className="rail" style={{ "--fill": Math.min(1, Math.max(0, fill)) } as CSSProperties} aria-hidden>
      <i />
      {car && <TopCar color={color} />}
    </span>
  );
}

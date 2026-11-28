import { Droplet } from "lucide-react";

export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark">
        <Droplet size={23} strokeWidth={2.25} aria-hidden="true" />
      </span>
      <span>
        <span className="brand-name">
          Sweety<span>.</span>
        </span>
        <span className="brand-caption">Glucose tracker</span>
      </span>
    </span>
  );
}

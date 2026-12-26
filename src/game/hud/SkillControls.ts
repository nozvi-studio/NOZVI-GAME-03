// The one gated path to a cast (MEC-007-R15): tile taps, double-taps and keys all come through here.
import type { FlowStatus } from '../flow/runFlow';
import { acceptSkillInput, skillSlotForKey } from '../input/skillKeys';

export interface SkillControlsDeps {
  status(): FlowStatus;
  /** D4-P4-R5 a DOM modal owns the keyboard while open. */
  modalOpen(): boolean;
  cast(slot: 0 | 1): void;
  /** D3-R1 denied shake and the nope sound. */
  refuse(slot: 0 | 1): void;
}

export class SkillControls {
  constructor(private readonly deps: SkillControlsDeps) {}

  use(slot: 0 | 1): void {
    if (this.acceptsInput()) this.deps.cast(slot);
  }

  /** D3-R1 tap on a locked slot: no cast. */
  denied(slot: 0 | 1): void {
    if (this.acceptsInput()) this.deps.refuse(slot);
  }

  /** MEC-007-R14 skill keys. */
  key(e: KeyboardEvent): void {
    if (this.deps.modalOpen()) return;
    const slot = skillSlotForKey(e.code, e.repeat);
    if (slot === null) return;
    e.preventDefault();
    this.use(slot);
  }

  acceptsInput(): boolean {
    return acceptSkillInput(this.deps.status());
  }
}

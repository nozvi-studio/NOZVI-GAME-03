// One frame's sim events, read in order: the run views react, the bar takes its messages, and the juice batch is built.
import type { SimEvent, SimSnapshot } from '../../core';
import type { GameBalance } from '../config/gameBalance';
import { landedCells } from '../juice/derived';
import type { JuiceInput } from '../juice/types';
import type { BarFeed } from './BarFeed';
import type { RunHud } from './RunHud';

export interface BatchReaders {
  balance: GameBalance;
  feed: BarFeed;
  hud: Pick<RunHud, 'cast' | 'shake'>;
  snapshot(): Readonly<SimSnapshot> | null;
}

export function readBatch(events: readonly SimEvent[], readers: BatchReaders): JuiceInput[] {
  const batch: JuiceInput[] = [];
  for (const e of events) {
    batch.push(e);
    readForViews(e, batch, readers);
    readers.feed.take(e, batch);
  }
  return batch;
}

/** What an event does to the run views and to the batch, apart from the bar messages. */
function readForViews(e: SimEvent, batch: JuiceInput[], { balance, hud, snapshot }: BatchReaders): void {
  switch (e.type) {
    case 'skillUsed':
      hud.cast(e.slot);
      break;
    case 'skillRejected':
      if (e.reason !== 'empty') hud.shake(e.slot);
      break;
    case 'landed': { // MOT-3-R9 the sim event has no coordinates: read the landed cells from the current snapshot
      const s = snapshot();
      const cells = s ? landedCells(s.hazards, e.hazardType, balance.juice.events.landCellsMax) : [];
      if (cells.length) batch.push({ type: 'landedAt', hazardType: e.hazardType, cells });
      break;
    }
    default:
      break;
  }
}

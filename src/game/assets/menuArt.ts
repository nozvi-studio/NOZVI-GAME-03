// ASSET-R11 the art behind the menus comes last: a run's files first, then the skin reveal, then the Marble machine.
export interface MenuArtDeps {
  /** Joins the load of everything a run draws. */
  run(): Promise<unknown>;
  reveal(): Promise<unknown>;
  marble(): Promise<unknown>;
}

export interface MenuArt {
  /** Every player can buy a skin, so everybody gets the reveal's art. */
  background(): Promise<void>;
  /** The Marble machine can be opened: bring its art too. */
  warmMarble(): Promise<void>;
}

export function createMenuArt({ run, reveal, marble }: MenuArtDeps): MenuArt {
  const background = async (): Promise<void> => { await run(); await reveal(); };
  return {
    background,
    async warmMarble() { await background(); await marble(); },
  };
}

// Runtime text loader for CSS/HTML assertions without adding @types/node to tsconfig.
const FS_MOD = 'node:fs';

export async function readRepoText(relPath: string): Promise<string> {
  const fs = (await import(/* @vite-ignore */ FS_MOD)) as { readFileSync(p: string, enc: string): string };
  return fs.readFileSync(relPath, 'utf8');
}

/** SKA-W1-R3 repo-relative paths (forward slashes) of every file under `relDir`, recursive. */
export async function listRepoFiles(relDir: string): Promise<string[]> {
  const fs = (await import(/* @vite-ignore */ FS_MOD)) as {
    readdirSync(p: string, o: { withFileTypes: true }): { name: string; isDirectory(): boolean }[];
  };
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(p); else out.push(p);
    }
  };
  walk(relDir);
  return out;
}

export async function repoFileExists(relPath: string): Promise<boolean> {
  const fs = (await import(/* @vite-ignore */ FS_MOD)) as { existsSync(p: string): boolean };
  return fs.existsSync(relPath);
}

/** SKV-R15 a repo file's raw bytes. */
export async function readRepoBytes(relPath: string): Promise<Uint8Array> {
  const fs = (await import(/* @vite-ignore */ FS_MOD)) as { readFileSync(p: string): Uint8Array };
  return fs.readFileSync(relPath);
}

/** SKA-W1-R5 names of the direct sub-folders of `relDir`. */
export async function listRepoDirs(relDir: string): Promise<string[]> {
  const fs = (await import(/* @vite-ignore */ FS_MOD)) as {
    readdirSync(p: string, o: { withFileTypes: true }): { name: string; isDirectory(): boolean }[];
  };
  return fs.readdirSync(relDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
}

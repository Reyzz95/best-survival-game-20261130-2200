// Emberfall hand-in: ship only the offline game and its real browser captures.
// Run with Node 22.18+; MAKEFUN_OUTPUT_DIR overrides the grader's /output.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
try {
  const backToSource = relative(output, root);
  if (backToSource === '' || (!backToSource.startsWith('..') && !isAbsolute(backToSource))) {
    throw new Error('Choose an output folder separate from the source repository.');
  }
  for (const protectedFolder of ['game', 'screenshots', 'vendor']) {
    const inside = relative(join(root, protectedFolder), output);
    if (inside === '' || (!inside.startsWith('..') && !isAbsolute(inside))) {
      throw new Error('Output must not be inside game/, screenshots/, or vendor/.');
    }
  }
  for (const required of ['game/index.html', 'screenshots']) {
    if (!existsSync(join(root, required))) throw new Error(`Required entry file is missing: ${required}`);
  }
  const captures = readdirSync(join(root, 'screenshots')).filter(name => !name.startsWith('.'));
  if (captures.length < 3 || captures.length > 4) throw new Error('Provide three or four browser screenshots.');
  mkdirSync(output, { recursive: true });
  // A rejected rebuild must not leave an earlier successful dossier behind.
  rmSync(join(output, 'dossier.json'), { force: true });
  for (const folder of ['game', 'screenshots']) {
    rmSync(join(output, folder), { recursive: true, force: true });
    cpSync(join(root, folder), join(output, folder), { recursive: true, dereference: false });
  }
  const dossier = buildDossier(output, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(output, 'dossier.json'), dossier);
  console.log(`Emberfall ready: ${captures.length} screenshots; dossier written.`);
} catch (error) {
  console.error('Emberfall hand-in rejected; fix the input or dossier error:', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}

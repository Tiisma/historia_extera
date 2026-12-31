import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { minify } from 'vite';

/** Where the readable source of these files is, which their licence asks to be told. A site built from a changed copy names its own. */
const source = () => `${process.env.HISTORIA_SITE_SOURCE || 'https://github.com/lalmei/historia_extera'}/tree/main/viewer/public/orogen`;

/** One file without its comments and spaces, under its licence notice or the address of its source. */
export async function smaller(name, written) {
  const { code, errors } = await minify(name, written, { module: true });
  if (errors.length) throw new Error(`${name}: ${errors[0].message}`);
  const licence = written.match(/^\s*(\/\*\*?[^]*?\*\/)/)?.[1];
  const banner = licence && /licen[sc]e|copyright/i.test(licence) ? licence : `/* Source and licences: ${source()} */`;
  return `${banner}\n${code}`;
}

/**
 * Files under public/ are served as they are written. For World Orogen's modules and three.js that is more than four
 * megabytes, half of it spaces and comments. This takes those out of a build, and leaves the files of the repository alone.
 */
export function minifyOrogen() {
  return {
    name: 'historia-minify-orogen',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const root = join(fileURLToPath(dir), 'orogen');
        const files = (await readdir(root, { recursive: true })).filter((name) => name.endsWith('.js'));
        let before = 0, after = 0;
        await Promise.all(files.map(async (name) => {
          const path = join(root, name), written = await readFile(path, 'utf8');
          const small = await smaller(name, written);
          before += written.length;
          after += small.length;
          await writeFile(path, small);
        }));
        logger.info(`${files.length} files of orogen/ from ${(before / 1e6).toFixed(1)} to ${(after / 1e6).toFixed(1)} MB`);
      },
    },
  };
}

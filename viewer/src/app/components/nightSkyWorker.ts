import type { ExportGalaxy } from '../types.ts';
import { renderNightSky } from '../nightSky.ts';

/** Works the sky out away from the page: a galaxy with arms takes a second or two. */
self.onmessage = ({ data: { galaxy, seed } }: MessageEvent<{ galaxy: ExportGalaxy; seed: number }>) => {
  self.postMessage(renderNightSky(galaxy, seed));
};

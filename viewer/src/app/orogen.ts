/** A module of public/orogen, which is served as it is and not built with the rest. */
export const orogen = (file: string) => import(
  /* @vite-ignore */ new URL(import.meta.env.BASE_URL + 'orogen/' + file, location.href).href
);

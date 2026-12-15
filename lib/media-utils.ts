export const isFolder = (m?: string | null) => m === "application/vnd.google-apps.folder";
export const clean = (n: string) => n.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[._]/g, " ");

export function pickHero<T>(pool: T[]): T | null {
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

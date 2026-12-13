// Access to the platform capabilities (db, user, desktop, downloads). Each can be missing in a view,
// so everything here answers null instead of failing and the app works without it.

type ClaudeGlobal = { use?: (name: string) => Promise<unknown> };

export type DownloadsCap = {
  save(request: { filename: string; data: string }): Promise<{ status: string }>;
};
export type UserCap = { id(): Promise<string | null> };
export type DocSnap = { exists: boolean; data(): Record<string, unknown> | undefined };
export type DocRef = { get(): Promise<DocSnap>; set(data: Record<string, unknown>): Promise<void> };
export type DbCap = { doc(path: string): DocRef };
export type MenuItem = {
  label?: string;
  submenu?: MenuItem[];
  role?: string;
  type?: "normal" | "separator" | "submenu" | "checkbox" | "radio";
  accelerator?: string;
  checked?: boolean;
  click?: () => void;
};
export type DesktopCap = {
  Menu?: { setApplicationMenu(template: MenuItem[] | null): Promise<void> };
  app?: { dock?: { setIcon(dataUrl: string): Promise<{ written: boolean }> } };
};

/** Resolves the capability, or null. With `timeoutMs` a late answer counts as null. */
export function useCapability<T>(name: string, timeoutMs?: number): Promise<T | null> {
  const c = (globalThis as { claude?: ClaudeGlobal }).claude;
  if (!c || typeof c.use !== "function") return Promise.resolve(null);
  const asked = c.use(name).then(
    (v) => (v ?? null) as T | null,
    () => null,
  );
  if (timeoutMs === undefined) return asked;
  return Promise.race([asked, new Promise<null>((r) => setTimeout(() => r(null), timeoutMs))]);
}

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

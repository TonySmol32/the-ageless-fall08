export const ASSETS: Record<string, string> = {};
export const PASTED_ITEMS = new Set<string>();
export const assetKey = (f: string) => f;
export const resolveFile = (f: string) => ({ src: f });
export const preload = async () => undefined;
export const getMask = async () => ({});
export const keyOfSrc = () => null;

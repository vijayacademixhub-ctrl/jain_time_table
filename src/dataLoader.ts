import type { Dataset } from './domain/types';

export type LoadedDataset = Dataset & { sourceChecks: unknown[]; events: unknown[]; holidays: unknown[] };

/**
 * dataset.json is generated locally by scripts/build_data.py and may be absent (it is git-ignored),
 * so it is picked up with a glob instead of a hard import.
 */
const files = import.meta.glob('./data/dataset.json', { eager: true, import: 'default' });

export const dataset: LoadedDataset | null = (Object.values(files)[0] as LoadedDataset | undefined) ?? null;

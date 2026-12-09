// The work products of a version, as listed in work-products/<lang>.yaml, with
// the processes that produce and use them, from their inputs and outputs.
import type { Locale } from '../../i18n/locales';
import type { Process, WorkProductEntry, WorkProductType } from './schemas';

export interface WorkProductLink {
  process: string;
  serves: string[];
  optional?: boolean;
}

export interface WorkProduct {
  id: string;
  name: string;
  description: string;
  type: WorkProductType;
  external: boolean;
  producers: WorkProductLink[];
  consumers: WorkProductLink[];
}

/**
 * The processes linked to a process through one of its inputs or outputs: for
 * an input, those that produce it; for an output, the others that use it.
 */
export function ioLinks(wp: WorkProduct | undefined, kind: 'inputs' | 'outputs', processId: string): WorkProductLink[] {
  if (!wp) return [];
  return kind === 'inputs' ? wp.producers : wp.consumers.filter((c) => c.process !== processId);
}

export function deriveWorkProducts(processes: Process[], entries: WorkProductEntry[], locale: Locale): WorkProduct[] {
  const entryById = new Map(entries.map((w) => [w.id, w]));
  const byId = new Map<string, WorkProduct>();
  // A work product the file does not list is still shown, under its ID; the checks report it.
  const workProduct = (id: string) => {
    let wp = byId.get(id);
    if (!wp) {
      const e = entryById.get(id);
      wp = {
        id,
        name: e?.name ?? id,
        description: e?.description ?? '',
        type: e?.type ?? 'information-item',
        external: e?.external ?? false,
        producers: [],
        consumers: [],
      };
      byId.set(id, wp);
    }
    return wp;
  };
  for (const p of processes) {
    for (const io of p.outputs) workProduct(io.workProduct).producers.push({ process: p.id, serves: io.serves, optional: io.optional });
    for (const io of p.inputs) workProduct(io.workProduct).consumers.push({ process: p.id, serves: io.serves, optional: io.optional });
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, locale));
}

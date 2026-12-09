import { defaultLocale } from '../../../i18n/locales';
import { display, paths } from '../../content/files';
import type { Rule } from '../rule';

/** "P01", "P01 and P02", or "P01, P02 and P03". */
const listInProse = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

export const workProductFlow: Rule = {
  id: 'work-product-flow',
  description:
    'Every input and output is listed in the work products of its version, every input is an output of one of its processes or comes from outside (external), an external work product is not produced inside, and every work product listed is used.',
  severity: 'error',
  check({ content, report }) {
    for (const version of content.versions) {
      const workProductsFile = paths.workProducts(version.id, defaultLocale);
      const usedWorkProductIds = new Set<string>();

      for (const workProduct of content.getWorkProducts(version.id, defaultLocale)) {
        usedWorkProductIds.add(workProduct.id);
        const producerIds = workProduct.producers.map((producer) => producer.process);

        if (producerIds.length === 0 && !workProduct.external) {
          for (const consumer of workProduct.consumers) {
            report(
              paths.process(version.id, defaultLocale, consumer.process),
              `The input "${workProduct.name}" is not an output of any process of ${version.id}.`,
              `Add it to the outputs of the process that produces it, or, if it comes from outside the project, mark ${workProduct.id} as external in ${display(workProductsFile)}.`,
            );
          }
        }

        if (producerIds.length > 0 && workProduct.external) {
          report(
            workProductsFile,
            `"${workProduct.id}" is marked external, but ${listInProse(producerIds)} ${producerIds.length === 1 ? 'produces' : 'produce'} it.`,
            'Remove external: true, or remove it from the outputs of those processes.',
          );
        }
      }

      const listedIds = new Set(content.workProductEntries(version.id).map((entry) => entry.id));
      for (const processId of content.processIds(version.id)) {
        const process = content.getProcess(version.id, processId, defaultLocale).data;
        for (const [kind, entries] of [
          ['input', process.inputs],
          ['output', process.outputs],
        ] as const) {
          for (const entry of entries) {
            if (listedIds.has(entry.workProduct)) continue;
            report(
              paths.process(version.id, defaultLocale, processId),
              `The ${kind} "${entry.workProduct}" is not in ${display(workProductsFile)}.`,
              'Add it there with its type, name and description, or correct the ID.',
            );
          }
        }
      }

      for (const { id: workProductId } of content.workProductEntries(version.id)) {
        if (!usedWorkProductIds.has(workProductId)) {
          report(
            workProductsFile,
            `"${workProductId}" is not an input or output of any process of ${version.id}.`,
            'Remove it, or use it in a process.',
          );
        }
      }
    }
  },
};

export const workProductDeadEnds: Rule = {
  id: 'work-product-dead-ends',
  description:
    'Every work product a process produces is used by another process, except records, which are kept as evidence of what was done.',
  severity: 'warning',
  check({ content, report }) {
    for (const version of content.versions) {
      for (const workProduct of content.getWorkProducts(version.id, defaultLocale)) {
        const isDeadEnd = workProduct.type !== 'record' && !workProduct.external && workProduct.consumers.length === 0;
        if (!isDeadEnd) continue;

        for (const producer of workProduct.producers) {
          report(
            paths.process(version.id, defaultLocale, producer.process),
            `The output "${workProduct.name}" is not an input of any process.`,
            `Add it as an input of the process that uses it, or make ${workProduct.id} a record in ${display(paths.workProducts(version.id, defaultLocale))} if it is kept as evidence.`,
          );
        }
      }
    }
  },
};

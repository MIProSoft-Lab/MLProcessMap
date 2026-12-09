// The checks of the whole content. They run in every build (src/layouts/
// Layout.astro) and on their own with `npm run check:content`.
//
// To add a check, write a Rule in rules/ and list it below. A rule receives
// the parsed content, so it only has to check what the schemas in
// src/lib/content/schemas.ts cannot: references between files, translations,
// and the soundness of the model itself. An error stops the build; a warning
// is listed for the author to judge.
import type { ContentFiles } from '../content/files';
import { createContent } from '../content/model';
import { checkFiles } from './files';
import { Report, type Issue } from './issues';
import type { Rule } from './rule';
import { citations } from './rules/citations';
import { lifecycleDataflow, lifecycles } from './rules/lifecycles';
import { outcomeEvidence, processIds, processOutcomes, processUniqueIds } from './rules/processes';
import { processTranslations, uiTranslations, workProductTranslations } from './rules/translations';
import { versions } from './rules/versions';
import { workProductDeadEnds, workProductFlow } from './rules/work-products';

export { errors, formatIssues, noColors, terminalColors, warnings, type Issue, type Palette } from './issues';
export type { Rule } from './rule';

export const rules: Rule[] = [
  versions,
  processIds,
  processUniqueIds,
  processOutcomes,
  citations,
  workProductFlow,
  processTranslations,
  workProductTranslations,
  lifecycles,
  uiTranslations,
  outcomeEvidence,
  workProductDeadEnds,
  lifecycleDataflow,
];

export const ruleDescriptions: Record<string, string> = Object.fromEntries(rules.map((rule) => [rule.id, rule.description]));

export function validate(files: ContentFiles): Issue[] {
  const report = new Report();
  const allReadable = checkFiles(files, report.for('files'));
  if (!allReadable) return report.issues;
  const content = createContent(files);
  for (const rule of rules) rule.check({ files, content, report: report.for(rule.id, rule.severity) });
  return report.issues;
}

const validated = new WeakMap<ContentFiles, Issue[]>();

/**
 * validate(), run once for each set of files. Every page asks for the result;
 * the dev server loads a new set when a content file changes, so an edit is
 * checked again without a restart.
 */
export function validateOnce(files: ContentFiles): Issue[] {
  let issues = validated.get(files);
  if (!issues) validated.set(files, (issues = validate(files)));
  return issues;
}

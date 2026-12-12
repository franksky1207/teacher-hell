/** Explicit suites + module selection; no arbitrary paths or silent empty passes. */
import { spawnSync } from 'node:child_process';

const legacy = ['assessment','changes','core','evolution','integration','player','random','social','world'];
export const suites = Object.freeze({
  academic: ['phase22-fictional-programmes','phase22-student-flow','phase22-vacancy','phase22-final-score','phase22-campus-admissions','phase22-ordinary-campus','phase22-campus-eight','support-index','progression','aftercare','admissions','academic-roster','senior-academics','senior-calendar','academics','cohort','contracts','architecture','tooling'],
  unit: ['calendar-view','calendar-career-no-allocation','core','random'],
  contract: ['contracts'],
  integration: ['support-index','progression','aftercare','admissions','academic-roster','senior-academics','senior-calendar','launch','three-year','cohort','completion','failure','annual','reviews','procedures','academics','autonomy','story','story-view','story-performance','story-controller','story-shell','story-test-runner','notebook-view','notebook-people','notebook-events','notebook-events-view','notebook-academics','notebook-academics-view','notebook-reviews','events','school','calendar-integration','integration','runtime','storage'],
  scenario: ['scenario'],
  tooling: ['architecture','tooling'],
  quick: ['calendar-view','calendar-career-no-allocation','support-index','progression','aftercare','admissions','academic-roster','senior-academics','senior-calendar','launch','three-year','cohort','completion','failure','annual','reviews','procedures','academics','autonomy','story','story-view','story-performance','story-controller','story-shell','story-test-runner','notebook-view','notebook-people','notebook-events','notebook-events-view','notebook-academics','notebook-academics-view','notebook-reviews','events','school','calendar','calendar-integration','storage','runtime','core','random','contracts','scenario','architecture','tooling'],
  regression: ['phase22-fictional-programmes','phase22-student-flow','phase22-vacancy','phase22-final-score','phase22-campus-admissions','phase22-ordinary-campus','phase22-campus-eight','phase22-a','phase22-b','phase22-subject-admission','phase22-system-preview','phase22-ending','phase22-device','phase21d-formal-balance','calendar-view','calendar-career-no-allocation','support-index','progression','aftercare','admissions','academic-roster','senior-academics','senior-calendar','launch','three-year','cohort','completion','failure','annual','reviews','procedures','academics','autonomy','story','story-view','story-performance','story-controller','story-shell','story-test-runner','notebook-view','notebook-people','notebook-events','notebook-events-view','notebook-academics','notebook-academics-view','notebook-reviews','events','school','calendar','calendar-integration','storage',...legacy,'runtime','contracts','scenario','architecture','tooling'],
});
export function testSelection(args) {
  const [selection = 'regression', ...rest] = args;
  const files = selection.startsWith('module=') ? selection.slice(7).split(',').flatMap(name => name === 'numeric' ? ['core','random'] : [name]) : suites[selection];
  const known = suites.regression;
  if (!files?.length || files.some(name => !known.includes(name)) || new Set(files).size !== files.length) throw new Error(`Unknown/duplicate suite or module: ${selection}; suites: ${Object.keys(suites).join(', ')}`);
  let pattern, coverage = false;
  for (let i=0;i<rest.length;i++) {
    if (rest[i] === '--coverage' && !coverage) coverage = true;
    else if (rest[i] === '--name' && pattern === undefined && rest[i+1]) { pattern = rest[++i]; new RegExp(pattern); }
    else throw new Error(`Unknown/incomplete test option: ${rest[i]}`);
  }
  return { selection, files:files.map(name => `test/${name}.test.js`), pattern, coverage };
}
export function runTests(args) {
  const { selection, files, pattern, coverage } = testSelection(args);
  const flags = ['--test','--test-isolation=none','--test-reporter=tap', ...(coverage?['--experimental-test-coverage']:[]), ...(pattern?['--test-name-pattern',pattern]:[]), ...files];
  console.log(`Suite: ${selection}; selected files: ${files.join(', ')}`);
  console.log('Not executed: career simulation and opt-in stress tests; browsers/Safari; other unselected suites. Node reports passed/failed/skipped below.');
  const result = spawnSync(process.execPath, flags, { encoding:'utf8', maxBuffer:32*1024*1024, cwd:new URL('../',import.meta.url) });
  if (result.error) throw result.error;
  process.stdout.write(result.stdout); process.stderr.write(result.stderr);
  if (result.status === 0 && !/^# tests [1-9]\d*$/m.test(result.stdout)) {
    console.error('FAIL: no tests executed; check suite/name selection.'); return 1;
  }
  return result.status ?? 1;
}

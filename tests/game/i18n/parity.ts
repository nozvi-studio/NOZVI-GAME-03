// I18N-R10 reusable catalogue contract for translation cards.
export function catalogueIssues(english: Readonly<Record<string, string>>, locale: Readonly<Record<string, string>>): string[] {
  const placeholders = (text: string): string => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]))].sort().join(',');
  const issues: string[] = [];
  for (const key of Object.keys(english)) {
    if (!Object.hasOwn(locale, key)) issues.push(`Missing key: ${key}`);
    else if (placeholders(english[key]) !== placeholders(locale[key])) issues.push(`Placeholders: ${key}`);
  }
  for (const key of Object.keys(locale)) if (!Object.hasOwn(english, key)) issues.push(`Extra key: ${key}`);
  return issues;
}

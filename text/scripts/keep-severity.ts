// A rule file's keep_severity: why the rule keeps its own severity at normal however many human documents it reports
// on. The share line is for habits a genre shares; a rule that reports real mistakes is not one. Pure.

/** Whether the rule file keeps its severity; a keep_severity that is not a written reason is refused. */
export const keepSeverityOf = (rule: string, raw: unknown): boolean => {
  if (raw === undefined || raw === null) return false;
  if (typeof raw !== "string" || raw.trim() === "") throw new Error(`${rule}: keep_severity needs a reason`);
  return true;
};

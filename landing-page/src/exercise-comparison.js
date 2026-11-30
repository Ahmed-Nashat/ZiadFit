export function compareExerciseSessions(sessions) {
  if (sessions.length < 2) return null;
  const previous = sessions[sessions.length - 2];
  const latest = sessions[sessions.length - 1];
  if (previous.imported && latest.imported && previous.weekNumber === latest.weekNumber) return null;
  if (previous.imported && !latest.imported && (!latest.recordedAt || !previous.importedAt || new Date(latest.recordedAt) < new Date(previous.importedAt))) return null;
  const candidates = latest.sets.flatMap((current) => {
    if (!Number.isInteger(current.reps) || current.reps < 1) return [];
    if (!Number.isFinite(current.weightKg) || current.weightKg < 0) return [];
    const matches = previous.sets.filter((set) => set.reps === current.reps && Number.isFinite(set.weightKg) && set.weightKg > 0);
    if (!matches.length) return [];
    const oldWeight = Math.max(...matches.map((set) => set.weightKg));
    return [{ reps: current.reps, previous: oldWeight, current: current.weightKg, percent: Math.round(((current.weightKg - oldWeight) / oldWeight) * 10000) / 100 }];
  });
  return candidates.sort((a, b) => b.current - a.current || b.reps - a.reps)[0] || null;
}

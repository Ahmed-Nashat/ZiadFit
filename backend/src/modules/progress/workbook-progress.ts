type SetEntry = { weightKg?: number; reps: number };
type PlanDay = { name: string; weekNumber?: number; exercises: { exerciseId: unknown; sets: number }[] };
type Workout = { weekNumber?: number; dayName: string; exercises: { exerciseId: unknown; sets: SetEntry[]; targetSets: number }[] };
type Exercise = { _id: unknown; name: string; muscleGroup: string };
type ImportedHistory = { weekNumber: number; exercises: { exerciseId: unknown; sets: { weightKg?: number | null }[] }[] };

export function addImportedWeights<T extends ReturnType<typeof calculateWorkbookProgress>>(result: T, history: ImportedHistory[], days: PlanDay[], exercises: Exercise[]): T {
  const planned = new Set(days.flatMap((day) => day.exercises.map((exercise) => String(exercise.exerciseId))));
  const names = new Map(exercises.map((exercise) => [String(exercise._id), exercise.name]));
  const weights = new Map<string, { name: string; weights: (number | null)[] }>(result.exerciseWeights.map((entry) => [entry.exerciseId, { name: entry.name, weights: [...entry.weights] }]));
  for (const workout of history) for (const exercise of workout.exercises) {
    const id = String(exercise.exerciseId), name = names.get(id), index = workout.weekNumber - 1;
    if (!planned.has(id) || !name || index < 0 || index > 3) continue;
    const values = exercise.sets.flatMap((set) => typeof set.weightKg === "number" && Number.isFinite(set.weightKg) && set.weightKg >= 0 ? [set.weightKg] : []);
    if (!values.length) continue;
    const item = weights.get(id) ?? { name, weights: [null, null, null, null] };
    item.weights[index] = Math.max(item.weights[index] ?? 0, ...values);
    weights.set(id, item);
  }
  const exerciseWeights = [...weights].map(([exerciseId, item]) => {
    const latest = [...item.weights].reverse().find((value): value is number => value !== null) ?? null;
    const baseline = item.weights[0];
    const changeKg = latest !== null && baseline != null ? Math.round((latest - baseline) * 100) / 100 : null;
    const changePercent = changeKg !== null && baseline ? Math.round(changeKg / baseline * 10000) / 100 : null;
    return { exerciseId, name: item.name, weights: item.weights, latest, changeKg, changePercent };
  });
  return { ...result, exerciseWeights };
}

// Counts one most-recent completed session per assigned day, avoiding over-100% adherence.
export function calculateWorkbookProgress(days: PlanDay[], workouts: Workout[], exercises: Exercise[]) {
  const byId = new Map(exercises.map((item) => [String(item._id), item]));
  const norm = (s: string) => s.trim().toLowerCase();
  const weeks = [1, 2, 3, 4].map((week) => {
    const weekDays = days.filter((day) => (day.weekNumber ?? 1) === week);
    let completedSessions = 0, completedExercises = 0, plannedExercises = 0;
    const muscles: Record<string, number> = {};
    const performedMuscles: Record<string, { sets: number; volumeKg: number }> = {};
    const weights: Record<string, { name: string; best: number }> = {};
    for (const day of weekDays) {
      const workout = workouts.find((w) => w.weekNumber === week && norm(w.dayName) === norm(day.name));
      if (workout) completedSessions++;
      plannedExercises += day.exercises.length;
      const remaining = workout ? [...workout.exercises] : [];
      for (const item of day.exercises) {
        const exercise = byId.get(String(item.exerciseId));
        const muscle = exercise?.muscleGroup ?? "غير مصنف";
        muscles[muscle] = (muscles[muscle] ?? 0) + item.sets;
        const matchIndex = remaining.findIndex((e) => String(e.exerciseId) === String(item.exerciseId));
        const recorded = matchIndex < 0 ? undefined : remaining.splice(matchIndex, 1)[0];
        if (recorded) {
          const totals = performedMuscles[muscle] ?? { sets: 0, volumeKg: 0 };
          totals.sets += recorded.sets.length;
          totals.volumeKg += recorded.sets.reduce((sum, set) => sum + (set.weightKg ?? 0) * set.reps, 0);
          performedMuscles[muscle] = totals;
        }
        if (recorded && recorded.sets.length >= recorded.targetSets) completedExercises++;
        const numbers = recorded?.sets.map((s) => s.weightKg).filter((n): n is number => typeof n === "number" && Number.isFinite(n)) ?? [];
        if (exercise && numbers.length) {
          const key = String(item.exerciseId), best = Math.max(...numbers);
          if (!weights[key] || weights[key].best < best) weights[key] = { name: exercise.name, best };
        }
      }
    }
    return { week, plannedSessions: weekDays.length, completedSessions, attendancePercent: weekDays.length ? Math.round(completedSessions / weekDays.length * 100) : null, plannedExercises, completedExercises, adherencePercent: plannedExercises ? Math.round(completedExercises / plannedExercises * 100) : null, muscles, performedMuscles, weights };
  });
  const allIds = [...new Set(weeks.flatMap((week) => Object.keys(week.weights)))];
  return { weeks, exerciseWeights: allIds.map((id) => {
    const weights = weeks.map((week) => week.weights[id]?.best ?? null);
    const latest = [...weights].reverse().find((value): value is number => value !== null) ?? null;
    const baseline = weights[0];
    const changeKg = latest !== null && baseline !== null && baseline !== undefined ? Math.round((latest - baseline) * 100) / 100 : null;
    const changePercent = changeKg !== null && baseline ? Math.round(changeKg / baseline * 10000) / 100 : null;
    return { exerciseId: id, name: weeks.find((week) => week.weights[id])!.weights[id]!.name, weights, latest, changeKg, changePercent };
  }) };
}

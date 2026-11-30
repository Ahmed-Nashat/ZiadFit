export function workoutSetRows(targetSets, currentSets, previousSets = []) {
  const total = Math.max(targetSets, ...currentSets.map((set) => set.setNumber));
  return Array.from({ length: total }, (_, index) => {
    const number = index + 1;
    return { number, current: currentSets.find((set) => set.setNumber === number), previous: previousSets.find((set) => set.setNumber === number) };
  });
}

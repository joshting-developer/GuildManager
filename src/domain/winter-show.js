// Select only a visual treatment, never a runner. Four tricks require a second slice.
export const winterShows = ['portal', 'bowling', 'slip', 'break', 'swap', 'grow'];

export function selectWinterShow(count, previous, random = Math.random) {
  const available = count > 1 ? winterShows : winterShows.slice(0, 2);
  const choices = available.filter(key => key !== previous);
  return choices[Math.floor(random() * choices.length)];
}

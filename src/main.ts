// Entry point. Without ?class= the start menu picks a class, a race, a build
// and what to practice (./ui/picker.ts, ?menu= on its later screens); with it,
// the practice yard loads (./yard.ts); ?planner= opens the talent planner
// (./ui/planner.ts). Each part is its own chunk.
import './style.css';

const app = document.getElementById('app')!;
const params = new URLSearchParams(location.search);
if (params.has('class')) {
  void import('./yard');
} else if (params.has('planner')) {
  void import('./ui/planner').then((m) => m.showPlanner(app));
} else {
  void import('./ui/picker').then((m) => m.showPicker(app));
}

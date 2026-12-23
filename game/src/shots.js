// Screenshot states: ?shot=title|grid|race|item|finish freezes the game in a
// composed, deterministic moment (the same code paths a player reaches),
// so the dossier screenshots are real renders of this game, taken by hand.
// Without the parameter the game boots to the title screen as normal.

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  return ['title', 'grid', 'race', 'item', 'finish'].includes(shot) ? shot : null;
}

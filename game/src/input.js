// Pointer, touch and keyboard input for Thornledger. One delegated listener set
// survives re-renders; handlers in main.js own every rule decision.

/**
 * Bind clicks and keys on the app root. `handlers` receives semantic intents:
 * action(name, dataset), selectCard(index), laneFocus(delta), confirm(), etc.
 */
export function bindInput(root, handlers) {
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    handlers.unlockAudio();
    if (!target) return;
    const { action, index, lane } = target.dataset;
    handlers.action(action, {
      index: index === undefined ? null : Number(index),
      lane: lane === undefined ? null : Number(lane),
      element: target,
    });
  });

  // Drag a hand card upward onto a lane as an alternative to click-click.
  let drag = null;
  root.addEventListener('pointerdown', (event) => {
    const cardEl = event.target.closest('.player-hand .card');
    if (!cardEl) return;
    drag = { index: Number(cardEl.dataset.index), x: event.clientX, y: event.clientY, active: false, el: cardEl };
  });
  root.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.active && Math.hypot(dx, dy) > 14) {
      drag.active = true;
      handlers.action('select-card', { index: drag.index, lane: null });
    }
    if (drag.active) {
      const live = root.querySelector(`.player-hand .card[data-index="${drag.index}"]`);
      if (live) live.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 40}deg) scale(1.06)`;
      const laneEl = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.lane-row-mine .lane-slot');
      root.querySelectorAll('.lane-slot.drop-hover').forEach((el) => el.classList.remove('drop-hover'));
      if (laneEl) laneEl.classList.add('drop-hover');
    }
  });
  root.addEventListener('pointerup', (event) => {
    if (!drag) return;
    const wasDrag = drag.active;
    const index = drag.index;
    drag = null;
    root.querySelectorAll('.lane-slot.drop-hover').forEach((el) => el.classList.remove('drop-hover'));
    if (!wasDrag) return;
    const laneEl = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.lane-row-mine .lane-slot');
    if (laneEl) {
      const lane = [...laneEl.parentElement.children].indexOf(laneEl);
      handlers.action('drop-card', { index, lane });
    } else {
      handlers.refresh();
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat && !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const key = event.key;
    if (key >= '1' && key <= '7') handlers.numberKey(Number(key) - 1);
    else if (key === 'ArrowLeft' || key === 'a') handlers.laneFocus(-1);
    else if (key === 'ArrowRight' || key === 'd') handlers.laneFocus(1);
    else if (key === 'Enter' || key === ' ') {
      // Let focused buttons keep their native activation.
      if (document.activeElement?.tagName !== 'BUTTON') {
        event.preventDefault();
        handlers.confirm();
      }
    } else if (key === 'e' || key === 'E') handlers.action('end-turn', { index: null, lane: null });
    else if (key === 'm' || key === 'M') handlers.action('mute', { index: null, lane: null });
    else if (key === 'h' || key === 'H' || key === '?') handlers.action('howto', { index: null, lane: null });
    else if (key === 'Escape') handlers.escape();
    else if (key === 'Tab') handlers.tabLane(event);
  });
}

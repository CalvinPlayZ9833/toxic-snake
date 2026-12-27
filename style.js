// Runs before the page is drawn, so the chosen style never flashes in late. Every window and widget on this device follows.
window.LOOKS = {terrarium: ['Enclosure', '#17110d'], terminal: ['Terminal', '#050805']};
window.useLook = () => {
  const name = Object.hasOwn(LOOKS, localStorage.look) ? localStorage.look : 'terrarium';
  document.documentElement.dataset.style = name; const bar = document.querySelector('meta[name=theme-color]'); if (bar) bar.content = LOOKS[name][1];
};
useLook(); addEventListener('storage', useLook);

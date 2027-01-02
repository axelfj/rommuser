// MÚSICA tabs (Originales, Remixes, Edits & Mashups, Mixtapes): one panel visible at a time, arrow keys, Home and End move
// between tabs, as screen readers expect from role="tab".
// Each tab has its own address (#originales, #remixes, #mixtapes, #descargas), so a tab can be shared and reopened:
// opening /es/#descargas shows DESCARGAS at MÚSICA, Back returns to the tab before, and ES / EN keeps it. A click is a
// new step in the history; arrow keys only replace the address, so they leave no trail (review of #83, 02/01/2027).
export function tabForHash(hash, tabs) {
  const id = decodeURIComponent(hash.replace(/^#/, ''));
  return tabs.find((t) => t.getAttribute('aria-controls') === id);
}

export function initMusicTabs() {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  if (!tabs.length) return;
  const choose = (tab) => {
    for (const t of tabs) {
      const selected = t === tab;
      t.setAttribute('aria-selected', String(selected));
      t.tabIndex = selected ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !selected;
    }
  };
  const remember = (tab, how) => {
    const hash = `#${tab.getAttribute('aria-controls')}`;
    if (location.hash !== hash) history[how](null, '', hash);
  };
  // The address names a tab: choose it, then bring MÚSICA into view (a hidden panel can't be scrolled to by itself).
  const follow = (scroll) => {
    const tab = tabForHash(location.hash, tabs);
    if (tab) {
      choose(tab);
      if (scroll) document.getElementById('musica')?.scrollIntoView();
    } else if (!location.hash) {
      choose(tabs[0]);
    }
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      choose(tab);
      remember(tab, 'pushState');
    });
    tab.addEventListener('keydown', (event) => {
      const next = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      choose(tabs[next]);
      remember(tabs[next], 'replaceState');
      tabs[next].focus();
    });
  });
  addEventListener('popstate', () => follow(false));
  addEventListener('hashchange', () => follow(true));
  if (tabForHash(location.hash, tabs)) follow(true);
}

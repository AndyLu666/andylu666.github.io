const one = (selector, node = document) => node.querySelector(selector);
const all = (selector, node = document) => [...node.querySelectorAll(selector)];
const theme = one('#theme');
function setTheme(value) {
  const dark = value === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  theme.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  one('use', theme).setAttribute('href', dark ? '#sun' : '#moon');
}
theme.hidden = false;
setTheme(document.documentElement.dataset.theme);
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  try {
    setTheme(localStorage.getItem('theme'));
  } catch { /* Retain the restored page's theme. */ }
});
theme.addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  try {
    localStorage.setItem('theme', document.documentElement.dataset.theme);
  } catch {
    // Browsers can disable storage for local files.
  }
});

const navigation = all('#navigation a');
function markPage() {
  const edge = one('header').offsetHeight + 66;
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
  let current = navigation.findLast(link => one(link.hash).getBoundingClientRect().top <= edge);
  if (current?.hash === '#music' && one('#sports').offsetTop === one('#music').offsetTop) {
    current = navigation.find(link => link.hash === '#sports');
  }
  // Adjacent sections can share the same scroll position.
  if (atEnd) current = navigation.at(-1);
  const target = navigation.find(link => link.hash === location.hash);
  if (target && current) {
    const top = one(target.hash).getBoundingClientRect().top;
    if (Math.abs(top - one(current.hash).getBoundingClientRect().top) < 1 ||
        (atEnd && top >= one('header').offsetHeight - 1)) current = target;
  }
  for (const link of navigation) {
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', markPage, { passive: true });
window.addEventListener('resize', markPage);
window.addEventListener('hashchange', markPage);
window.addEventListener('load', markPage);

const regions = all('.regions button');
const layers = all('.pins [data-region]');
const world = one('.world');
const spots = one('.spots');
const statusLine = one('#map-status');
function showRegion(key) {
  const active = regions.find(button => button.dataset.area === key);
  for (const button of regions) button.setAttribute('aria-pressed', String(button === active));
  for (const layer of layers) layer.toggleAttribute('hidden', layer.dataset.region !== key);
  const view = layers.find(layer => layer.dataset.region === key).dataset;
  one('.land').style.transform = active ? `translate(${view.x}%, ${view.y}%) scale(${view.zoom})` : '';
  spots.hidden = Boolean(active);
  world.hidden = !active;
  one('.rose').style.visibility = active ? 'hidden' : '';
  const label = active ? one('strong', active).textContent + ' · ' + one('span', active).textContent : 'World view · 12 countries';
  statusLine.textContent = label;
  one('.map-window').setAttribute('aria-label', label);
}
world.addEventListener('click', () => {
  const previous = one('.regions [aria-pressed="true"]');
  showRegion('world');
  previous?.focus({preventScroll: true});
});
for (const button of regions) {
  const key = button.dataset.area;
  const group = one('.pins [data-area="' + key + '"]');
  button.disabled = false;
  button.addEventListener('click', () => showRegion(button.getAttribute('aria-pressed') === 'true' ? 'world' : key));
  button.addEventListener('pointerenter', () => group.classList.add('hot'));
  button.addEventListener('pointerleave', () => group.classList.remove('hot'));
  button.addEventListener('focus', () => group.classList.add('hot'));
  button.addEventListener('blur', () => group.classList.remove('hot'));
  // The list is the keyboard control. Give the islands and each cluster a larger touch target too.
  for (const dot of all('circle', group)) {
    const spot = document.createElement('span');
    spot.title = one('strong', button).textContent;
    spot.style.left = (100 * dot.cx.baseVal.value / 1080) + '%';
    spot.style.top = (100 * dot.cy.baseVal.value / 516) + '%';
    spot.addEventListener('pointerenter', () => button.classList.add('pointed'));
    spot.addEventListener('pointerleave', () => button.classList.remove('pointed'));
    spot.addEventListener('click', () => {
      button.classList.remove('pointed');
      showRegion(key);
    });
    spots.append(spot);
  }
}
spots.hidden = false;
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !world.hidden && !one('dialog[open]') &&
      one('.atlas').getBoundingClientRect().bottom > one('header').offsetHeight &&
      one('.atlas').getBoundingClientRect().top < innerHeight) world.click();
});

function onSwipe(node, change) {
  let start;
  node.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  node.addEventListener('touchcancel', () => { start = null; });
  node.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) change(dx < 0 ? 1 : -1);
    start = null;
  });
}

// The sketch stays still until the visitor chooses to play it.
const bounce = one('#bounce');
const ball = one('.basketball');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
bounce.disabled = false;
bounce.addEventListener('click', () => {
  ball.getAnimations().forEach(action => action.cancel());
  if (reduced.matches) {
    bounce.classList.toggle('highlight');
    return;
  }
  // Diminishing height and flight time, with a short squash on contact.
  const frames = [];
  for (const height of [33, 16, 7]) {
    const duration = Math.sqrt(height);
    const steps = Math.round(duration * 5);
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const y = -4 * height * t * (1 - t);
      frames.push({transform: 'translateY(' + y + '%) scaleY(' + (i ? 1 : .94) + ')'});
    }
  }
  frames.push({transform: 'none'});
  ball.animate(frames, {duration: 1080});
});

const melody = one('#melody');
if (window.AudioContext) {
  let audio;
  let playing;
  const end = () => {
    playing?.disconnect();
    playing = null;
    melody.classList.remove('playing');
    one('.cue span', melody).textContent = 'Play a tune';
  };
  melody.disabled = false;
  melody.addEventListener('click', async () => {
    if (playing) return end();
    try {
      audio ??= new AudioContext();
      const output = audio.createGain();
      playing = output;
      await audio.resume();
      if (playing !== output) return;
      output.connect(audio.destination);
      melody.classList.add('playing');
      one('.cue span', melody).textContent = 'Stop tune';
      const phrase = [0, 4, 7, 12, 9, 7, 4, 0];
      phrase.forEach((pitch, i) => {
        const at = audio.currentTime + .03 + i * .24;
        const osc = audio.createOscillator();
        const volume = audio.createGain();
        osc.frequency.value = 261.63 * 2 ** (pitch / 12);
        const last = i === phrase.length - 1;
        const until = at + (last ? .8 : .44);
        volume.gain.setValueAtTime(0, at);
        volume.gain.linearRampToValueAtTime(.085, at + .016);
        volume.gain.exponentialRampToValueAtTime(.0001, until);
        osc.connect(volume).connect(output);
        if (last) osc.onended = () => { if (playing === output) end(); };
        osc.start(at);
        osc.stop(until);
      });
    } catch {
      end();
      one('.cue span', melody).textContent = 'Audio unavailable';
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) end();
  });
}

function turnIn(node, step) {
  if (!reduced.matches) node.animate([
    {opacity: .65, transform: 'translateX(' + Math.sign(step) * 13 + 'px)'},
    {opacity: 1, transform: 'none'}
  ], {duration: 205, easing: 'ease-out'});
}

for (const album of all('.album')) {
  const items = all('.strip li', album);
  const size = album.classList.contains('meals') ? 6 : 4;
  const pages = Math.ceil(items.length / size);
  let page = 0;
  function turn(step) {
    page = (page + step + pages) % pages;
    items.forEach((item, i) => { item.hidden = Math.floor(i / size) !== page; });
    if (step) turnIn(one('.strip', album), step);
    one('.counter', album).textContent = (page + 1) + ' / ' + pages;
  }
  one('.pager', album).hidden = false;
  one('.next', album).addEventListener('click', () => turn(1));
  one('.prev', album).addEventListener('click', () => turn(-1));
  onSwipe(one('.strip', album), turn);
  turn(0);
}

// The two albums and the ticket viewer share the same keyboard and touch controls.
function bindViewer(dialog, surface, shift) {
  one('.close', dialog).addEventListener('click', () => dialog.close());
  one('.prev', dialog).addEventListener('click', () => shift(-1));
  one('.next', dialog).addEventListener('click', () => shift(1));
  onSwipe(surface, shift);
  dialog.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    shift(event.key === 'ArrowLeft' ? -1 : 1);
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
}

const viewer = one('#album-view');
if (typeof viewer.showModal === 'function') {
  const image = one('#enlargement');
  let book = [];
  let index = 0;
  const sheet = one('.contact-sheet', viewer);
  function buildSheet() {
    sheet.replaceChildren(...book.map((link, i) => {
      const thumb = document.createElement('button');
      const picture = one('img', link).cloneNode();
      picture.alt = '';
      thumb.type = 'button';
      thumb.setAttribute('aria-label', 'Show ' + one('span', link).textContent);
      thumb.append(picture);
      thumb.addEventListener('click', () => flip(i - index));
      return thumb;
    }));
  }
  function flip(step) {
    index = (index + step + book.length) % book.length;
    const link = book[index];
    image.alt = one('img', link).alt;
    image.src = link.href;
    image.parentElement.style.setProperty('--scene', 'url("' + one('img', link).src + '")');
    one('#photo-name').textContent = one('span', link).textContent;
    const active = sheet.children[index];
    for (const thumb of sheet.children) {
      thumb.setAttribute('aria-pressed', String(thumb === active));
      thumb.tabIndex = thumb === active ? 0 : -1;
    }
    if (sheet.contains(document.activeElement)) active.focus({preventScroll:true});
    if (viewer.open) {
      sheet.scrollLeft += active.getBoundingClientRect().left + active.offsetWidth / 2 -
        (sheet.getBoundingClientRect().left + sheet.clientWidth / 2);
    }
    if (step) turnIn(image, step);
    one('#photo-number').textContent = link.dataset.book + '  ·  ' + (index + 1) + ' / ' + book.length;
  }
  for (const link of all('.print')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      book = all('.print[data-book="' + link.dataset.book + '"]');
      index = book.indexOf(link);
      buildSheet();
      viewer.showModal();
      flip(0);
    });
  }
  bindViewer(viewer, image, flip);
}

const ticket = one('#ticket');
if (typeof ticket.showModal === 'function') {
  const games = all('.apps .favorite');
  const anime = all('.posters .favorite');
  const stamp = one('#stamp');
  let entries;
  let index;
  function showStamp() {
    const marked = entries[index].classList.contains('stamped');
    stamp.setAttribute('aria-pressed', String(marked));
    one('span', stamp).textContent = marked ? 'Stamped' : 'Stamp';
    ticket.classList.toggle('stamped', marked);
  }
  stamp.addEventListener('click', () => {
    entries[index].classList.toggle('stamped');
    showStamp();
  });
  function flipTicket(step) {
    index = (index + step + entries.length) % entries.length;
    const link = entries[index];
    ticket.classList.toggle('game', entries === games);
    one('.admission img').src = link.href;
    showStamp();
    if (step) turnIn(one('.admission'), step);
    one('#ticket-kind').textContent = (entries === games ? 'Pocket arcade' : 'Anime nights') + ' · ' + link.dataset.kind;
    one('#ticket-title').textContent = one('span', link).textContent;
    one('#ticket-note').textContent = link.dataset.note;
    one('#ticket-number').textContent = (index + 1) + ' / ' + entries.length;
  }
  function showTicket(group, slot) {
    entries = group;
    index = slot;
    flipTicket(0);
    ticket.showModal();
  }
  for (const group of [games, anime]) {
    group.forEach((link, i) => {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        showTicket(group, i);
      });
    });
  }
  bindViewer(ticket, one('.admission'), flipTicket);
}

// The two rows scroll together. Each marker represents one pair of posters.
const reel = one('.reel');
const controls = one('.reel-controls');
const columns = all('.posters a').slice(0, 7);
const prev = one('.prev', controls);
const next = one('.next', controls);
const markers = columns.map((item, i) => {
  const marker = document.createElement('button');
  marker.type = 'button';
  marker.setAttribute('aria-label', 'Show column ' + (i + 1) + ' of ' + columns.length);
  marker.addEventListener('click', () => {
    const left = item.offsetLeft - columns[0].offsetLeft;
    reel.scrollTo({left, behavior: reduced.matches ? 'instant' : 'smooth'});
  });
  one('.positions', controls).append(marker);
  return marker;
});
function syncReel() {
  const max = reel.scrollWidth - reel.clientWidth;
  controls.hidden = max <= 1;
  if (controls.hidden) return;
  prev.disabled = reel.scrollLeft <= 1;
  next.disabled = reel.scrollLeft >= max - 1;
  const bounds = reel.getBoundingClientRect();
  const visible = [];
  columns.forEach((item, i) => {
    const r = item.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const inView = x >= bounds.left && x <= bounds.right;
    markers[i].setAttribute('aria-pressed', String(inView));
    if (inView) visible.push(i + 1);
  });
  const label = 'Columns ' + visible[0] + ' to ' + visible.at(-1) + ' of ' + columns.length;
  const counter = one('.counter', controls);
  if (counter.textContent !== label) counter.textContent = label;
}
function slide(step) {
  const stride = columns[1].offsetLeft - columns[0].offsetLeft;
  const count = Math.max(1, Math.round(reel.clientWidth / stride));
  reel.scrollBy({left: step * count * stride, behavior: reduced.matches ? 'instant' : 'smooth'});
}
prev.addEventListener('click', () => slide(-1));
next.addEventListener('click', () => slide(1));
reel.addEventListener('scroll', syncReel, {passive:true});
window.addEventListener('resize', syncReel);
syncReel();

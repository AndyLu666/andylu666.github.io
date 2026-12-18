const root = document.documentElement;
const header = document.querySelector('header');
const navigation = document.querySelector('#navigation');
const anchors = [...navigation.querySelectorAll('a')];
const sections = anchors.map(anchor => document.querySelector(anchor.hash));
const menu = document.querySelector('#menu');
const theme = document.querySelector('#theme');

function setTheme(name) {
  const dark = name === 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  theme.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  theme.querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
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
  setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
  try {
    localStorage.setItem('theme', root.dataset.theme);
  } catch {
    // Theme changes still apply for this visit.
  }
});

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  navigation.classList.toggle('open', open);
  if (open) navigation.querySelector('[aria-current]').focus({ preventScroll: true });
}

menu.hidden = false;
menu.addEventListener('click', () => setMenu(!navigation.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

function markSection() {
  const boundary = header.offsetHeight + 64;
  let current = 0;
  sections.forEach((section, i) => {
    if (section.getBoundingClientRect().top <= boundary) current = i;
  });
  if (window.scrollY + innerHeight >= root.scrollHeight - 2) current = sections.length - 1;
  if (anchors[current].hasAttribute('aria-current')) return;
  anchors.forEach(anchor => anchor.removeAttribute('aria-current'));
  anchors[current].setAttribute('aria-current', 'location');
}

window.addEventListener('scroll', markSection, { passive: true });
window.addEventListener('resize', markSection);
window.addEventListener('load', markSection);

const plane = document.querySelector('#plane');
const route = document.querySelector('#route');
plane.hidden = false;
plane.addEventListener('click', () => {
  route.hidden = !route.hidden;
  plane.setAttribute('aria-expanded', String(!route.hidden));
});

const activities = document.querySelector('.activities');
activities.addEventListener('toggle', () => {
  if (!activities.open) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  activities.scrollIntoView({ block: 'nearest', behavior: reduced ? 'instant' : 'smooth' });
});

const newsToggle = document.querySelector('#news-toggle');
newsToggle.hidden = false;
function showNews(expanded) {
  newsToggle.setAttribute('aria-expanded', String(expanded));
  newsToggle.querySelector('span').textContent = expanded ? 'Show less' : 'View all news';
  document.querySelectorAll('.older').forEach(item => { item.hidden = !expanded; });
}
newsToggle.addEventListener('click', () => showNews(newsToggle.getAttribute('aria-expanded') !== 'true'));
showNews(false);

const filters = document.querySelector('#filters');
const papers = document.querySelectorAll('.papers article');
function showPapers(filter) {
  filters.querySelectorAll('button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  });
  papers.forEach(paper => {
    paper.hidden = filter !== 'all' && !paper.classList.contains(filter);
  });
  const visible = document.querySelectorAll('.papers article:not([hidden])').length;
  document.querySelector('#count').textContent = visible + ' of ' + papers.length + ' papers';
}

filters.addEventListener('click', event => {
  const button = event.target.closest('[data-filter]');
  if (button) showPapers(button.dataset.filter);
});
filters.hidden = false;
showPapers('featured');

const projectViews = document.querySelector('#project-views');
function showProjects(id) {
  if (!projectViews) return;
  projectViews.querySelectorAll('button').forEach(button => {
    const group = document.getElementById(button.getAttribute('aria-controls'));
    button.setAttribute('aria-pressed', String(group.id === id));
    group.hidden = group.id !== id;
  });
}
if (projectViews) {
  document.querySelector('#projects .section-head').append(projectViews);
  projectViews.hidden = false;
  projectViews.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const group = button.getAttribute('aria-controls');
    showProjects(group);
    if (location.hash !== '#' + group) history.pushState(null, '', '#' + group);
    document.querySelector('#projects').scrollIntoView();
  });
  showProjects('open-source');
}

function revealEntry() {
  const target = document.getElementById(location.hash.slice(1));
  const group = target?.closest('.projects');
  if (group) {
    showProjects(group.id);
    (target === group ? document.querySelector('#projects') : target).scrollIntoView();
    return;
  }
  if (target?.id === 'projects') showProjects('open-source');
  if (!target?.matches('.papers article')) return;
  if (target.hidden) showPapers('all');
  target.scrollIntoView();
}
window.addEventListener('hashchange', revealEntry);
document.querySelectorAll('a[href^="#paper-"], a[href^="#project-"]').forEach(link => {
  link.addEventListener('click', () => {
    if (link.hash === location.hash) revealEntry();
  });
});

document.querySelectorAll('.result-toggle').forEach(button => {
  const result = document.getElementById(button.getAttribute('aria-controls'));
  const title = button.closest('article').querySelector('h3').textContent;
  button.setAttribute('aria-label', button.textContent.trim() + ' for ' + title);
  result.hidden = true;
  button.hidden = false;
  button.addEventListener('click', () => {
    result.hidden = !result.hidden;
    button.setAttribute('aria-expanded', String(!result.hidden));
  });
});

function bibEntry(paper) {
  const venue = paper.querySelector('.venue');
  const { booktitle, journal } = venue.dataset;
  const title = paper.querySelector('h3 a');
  const authors = paper.querySelector('.authors').textContent.replaceAll('*', '').split(', ');
  const year = venue.textContent.match(/\d{4}/)[0];
  const key = authors[0].split(' ').pop().toLowerCase() + year + paper.id.slice(6);
  const type = journal ? 'article' : booktitle ? 'inproceedings' : 'misc';
  const fields = { title: '{' + title.textContent + '}', author: authors.join(' and '), year };
  if (journal) fields.journal = journal;
  if (booktitle) fields.booktitle = booktitle;
  if (title.hostname === 'doi.org') fields.doi = title.pathname.slice(1);
  if (title.hostname === 'arxiv.org') {
    fields.archivePrefix = 'arXiv';
    fields.eprint = title.pathname.split('/').pop();
  }
  fields.url = title.href;
  const body = Object.entries(fields).map(([name, value]) => '  ' + name + ' = {' + value + '}');
  return '@' + type + '{' + key + ',\n' + body.join(',\n') + '\n}';
}

const viewer = document.querySelector('#viewer');
const bibtex = document.querySelector('#bibtex');
if (typeof viewer.showModal === 'function') {
  const citation = bibtex.querySelector('textarea');
  const feedback = bibtex.querySelector('[role="status"]');
  papers.forEach(paper => {
    const button = document.createElement('button');
    button.textContent = 'Cite';
    button.setAttribute('aria-label', 'Cite ' + paper.querySelector('h3').textContent);
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => {
      feedback.textContent = '';
      citation.value = bibEntry(paper);
      bibtex.showModal();
    });
    paper.querySelector('.links').append(button);
  });
  document.querySelector('#copy-cite').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(citation.value);
      feedback.textContent = 'Copied';
    } catch {
      citation.focus();
      citation.select();
      feedback.textContent = 'Text selected. Use your device’s Copy command.';
    }
  });
  const figures = viewer.querySelector('.browse-figures');
  const image = viewer.querySelector('img');
  const pane = viewer.querySelector('#figure-pane');
  const zoom = viewer.querySelector('#zoom');
  let gallery = [];
  let current = 0;
  function setZoom(enlarged) {
    pane.classList.toggle('enlarged', enlarged);
    zoom.setAttribute('aria-pressed', String(enlarged));
    zoom.textContent = enlarged ? 'Fit' : 'Zoom in';
    pane.scrollTo(0, 0);
    if (enlarged) pane.focus({ preventScroll: true });
  }
  zoom.addEventListener('click', () => setZoom(!pane.classList.contains('enlarged')));
  image.addEventListener('click', () => zoom.click());
  function displayFigure(index) {
    current = (index + gallery.length) % gallery.length;
    const link = gallery[current];
    const caption = link.querySelector('img').alt;
    const entry = link.closest('article, li');
    viewer.querySelector('h3').textContent = entry.querySelector('h3').textContent;
    setZoom(false);
    image.classList.toggle('portrait-screen', Boolean(link.closest('.screens')));
    image.src = link.href;
    image.alt = caption;
    viewer.querySelector('a').href = link.href;
    viewer.querySelector('p').textContent = link.querySelector('span').textContent.trim() + ' · ' + caption;
    viewer.querySelector('#figure-count').textContent = (current + 1) + ' / ' + gallery.length;
    figures.hidden = gallery.length < 2;
  }
  viewer.querySelector('#previous-figure').addEventListener('click', () => displayFigure(current - 1));
  viewer.querySelector('#next-figure').addEventListener('click', () => displayFigure(current + 1));
  viewer.addEventListener('keydown', event => {
    if (event.target === pane && pane.classList.contains('enlarged')) return;
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    displayFigure(current + (event.key === 'ArrowRight' ? 1 : -1));
  });
  document.querySelectorAll('.thumb').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      gallery = [...link.closest('.projects, .papers').querySelectorAll('.thumb')]
        .filter(item => !item.closest('[hidden]'));
      displayFigure(gallery.indexOf(link));
      viewer.showModal();
    });
  });
  [viewer, bibtex].forEach(dialog => {
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
  });
}
root.classList.add('interactive');
revealEntry();

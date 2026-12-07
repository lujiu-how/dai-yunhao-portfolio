const wide = matchMedia('(min-width: 1050px)');
const reader = document.querySelector('#reader');
const links = new Map([...document.querySelectorAll('[data-entry]')].map(link => [link.dataset.entry, link]));
const panels = [...reader.querySelectorAll('[data-panel]')];
const intro = document.querySelector('#about');
const work = document.querySelector('#work');
const overviewProfile = document.querySelector('.overview-profile');
const overviewBack = document.querySelector('.overview-back');
let pageTransitionUntil = 0;
const preview = document.querySelector('.project-preview');
const previewCopy = preview.querySelector('.preview-copy');
const previewMedia = matchMedia('(min-width: 1050px) and (hover: hover)');
let previewTimer;
let previewLink;

function hidePreview() {
  clearTimeout(previewTimer);
  preview.hidden = true;
  previewCopy.replaceChildren();
  if (previewLink) previewLink.classList.remove('is-previewing');
  previewLink = null;
}

function startPreview(key, link) {
  if (!previewMedia.matches || work.classList.contains('project-open') || document.hidden || window.scrollY < work.offsetTop - 2 || performance.now() < pageTransitionUntil) return;
  hidePreview();
  const panel = panels.find(item => item.dataset.panel === key);
  if (!panel) return;
  const copy = panel.firstElementChild.cloneNode(true);
  for (const node of [copy, ...copy.querySelectorAll('[id]')]) node.removeAttribute('id');
  for (const video of copy.querySelectorAll('video')) {
    video.removeAttribute('autoplay');
    video.removeAttribute('controls');
    video.preload = 'none';
  }
  previewCopy.append(copy);
  previewLink = link;
  link.classList.add('is-previewing');
  const directoryRight = document.querySelector('.work-index').getBoundingClientRect().right;
  preview.style.setProperty('--preview-region-left', (directoryRight + 24) + 'px');
  preview.hidden = false;
  previewTimer = setTimeout(() => {
    if (previewLink === link && !work.classList.contains('project-open') && !document.hidden) link.click();
  }, 5000);
}

previewMedia.addEventListener('change', hidePreview);
window.addEventListener('resize', hidePreview);
document.addEventListener('visibilitychange', hidePreview);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') hidePreview();
});
document.querySelector('.work-index').addEventListener('scroll', hidePreview, { passive: true });

function goToPage(page) {
  hidePreview();
  resetBoundary();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  pageTransitionUntil = performance.now() + (reduceMotion ? 150 : 750);
  page.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' });
}

const boundaryHint = document.querySelector('.scroll-boundary-hint');
let edgeDirection = 0;
let lastWheelAt = -Infinity;
let returningToIntro = false;

function resetBoundary() {
  edgeDirection = 0;
  boundaryHint.hidden = true;
}

function armBoundary(direction) {
  edgeDirection = direction;
  boundaryHint.textContent = '已到顶部，再次向上滑，返回个人介绍';
  boundaryHint.hidden = false;
}

function finishIntroReturn() {
  if (!returningToIntro || window.scrollY > 2) return;
  returningToIntro = false;
  history.pushState(null, '', '#about');
  showEntry(false);
}

function returnToIntro() {
  returningToIntro = true;
  goToPage(intro);
  // Reset the work layout only after it has left the viewport.
  finishIntroReturn();
  setTimeout(finishIntroReturn, 850);
}

window.addEventListener('scroll', () => {
  hidePreview();
  finishIntroReturn();
}, { passive: true });

document.querySelector('.intro-back').addEventListener('click', event => {
  event.preventDefault();
  returnToIntro();
});

window.addEventListener('wheel', event => {
  if (!wide.matches) return;
  if (event.ctrlKey || Math.abs(event.deltaY) < 1 || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  hidePreview();
  const now = performance.now();
  const released = now - lastWheelAt > 180;
  lastWheelAt = now;
  const onIntro = window.scrollY < work.offsetTop / 2;

  if (returningToIntro || now < pageTransitionUntil) {
    event.preventDefault();
    return;
  }

  const insideReader = event.target.closest('#reader');
  if (!onIntro && insideReader) {
    const direction = Math.sign(event.deltaY);
    if (direction > 0) {
      resetBoundary();
      return;
    }
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? reader.clientHeight : 1);
    const atBoundary = reader.scrollTop <= 1;
    const reachesBoundary = reader.scrollTop + delta <= 0;
    if (!atBoundary && !reachesBoundary) {
      resetBoundary();
      return;
    }
    event.preventDefault();
    if (!atBoundary) {
      reader.scrollTop = 0;
      armBoundary(direction);
      return;
    }
    if (edgeDirection === direction && released) {
      resetBoundary();
      returnToIntro();
    } else {
      armBoundary(direction);
    }
    return;
  }

  resetBoundary();
  if (onIntro) {
    event.preventDefault();
    if (event.deltaY > 0) goToPage(work);
    return;
  }

  const index = event.target.closest('.work-index');
  if (index && (event.deltaY > 0 || index.scrollTop > 0)) return;

  event.preventDefault();
  if (event.deltaY < 0) returnToIntro();
}, { passive: false });

document.querySelector('.intro-link').addEventListener('click', event => {
  if (!wide.matches) return;
  event.preventDefault();
  goToPage(work);
});

function showEntry(animate = true) {
  resetBoundary();
  hidePreview();
  const route = location.hash;
  const key = route.startsWith('#project/') ? route.slice(9) : null;
  const selected = links.has(key) ? key : null;

  // Legacy home routes open real documents on mobile.
  if (!wide.matches) {
    if (selected !== null) location.replace(links.get(selected).href);
    else if (['#work', '#projects', '#team', '#strategy', '#ai', '#personal-information', '#resume'].includes(route)) {
      location.replace('work.html' + (route === '#work' ? '' : route));
    }
    return;
  }

  const index = document.querySelector('.work-index');
  const previousBounds = index.getBoundingClientRect();
  const wasOpen = work.classList.contains('project-open');

  work.classList.toggle('project-open', selected !== null);
  overviewProfile.hidden = selected !== null;
  overviewBack.hidden = selected === null;
  reader.hidden = selected === null;
  for (const panel of panels) {
    panel.hidden = panel.dataset.panel !== selected;
    if (panel.hidden) for (const video of panel.querySelectorAll('video')) video.pause();
  }
  for (const [id, link] of links) {
    if (id === selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  reader.scrollTop = 0;
  if (wide.matches && animate && wasOpen !== (selected !== null) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const nextBounds = index.getBoundingClientRect();
    index.animate([
      { transform: 'translate(' + (previousBounds.left - nextBounds.left) + 'px, ' + (previousBounds.top - nextBounds.top) + 'px)' },
      { transform: 'translate(0, 0)' }
    ], { duration: 420, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    if (selected !== null) {
      reader.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'translateX(0)' }],
        { duration: 340, delay: 100, fill: 'backwards', easing: 'ease-out' });
    }
  }
}

overviewBack.addEventListener('click', event => {
  event.preventDefault();
  history.pushState(null, '', '#work');
  showEntry();
  document.querySelector('.work-index').scrollTop = 0;
});

for (const [key, link] of links) {
  link.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') startPreview(key, link);
  });
  link.addEventListener('pointerleave', hidePreview);
  link.addEventListener('focus', () => startPreview(key, link));
  link.addEventListener('blur', hidePreview);
  link.addEventListener('click', event => {
    if (!wide.matches) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== '#project/' + key) history.pushState(null, '', '#project/' + key);
    showEntry();
    reader.focus({ preventScroll: true });
  });
}
// Desktop cross-project links keep the existing reading pane; mobile uses native pages.
reader.addEventListener('click', event => {
  if (!wide.matches || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = event.target.closest('a[href]');
  if (!target || target.target === '_blank' || target.hasAttribute('download')) return;
  const entry = [...links].find(([, link]) => link.href === target.href);
  if (!entry) return;
  event.preventDefault();
  const [key] = entry;
  if (location.hash !== '#project/' + key) history.pushState(null, '', '#project/' + key);
  showEntry();
  reader.focus({ preventScroll: true });
});
window.addEventListener('popstate', showEntry);
window.addEventListener('hashchange', showEntry);
wide.addEventListener('change', () => showEntry(false));
showEntry();
if (wide.matches && location.hash.startsWith('#project/') && links.has(location.hash.slice(9))) {
  document.querySelector('#work').scrollIntoView({ behavior: 'instant' });
}

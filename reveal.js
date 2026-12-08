const portrait = document.querySelector('.photos');
const original = portrait.querySelector('.before');
const alternate = portrait.querySelector('.after');
const button = document.querySelector('.compare-toggle');
const label = button.querySelector('.compare-label');
const caption = document.querySelector('.hint');
const pointer = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
const touchPointer = matchMedia('(any-pointer: coarse)');
const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)');
const supportsMask = CSS.supports('mask-image', 'radial-gradient(black, transparent)');
const hangingCards = document.querySelectorAll('.hanging-card');
const rackTitle = document.querySelector('.rack-detail strong');
const rackDescription = document.querySelector('.rack-detail p');
let selectedCard = null;
let spotlightFrame = 0;
let pointerX = 0;
let pointerY = 0;
let touchGesture = null;

function updatePointerHint() {
  if (button.disabled) return;
  const touchSpotlight = supportsMask && motionAllowed.matches;
  portrait.toggleAttribute('data-touch-spotlight', touchSpotlight);
  if (portrait.dataset.view === 'full') caption.textContent = 'Kombinle’nin önerisi';
  else if (pointer.matches && supportsMask) caption.textContent = 'Fotoğrafın üzerinde fareyi gezdir';
  else if (touchPointer.matches) caption.textContent = touchSpotlight
    ? 'Dokun veya yana sürükle' : 'Karşılaştırmak için fotoğrafa dokun';
  else caption.textContent = 'İlk kombin';
}

function clearSpotlight() {
  cancelAnimationFrame(spotlightFrame);
  spotlightFrame = 0;
  if (portrait.dataset.view === 'spot') portrait.removeAttribute('data-view');
}

function toggleComparison() {
  clearSpotlight();
  const show = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', String(show));
  if (show) portrait.dataset.view = 'full';
  else portrait.removeAttribute('data-view');
  label.textContent = show ? 'İlk kombine dön' : 'Öneriyi gör';
  original.setAttribute('aria-hidden', String(show));
  alternate.setAttribute('aria-hidden', String(!show));
  alternate.alt = show ? 'Gri kumaş pantolon, ekru triko ve siyah loafer ile kombinlenmiş.' : '';
  updatePointerHint();
}

button.addEventListener('click', toggleComparison);

function moveSpotlight(event) {
  pointerX = event.clientX;
  pointerY = event.clientY;
  if (spotlightFrame) return;

  spotlightFrame = requestAnimationFrame(() => {
    spotlightFrame = 0;
    const bounds = portrait.getBoundingClientRect();
    alternate.style.setProperty('--x', `${pointerX - bounds.left}px`);
    alternate.style.setProperty('--y', `${pointerY - bounds.top}px`);
    if (portrait.dataset.view !== 'spot') portrait.dataset.view = 'spot';
  });
}

portrait.addEventListener('pointerdown', event => {
  if (button.disabled || !event.isPrimary || event.button !== 0 ||
    (event.pointerType !== 'touch' && event.pointerType !== 'pen')) return;

  touchGesture = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  portrait.setPointerCapture(event.pointerId);
  if (supportsMask && motionAllowed.matches && portrait.dataset.view !== 'full') moveSpotlight(event);
});

portrait.addEventListener('pointermove', event => {
  if (button.disabled || !supportsMask || !motionAllowed.matches || portrait.dataset.view === 'full') return;
  if (event.pointerType === 'mouse' && pointer.matches && !touchGesture) moveSpotlight(event);
  if (touchGesture?.id !== event.pointerId) return;

  touchGesture.moved ||= Math.hypot(event.clientX - touchGesture.x, event.clientY - touchGesture.y) > 8;
  moveSpotlight(event);
});

function finishTouch(event) {
  if (touchGesture?.id !== event.pointerId) return;
  const { x, y, moved } = touchGesture;
  touchGesture = null;
  clearSpotlight();
  if (event.type === 'pointerup' && !moved && Math.hypot(event.clientX - x, event.clientY - y) <= 8) {
    toggleComparison();
  }
}

portrait.addEventListener('pointerup', finishTouch);
portrait.addEventListener('pointercancel', finishTouch);
portrait.addEventListener('lostpointercapture', finishTouch);
portrait.addEventListener('pointerleave', event => {
  if (event.pointerType === 'mouse' && !touchGesture) clearSpotlight();
});

function showRackDetail(card = selectedCard ?? hangingCards[0]) {
  rackTitle.textContent = document.getElementById(card.getAttribute('aria-labelledby')).textContent;
  rackDescription.textContent = document.getElementById(card.getAttribute('aria-describedby')).textContent;
}

for (const card of hangingCards) {
  card.addEventListener('click', () => {
    selectedCard = selectedCard === card ? null : card;
    for (const other of hangingCards) other.setAttribute('aria-pressed', String(other === selectedCard));
    showRackDetail();
  });
  card.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') showRackDetail(card);
  });
  card.addEventListener('pointerleave', () => showRackDetail());
  card.addEventListener('focus', () => showRackDetail(card));
  card.addEventListener('blur', () => showRackDetail());
}
showRackDetail();

const story = document.querySelector('.story');
const storyStage = story.querySelector('.story-stage');
const storyCaption = story.querySelector('.story-caption');
const storySteps = [...story.querySelectorAll('.story-step')];
const storyCaptions = {
  photo: 'Örnek fotoğraf',
  pieces: 'Dolabına ayrılan üç parça',
  outfit: 'Örnek kombin · Zeytin yeşili ceket',
};
const stackedStory = matchMedia('(max-width: 740px)');
let storyFrame = 0;
let storyVisible = !('IntersectionObserver' in window);

function syncStory() {
  storyFrame = 0;
  const storyBounds = story.getBoundingClientRect();
  if (storyBounds.top >= innerHeight || storyBounds.bottom <= 0) return;
  const trigger = innerHeight * (stackedStory.matches ? .72 : .57);
  const active = storySteps.findLast(step => step.getBoundingClientRect().top <= trigger) ?? storySteps[0];
  const state = active.dataset.storyStep;
  if (storyStage.dataset.step === state) return;
  storyStage.dataset.step = state;
  storyCaption.textContent = storyCaptions[state];
  for (const step of storySteps) {
    if (step === active) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  }
}

function scheduleStorySync() {
  if (storyVisible && !storyFrame) storyFrame = requestAnimationFrame(syncStory);
}

story.dataset.enhanced = '';
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    storyVisible = entry.isIntersecting;
    scheduleStorySync();
  });
  observer.observe(story);
}
window.addEventListener('scroll', scheduleStorySync, { passive: true });
window.addEventListener('resize', scheduleStorySync);
scheduleStorySync();

const geminiPreview = document.querySelector('.gemini-preview');
if (geminiPreview && 'IntersectionObserver' in window) {
  const previewObserver = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .65) return;
    geminiPreview.dataset.demo = 'playing';
    previewObserver.disconnect();
  }, { threshold: .65 });

  geminiPreview.dataset.demo = 'ready';
  previewObserver.observe(geminiPreview);
}

pointer.addEventListener('change', () => {
  if (!pointer.matches && !touchGesture) clearSpotlight();
  updatePointerHint();
});
touchPointer.addEventListener('change', updatePointerHint);
motionAllowed.addEventListener('change', () => {
  clearSpotlight();
  updatePointerHint();
});
alternate.decode().then(() => {
  button.disabled = false;
  updatePointerHint();
}).catch(() => {
  caption.textContent = 'Önerilen kombin görseli yüklenemedi.';
});

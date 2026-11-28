const slides = [...document.querySelectorAll('.slide')];
const counter = document.querySelector('#counter');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const van = document.querySelector('.van');
const fa = number => new Intl.NumberFormat('fa-IR').format(number);

// The diagrams are illustrative, not a representation of actual route calculations.
const roads = '<path d="M0 75L600 75 M0 155L600 155 M0 245L600 245 M0 330L600 330 M90 0L90 416 M180 0L180 416 M280 0L280 416 M390 0L390 416 M500 0L500 416" stroke="#4a7580" stroke-opacity=".38" stroke-width="2" fill="none"/>';
const points = [[102,161],[227,96],[479,134],[489,304]];
for (const map of document.querySelectorAll('[data-map]')) {
  const type = map.dataset.map;
  const routes = {
    fleet: '<path d="M288 329L177 325L156 237L102 161L139 116L227 96L231 208L313 251Z" stroke="#79e5d6"/><path d="M288 329L344 304L369 205L446 181L479 134L519 210L489 304L407 356Z" stroke="#f0ca70"/>',
    long: '<path d="M288 329L227 96L489 304L102 161L479 134Z" stroke="#f0ca70"/>',
    short: '<path d="M288 329L102 161L227 96L479 134L489 304Z" stroke="#79e5d6"/>',
    stops: ''
  };
  const pins = points.map(([x,y], i) => `<circle cx="${x}" cy="${y}" r="14" fill="${type === 'fleet' && i > 1 ? '#f0ca70' : '#79e5d6'}"/><text x="${x}" y="${y + 5}" text-anchor="middle" fill="#103a40" font-size="15" font-weight="bold">${fa(i+1)}</text>`).join('');
  map.innerHTML = `<svg viewBox="0 0 600 416" role="img" aria-label="نقشهٔ شماتیک مبدأ و چهار مقصد"><g>${roads}</g><g fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${routes[type]}</g>${pins}<circle cx="288" cy="329" r="19" fill="#79e5d6"/><path d="M276 329l12-10 12 10v10h-24z" fill="#103a40"/></svg>`;
}
let index = 0;
function show(nextIndex, updateHash = true) {
  index = Math.max(0, Math.min(slides.length - 1, nextIndex));
  slides.forEach((slide, i) => { slide.hidden = i !== index; });
  counter.textContent = `${fa(index + 1)} از ${fa(slides.length)}`;
  previous.disabled = index === 0;
  next.disabled = index === slides.length - 1;
  van.style.setProperty('--progress', `${9 + 82 * index / (slides.length - 1)}%`);
  if (updateHash) history.replaceState(null, '', `#slide-${index + 1}`);
}
function showHash() {
  const match = location.hash.match(/^#slide-(\d+)$/);
  show(match ? Number(match[1]) - 1 : 0, false);
}
previous.addEventListener('click', () => show(index - 1));
next.addEventListener('click', () => show(index + 1));
window.addEventListener('hashchange', showHash);
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    show(index + (event.key === 'ArrowDown' ? 1 : -1));
  }
});
showHash();

const hero = document.querySelector("#intro");
const pin = hero.querySelector(".hero-pin");
const stage = document.querySelector("#hero-stage");
const scene = document.querySelector("#dragon-scene");
const canvas = document.querySelector("#dragon-canvas");
const stageGroup = hero.querySelector(".stage-list");
const controls = hero.querySelector(".lifecycle");
const buttons = [...stageGroup.querySelectorAll("button")];
const previous = document.querySelector("#previous-scene");
const next = document.querySelector("#next-scene");
const chapterWork = document.querySelector("#chapter-work");
const mode = document.querySelector("#view-mode");
const indexLabel = document.querySelector("#scene-index");
const title = document.querySelector("#scene-title");
const description = document.querySelector("#scene-description");
const status = document.querySelector("#scene-status");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const pinnedFilm = matchMedia("(min-height: 580px) and (min-width: 721px) and (prefers-reduced-motion: no-preference), (min-height: 715px) and (prefers-reduced-motion: no-preference)");

const chapters = [
  { name: "Egg", title: "Before the first flight", copy: "I build full-stack applications with Java, Spring Boot, and React.", alt: "An obsidian dragon egg rests on volcanic rock." },
  { name: "Hatch", title: "Out of the shell", copy: "I turn an idea into a working flow, from the data model and API to the screen people use.", alt: "The egg splits and a young dragon emerges." },
  { name: "Grow", title: "Growing into it", copy: "I build out the edge cases: different user roles, faster lookups, and keeping progress when a connection drops.", alt: "The young dragon grows horns, a long tail, and wings." },
  { name: "Flight", title: "Into the air", copy: "Explore four projects you can open and try, including the grievance platform I built at Infosys Springboard.", alt: "The dragon lifts off and beats its wings." },
];

let active = 0;
let progress = 0;
let target = 0;
let raf = 0;
let background = false;
let blend = 0, frameTop = 0, frameHeight = 0;
let lastPointer = null;
let view = "art";
let static3D = false;
let renderer = null;
let sceneTime = 0;
let previousFrame = 0;
const pointer = [0, 0, 0];
const aim = [0, 0, 0];

function showChapter(index, announce = false) {
  const changed = index !== active;
  active = index;
  const chapter = chapters[index];
  scene.dataset.stage = String(index);
  title.textContent = chapter.title;
  description.textContent = chapter.copy;
  indexLabel.textContent = `0${index + 1} / 0${chapters.length}`;
  previous.disabled = index === 0;
  next.hidden = index === chapters.length - 1;
  chapterWork.hidden = !next.hidden;
  if (!next.hidden) next.firstChild.textContent = `Next: ${chapters[index + 1].name} `;
  buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
  if (announce) status.textContent = chapter.alt;
  if (changed && !reducedMotion.matches) {
    for (const element of [title, description]) {
      element.getAnimations().forEach(animation => animation.cancel());
      element.animate([{ opacity: .24, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }],
        { duration: 350, easing: "ease-out" });
    }
  }
}

function chapterDistance() {
  return Math.max(1, (hero.clientHeight - pin.clientHeight) / (chapters.length - 1));
}

function readScroll() {
  updateBackground();
  if (!pinnedFilm.matches) return;
  const start = hero.offsetTop - document.querySelector(".site-header").offsetHeight;
  target = Math.min(chapters.length - 1, Math.max(0, (window.scrollY - start) / chapterDistance()));
  const current = Math.round(target);
  if (current !== active) showChapter(current);
  requestDraw();
}

function goToChapter(index, focusButton = false) {
  const oldControl = document.activeElement;
  const selected = Math.min(chapters.length - 1, Math.max(0, index));
  target = selected;
  showChapter(selected, true);
  if (pinnedFilm.matches) {
    const start = hero.offsetTop - document.querySelector(".site-header").offsetHeight;
    window.scrollTo({ top: Math.round(start + selected * chapterDistance()), behavior: "instant" });
  }
  if (!pinnedFilm.matches && pin.getBoundingClientRect().top < document.querySelector(".site-header").offsetHeight) {
    window.scrollTo({ top: hero.offsetTop - document.querySelector(".site-header").offsetHeight, behavior: "instant" });
  }
  if (focusButton) buttons[selected].focus({ preventScroll: true });
  else if (oldControl === next && next.hidden) chapterWork.focus({ preventScroll: true });
  else if (oldControl === previous && previous.disabled) next.focus({ preventScroll: true });
  requestDraw();
}

function setView(nextView) {
  view = nextView;
  scene.dataset.view = nextView;
  updateBackground();
  mode.textContent = nextView === "live" ? "View artwork" : "View live 3D";
  mode.setAttribute("aria-label", nextView === "live" ? "View original dragon artwork" : "View live 3D dragon");
  if (document.activeElement === mode) {
    status.textContent = nextView === "live" ? "Live 3D view" : "Original dragon artwork";
  }
  requestDraw();
}

function requestDraw() {
  if (raf || document.hidden || !renderer || view !== "live") return;
  raf = requestAnimationFrame(draw);
}

function draw(now) {
  raf = 0;
  if (document.hidden || view !== "live" || !renderer) {
    previousFrame = 0;
    return;
  }
  const delta = Math.min((now - (previousFrame || now)) / 1000, .1);
  previousFrame = now;
  if (reducedMotion.matches) {
    if (!static3D) {
      setView("art");
      return;
    }
    renderer.render(0, target, [0, 0, 0]);
    return;
  }
  sceneTime += delta;
  const approach = 1 - Math.exp(-delta * 7);
  progress += (target - progress) * approach;
  pointer[2] += (aim[2] - pointer[2]) * approach;
  pointer[0] += (aim[0] - pointer[0]) * approach;
  pointer[1] += (aim[1] - pointer[1]) * approach;
  renderer.render(sceneTime, progress + (3-progress)*blend, pointer, blend, frameTop, frameHeight);
  requestDraw();
}

function startRenderer() {
  try {
    renderer = window.createDragonRenderer(canvas);
    if (!renderer) return;
    renderer.resize();
    mode.hidden = false;
    setView(reducedMotion.matches ? "art" : "live");
  } catch (error) {
    console.warn("Dragon scene unavailable", error);
    renderer = null;
    mode.hidden = true;
    setView("art");
  }
}

buttons.forEach((button, i) => button.addEventListener("click", () => goToChapter(i)));
previous.addEventListener("click", () => goToChapter(active - 1));
next.addEventListener("click", () => goToChapter(active + 1));
stageGroup.addEventListener("keydown", event => {
  const shifts = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: chapters.length - 1 };
  if (!Object.hasOwn(shifts, event.key)) return;
  event.preventDefault();
  goToChapter(shifts[event.key], true);
});
mode.addEventListener("click", () => {
  static3D = view === "art" && reducedMotion.matches;
  setView(view === "live" ? "art" : "live");
});
canvas.addEventListener("webglcontextlost", event => {
  event.preventDefault();
  renderer = null;
  mode.hidden = true;
  setView("art");
});
canvas.addEventListener("webglcontextrestored", startRenderer);

let touchRelease;
function trackPointer(event) {
  if (reducedMotion.matches || background) return;
  clearTimeout(touchRelease);
  const rect = stage.getBoundingClientRect();
  const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  aim[0] = (x - .5) * 2;
  aim[1] = Math.min(1, y * rect.height / Math.max(1, canvas.clientHeight)) * 2 - 1;
  aim[2] = 1;
  stage.classList.add("tracking");
  scene.style.setProperty("--light-x", `${x * 100}%`);
  scene.style.setProperty("--light-y", `${y * 100}%`);
  scene.style.setProperty("--art-x", `${aim[0] * -15}px`);
  scene.style.setProperty("--art-y", `${aim[1] * -10}px`);
}
function releasePointer() {
  lastPointer = null;
  aim[2] = 0;
  stage.classList.remove("tracking");
  for (const name of ["--light-x", "--light-y", "--art-x", "--art-y"]) scene.style.removeProperty(name);
}
stage.addEventListener("pointermove", trackPointer);
stage.addEventListener("pointerdown", trackPointer);
stage.addEventListener("pointerleave", event => {
  stage.classList.remove("tracking");
  if (event.pointerType !== "touch" && active !== 3 && !background) releasePointer();
});

window.addEventListener("blur", releasePointer);

for (const project of document.querySelectorAll(".project")) {
  project.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    const rect = project.getBoundingClientRect();
    project.style.setProperty("--card-x", `${event.clientX - rect.left}px`);
    project.style.setProperty("--card-y", `${event.clientY - rect.top}px`);
  });
}

function updateSize() {
  const header = document.querySelector(".site-header");
  hero.style.setProperty("--header-size", `${header.offsetHeight}px`);
  document.documentElement.style.setProperty("--header-size", `${header.offsetHeight}px`);
  renderer?.resize();
  readScroll();
  requestDraw();
}

controls.hidden = false;
hero.querySelector(".scene-tools").hidden = false;
hero.classList.add("has-chapters");
showChapter(0);
window.addEventListener("scroll", readScroll, { passive: true });
window.addEventListener("resize", updateSize);
new ResizeObserver(updateSize).observe(stage);
function aimAtFlight() {
  if (!lastPointer) return;
  aim[0] = lastPointer.x / document.documentElement.clientWidth * 2 - 1;
  aim[1] = Math.max(-1, Math.min(1, (lastPointer.y-frameTop)/frameHeight*2-1));
  aim[2] = 1;
}
function updateBackground() {
  const header = document.querySelector(".site-header").offsetHeight;
  const rect = stage.getBoundingClientRect();
  const distance = header - rect.top;
  // On short screens the stage scrolls freely. Keep it interactive while visible.
  const pinned = pinnedFilm.matches;
  const leaving = pinned ? distance > 0 : rect.bottom <= header;
  const shouldFly = leaving && view === "live" && !reducedMotion.matches;
  const changed = background !== shouldFly;
  background = shouldFly;
  if (changed) {
    if (background) document.body.prepend(canvas);
    else scene.append(canvas);
    renderer?.resize();
  }
  // Keep one flying dragon and expand its viewport as the pinned scene exits.
  const t = background ? Math.min(1, distance / rect.height) : 0;
  blend = t*t*(3-2*t);
  frameTop = (pinned ? header : rect.top)*(1-blend);
  frameHeight = rect.height*(innerWidth <= 720 ? .68 : 1)*(1-blend)+innerHeight*blend;
  if (background) {
    document.body.style.setProperty("--glow", 1-blend);
    document.body.style.setProperty("--dragon-opacity", 1-blend*(innerWidth <= 720 ? .66 : .51));
    aimAtFlight();
  } else if (changed && lastPointer) trackPointer({clientX:lastPointer.x,clientY:lastPointer.y});
  requestDraw();
}
function rememberPointer(event) {
  if (reducedMotion.matches) return;
  clearTimeout(touchRelease);
  lastPointer = { x: event.clientX, y: event.clientY };
  if (background || active === 3) aimAtFlight();
}
window.addEventListener("pointermove", rememberPointer, { passive: true });
window.addEventListener("pointerdown", rememberPointer, { passive: true });
window.addEventListener("pointercancel", releasePointer);
window.addEventListener("pointerup", event => {
  if (event.pointerType === "touch") touchRelease = setTimeout(releasePointer, 900);
});
document.documentElement.addEventListener("pointerleave", event => {
  if (event.pointerType !== "touch") releasePointer();
});
document.addEventListener("visibilitychange", () => {
  previousFrame = 0;
  requestDraw();
});
reducedMotion.addEventListener("change", event => {
  static3D = false;
  if (event.matches) setView("art");
  updateSize();
});
pinnedFilm.addEventListener("change", updateSize);
updateSize();
startRenderer();

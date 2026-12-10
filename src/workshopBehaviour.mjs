/** Decorative simulation only. All work channels require authoritative fresh work. */
// Defaults preserve the previous workshop. Each composition supplies its own
// floor, equipment anchors and stationary interaction facing.
export const WORKSHOP = Object.freeze({ restX: 78, workX: 209, minX: 70, maxX: 212, groundY: 118, fps: 4 });
const quietPose = (view) => view.lifecycle === "error" || view.pose === "miningQuiet" || view.lifecycle === "unavailable";
export function staticWorkshopPose(view, geometry = WORKSHOP) {
  return { x: view.activeWork || view.lifecycle === "stopping" ? geometry.workX : geometry.restX,
    seed: 173, recent: [], cooldowns: {}, plan: null, context: context(view), tick: 0, behaviourTick: 0, frame: quietPose(view) ? 3 : view.activeWork ? 2 : 0, phase: "still", facing: 1, velocity: 0,
    characterMs: 0, machineMs: 0, lightMs: 0, dustMs: 0, machineFrame: 0, lightFrame: 0, dustFrame: 0,
    energy: view.activeWork ? .65 : 0 };
}
// Logical anchors and small activity definitions can be reused by another theme.
export const WORKSHOP_ANCHORS = Object.freeze({ home: 78, shelf: 94, cabinet: 193, cradle: 209 });
export const ACTIVITIES = Object.freeze({
  rest: { anchor: "home", phase: "rest", duration: [48, 128], cooldown: 0 },
  look: { anchor: "shelf", phase: "look", duration: [8, 20], cooldown: 100 },
  stretch: { anchor: "home", phase: "stretch", duration: [8, 12], cooldown: 180 },
  sleep: { anchor: "home", phase: "sleep", duration: [80, 160], cooldown: 720 },
  tend: { anchor: "cradle", phase: "tend", duration: [24, 48], cooldown: 20 },
  inspect: { anchor: "cabinet", phase: "inspect", duration: [12, 28], cooldown: 100 },
  observe: { anchor: "cradle", phase: "observe", duration: [20, 48], cooldown: 0 },
});
const context = (view) => view.activeWork ? "work" : view.lifecycle;
function roll(state) {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return state.seed / 4294967296;
}
function duration(state, range) { return range[0] + Math.floor(roll(state) * (range[1] - range[0] + 1)); }
function choose(state, working, geometry, intensity) {
  const weights = working ? intensity === "gentle" ? {tend:3,inspect:1,observe:6} : intensity === "lively" ? {tend:6,inspect:3,observe:3} : {tend:5,inspect:2,observe:4}
    : {rest:8,look:2,stretch:1,sleep:1};
  const candidates = Object.entries(weights).filter(([id]) => !state.cooldowns[id] && (["rest","observe"].includes(id) || state.recent.at(-1) !== id))
    .map(([id,weight]) => [id,weight * (state.recent.includes(id) ? .35 : 1)]);
  let choice = roll(state) * candidates.reduce((total,[,weight]) => total + weight,0);
  let id = working ? "observe" : "rest";
  for (const [candidate,weight] of candidates) { choice -= weight; if (choice < 0) { id = candidate; break; } }
  const def = ACTIVITIES[id];
  state.recent = [...state.recent, id].slice(-2);
  state.cooldowns[id] = def.cooldown;
  return { id, target: (geometry.anchors ?? WORKSHOP_ANCHORS)[def.anchor], stage: "anticipate", remaining: 2, dwell: duration(state, def.duration) };
}
export function workshopNeedsAnimation(view, frame, geometry = WORKSHOP) {
  return view.animate || (view.lifecycle === "stopped" && (frame.x !== geometry.restX || ["walk", "turn", "withdraw", "settling", "settle"].includes(frame.phase)));
}
function moveToward(previous, target, phase, geometry) {
  const distance = target - previous.x;
  const desired = distance ? Math.sign(distance) : geometry.facing?.[phase] ?? 1;
  // Hold a neutral turning pose before mirroring; never moonwalk during work.
  if (desired !== previous.facing) return {x:previous.x,phase:"turn",facing:previous.phase === "turn" && previous.behaviourTick >= 1 ? desired : previous.facing,velocity:0};
  if (distance && previous.phase === "turn" && previous.behaviourTick < 2) return {x:previous.x,phase:"turn",facing:desired,velocity:0};
  if (!distance) return {x:previous.x,phase,facing:desired,velocity:0};
  const limit = Math.abs(distance) <= 8 ? 2 : Math.abs(distance) <= 18 ? 4 : 6;
  const velocity = Math.min((previous.velocity ?? 0)+2,limit,Math.abs(distance));
  return {x:Math.max(geometry.minX,Math.min(geometry.maxX,previous.x+Math.sign(distance)*velocity)),phase:"walk",facing:desired,velocity};
}

function stepCharacter(previous, view, geometry, intensity) {
  const tick = previous.tick + 1;
  const mode = context(view);
  const state = { seed: previous.seed, recent: [...previous.recent], cooldowns: Object.fromEntries(Object.entries(previous.cooldowns).map(([id, n]) => [id, Math.max(0, n-1)])) };
  let plan = previous.plan ? { ...previous.plan } : null;
  if (previous.context !== mode) plan = null;
  let target = previous.x, phase = "rest";
  if (view.lifecycle === "starting") {
    target = tick <= 2 ? previous.x : geometry.workX;
    phase = tick <= 2 ? (["sleep", "wake"].includes(previous.phase) ? "wake" : "notice") : "prepare";
  } else if (["stopping", "stopped"].includes(view.lifecycle)) {
    const withdrawing = tick <= 2 && previous.x !== geometry.restX;
    target = withdrawing ? previous.x : geometry.restX;
    phase = withdrawing ? "withdraw" : target !== previous.x ? "return" : "settling";
    if (previous.x === geometry.restX) {
      const held = previous.phase === "settling" ? previous.behaviourTick : 0;
      phase = previous.phase === "sleep" ? "sleep" : previous.phase === "settle" ? previous.behaviourTick >= 3 ? "sleep" : "settle" : held >= 3 ? "settle" : "settling";
    }
    plan = null;
  } else if (view.activeWork || view.lifecycle === "ready") {
    if (!plan) {
      if (previous.context !== mode || previous.phase === "still") {
        const id = view.activeWork ? "tend" : "rest";
        plan = { id, target: view.activeWork ? geometry.workX : geometry.restX, stage: view.activeWork || previous.phase === "wake" ? "anticipate" : "act", remaining: view.activeWork ? 2 : previous.phase === "wake" ? 4 : duration(state, [40,80]), dwell: duration(state, ACTIVITIES[id].duration) };
        state.recent = [id];
      } else plan = choose(state, view.activeWork, geometry, intensity);
    }
    target = plan.target;
    if (plan.stage === "anticipate") {
      target = previous.x;
      phase = previous.phase === "sleep" || previous.phase === "wake" ? "wake" : "notice";
      if (--plan.remaining <= 0) plan.stage = "travel";
    } else if (plan.stage === "travel") {
      phase = "turn";
      if (previous.x === target) { plan.stage = "act"; plan.remaining = plan.dwell; }
    } else if (plan.stage === "act") {
      phase = ACTIVITIES[plan.id].phase;
      if (--plan.remaining <= 0) { plan.stage = plan.id === "sleep" ? "wake" : "recover"; plan.remaining = 4; }
    } else if (plan.stage === "wake" || plan.stage === "recover") {
      phase = plan.stage === "wake" ? "wake" : plan.id === "tend" ? "withdraw" : "settling";
      if (--plan.remaining <= 0) { plan.stage = "pause"; plan.remaining = duration(state, view.activeWork ? intensity === "gentle" ? [24,60] : intensity === "lively" ? [12,36] : [16,48] : [24,64]); }
    } else {
      phase = view.activeWork ? "observe" : "rest";
      if (--plan.remaining <= 0) plan = null;
    }
  } else return { ...previous, tick, frame: quietPose(view) ? 3 : 0, phase: "paused", plan: null, velocity:0, context: mode };
  const movement = moveToward(previous,target,phase,geometry);
  const nextPhase = movement.phase;
  const behaviourTick = previous.phase === nextPhase ? (previous.behaviourTick + 1) % 4096 : 0;
  return { ...previous, ...state, ...movement, plan, context: mode, tick, behaviourTick,
    frame: nextPhase === "walk" ? tick % 2 : ["inspect", "look", "notice"].includes(phase) ? 3 : phase === "tend" && behaviourTick % 12 >= 3 && behaviourTick % 12 <= 6 ? 2 : phase === "stretch" ? 1 : 0 };
}
/** Independent clocks share one bounded heartbeat. No catch-up after suspension. */
export function stepWorkshop(previous, view, elapsedMs = 250, workSeconds = 3.6, targetEnergy = .65, geometry = WORKSHOP) {
  const dt = Number.isFinite(elapsedMs) ? Math.max(0, Math.min(250, elapsedMs)) : 250;
  const characterMs = previous.characterMs + dt;
  const characterStep = characterMs + 1e-7 >= 250;
  const intensity = targetEnergy < .6 ? "gentle" : targetEnergy >= .83 ? "lively" : "steady";
  let next = characterStep ? stepCharacter(previous, view, geometry, intensity) : { ...previous };
  const active = view.activeWork;
  const period = Number.isFinite(workSeconds) ? Math.max(2.4, Math.min(4.8, workSeconds)) * 1000 : 3600;
  // Integrate pace rather than dividing total elapsed time by a changing period.
  const machineMs = active ? (previous.machineMs + dt * 3600 / period) % 3600 : 0;
  const lightMs = active ? (previous.lightMs + dt * 3600 / (period * .73)) % 3600 : 0;
  const dustMs = (previous.dustMs + dt) % 7200;
  const energy = active ? previous.energy + Math.min(1, dt / 1000) * (targetEnergy - previous.energy) : 0;
  next = { ...next, characterMs: characterStep ? Math.max(0, characterMs - 250) : characterMs, machineMs, lightMs, dustMs, energy,
    machineFrame: active ? Math.floor(machineMs / 450) % 8 : 0,
    lightFrame: active ? Math.floor(lightMs / 900) % 4 : 0,
    dustFrame: Math.floor(dustMs / 1800) % 4 };
  // Safety wins over decorative easing, even between character ticks.
  if (!view.animate && view.lifecycle !== "stopped") next = { ...next, frame: quietPose(view) ? 3 : 0, phase: "paused", velocity:0 };
  return next;
}
/** One cancellable timer. Character cadence stays 4Hz at every machinery pace. */
export function createWorkshopPlayer({ view, onFrame, schedule = setTimeout, cancel = clearTimeout, seed = Math.floor(Math.random() * 4294967296), geometry = WORKSHOP }) {
  let currentView = view;
  let current = { ...staticWorkshopPose(view, geometry), seed: seed >>> 0 };
  let timer = null, running = false, disposed = false;
  let fps = geometry.fps, seconds = 3.6, energy = .65;
  const queue = () => {
    if (!running || disposed || !workshopNeedsAnimation(currentView, current, geometry)) return;
    const delay = 1000 / fps;
    timer = schedule(() => {
      timer = null;
      if (!running || disposed) return;
      current = stepWorkshop(current, currentView, delay, seconds, energy, geometry);
      onFrame(current); queue();
    }, delay);
  };
  const clear = () => { if (timer !== null) cancel(timer); timer = null; };
  return {
    setIntensity(nextFps, nextSeconds = 3.6) {
      if (disposed) return;
      fps = Number.isFinite(nextFps) ? Math.max(4, Math.min(6, nextFps)) : 4;
      seconds = Number.isFinite(nextSeconds) ? Math.max(2.4, Math.min(4.8, nextSeconds)) : 3.6;
      energy = .45 + (fps - 4) * .25;
      // Preserve the pending deadline: frequent telemetry cannot starve animation.
    },
    setView(next) {
      if (disposed) return;
      const changed = next.pose !== currentView.pose || next.animate !== currentView.animate || next.activeWork !== currentView.activeWork || next.lifecycle !== currentView.lifecycle;
      currentView = next;
      if (changed) {
        current = { ...current, plan: null, tick: 0, phase: ["sleep", "settle"].includes(current.phase) && (next.animate || next.activeWork) ? "wake" : next.lifecycle === "starting" ? "notice" : "withdraw", frame: next.animate ? current.frame : staticWorkshopPose(next, geometry).frame,
          ...(!next.activeWork ? { energy: 0, machineMs: 0, lightMs: 0, machineFrame: 0, lightFrame: 0 } : {}) };
        clear(); onFrame(current); queue();
      }
    },
    setRunning(next) { if (disposed || next === running) return; running = next; clear(); if (running) queue(); },
    dispose() { disposed = true; running = false; clear(); },
  };
}

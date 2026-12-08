/** Decorative simulation only. All work channels require authoritative fresh work. */
export const WORKSHOP = Object.freeze({ restX: 78, workX: 200, minX: 70, maxX: 204, groundY: 118, fps: 4 });
const quietPose = (view) => view.lifecycle === "error" || view.pose === "miningQuiet" || view.lifecycle === "unavailable";
export function staticWorkshopPose(view) {
  return { x: view.activeWork || view.lifecycle === "stopping" ? WORKSHOP.workX : WORKSHOP.restX,
    tick: 0, behaviourTick: 0, frame: quietPose(view) ? 3 : view.activeWork ? 2 : 0, phase: "still", facing: 1,
    characterMs: 0, machineMs: 0, lightMs: 0, dustMs: 0, machineFrame: 0, lightFrame: 0, dustFrame: 0,
    energy: view.activeWork ? .65 : 0 };
}
function stepCharacter(previous, view) {
  const tick = previous.tick + 1;
  const cycle = tick % 112;
  let target = WORKSHOP.restX;
  let phase = "rest";
  if (view.lifecycle === "starting") { target = tick <= 2 ? previous.x : WORKSHOP.workX; phase = tick <= 2 ? "notice" : "prepare"; }
  else if (view.activeWork) { target = cycle >= 60 && cycle < 80 ? WORKSHOP.workX - 16 : WORKSHOP.workX; phase = target < WORKSHOP.workX ? "inspect" : "tend"; }
  else if (view.lifecycle === "stopped") phase = "settle";
  else if (view.lifecycle === "stopping") { target = tick <= 2 ? previous.x : WORKSHOP.restX; phase = "return"; }
  else if (view.lifecycle === "ready") {
    // A long rest, a glance at the shelf, then a small stretch. No pretend work.
    const idle = tick % 160;
    target = idle >= 80 && idle < 104 ? WORKSHOP.restX + 16 : WORKSHOP.restX;
    phase = idle >= 84 && idle < 100 ? "look" : idle >= 132 && idle < 138 ? "stretch" : "rest";
  } else return { ...previous, tick, frame: quietPose(view) ? 3 : 0, phase: "paused" };
  const distance = target - previous.x;
  // Ease the last few integer footfalls into the station; never slide subpixels.
  const delta = Math.sign(distance) * Math.min(Math.abs(distance), Math.abs(distance) <= 12 ? 3 : 6);
  const x = Math.max(WORKSHOP.minX, Math.min(WORKSHOP.maxX, previous.x + delta));
  if (!delta && previous.phase === "walk") phase = "turn";
  const gesture = cycle < 28 ? cycle % 14 : cycle < 52 ? (cycle - 28) % 24 : 13;
  const reaching = phase === "tend" && gesture >= 3 && gesture <= 6;
  const nextPhase = delta ? "walk" : phase;
  return { ...previous, x, tick, behaviourTick: previous.phase === nextPhase ? (previous.behaviourTick + 1) % 4096 : 0,
    frame: delta ? tick % 2 : ["inspect", "look", "notice"].includes(phase) ? 3 : reaching ? 2 : phase === "stretch" || (phase === "prepare" && cycle % 16 < 3) ? 1 : 0,
    phase: nextPhase, facing: delta && !view.activeWork ? Math.sign(delta) : 1 };
}
/** Independent clocks share one bounded heartbeat. No catch-up after suspension. */
export function stepWorkshop(previous, view, elapsedMs = 250, workSeconds = 3.6, targetEnergy = .65) {
  const dt = Number.isFinite(elapsedMs) ? Math.max(0, Math.min(250, elapsedMs)) : 250;
  const characterMs = previous.characterMs + dt;
  const characterStep = characterMs + 1e-7 >= 250;
  let next = characterStep ? stepCharacter(previous, view) : { ...previous };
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
  if (!view.animate && view.lifecycle !== "stopped") next = { ...next, frame: quietPose(view) ? 3 : 0, phase: "paused" };
  return next;
}
/** One cancellable timer. Character cadence stays 4Hz at every machinery pace. */
export function createWorkshopPlayer({ view, onFrame, schedule = setTimeout, cancel = clearTimeout }) {
  let currentView = view;
  let current = staticWorkshopPose(view);
  let timer = null, running = false, disposed = false;
  let fps = WORKSHOP.fps, seconds = 3.6, energy = .65;
  const queue = () => {
    const settling = currentView.lifecycle === "stopped" && (current.x !== WORKSHOP.restX || ["walk", "turn", "withdraw"].includes(current.phase));
    if (!running || disposed || (!currentView.animate && !settling)) return;
    const delay = 1000 / fps;
    timer = schedule(() => {
      timer = null;
      if (!running || disposed) return;
      current = stepWorkshop(current, currentView, delay, seconds, energy);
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
        current = { ...current, tick: 0, phase: next.lifecycle === "starting" ? "notice" : "withdraw", frame: next.animate ? current.frame : staticWorkshopPose(next).frame,
          ...(!next.activeWork ? { energy: 0, machineMs: 0, lightMs: 0, machineFrame: 0, lightFrame: 0 } : {}) };
        clear(); onFrame(current); queue();
      }
    },
    setRunning(next) { if (disposed || next === running) return; running = next; clear(); if (running) queue(); },
    dispose() { disposed = true; running = false; clear(); },
  };
}

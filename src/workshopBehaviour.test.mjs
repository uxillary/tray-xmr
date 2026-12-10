import test from "node:test";
import assert from "node:assert/strict";
import { livingCoreState } from "./livingCoreState.mjs";
import { createWorkshopPlayer, staticWorkshopPose, stepWorkshop, WORKSHOP } from "./workshopBehaviour.mjs";
const view = (state, freshness = "fresh") => livingCoreState({ session: { state, startupStage: null, telemetryFreshness: freshness, telemetry: { shortHashrate: 128 } } });
test("bounded paths approach, tend/inspect and return from the current position", () => {
  let frame = staticWorkshopPose(view("ready"));
  for (let i = 0; i < 28; i++) frame = stepWorkshop(frame, view("starting"));
  assert.equal(frame.x, WORKSHOP.workX);
  const positions = new Set();
  for (let i = 0; i < 150; i++) { frame = stepWorkshop(frame, view("mining")); positions.add(frame.x); assert.ok(frame.x >= WORKSHOP.minX && frame.x <= WORKSHOP.maxX); }
  assert.ok(positions.has(WORKSHOP.workX - 16));
  frame.tick = 0;
  for (let i = 0; i < 32; i++) frame = stepWorkshop(frame, view("stopping"));
  assert.equal(frame.x, WORKSHOP.restX);
});

test("preparation notices first, arrives before working and gestures include reach, release and inspection", () => {
  let frame = staticWorkshopPose(view("ready"));
  for (let i = 0; i < 2; i++) { frame = stepWorkshop(frame, view("starting")); assert.equal(frame.x, WORKSHOP.restX); assert.equal(frame.phase, "notice"); }
  const phases = new Set(), gestures = new Set();
  for (let i = 0; i < 120; i++) {
    const previousX = frame.x;
    frame = stepWorkshop(frame, view("mining"));
    assert.ok(Math.abs(frame.x - previousX) <= 6);
    if (frame.phase === "tend") { assert.equal(frame.x, WORKSHOP.workX); gestures.add(frame.frame); }
    if (frame.phase === "walk") assert.equal(frame.facing, Math.sign(frame.x-previousX), "walking always faces travel, including during mining");
    phases.add(frame.phase);
  }
  // Inspection variety is covered by the longer seeded eligibility fixture.
  for (const phase of ["walk", "turn", "tend"]) assert.ok(phases.has(phase), phase);
  assert.deepEqual([...gestures].sort(), [0, 2]);
});

test("rapid lifecycle changes preserve position instead of resetting to a static anchor", () => {
  const pending = new Map(); let id = 0, frame;
  const player = createWorkshopPlayer({ view: view("ready"), onFrame(next) { frame = next; }, schedule(fn) { pending.set(++id, fn); return id; }, cancel(key) { pending.delete(key); } });
  const advance = () => { const [key, fn] = pending.entries().next().value; pending.delete(key); fn(); };
  player.setRunning(true); player.setView(view("starting"));
  for (let i = 0; i < 9; i++) advance();
  for (const state of ["stopping", "starting", "mining", "stopped", "starting"]) {
    const x = frame.x; player.setView(view(state)); assert.equal(frame.x, x); assert.equal(pending.size, 1); advance(); assert.ok(Math.abs(frame.x - x) <= 6);
  }
  player.dispose(); assert.equal(pending.size, 0);
});
test("ready wanders only a few pixels, stopping allows a final gesture, unknown evidence freezes work", () => {
  let frame = staticWorkshopPose(view("ready"));
  for (let i = 0; i < 256; i++) { frame = stepWorkshop(frame, view("ready")); assert.ok(frame.x >= WORKSHOP.restX && frame.x <= WORKSHOP.restX + 16); }
  frame = { ...frame, x: WORKSHOP.workX, tick: 0 };
  assert.equal(stepWorkshop(frame, view("stopping")).x, frame.x);
  for (const next of [view("mining", "stale"), view("mining", "unavailable"), view("unavailable"), view("error")]) {
    const quiet = stepWorkshop(frame, next);
    assert.equal(quiet.x, frame.x); assert.equal(quiet.frame, 3); assert.equal(next.animate, false);
  }
});
test("rapid retargets use one timer, pause/reduced-motion/hidden gates and disposal cancel all work", () => {
  let sequence = 0, callbacks = 0;
  const pending = new Map();
  const player = createWorkshopPlayer({ view: view("ready"), onFrame() { callbacks++; }, schedule(fn) { pending.set(++sequence, fn); return sequence; }, cancel(id) { pending.delete(id); } });
  player.setRunning(true);
  for (const state of ["starting", "stopping", "mining", "ready", "starting"]) { player.setView(view(state)); assert.equal(pending.size, 1); }
  const advance = () => { const [id, fn] = pending.entries().next().value; pending.delete(id); fn(); };
  advance(); assert.equal(pending.size, 1);
  player.setView(view("mining", "stale")); assert.equal(pending.size, 0);
  player.setView(view("mining")); assert.equal(pending.size, 1);
  player.setRunning(false); assert.equal(pending.size, 0);
  player.setRunning(true); assert.equal(pending.size, 1);
  player.dispose(); const before = callbacks;
  player.setView(view("stopping")); player.setRunning(true);
  assert.equal(pending.size, 0); assert.equal(callbacks, before);
  assert.equal(staticWorkshopPose(view("error")).frame, 3);
  assert.equal(staticWorkshopPose(view("mining")).x, WORKSHOP.workX);
});

test("a fast Stopping → Stopped transition finishes its bounded return and stops scheduling", () => {
  const pending = new Map(); let id = 0, frame;
  const player = createWorkshopPlayer({ view: view("mining"), onFrame(next) { frame = next; }, schedule(fn) { pending.set(++id, fn); return id; }, cancel(id) { pending.delete(id); } });
  player.setRunning(true); player.setView(view("stopping")); player.setView(view("stopped"));
  let count = 0;
  while (pending.size) { const [key, fn] = pending.entries().next().value; pending.delete(key); fn(); assert.ok(++count < 49,'return, settle and sleep complete within 12 seconds'); }
  assert.equal(frame.x, WORKSHOP.restX); assert.equal(frame.phase, "sleep"); assert.equal(frame.frame, 0); assert.equal(frame.facing, 1); assert.equal(pending.size, 0); player.dispose();
});

test("intensity changes clamp scheduler speed and keep one cancellable timer", () => {
  const pending = new Map(); let id = 0;
  const player = createWorkshopPlayer({ view: view("mining"), onFrame() {}, schedule(fn, delay) { pending.set(++id, { fn, delay }); return id; }, cancel(id) { pending.delete(id); } });
  player.setRunning(true);
  for (const [fps, expected] of [[100, 6], [-10, 4], [5, 5], [NaN, 4]]) {
    const deadline = [...pending.keys()][0];
    player.setIntensity(fps); assert.equal(pending.size, 1);
    assert.equal([...pending.keys()][0], deadline, "pace updates preserve the pending deadline");
    const { fn } = pending.get(deadline); pending.delete(deadline); fn();
    assert.equal([...pending.values()][0].delay, 1000 / expected);
  }
  player.setRunning(false); player.setIntensity(6); assert.equal(pending.size, 0);
  player.dispose(); player.setIntensity(5); assert.equal(pending.size, 0);
});

test("character cadence is independent of machinery pace and all clocks remain bounded", () => {
  const mining = view("mining");
  let gentle = staticWorkshopPose(mining), lively = staticWorkshopPose(mining);
  for (let i = 0; i < 48; i++) gentle = stepWorkshop(gentle, mining, 250, 4.8);
  for (let i = 0; i < 72; i++) lively = stepWorkshop(lively, mining, 1000 / 6, 2.4);
  assert.equal(gentle.tick, lively.tick);
  assert.equal(gentle.x, lively.x);
  assert.equal(gentle.phase, lively.phase);
  assert.equal(gentle.dustFrame, lively.dustFrame, "ambient dust does not track hashrate");
  const pairs = new Set();
  for (let i = 0; i < 200; i++) {
    gentle = stepWorkshop(gentle, mining);
    pairs.add(`${gentle.machineFrame}:${gentle.lightFrame}:${gentle.dustFrame}`);
    assert.ok(gentle.machineMs >= 0 && gentle.machineMs < 3600);
    assert.ok(gentle.lightMs >= 0 && gentle.lightMs < 3600);
    assert.ok(gentle.dustMs >= 0 && gentle.dustMs < 7200);
  }
  assert.ok(pairs.size > 20, "channels do not share a four-frame lockstep");
});

test("pace changes integrate phase, energy eases, and loss of evidence cuts work immediately", () => {
  const mining = view("mining");
  let frame = staticWorkshopPose(mining);
  for (let i = 0; i < 4; i++) frame = stepWorkshop(frame, mining);
  const previous = frame;
  frame = stepWorkshop(frame, mining, 100, 2.4, .95);
  assert.equal(frame.machineMs, previous.machineMs + 150);
  assert.ok(frame.energy > previous.energy && frame.energy < .95);
  for (const quiet of [view("mining", "stale"), view("mining", "unavailable"), view("stopping"), view("error"), view("unavailable")]) {
    const next = stepWorkshop(frame, quiet, 1);
    for (const channel of ["energy", "machineFrame", "lightFrame", "machineMs", "lightMs"]) assert.equal(next[channel], 0, channel);
  }
  const bounded = stepWorkshop(frame, mining, 60000);
  assert.ok(bounded.tick - frame.tick <= 1, "suspension cannot trigger catch-up simulation");
});

test("ready includes contextual looks and stretches while stopped remains at rest", () => {
  let frame = staticWorkshopPose(view("ready")); const phases = new Set();
  for (let i = 0; i < 2400; i++) { frame = stepWorkshop(frame, view("ready")); phases.add(frame.phase); assert.equal(frame.energy, 0); assert.equal(frame.machineFrame, 0); }
  for (const phase of ["rest", "walk", "look", "stretch"]) assert.ok(phases.has(phase), phase);
  frame = staticWorkshopPose(view("stopped"));
  assert.equal(stepWorkshop(frame, view("stopped")).x, WORKSHOP.restX);
});

test("seeded activities vary, respect cooldowns, remain anchored and include quiet sleep/wake", () => {
  const runs = [];
  for (const seed of [1, 173, 9321]) {
    let frame = { ...staticWorkshopPose(view("ready")), seed };
    const events = [], phases = new Set(); let stationary = 0;
    const selections = new Map();
    for (let i = 0; i < 6000; i++) {
      const old = frame;
      frame = stepWorkshop(frame, view("ready"));
      phases.add(frame.phase);
      if (frame.x === old.x) stationary++;
      assert.ok(frame.recent.length <= 2 && Object.keys(frame.cooldowns).length <= 7);
      assert.ok(frame.x >= 78 && frame.x <= 94);
      if (frame.plan && !old.plan) {
        const id = frame.plan.id;
        events.push([id, frame.plan.dwell]);
        if (old.cooldowns[id] > 1) assert.fail("activity selected before cooldown expiry");
        selections.set(id, (selections.get(id) ?? 0) + 1);
      }
      assert.equal(frame.energy, 0);
    }
    for (const phase of ["sleep", "wake", "look", "stretch", "notice", "settling"]) assert.ok(phases.has(phase), phase);
    assert.ok(stationary / 6000 > .85, "quiet periods dominate idle life");
    runs.push(JSON.stringify(events.slice(0, 15)));
  }
  assert.equal(new Set(runs).size, 3, "different seeds produce different choices/durations");
});

test("working plans use equipment anchors and terminate their activities without sleeping", () => {
  let frame = staticWorkshopPose(view("mining")); const phases = new Set();
  for (let i = 0; i < 4000; i++) {
    frame = stepWorkshop(frame, view("mining")); phases.add(frame.phase);
    if (frame.phase === "tend") assert.equal(frame.x, WORKSHOP.workX);
    if (frame.phase === "inspect") assert.equal(frame.x, WORKSHOP.workX - 16);
    assert.ok(frame.x >= WORKSHOP.workX - 16 && frame.x <= WORKSHOP.workX);
    assert.ok(!["sleep","look"].includes(frame.phase));
  }
  for (const phase of ["tend","inspect","observe","settling","notice"]) assert.ok(phases.has(phase), phase);
});

test("seed replay is reproducible and sleep is interrupted by authoritative starting", () => {
  let a = { ...staticWorkshopPose(view("ready")), seed: 99 }, b = { ...a };
  for (let i = 0; i < 2000; i++) {
    a = stepWorkshop(a, view("ready")); b = stepWorkshop(b, view("ready")); assert.deepEqual(a,b);
    if (a.phase === "sleep") {
      const waking = stepWorkshop({ ...a, tick: 0 }, view("starting"));
      assert.equal(waking.phase, "wake"); assert.equal(waking.x, a.x);
      return;
    }
  }
  assert.fail("expected a bounded sleep selection in fixture run");
});

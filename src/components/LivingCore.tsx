import { useContext, useEffect, useRef, useState, type CSSProperties } from "react";
import { WorkshopProgressContext } from '../hooks/useWorkshopProgress';
import { WorkshopAppearanceContext } from '../hooks/useWorkshopAppearance';
import { plaqueMarks, resolveCosmetics, type CosmeticSelection } from '../workshopCosmetics.mjs';
import { WORKSHOP_THEMES } from '../workshopThemes';
import { WorkshopPlaque } from './WorkshopPlaque';
import manifest from "../livingCoreManifest.json";
import activeScene from "../workshopScene.json";
import { sceneAssetUrl, type WorkshopComposition } from "../workshopComposition";
import { createWorkshopPlayer, staticWorkshopPose, workshopNeedsAnimation, WORKSHOP } from "../workshopBehaviour.mjs";
import type { LivingCoreView } from "../livingCoreState.mjs";
import { EmberCore, type EmberCoreState } from "./EmberCore";
import "./LivingCore.css";


function fallbackState(view: LivingCoreView): EmberCoreState {
  if (view.lifecycle === "mining") return view.activeWork ? "mining" : "inactive";
  if (view.lifecycle === "notConfigured") return "not-configured";
  if (view.lifecycle === "error") return "warning";
  if (view.lifecycle === "unavailable") return "inactive";
  if (view.lifecycle === "stopping") return "stopped";
  return view.lifecycle;
}

/** Decorative only: lifecycle copy, telemetry and controls stay outside the scene. */
type IntensityMotion = { fps: number; seconds: number; level: string };
export function LivingCore({ view, reducedMotion = false, inspectFrame, intensity = { fps: 5, seconds: 3.6, level: "steady" }, composition: explicitComposition, hiddenLayers = [], inspectPosition, inspectPhase, cosmeticStage, cosmetics }: { view: LivingCoreView; reducedMotion?: boolean; inspectFrame?: number; intensity?: IntensityMotion; composition?: WorkshopComposition; hiddenLayers?: string[]; inspectPosition?: number; inspectPhase?: string; cosmeticStage?:number; cosmetics?:CosmeticSelection }) {
  const appearance=useContext(WorkshopAppearanceContext);
  const composition=explicitComposition??WORKSHOP_THEMES[(cosmetics??appearance.selection).theme]??activeScene;
  const container = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(0);
  const [fits, setFits] = useState(true);
  const [motionAllowed, setMotionAllowed] = useState(false);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = typeof IntersectionObserver === "undefined";
    let focused = document.hasFocus();
    const updateMotion = () => setMotionAllowed(!reducedMotion && inspectFrame === undefined && !media.matches && document.visibilityState === "visible" && focused && inView);
    // Windows minimisation also blurs the webview; no native polling is needed.
    const blur = () => { focused = false; updateMotion(); };
    const focus = () => { focused = true; updateMotion(); };
    const measure = () => {
      // Keep the miniature world at 1:1, including wide windows.
      setLeft(Math.floor((element.clientWidth - 320) / 2));
      setFits(element.clientWidth >= 256);
    };
    measure();
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    resize?.observe(element);
    const intersection = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio > 0;
      updateMotion();
    });
    intersection?.observe(element);
    media.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateMotion);
    window.addEventListener("blur", blur);
    window.addEventListener("focus", focus);
    updateMotion();
    return () => {
      resize?.disconnect();
      intersection?.disconnect();
      media.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateMotion);
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", focus);
    };
  }, [reducedMotion, inspectFrame]);

  return (
    <div ref={container} className={`living-core${motionAllowed ? "" : " living-core--still"}`} aria-hidden="true" data-lifecycle={view.lifecycle} data-pose={view.pose} data-active-work={view.activeWork} data-scale={1} style={{ "--scene-scale": 1, "--scene-left": `${left}px` } as CSSProperties}>
      {fits ? <ArtworkScene key={composition.id ?? composition.basePath} scene={composition} hiddenLayers={hiddenLayers} inspectPosition={inspectPosition} inspectPhase={inspectPhase} view={view} motionAllowed={motionAllowed} inspectFrame={inspectFrame} intensity={intensity} cosmeticStage={cosmeticStage} cosmetics={cosmetics??appearance.selection} /> : <EmberCore state={fallbackState(view)} compact />}
    </div>
  );
}

function ArtworkScene({ view, motionAllowed, inspectFrame, intensity, scene, hiddenLayers, inspectPosition, inspectPhase, cosmeticStage, cosmetics }: { view: LivingCoreView; motionAllowed: boolean; inspectFrame?: number; intensity: IntensityMotion; scene: WorkshopComposition; hiddenLayers: string[]; inspectPosition?: number; inspectPhase?: string; cosmeticStage?:number; cosmetics:CosmeticSelection }) {
  const progression=useContext(WorkshopProgressContext);
  const earned=progression.ledger.earned.map(e=>e.id);
  const selected=resolveCosmetics(cosmetics,earned,scene.id??'').selection;
  const marks=cosmeticStage===undefined?plaqueMarks(selected,earned):cosmeticStage+1;
  const stage=cosmeticStage??progression.stage;
  const assets: Record<string, {file:string;frames:number;cellWidth:number;cellHeight:number}> = { ...manifest.assets, ...scene.baseAssets };
  const clips = scene.character.clips, behaviours = scene.character.behaviours, poses = scene.character.poses;
  const sceneLayers = scene.layers;
  const characterAssets = [...new Map(Object.values(clips).map((clip) => [clip.file, clip])).values()];
  const geometry = scene.geometry ?? WORKSHOP;
  const url = (file: string) => sceneAssetUrl(scene, file);
  const visibility = (id: string) => hiddenLayers.includes(id) ? "hidden" as const : undefined;
  const contact = scene.contact ?? [220, 103];
  const [loaded, setLoaded] = useState<Set<string>>(() => new Set());
  const [failure, setFailure] = useState(false);
  const [fallbackFailure, setFallbackFailure] = useState(0);
  const [frame, setFrame] = useState(() => staticWorkshopPose(view, geometry));
  const player = useRef<ReturnType<typeof createWorkshopPlayer> | null>(null);
  const initialView = useRef(view);
  const presentation = !motionAllowed ? staticWorkshopPose(view, geometry) : !view.animate && view.lifecycle !== "stopped" ? { ...frame, frame: staticWorkshopPose(view, geometry).frame, phase: "paused" } : frame;
  const visible = { ...presentation, ...(inspectPosition === undefined ? {} : { x: inspectPosition }), ...(inspectPhase ? { phase: inspectPhase } : {}) };
  const clip = clips[["still", "paused"].includes(visible.phase) ? poses[view.pose] : behaviours[visible.phase]] ?? clips[scene.character.defaultClip];
  const clipKey = "character:" + clip.file;
  const layerIds = [...scene.baseLayers, "crystal-dormant", ...(view.activeWork ? ["crystal-lit"] : [])];
  const required = [...layerIds, ...characterAssets.map((clip) => "character:" + clip.file), ...scene.layers.map((layer) => layer.id)];
  const ready = required.every((id) => loaded.has(id));
  useEffect(() => {
    player.current = createWorkshopPlayer({ view: initialView.current, onFrame: setFrame, geometry });
    return () => { player.current?.dispose(); player.current = null; };
  }, []);
  useEffect(() => { player.current?.setView(view); }, [view.pose, view.animate, view.activeWork, view.lifecycle]);
  useEffect(() => { player.current?.setIntensity(view.activeWork ? intensity.fps : 4, intensity.seconds); }, [view.activeWork, intensity.fps, intensity.seconds]);
  useEffect(() => { player.current?.setRunning(ready && !failure && motionAllowed); }, [ready, failure, motionAllowed]);
  const playing = ready && !failure && motionAllowed && workshopNeedsAnimation(view, frame, geometry);
  const clipStep = clip.mode === "pose" ? visible.frame : Math.floor(visible.behaviourTick * 250 / clip.frameMs);
  const spriteFrame = inspectFrame === undefined
    ? clip.sequence[clip.loop === false ? Math.min(clipStep,clip.sequence.length-1) : clipStep % clip.sequence.length]
    : Math.max(0, Math.min(clip.frames - 1, Math.floor(inspectFrame)));
  const energy = view.activeWork ? visible.energy : 0;
  const tending = view.activeWork && (motionAllowed || inspectFrame !== undefined) && visible.phase === "tend" && (clip.contactFrames ?? [2, 3]).includes(spriteFrame);
  const mode = view.lifecycle === "mining" ? view.activeWork ? "working" : view.freshness === "stale" ? "stale" : "waiting" : view.lifecycle;
  const load = (id: string, image: HTMLImageElement, width: number, height: number) => {
    if (image.naturalWidth !== width || image.naturalHeight !== height) { setFailure(true); return; }
    const decoded = typeof image.decode === "function" ? image.decode() : Promise.resolve();
    void decoded.then(() => setLoaded((current) => current.has(id) ? current : new Set(current).add(id))).catch(() => setFailure(true));
  };
  if (failure && fallbackFailure >= 2) return <EmberCore state={fallbackState(view)} compact />;
  return <div className="living-core-viewport" data-scene={scene.id ?? scene.version} data-mode={mode} data-energy={view.activeWork ? intensity.level : "inactive"} data-frame={motionAllowed ? spriteFrame : 0} data-tending={tending} data-x={visible.x} data-behaviour={visible.phase} data-playing={playing} data-asset-status={failure ? "fallback" : ready ? "ready" : "loading"} style={{ "--core-energy": energy } as CSSProperties}>
    <div className="living-core-canvas">
      {(!ready || failure) && (fallbackFailure >= 2 ? <EmberCore state={fallbackState(view)} compact /> : <img className="living-core-static" src={(fallbackFailure === 0 ? url(scene.fallback) : scene.recoveryFallback ?? "/living-core/v3/" + manifest.fallback)} width="320" height="144" alt="" onError={() => setFallbackFailure((current) => Math.min(2, current + 1))} />)}
      {!failure && <div className="living-core-scene" style={{ visibility: ready ? "visible" : "hidden" }}>
        {marks>0&&scene.progressionDisplay&&<WorkshopPlaque marks={marks} stage={stage} className="workshop-collectibles" style={{left:scene.progressionDisplay.x,top:scene.progressionDisplay.y,zIndex:1}}/>}
        {characterAssets.filter((asset) => asset.file !== clip.file).map((asset) => <img key={asset.file} hidden src={url(asset.file)} width={asset.width * asset.frames} height={asset.height} alt="" draggable="false" onLoad={(event) => load("character:" + asset.file, event.currentTarget, asset.width * asset.frames, asset.height)} onError={() => setFailure(true)} />)}
        {layerIds.map((id) => {
          const asset = assets[id];
          return <span className={`living-core-layer living-core-layer--${id}`} key={id} style={{ visibility: visibility(id) }}>
            <img src={url(asset.file)} width={asset.cellWidth * asset.frames} height={asset.cellHeight} alt="" draggable="false" onLoad={(event) => load(id, event.currentTarget, asset.cellWidth * asset.frames, asset.cellHeight)} onError={() => setFailure(true)} />
          </span>;
        })}
        {sceneLayers.map((layer) => {
          // Strip frame counts belong to the artwork, not the scheduler. Six
          // supplied poses use the same continuous phase as LW01's eight poses.
          const channel = layer.channel === "machine" ? view.activeWork && motionAllowed ? Math.floor(((visible.machineMs / 3600 + (layer.phaseOffset ?? 0)) % 1) * layer.frames) : 0
            : layer.channel === "light" ? Math.floor(visible.lightMs / 3600 * layer.frames) : layer.channel === "dust" ? visible.dustFrame % layer.frames : 0;
          return <span className={`living-core-layer workshop-art workshop-art--${layer.id}`} key={layer.id} data-channel={layer.channel} data-channel-frame={channel} style={{ left: layer.x, top: layer.y, width: layer.width, height: layer.height, zIndex: layer.z, visibility: visibility(layer.id), opacity: layer.channel === "light" ? energy : undefined }}>
            <img src={url(layer.file)} width={layer.width * layer.frames} height={layer.height} alt="" draggable="false" style={{ left: -layer.width * channel }} onLoad={(event) => load(layer.id, event.currentTarget, layer.width * layer.frames, layer.height)} onError={() => setFailure(true)} />
          </span>;
        })}
        <span className="workshop-foot-shadow" style={{ visibility: visibility("shadow"), left: visible.x - (visible.phase === "walk" ? 6 : 8), top: geometry.groundY - 1, width: visible.phase === "walk" ? 12 : 16 }} />
        <span className="living-core-layer living-core-layer--character" data-clip={clip.file} style={{ visibility: visibility("character"), left: visible.x - clip.pivot[0] + (clip.mode === "pose" && tending ? 1 : 0), top: geometry.groundY - clip.pivot[1] - (clip.mode === "pose" && visible.phase === "walk" ? visible.frame % 2 : 0), width: clip.width, height: clip.height, transform: `scaleX(${visible.facing})` }}>
          <img key={clipKey} src={url(clip.file)} width={clip.width * clip.frames} height={clip.height} alt="" draggable="false" style={{ left: -clip.width * spriteFrame }} onLoad={(event) => load(clipKey, event.currentTarget, clip.width * clip.frames, clip.height)} onError={() => setFailure(true)} />
        </span>
        <span className="workshop-signals" style={{ visibility: scene.signals?.visible === false ? "hidden" : visibility("signals"), ...(scene.signals ? { left: scene.signals.x, top: scene.signals.y } : {}) }}><i /><i /><i /></span>
        <span className="workshop-crystal-contact" style={{left:contact[0],top:contact[1],visibility:visibility("contact")}} />
      </div>}
    </div>
  </div>;
}

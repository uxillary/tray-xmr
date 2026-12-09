export type Box = [number, number, number, number];
export type Recipe = {
  pack?: string; usage?: string; layer?: string; name?: string; cell?: number[]; pivot?: number[];
  grid?: { counts: number[]; cell?: number[]; offset?: number[]; margin?: number[]; spacing?: number[]; rowCounts?: number[]; exclude?: number[] };
  boxes?: Box[]; scale?: number; frameMs?: number; fit?: string; binaryAlpha?: boolean; allowEdgeContact?: boolean;
  validateGutters?: boolean; alphaThreshold?: number; maxAlphaLoss?: number; sequence?: number[]; contactFrames?: number[]; mode?: string;
  backgroundRemoval?: { mode: string; colors: number[][]; tile?: number; origin?: number[]; maxRemovedFraction?: number };
};
export type Manifest = { cell: number[]; frames: number; pivot: number[]; sequence: number[]; frameMs: number; layer?:string; artifacts: Record<string, string> };
export type SceneContext = {canvas:number[];ground:number[];anchors:Record<string,number>;workshopImage?:string};
export type Asset = { source: string; pack: string; status: string; state: string; reason?: string; approved: boolean; manifest?: string; manifestData?: Manifest; spec: Recipe;
  analysis?: { size: number[] }; suggestion: { confidence: string; reason: string; boxes: Box[]; rows?: number[]; grid?: Recipe["grid"] } };
export type Catalog = { profile: string; summary: Record<string, number>; assets: Asset[]; presets: Record<string, Recipe>; stage: string;scene?:SceneContext };
export const numbers = (value: string) => value.split(/[,\s]+/).filter(Boolean).map(Number);
export function boxesFor(spec: Recipe, dimensions: number[]): Box[] {
  if (spec.boxes) return spec.boxes;
  const g = spec.grid;
  if (!g) return [[0,0,dimensions[0],dimensions[1]]];
  const [cols,rows] = g.counts, [mx,my] = g.margin ?? [0,0], [sx,sy] = g.spacing ?? [0,0], [ox,oy] = g.offset ?? [0,0];
  const [w,h] = g.cell ?? [(dimensions[0]-2*mx-(cols-1)*sx)/cols,(dimensions[1]-2*my-(rows-1)*sy)/rows];
  return Array.from({length:Math.max(0, Math.min(256,cols*rows))},(_,i) => {
    const x=i%cols,y=Math.floor(i/cols);
    return [ox+mx+x*(w+sx),oy+my+y*(h+sy),ox+mx+x*(w+sx)+w,oy+my+y*(h+sy)+h] as Box;
  }).filter((_,i) => !(g.exclude ?? []).includes(i) && i%cols < (g.rowCounts?.[Math.floor(i/cols)] ?? cols));
}

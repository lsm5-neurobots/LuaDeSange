// Núcleo do registro de gimmicks (separado de index.ts para não haver ciclo com o import.meta.glob dos gimmicks).
import type { Arena as ArenaDef } from '../../data/maps/encontros';
import type { World } from '../world';

export interface GimmickCtx {
  id: string;
  arena: ArenaDef;
  /** segundos desde o início da arena */
  t: number;
  /** estado livre do gimmick */
  st: Record<string, any>;
  /** limites da câmera da arena quando ela começou (px lógicos) */
  x0: number; x1: number;
  /** conta um uso (métrica gimmickUsos) */
  usar(n?: number): void;
}

export interface GimmickDef {
  start?(w: World, g: GimmickCtx): void;
  tick?(w: World, g: GimmickCtx, dt: number): void;
  draw?(c: CanvasRenderingContext2D, w: World, g: GimmickCtx, cam: number, camada: 'chao' | 'topo'): void;
  end?(w: World, g: GimmickCtx): void;
  /** linha extra no objetivo do HUD (ou null) */
  hud?(w: World, g: GimmickCtx): string | null;
  /** true = a arena não acaba mesmo sem zumbis vivos (ex.: objetivo do gimmick pendente) */
  segura?(w: World, g: GimmickCtx): boolean;
}

// registro via função (hoisted): os arquivos do glob chamam registerGimmick antes deste módulo terminar de avaliar
function reg(): Map<string, GimmickDef> { const G = globalThis as any; return (G.__lsGimmicks ??= new Map<string, GimmickDef>()); }

export function registerGimmick(id: string, def: GimmickDef): void { reg().set(id, def); }
export function gimmickDe(id: string): GimmickDef | undefined { return reg().get(id); }
export function gimmickIds(): string[] { return [...reg().keys()]; }


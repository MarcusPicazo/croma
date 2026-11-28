import { createContext, useContext, type RefObject } from 'react';
import type { ExperienceDict } from '../../i18n/types';
import type { Readout } from '../../experience/readout';
import type { Stage } from '../../experience/stage';
import type { FilePlayer } from '../../experience/file-player';

export interface ExperienceCtx {
  dict: ExperienceDict;
  /** Localized note names C → B (C / Do …). */
  noteNames: readonly string[];
  stage: RefObject<Stage | null>;
  readout: RefObject<Readout | null>;
  /** Persistent across tab switches so a loaded song survives. */
  player: RefObject<FilePlayer | null>;
  /** A file dropped on the stage, handed to the Listen panel. */
  droppedFile: File | null;
  clearDroppedFile: () => void;
  /** Blocks keyboard shortcuts while the notice is open. */
  blocked: boolean;
}

export const Ctx = createContext<ExperienceCtx | null>(null);

export function useExperience(): ExperienceCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useExperience outside <Experience>');
  return v;
}

export const fill = (template: string, values: Record<string, string>): string =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '');

export const planets: [string, string, number, number, string][];
export function universe(
  canvas: HTMLCanvasElement,
  options: {
    scene: number;
    paused?: boolean;
    pace?: number;
    fps?: number;
    ru?: boolean;
    interactive?: boolean;
    pick?: (index: number) => void;
    load: (index: number) => string;
    focus?: number;
  },
): {
  choose: (index: number) => void;
  magnify: (factor: number) => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
};

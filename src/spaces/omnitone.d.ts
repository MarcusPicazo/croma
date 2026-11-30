declare module 'omnitone' {
  export interface FOARenderer {
    input: AudioNode;
    output: AudioNode;
    initialize(): Promise<void>;
    setRotationMatrix4(m: ArrayLike<number>): void;
    setChannelMap(map: number[]): void;
  }
  const Omnitone: {
    createFOARenderer(ctx: BaseAudioContext, config?: { channelMap?: number[]; renderingMode?: string }): FOARenderer;
  };
  export default Omnitone;
}

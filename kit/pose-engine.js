// Loads MediaPipe's pose tracker. Runs on its own thread (pose-worker.js), or in the page where that is not possible.
const WASM = '../lib/vision_wasm_internal.wasm',
  WASM_SIZE = 9574032;
const here = (p) => new URL(p, import.meta.url).href;
// chip: the graphics chip first, and the processor where that fails. 'CPU' goes straight to the processor (tests without a graphics chip)
export async function create(progress, many = 1, chip = 'GPU') {
  const part = (name, p) =>
    p.catch((e) => {
      e.part = name;
      throw e;
    });
  const [wasm, { PoseLandmarker }, model] = await Promise.all([
    part(
      'engine',
      (async () => {
        const r = await fetch(here(WASM));
        if (!r.ok) throw Error('HTTP ' + r.status);
        const rd = r.body.getReader(),
          out = [];
        let got = 0;
        for (;;) {
          const { done, value } = await rd.read();
          if (done) break;
          out.push(value);
          got += value.length;
          progress?.(Math.min(1, got / WASM_SIZE));
        }
        return new Blob(out, { type: 'application/wasm' });
      })(),
    ),
    part('library', import('../lib/vision_bundle.js')),
    part(
      'model',
      import('./weights.js').then((m) => m.model()),
    ),
  ]);
  const wasmBinaryPath = URL.createObjectURL(wasm);
  const make = async (delegate) => {
    const lm = await PoseLandmarker.createFromOptions(
      { wasmLoaderPath: here('../lib/vision_wasm_internal.js'), wasmBinaryPath },
      {
        baseOptions: { modelAssetBuffer: model.slice(), delegate },
        runningMode: 'VIDEO',
        numPoses: many,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      },
    );
    try {
      lm.detectForVideo(new ImageData(256, 192), 1);
    } catch (e) {
      lm.close();
      throw e;
    }
    return lm;
  }; // a first look at nothing: slow the first time, and proof that it works
  try {
    return await make(chip);
  } catch {
    return make('CPU');
  }
}

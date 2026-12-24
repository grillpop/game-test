// カメラの映像から「人」を見分けて、人だけを切り抜いた絵を作る(ツリーの前に人を立たせるため)。
// MediaPipe をこのスマホの中だけで動かす。映像はどこにも送らない。
import { ImageSegmenter } from './vendor/vision_bundle.mjs';

export async function createPerson(W, H) {
  const at = f => new URL('./vendor/' + f, import.meta.url).href;
  const seg = await ImageSegmenter.createFromOptions(
    { wasmLoaderPath: at('vision_wasm_internal.js'), wasmBinaryPath: at('vision_wasm_internal.wasm') },
    { baseOptions: { modelAssetPath: at('selfie_segmenter.tflite'), delegate: 'CPU' }, canvas: document.createElement('canvas'),
      runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false });
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const small = make(256, 340), sg = small.getContext('2d', { willReadFrequently: true });
  const layer = make(W, H), lg = layer.getContext('2d');
  let maskCv = null, mg, img, next = 0, stamp = 0, cost = 0, runs = 0, has = 0;
  return {
    layer,
    info: () => ({ cost: Math.round(cost), runs, has }),
    clear() { has = 0; next = 0; },
    // paint(g, w, h) = 映像を g に描く関数。force = 待たずに今の映像で見分け直す(撮る瞬間)
    update(paint, force) {
      const now = performance.now();
      if (force || now >= next) {
        paint(sg, small.width, small.height);
        stamp = Math.max(stamp + 1, now);
        seg.segmentForVideo(small, stamp, r => {
          const m = r.confidenceMasks[0], a = m.getAsFloat32Array();
          if (!maskCv || maskCv.width !== m.width || maskCv.height !== m.height) { maskCv = make(m.width, m.height); mg = maskCv.getContext('2d'); img = mg.createImageData(m.width, m.height); }
          let sum = 0;
          for (let i = 0; i < a.length; i++) { const t = Math.min(1, Math.max(0, (a[i] - .3) / .45)), v = t * t * (3 - 2 * t); sum += v; img.data[i * 4 + 3] = v * 255; }
          mg.putImageData(img, 0, 0); has = sum / a.length;
        });
        const used = performance.now() - now; cost = runs++ ? cost * .8 + used * .2 : used;
        next = performance.now() + Math.max(20, cost * 1.2);       // 重いスマホでは間をあけて、画面をなめらかに保つ
      }
      if (has < .004) return false;                                 // 人がいない
      lg.globalCompositeOperation = 'copy'; lg.imageSmoothingQuality = 'high'; lg.drawImage(maskCv, 0, 0, W, H);
      lg.globalCompositeOperation = 'source-in'; paint(lg, W, H);
      return true;
    },
  };
}

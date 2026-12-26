# On-device selfie framing

The game uses the [March 2023 YuNet face detector](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) under its [MIT licence](LICENSE). The notice is included in the exported HTML. Only the box, class and objectness outputs are used. There are no identity or face recognition features.

`pack.py` extracts and reorders the convolution weights. `yunet.c` implements this network with WebAssembly SIMD and a fixed scratch area, with no imported functions. `public/yunet.wasm` contains both. The normal Node build embeds that file and the worker in the game. It needs no model download at build time or at runtime.

The worker starts when a selfie stream is ready. Crest samples one frame at a time, scaled to 224 pixels on the long side for preview and 320 at the shutter. Each sample is padded to the next multiple of 32. Only temporary rectangles and confidence scores return from the worker. They use the shorter side of the unpadded frame as one unit. The worker terminates after the shutter scan, on close or if the live camera stops. The photo stays in memory during review. Saving renders the chosen pose directly onto the captured image at up to 4 MP, with a maximum long edge of 2560 pixels.

## Optional rebuild

From the repository root, with Python 3, Zig 0.14.1 and the Python packages `onnx==1.19.1` and `numpy` installed, run the commands below. Set `ZIG` if the Zig executable is outside your path. The packing script checks the source file digest before conversion.

```sh
mkdir -p check-results/faces
curl -fL https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx -o check-results/faces/yunet.onnx
python3 tools/vision/pack.py check-results/faces/yunet.onnx
npm test
```

## Browser tests

Set `CHROME` to a recent Chrome for Testing executable. `npm run check:selfie` uses simulated video and works with no network. `npm run check:pwa` tests the real camera API with Chrome’s virtual device on an offline launch. Neither uses a physical camera.

To exercise detection as well, place the public-domain NASA test portrait from [scikit-image](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut) in the ignored test directory before running the browser test. The tests use two differently sized copies at different heights, including a second subject entering between preview and capture. The photo stays outside the game and repository.

```sh
mkdir -p check-results/faces
curl -fL https://raw.githubusercontent.com/scikit-image/scikit-image/v0.24.0/skimage/data/astronaut.png -o check-results/faces/astronaut.png
npm run check:selfie
```

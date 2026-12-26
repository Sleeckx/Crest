"""Rebuild the tiny, offline YuNet box detector. Regular game builds use the checked-in wasm."""
from pathlib import Path
import hashlib
import os
import subprocess
import sys
import tempfile

import numpy as np
import onnx
from onnx.numpy_helper import to_array

root = Path(__file__).resolve().parents[2]
model = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(model).hexdigest() != '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4':
    sys.exit('Expected OpenCV Zoo face_detection_yunet_2023mar.onnx')
graph = onnx.load_from_string(model).graph
arrays = {x.name: to_array(x) for x in graph.initializer}
layers = [node for node in graph.node if node.op_type == 'Conv' and 'multi_level_kps' not in node.input[1]]
assert len(layers) == 47
# Output channels in groups of four. Fuse the three heads for each stride.
# Only box coordinates, class and objectness are needed for composition.
blocks = []
for i in range(29):
    weight, bias = [arrays[k] for k in layers[i].input[1:]]
    blocks += [bias, weight.transpose(2, 3, 1, 0)]
for scale in range(3):
    for stage in range(2):
        ws, bs = zip(*([arrays[k] for k in layers[29 + 6*j + 2*scale + stage].input[1:]]
                       for j in (0, 2, 1)))
        w = np.pad(np.concatenate(ws), ((0, 2),(0, 0),(0, 0),(0, 0)))
        blocks += [np.pad(np.concatenate(bs), (0, 2)), w.transpose(2, 3, 1, 0)]
with tempfile.TemporaryDirectory() as d:
    weights = np.concatenate([a.ravel() for a in blocks]).astype('<f4')
    # Hex floats round-trip all weights, without converting them at runtime.
    Path(d, 'weights.h').write_text(',\n'.join(float(w).hex()+'f' for w in weights))
    subprocess.run([os.environ.get('ZIG','zig'), 'cc', '-target', 'wasm32-freestanding',
                    '-msimd128','-O3','-ffast-math','-nostdlib','-fno-builtin','-I'+d,
                    '-Wl,--no-entry','-Wl,--export-memory','-Wl,--strip-all',
                    str(root/'tools/vision/yunet.c'),'-o',str(root/'public/yunet.wasm')],check=True)
    (root/'public/yunet.wasm').chmod(0o644)

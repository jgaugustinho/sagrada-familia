# Browser background removal: research notes

Status: **feature removed** from the admin. These notes record what we learned, so it can be resumed later.

## Goal

Let the admin remove a product photo's background and replace it with white, entirely in the browser, before upload.

## What we tried

- Model: [`onnx-community/BiRefNet_lite-ONNX`](https://huggingface.co/onnx-community/BiRefNet_lite-ONNX), `model_fp16.onnx` (115 MB) on WebGPU, `model.onnx` (fp32, 224 MB) on WASM.
- Runtime: transformers.js 4.3.2, which pins onnxruntime-web `1.31.0-dev`, running in a Web Worker.
- Test machine: Windows, Chrome and Edge. The WebGPU adapter reports `maxStorageBuffersPerShaderStage = 16`.

## Findings

1. **WebGPU fails at inference.** The decoder has a 1,024-input `Concat` and 50 `Split` nodes with 16 or 32 outputs. Their shaders need more storage buffers than the GPU allows: `Too many storage buffers in shader. Current: 17, Max is 16`.
2. **It is not a runtime version issue.** onnxruntime-web `1.31.1` (stable) fails the same way.
3. **WASM runs out of memory** (`std::bad_alloc`). The input is fixed at `[1,3,1024,1024]`, and peak memory exceeds the 4 GB wasm32 heap. There is no wasm64 build, and disabling the memory arena and memory patterns does not help.
4. **Forcing the large nodes onto the CPU** (WebGPU EP option `forceCpuNodeNames`) removes the buffer error but still ends in `std::bad_alloc`. The model's 20 fp16 `Sum` nodes have no WebGPU kernel, so they also fall back to the WASM CPU EP.
5. **transformers.js poisons the worker after one failure.** It chains every inference on a shared promise (`webInferenceChain`). After one rejection, every later run in that worker returns the same error without running. A retry on another device needs a fresh worker.
6. **transformers.js progress events do not distinguish cache from network**, so the UI cannot tell "downloading" from "loading" without checking the Cache API itself.

## Candidate solution (not yet tested in our code)

[`robertwt7/bg-remover-models`](https://huggingface.co/robertwt7/bg-remover-models) publishes `onnx/birefnet_lite_fp16_r2.onnx`: the same onnx-community fp16 export, with graph-only rewrites for WebGPU. The weights are untouched.

- Each `Concat` and `Split` is rewritten as a tree of nodes with at most 8 inputs or outputs.
- The `Sum` nodes are rewritten as chains of `Add`.
- The author reports bit-identical outputs and about 2.3 s per image on onnxruntime-web 1.31.1 with WebGPU.
- File size: 114,610,979 bytes. SHA-256: `5b3324b56f9ce0678f34db10bd096d4f0868f49062bbda4b5796ea9e6ef13b79`.
- The rewrite script is `scripts/webgpu_prep.py` in the same repository.
- I/O contract:
  - input: float32 `[1,3,1024,1024]` RGB, normalized with ImageNet mean and std;
  - output: float32 `[1,1,1024,1024]` logits, which need a sigmoid.
- It powers bgremovefree.com, which removed backgrounds correctly on our test machine. That site loads onnxruntime-web 1.31.1 (`ort.webgpu.min.js`, asyncify build) directly, without transformers.js.

## Licensing

- BiRefNet code and weights are MIT.
- The training data includes DIS5K, whose terms are non-commercial research. Review this before shipping it in a commercial store.

## Suggested approach when resuming

1. Start with a short spike: run the `_r2` file on the test machine with plain onnxruntime-web on WebGPU.
2. Call onnxruntime-web directly instead of transformers.js. This avoids the poisoned inference chain and reduces the bundle.
3. Use WebGPU with fp16 only. There is no viable WASM fallback for this model, so show a clear "unsupported on this computer" message instead.
4. Self-host the model file (for example in the R2 bucket) and check it against the SHA-256 above, instead of depending on a third-party repository.
5. Write our own preprocessing (resize to 1024², normalize) and postprocessing (sigmoid, resize the mask, apply alpha).
6. Cache the model with the Cache API and report real download progress.

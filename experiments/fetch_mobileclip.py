"""Explicit online setup only. No model or runtime is needed by the tray."""
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

ROOT=Path(__file__).resolve().parents[1]/"local"/"mobileclip_s0"
REV="757d59c9c6870a76a4b0306f05f5061bca15c39f"


def fetch():
    ROOT.mkdir(parents=True,exist_ok=True)
    repo="Xenova/mobileclip_s0"
    with urlopen(f"https://huggingface.co/api/models/{repo}/revision/{REV}?blobs=true",timeout=20) as response:
        manifest={x["rfilename"]:x for x in json.load(response)["siblings"]}
    for name in ("LICENSE","preprocessor_config.json","tokenizer.json",
                 "onnx/vision_model.onnx","onnx/vision_model_quantized.onnx","onnx/text_model_quantized.onnx"):
        path=ROOT/Path(name).name
        if path.exists():blob=path.read_bytes()
        else:
            with urlopen(f"https://huggingface.co/{repo}/resolve/{REV}/{name}",timeout=60) as response:
                blob=response.read()
        entry=manifest[name]
        if len(blob)!=entry["size"] or ("lfs" in entry and hashlib.sha256(blob).hexdigest()!=entry["lfs"]["sha256"]):
            raise ValueError(name)
        path.write_bytes(blob)
        print(name,len(blob))


if __name__=="__main__":fetch()

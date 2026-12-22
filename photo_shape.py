"""GNM -> neutral portrait geometry. No source pixels are used as textures."""

import base64, json, os, sys
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import numpy as np


def checked(values):
    a = np.asarray(values, dtype="<f4")
    if a.shape != (253,) or not np.isfinite(a).all() or np.max(np.abs(a)) > 100:
        raise ValueError("invalid GNM identity")
    return a


def emit(shape, stage):
    from portrait import geometry

    shape = checked(shape)
    attrs = {}
    for key, a in geometry(shape).items():
        if not np.isfinite(a).all():
            raise ValueError("invalid coordinates")
        attrs[key] = base64.b64encode(a.astype("<f4").tobytes()).decode()
    print(
        "@" + json.dumps(dict(stage=stage, identity=shape.tolist(), attrs=attrs)),
        flush=True,
    )


def run(path):
    if path.suffix == ".json":
        emit(json.loads(path.read_bytes()), "final")
        return
    from fitting import fit

    initial = None

    def report(name, result):
        nonlocal initial
        weight = result["weight"] > 0
        if weight.sum() < 40:
            raise ValueError("no usable face")
        ident = checked(result["identity"])
        if name == "initial":
            initial = ident.copy()
            emit(initial, "preview")
        else:
            # Blend the initial estimate and landmark refinement.
            emit(0.55 * initial + 0.45 * ident, "final")

    fit(path, on_shape=report)


if __name__ == "__main__":
    run(Path(sys.argv[1]))

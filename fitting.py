from pathlib import Path
import os, sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "vendor/GNM"))
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import numpy as np


def fit(image, on_shape, fast=False):
    from gnm.prediction import gnm_loader
    from gnm.prediction.fitter import (
        collection,
        first_order_fitter,
        forward,
        parameters,
        sample_data_loader,
    )
    from gnm.prediction.fitter.losses import face_losses
    from gnm.prediction.fitter.processors import (
        box,
        gmr as mesh,
        intrinsics,
        landmark_weights,
        landmarks as dense,
        pipeline,
        pnp_initializer,
    )
    from gnm.prediction.fitter.scenarios import collection_builder, presets, scenario
    from gnm.prediction.models import catalog
    from gnm.prediction.predictors import gmr, landmarks
    from gnm.prediction.predictors.detectors import iterative_detector
    from gnm.shape import gnm_jax, gnm_numpy as gn

    s = sample_data_loader.load_sample(str(image.resolve()))
    version = dict(version=gn.GNMMajorVersion.V4, variant=gn.GNMVariant.HEAD)
    preset = (
        catalog.LandmarkModelPreset.EDGE_XXS
        if fast
        else catalog.LandmarkModelPreset.VIT_LARGE
    )
    print("Loading GNM v4", preset, flush=True)
    from gnm.prediction.predictors.backends.tflite import TFLiteOptions

    options = TFLiteOptions(num_threads=4)
    glr = landmarks.LandmarkModel.from_remote(
        **version, backend_options=options, preset=preset
    )
    reg = gmr.GMRModel.from_remote(
        **version,
        backend_options=options,
        signature="inference_with_camera_to_image",
        preset=catalog.GMRModelPreset.VIT_LARGE,
    )
    model = gnm_loader.load_gnm_from_remote(gn.GNM, **version)
    j = gnm_jax.GNM.from_gnm(model)
    initial = collection_builder.CollectionBuilder.from_scenario(
        scenario.Scenario.SINGLE_PERSON_IMAGE,
        gnm_np=model,
        image_processor=s.image_processor,
    ).processors
    job = pipeline.ProcessorPipeline(
        processors=(
            initial[0],
            box.IndependentImageBoxProcessor(
                detector=iterative_detector.IterativeDetector(model=glr)
            ),
            dense.DenseLandmarksProcessor(model=glr, refinement_steps=0),
            *initial[1:],
            landmark_weights.OutOfFrameWeightsProcessor(),
            intrinsics.IntrinsicsFromImageSizeProcessor(),
            mesh.GMRProcessor(model=reg, gnm_np=model),
            pnp_initializer.GNMPnPInitializer(gnm_np=model),
        )
    )
    print("Predicting image landmarks and pose", flush=True)
    obs, init = job.process(collection.Collection(), parameters.FittingParameters())

    def evaluate(parameters, collection):
        return forward.landmark_fitting_forward(parameters, collection, gnm_jnp=j)

    def report(param, name):
        on_shape(
            name,
            dict(
                identity=np.asarray(param.gnm.identity.value)[0, 0, 0],
                weight=np.asarray(obs.weights)[0, 0, 0],
            ),
        )

    report(init, "initial")
    solver = first_order_fitter.FirstOrderFitter(
        stages=presets.single_image_preset(),
        forward_fn=evaluate,
        losses=face_losses.build_face_loss(gnm_np=model),
        verbose=False,
    )
    print("Refining geometry", flush=True)
    obs, param = solver.process(obs, init)
    report(param, "fit")

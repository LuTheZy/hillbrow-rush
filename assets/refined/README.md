# Vehicle studio

Open index.html locally. The gallery displays three fixed renders of each model. The GLBs are standalone and use metres, +Y up, −Z forward, with a ground-centred origin. Width includes mirrors.

From HillbrowRush with the existing npm dependencies and Edge installed, run `node tools/refine.cjs` then `node tools/verify-fleet.cjs`. The second command renders the models and rebuilds the report, thumbnails and offline gallery data. It checks dimensions, pivot count, reflected geometry and all 39 gallery views.

## BMW X5

The [BMW Car IT source project](https://github.com/bmwcarit/digital-car-3d/tree/6261f53b5ac63c6686039d106fbbbfb693339d72/G05) and local G05_main.rca are covered by the [source licence](../collection/BMW/LICENSE.txt). Retain attribution, the CC BY 4.0 licence link, source and modification details with exports.

Loading the mesh files at their local origins overlaps parts and places a single wheel inside the vehicle. Follow the G05_full hierarchy in the Ramses scene and preserve the four Pivot_G05_Wheel nodes. Three meshes use instanceCount 2. Reflect the second instance in local Z before converting the source centimetres and axes. Omitting the instances leaves half the bonnet, rear seat and chrome trim missing. The adaptations use new approximate PBR materials and omit original shader logic. This is a high-detail asset with no reduction pass or driving animations.

## Traffic

The 12 [Mint originals](https://github.com/mintdotgg/free-3d-models) are CC0. Lengths in refine.cjs are art estimates. Each root uniformly scales, centres and rotates the original model without splitting its mesh. Separate the wheels before animating them. Preview shadows and lighting belong to the renderer only.

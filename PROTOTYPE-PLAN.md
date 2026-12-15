# Hillbrow Rush — first driving prototype

## What the first build should prove

Drive one believable car around a fictional, roughly 1 km Hillbrow loop. Approach a downhill bend too fast and the car runs wide. Brake earlier, feed in steering and accelerate out, and the same corner feels controlled. The tyres, engine, body movement and chase camera should communicate the difference without requiring a telemetry display.

Keep the original arcade build available. Develop the new version behind a separate entry point. Retain Three.js, the time trial, reset, speed display and minimap where practical. Target desktop browsers, gamepad and keyboard. Ship a local offline bundle and test launching it with the network disabled.

## 1. Establish the handling baseline

Build a plain test area first. Include a measured straight, 30 m radius circle, slalom, slope, kerb, wall and a low-grip strip. Use a simple car body until the tests work. Log inputs, speed, yaw rate, acceleration, tyre slip, wheel loads, suspension travel, gear and RPM. Record and replay inputs by simulation tick.

- Replace the speed and heading updates in game.js with a 120 Hz fixed step and interpolated rendering. Cap catch-up work and flag dropped time. Remove grid alignment, forced drift rotation and nitro from this build.
- Use Rapier 3D for one rigid chassis, inertia, gravity, contact with solid obstacles and impact response. Start with a ground ray at each wheel, ignoring the car itself. Test a swept shape if sharp kerbs expose contact gaps. Keep visual meshes separate from simplified collision geometry.
- At each wheel compute spring and damper load, contact velocity, longitudinal slip from wheel speed, and lateral slip from steering and direction of travel. Limit combined braking, acceleration and cornering forces by available grip. Apply forces at contact points, letting chassis movement shift load. Include a stable low-speed mode, hill hold while braking, and no tyre force when airborne.
- Add an engine torque curve, automatic shifting, final drive, wheel inertia, rolling resistance, aerodynamic drag, front-biased brakes, optional ABS and traction control. Model a rear handbrake. Add reverse deliberately after stopping. Use gradual steering and pedal inputs on keyboard, analogue sticks and triggers on gamepad. Never steer toward a world axis.
- Start with a fictional, mildly rear-biased AWD SUV using the rebuilt X5 geometry. Use the measured 3.00 m wheelbase and 0.375 m wheel radius. Keep unmeasured parameters editable. Begin around 2,100 kg, 250 kW and 0.65 m centre-of-mass height. These are tuning assumptions, not verified BMW specifications.

### Dry-road acceptance targets

| Test | Proposed pass condition |
| --- | --- |
| Standing start | 0–100 km/h in 6–8 s on level pavement, assists enabled |
| Braking | 100–0 km/h in 38–43 m measured from brake input, ABS on |
| Constant radius | Hold a 30 m circle at 50 km/h. At 65 km/h push wide on the same radius with normal dry grip |
| Grip and recovery | Braking hard mid-turn reduces available cornering grip. An induced rear slide responds to countersteering and throttle release without heading snap |
| Suspension | Four wheels settle at rest. A kerb strike compresses the affected corner and the body settles without repeated bouncing |
| Contact | Scraping a wall lets the car slide along it. A head-on impact at 100 km/h cannot pass through the wall |
| Consistency | Same tick-indexed inputs at 30, 60 and 120 render fps produce braking distances and acceleration times within 2% on the same machine |

## 2. Put the driver in the car

Attach assets/refined/X5.glb to the chassis with a road-to-centre-of-mass offset. Use separate steering and wheel-spin transforms, observe left/right mirrored axes and keep brake calipers stationary relative to the hubs. Match visual tyre contact to suspension travel. Verify full lock, wheel spin, reverse and airborne travel in slow motion.

Add a damped chase camera with wall avoidance, a stable horizon and modest speed-dependent field of view. Give engine sound independent RPM and load controls. Mix tyre noise from measured slip, plus gear changes, road noise and suspension impacts. Use generated audio for tuning while sourcing licensed recordings. Hide telemetry by default.

## 3. Build one recognisable district

First dress a single intersection and compare the view at driving height with the two Hillbrow street references and Commissioner Street in assets/reference. Extend the approved treatment along six to eight blocks. Include a broad braking zone, tight left, sweeping right, uphill exit, downhill approach and an alternate short street. Use left-hand traffic markings and clear sightlines. Keep a clean driving line and avoid blind checkpoint placement.

- Use the apartment and factory kits as parts. Vary balconies, window recesses, rooflines, security gates, shop awnings, local fictional signs and weathering. Anchor the skyline with a tower silhouette and cylindrical residential landmark.
- Layer the existing asphalt, patch, concrete and paving maps at real scale. Add lane paint, drains, kerbs, poles, signals, overhead wires, walls and trees. Match physics surfaces to visible ramps and kerbs.
- Use one late-afternoon sun, the Joburg Central HDR for reflections, physically based materials, restrained atmospheric haze and nearby moving shadows. Check glass, dark tyres and road markings from the chase camera.
- Profile the full-detail X5 before reducing it. Preserve wheel pivots and panel seams. Build lower-detail vehicles, instance repeating props and cull distant blocks. Add a few moving traffic cars only after the solo route meets its frame budget.

## 4. Prove it in a timed lap

Enable free drive and one timed loop with ordered gates, restart, best time and a recovery point on the road. Test two consecutive laps with keyboard and controller. Record a 90-second run on the target PC with browser, GPU and resolution noted. Aim for 60 fps at 1080p with 95% of frames under 20 ms after warm-up. Check for missed collisions, camera clipping, tyre penetration and persistent frame drops. Compare driving tests again with the city loaded.

Defer police, multiplayer, damage simulation, dynamic weather, tuning menus, full-map expansion and a large vehicle roster. If the X5 feels too heavy for the intended style, compare a lighter rear-drive car on the same test course before changing city scale.

## Technical references

Rapier documents [scene queries](https://rapier.rs/docs/user_guides/javascript/scene_queries/), [forces at points](https://rapier.rs/docs/user_guides/javascript/rigid_body_forces_and_impulses/) and [JavaScript packaging](https://rapier.rs/docs/user_guides/javascript/getting_started_js/). Validate offline loading, wheel contact and stable integration in the first milestone.

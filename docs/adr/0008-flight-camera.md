# 8. Sample the courier and chase camera together

Accepted on 2026-12-14.

## Context

The courier position used the fraction between simulation ticks. Its bank,
heading, flaps, field of view and shadow anchor still advanced in whole
ticks. A short right input could first swing the view left because the
follow angle subtracted a scaled instantaneous turn rate. The obstruction
test used a single line and discarded contacts closer than three metres.

## Decision

Keep controls and the flight model at 60 Hz. Keep a previous and current
presentation pose and interpolate the camera and courier on the same clock.
Anchor the shadow to that rendered pose. Follow heading along the shortest
arc with damped angular motion. Keep the aircraft responsive and let the
horizon settle independently. Blend camera modes in rig space, preserving
the opening shot, underpass, high approach and reduced motion.

Test a corridor from the courier to the desired eye against static boxes
and traffic volumes. Correct obstructions promptly, ease back into the
normal framing and check the interpolated eye before drawing. Clear
tracking history on a reset. Keep all time-dependent changes in simulation
steps so a capture and a live flight can share the same camera path.

## Design references

- [Criterion's vehicle camera diagrams](https://media.gdcvault.com/gdc2018/presentations/Harris_Matthew_VehicleFeelMasterclass.pdf#page=57)
  and [Ryan Juckett's damped spring equations](https://www.ryanjuckett.com/damped-springs/)
  informed the angular response. A critically damped spring retains velocity
  when the target changes. Translation stays locked to the courier to avoid
  introducing a second delay. The yaw spring follows heading and takes the
  short way across north or south.
- [Max Kaufmann's camera breakdown](https://blog.littlepolygon.com/posts/cameras/)
  informed the choice to blend shoulder, distance, pitch and framing around
  the target. An orbit can return to chase without crossing the cockpit.
- [Glenn Fiedler's fixed timestep](https://gafferongames.com/post/fix_your_timestep/)
  and [Godot's camera interpolation guidance](https://docs.godotengine.org/en/stable/tutorials/physics/interpolation/advanced_physics_interpolation.html#cameras)
  explain why a smooth camera can still reveal stepping in the subject.
  The same interpolation fraction drives the wing tips, wake and lens.
- [Godot's spring arm](https://docs.godotengine.org/en/stable/tutorials/3d/spring_arm.html)
  and [Cinemachine's obstruction handling](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineDeoccluder.html)
  informed the finite lens clearance and separate recovery timing. We expand
  proxies by 0.65 m, forecast up to 24 fixed steps, hold a correction for
  75 ms and ease out. Towers supply extra width for the visible castings.
  The flight collision volumes and steering response stay unchanged.

## Consequences

The camera follows collision proxies. Decorative geometry outside those
proxies can still pass in front of the lens. Test taps and reversals, angle
wraps, camera switches, walls, tight corners, overhead traffic and reset
poses in addition to the normal direct route.

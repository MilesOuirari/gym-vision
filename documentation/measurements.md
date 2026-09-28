# Measurements

Positions are metres, joint angles are radians, velocities are metres/second
and radians/second, and quaternions use `xyzw` order. The RealSense optical frame
is X right, Y down, Z forward. Depth is aligned to the color image before
landmark deprojection.

The camera-to-robot mapping is calibrated from the first valid hand pose. The
viewer overlay labels depth-supported landmarks in green, inferred points in
yellow, and uncertain points in red.

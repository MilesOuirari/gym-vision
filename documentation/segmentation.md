# Segmentation

The default `auto` backend uses a lightweight OpenCV/MediaPipe person mask. It
runs asynchronously on a reduced internal image and keeps the camera window at
full resolution. The mask is a safety gate for arm landmarks; hand and finger
tracking continues when the arm mask is uncertain.

SAM2 and SAM3 adapters remain available for future experiments, but they are not
required by the supported Sharpa command. A false arm landmark is rejected when
it falls outside the current person mask or has invalid depth.

Colored cubes use a separate HSV + RGB-D detector. Candidate selection happens
only after hand proximity and 3-D depth checks, so colored keyboards and monitor
areas are not promoted to simulated cubes.

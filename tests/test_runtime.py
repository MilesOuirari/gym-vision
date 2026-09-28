import argparse
import numpy as np
from hand_teleop.runtime import Runtime


def test_worker_failure_holds_and_recovery_is_bounded():
    args=argparse.Namespace(synthetic=True,replay=None,hand='Right',headless=True,no_ros=True,
                            seconds=0,scale=1.,smoothing=.06,follow=True,auto_calibrate=True,
                            record=None,raw=False,report=None)
    rt=Runtime(args)
    try:
        rt.tick()
        assert rt.sample['valid'] and rt.sim.neutral is not None
        rt.worker.error='injected camera failure'
        rt.tick()
        assert not rt.sample['valid'] and rt.sim.desired is None
        held=rt.sim.targets.copy()
        rt.sim.step(.05)
        np.testing.assert_array_equal(rt.sim.targets,held)
        rt.worker.error=None
        rt.worker.next_frame=0
        rt.tick()
        assert rt.sample['valid']
        before=rt.sim.targets.copy()
        rt.sim.step(.02)
        assert np.max(np.abs(rt.sim.targets-before)) <= .06+1e-8
    finally:
        rt.close()


def test_stale_measurement_is_invalid_without_new_frames():
    args=argparse.Namespace(synthetic=True,replay=None,hand='Right',headless=True,no_ros=True,
                            seconds=0,scale=1.,smoothing=.06,follow=True,auto_calibrate=True,
                            record=None,raw=False,report=None)
    rt=Runtime(args)
    try:
        rt.tick()
        rt.worker.next_frame=float('inf')
        rt.sample['received_monotonic']-=1
        rt.tick()
        assert not rt.sample['valid']
        assert 'stale' in rt.sample['reason']
        assert rt.sim.desired is None
    finally:
        rt.close()

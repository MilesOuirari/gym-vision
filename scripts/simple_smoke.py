"""Synthetic full-arm teaching and independent execution in the minimal viewer."""
import argparse
import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import numpy as np
from hand_teleop.runtime import Runtime,ROOT
from hand_teleop.simple_viewer import run_simple,teach,start_stop

args=argparse.Namespace(backend='g1',g1_model=None,synthetic=True,replay=None,skill=None,hand='Both',robot_hand='inspire',tracking_mode='hands',
                        headless=False,no_ros=True,seconds=17,scale=.3,smoothing=.06,
                        follow=False,auto_calibrate=False,record=None,raw=False,report=None)
rt=Runtime(args)
events=set()
results={}
initial=rt.sim.targets.copy()
def automation(runtime,t):
    if t>.5 and 'teach' not in events:
        teach(runtime)
        events.add('teach')
    if t>4.5 and 'start' not in events:
        results['held_during_teaching']=bool(np.allclose(runtime.sim.targets,initial))
        start_stop(runtime)
        runtime.tracking=False
        runtime.worker.enabled=False
        events.add('start')
    if t>7 and 'stop' not in events:
        start_stop(runtime)
        assert runtime.execution is None
        events.add('stop')
    if t>7.5 and 'restart' not in events:
        start_stop(runtime)
        events.add('restart')

try:
    run_simple(rt,automation=automation,snapshot=ROOT/'reports/simple_camera_panel.png')
    results.update(events=sorted(events),two_arm_coordinates=rt.sim.model.nq,
                   skill_file=str(rt.skill_path),fit_rmse_rad=rt.skill.payload['training_reconstruction_rmse_rad'],
                   independent_execution_completed=rt.execution_completed,
                   camera_valid_at_end=rt.sample.get('valid'),performance=rt.report())
    assert results['held_during_teaching'] and results['independent_execution_completed']
    assert rt.sim.model.nq==38
    (ROOT/'reports/bimanual_inspire_teach.json').write_text(json.dumps(results,indent=2))
    print(json.dumps(results,indent=2))
finally:
    rt.close()

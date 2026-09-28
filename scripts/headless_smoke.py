"""Exercise current wrist mapping and teach/stop/repeat without camera or windows."""
import json
import sys
import time
from pathlib import Path
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from hand_teleop.__main__ import parse_args
from hand_teleop.runtime import Runtime,ROOT


def main():
    runtime=Runtime(parse_args(['--synthetic','--headless']))
    events=set()
    result={}
    initial=None
    start=time.monotonic()
    try:
        while time.monotonic()-start<20:
            runtime.tick()
            elapsed=time.monotonic()-start
            if elapsed>.5 and 'teach' not in events:
                runtime.start_teaching()
                initial=runtime.sim.targets.copy()
                assert all('wrist_position_m' in arm.neutral for arm in runtime.sim.arms.values())
                events.add('teach')
            if elapsed>4 and 'fit' not in events:
                result['held_during_teaching']=bool(np.allclose(runtime.sim.targets,initial))
                runtime.fit_skill()
                runtime.tracking=False
                runtime.worker.enabled=False
                runtime.execute_skill()
                events.add('fit')
            if elapsed>6 and 'stop' not in events:
                runtime.stop_execution()
                assert runtime.execution is None
                events.add('stop')
            if elapsed>6.4 and 'restart' not in events:
                runtime.execute_skill()
                events.add('restart')
            if 'restart' in events and runtime.execution_completed:
                break
            time.sleep(.002)
        assert runtime.execution_completed,'Learned execution failed to finish'
        assert result['held_during_teaching']
        assert runtime.camera is None and runtime.ros is None
        assert 'mujoco.viewer' not in sys.modules,'Headless check imported the GUI viewer'
        result.update(events=sorted(events),input='synthetic',camera_opened=False,windows_opened=False,
                      uses_wrist_pivot=all('wrist_position_m' in a.neutral for a in runtime.sim.arms.values()),
                      independent_execution_completed=runtime.execution_completed,
                      fit_rmse_rad=runtime.skill.payload['training_reconstruction_rmse_rad'],
                      skill_file=str(runtime.skill_path),performance=runtime.report())
        (ROOT/'reports/headless_wrist_teach.json').write_text(json.dumps(result,indent=2)+'\n')
        print(json.dumps(result,indent=2))
    finally:
        runtime.close()


if __name__=='__main__':
    main()

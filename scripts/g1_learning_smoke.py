"""Synthetic teaching -> fitted DMP -> independent G1 execution, with GUI."""
import argparse
import hashlib
import json
import os
import sys
import time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from hand_teleop.runtime import Runtime,ROOT
from hand_teleop.ui import Window,QtCore,QtWidgets
import numpy as np

args=argparse.Namespace(backend='g1',g1_model=None,synthetic=True,replay=None,skill=None,hand='Right',
                        headless=False,no_ros=True,seconds=0,scale=.3,smoothing=.06,
                        follow=False,auto_calibrate=False,record=None,raw=False,report=None)
rt=Runtime(args)
os.environ['QT_QPA_PLATFORM_PLUGIN_PATH']=QtCore.QLibraryInfo.location(QtCore.QLibraryInfo.PluginsPath)
app=QtWidgets.QApplication([])
window=Window(rt)
window.show()
results={}
state={}

def click(text):
    matches=[b for b in window.findChildren(QtWidgets.QPushButton) if b.text()==text]
    assert len(matches)==1 and matches[0].isVisible(),f'Button not visible: {text}'
    matches[0].click()

def teach():
    try:
        assert len(window.findChildren(QtWidgets.QPushButton))==2
        click('Teach')
        assert rt.teaching,rt.status
        state['before']=rt.sim.targets.copy()
        results['teach_started']=True
    except Exception as exc:
        results['error']=str(exc)

def learn():
    try:
        results['robot_held_during_teaching']=bool(np.allclose(rt.sim.targets,state['before']))
        click('Start')
        assert rt.skill is not None,rt.status
        results['skill_file']=str(rt.skill_path)
        results['fit_rmse_rad']=rt.skill.payload['training_reconstruction_rmse_rad']
        # No frames during execution: proving this is independent of live input.
        rt.tracking=False
        rt.worker.enabled=False
        assert rt.execution is not None,rt.status
        results['autonomous_started']=True
    except Exception as exc:
        results['error']=str(exc)

QtCore.QTimer.singleShot(600,teach)
QtCore.QTimer.singleShot(4700,learn)
QtCore.QTimer.singleShot(7500,lambda:window.grab().save(str(ROOT/'reports/g1_dashboard.png')))
def stop_and_restart():
    try:
        click('Stop')
        assert rt.execution is None
        window.update_values()
        click('Start')
        assert rt.execution is not None
        results['stop_start_toggle']=True
    except Exception as exc:
        results['error']=str(exc)
QtCore.QTimer.singleShot(8500,stop_and_restart)
QtCore.QTimer.singleShot(19000,window.close)
app.exec_()
results['camera_valid_at_end']=rt.sample.get('valid')
results['execution_finished']=rt.execution is None
results['robot_moved_after_teaching']=bool(np.max(np.abs(rt.sim.targets-state.get('before',rt.sim.targets)))>.05)
results['performance']=rt.report()
rt.close()
(ROOT/'reports/g1_learning.json').write_text(json.dumps(results,indent=2))
print(json.dumps(results,indent=2))
if 'error' in results or not results.get('robot_held_during_teaching') or not results.get('autonomous_started'):
    raise SystemExit(1)

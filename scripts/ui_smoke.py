"""Local desktop smoke test: GUI controls, capture, recording and replay."""
import argparse
import json
import os
import sys
import tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from hand_teleop.runtime import Runtime, ROOT
from hand_teleop.ui import Window, QtCore, QtWidgets

args=argparse.Namespace(synthetic=True,replay=None,hand="Right",headless=False,no_ros=True,
                        seconds=0,scale=1.,smoothing=.06,follow=False,auto_calibrate=False,
                        record=None,raw=False,report=None)
rt=Runtime(args)
os.environ["QT_QPA_PLATFORM_PLUGIN_PATH"]=QtCore.QLibraryInfo.location(QtCore.QLibraryInfo.PluginsPath)
app=QtWidgets.QApplication([])
window=Window(rt)
window.show()
path=Path(tempfile.mkdtemp(prefix="hand-ui-"))/"session"
results={}

def perform(name,fn):
    try:
        fn()
        results[name]="passed"
    except Exception as exc:
        results[name]=str(exc)

def calibrate_follow():
    rt.calibrate()
    window.toggle_follow()
    assert rt.follow
    rt.record(path)

def pause():
    window.toggle_tracking()
    rt.tick()
    assert not rt.sample['valid'] and rt.sim.desired is None
    window.toggle_tracking()

def replay():
    rt.stop_record()
    rt.load_replay(path)
    assert rt.replay is not None

QtCore.QTimer.singleShot(700,lambda:perform("calibrate_follow_record",calibrate_follow))
QtCore.QTimer.singleShot(2200,lambda:perform("tracking_stop_hold_restart",pause))
QtCore.QTimer.singleShot(3200,lambda:window.grab().save(str(ROOT/'reports/dashboard.png')))
QtCore.QTimer.singleShot(4000,lambda:perform("save_load_replay",replay))
QtCore.QTimer.singleShot(6500,window.close)
app.exec_()
results['performance']=rt.report()
rt.close()
(ROOT/'reports/ui_controls.json').write_text(json.dumps(results,indent=2))
print(json.dumps(results,indent=2))
if any(v!='passed' for k,v in results.items() if k!='performance'):
    raise SystemExit(1)

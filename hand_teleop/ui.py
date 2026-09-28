import os
import time
from collections import deque
import numpy as np
import mujoco
from scipy.spatial.transform import Rotation
from PyQt5 import QtCore, QtGui, QtWidgets
from .geometry import FINGERS, JOINT_NAMES


class TracePlot(QtWidgets.QWidget):
    def __init__(self):
        super().__init__()
        self.samples = deque(maxlen=300)
        self.setMinimumHeight(130)

    def add(self,row):
        if row.get("valid"):
            self.samples.append((time.monotonic(),float(row["palm_position_m"][2])*1000,
                                 np.rad2deg(float(row["human_joints_rad"][5]))))
        else:
            self.samples.append((time.monotonic(),None,None))
        self.update()

    def paintEvent(self,event):
        painter = QtGui.QPainter(self)
        painter.fillRect(self.rect(),QtGui.QColor("#101923"))
        painter.setPen(QtGui.QColor("#dce5ef"))
        painter.drawText(12,18,"Last 10 s: cyan palm Z [0–1500 mm] / amber index flex [0–100 deg]")
        now = time.monotonic()
        for column,maximum,color in ((1,1500,"#4ed8db"),(2,100,"#f3b364")):
            painter.setPen(QtGui.QPen(QtGui.QColor(color),2))
            previous = None
            for row in self.samples:
                if row[column] is None:
                    previous = None
                    continue
                x = self.width()*(1-(now-row[0])/10)
                y = self.height()-10-(self.height()-40)*np.clip(row[column]/maximum,0,1)
                point = QtCore.QPointF(float(x),float(y))
                if previous is not None:
                    painter.drawLine(previous,point)
                previous = point


def pixmap(rgb):
    rgb = np.ascontiguousarray(rgb,dtype=np.uint8)
    h,w = rgb.shape[:2]
    return QtGui.QPixmap.fromImage(QtGui.QImage(rgb.data,w,h,w*3,QtGui.QImage.Format_RGB888).copy())


def camera_overlay(frame,row):
    import cv2
    rgb = frame["rgb"].copy()
    if "landmarks_uv" in row:
        uv = np.asarray(row["landmarks_uv"],float)
        if uv.shape == (21,2) and np.isfinite(uv).all():
            uv = np.clip(uv,-10000,10000).astype(int)
            for ids in FINGERS.values():
                chain = [0,*ids]
                for a,b in zip(chain[:-1],chain[1:]):
                    cv2.line(rgb,tuple(uv[a]),tuple(uv[b]),(70,220,230),2)
            for i,p in enumerate(uv):
                good = row.get("depth_valid",[False]*21)[i]
                cv2.circle(rgb,tuple(p),4,(60,255,80) if good else (255,150,40),-1)
    if row.get("valid"):
        import pyrealsense2 as rs
        p = np.asarray(row["palm_position_m"])
        r = Rotation.from_quat(row["palm_quaternion_xyzw"])
        points = [p,*[p+r.apply(np.eye(3)[i]*.045) for i in range(3)]]
        if all(v[2]>.05 for v in points):
            xy = [tuple(map(int,rs.rs2_project_point_to_pixel(frame["intrinsics"],v.tolist()))) for v in points]
            for endpoint,color,label in zip(xy[1:],[(255,50,50),(50,255,50),(70,110,255)],"XYZ"):
                cv2.arrowedLine(rgb,xy[0],endpoint,color,2)
                cv2.putText(rgb,label,endpoint,cv2.FONT_HERSHEY_SIMPLEX,.5,color,1)
    cv2.putText(rgb,row.get("side","")+" | "+("VALID" if row.get("valid") else "INVALID / HOLD"),
                (15,28),cv2.FONT_HERSHEY_SIMPLEX,.65,(60,255,100) if row.get("valid") else (255,120,60),2)
    return rgb


class Window(QtWidgets.QMainWindow):
    def __init__(self,runtime):
        super().__init__()
        self.rt = runtime
        self.g1=runtime.sim.backend_id.startswith('unitree_g1')
        self.setWindowTitle("G1 Gesture Studio — teach, learn, perform" if self.g1 else "Hand Studio — five-finger backend")
        self.resize(1480,960)
        self.renderer = mujoco.Renderer(runtime.sim.model,height=480,width=640)
        self.view = mujoco.MjvCamera()
        self.scene_option=mujoco.MjvOption()
        self.view.lookat[:] = [0,0,.40]
        self.view.distance,self.view.azimuth,self.view.elevation = .60,90,-15
        if self.g1:
            self.scene_option.geomgroup[0]=0  # hide duplicate collision meshes
            self.view.lookat[:]=runtime.sim.home
            self.view.distance,self.view.azimuth,self.view.elevation=.55,-45,-12
        root = QtWidgets.QWidget()
        self.setCentralWidget(root)
        layout = QtWidgets.QVBoxLayout(root)
        title = QtWidgets.QLabel("G1 GESTURE STUDIO  |  Teach → Learn → Perform  |  simulation only" if self.g1 else "HAND STUDIO  |  6D palm + 5 fingers  |  simulation only")
        title.setStyleSheet("font-size:22px; font-weight:bold; color:#55d9df")
        layout.addWidget(title)
        if self.g1:
            learning=QtWidgets.QHBoxLayout()
            layout.addLayout(learning)
            self.teach_button=QtWidgets.QPushButton('Teach')
            self.start_button=QtWidgets.QPushButton('Start')
            self.teach_button.clicked.connect(lambda:self.action(runtime.start_teaching))
            self.start_button.clicked.connect(lambda:self.action(self.start_stop))
            for button in (self.teach_button,self.start_button):
                button.setStyleSheet('background:#236857; font-size:22px; font-weight:bold; padding:14px')
                learning.addWidget(button)
            note=QtWidgets.QLabel('Teach: demonstrate your gesture. Start: learn it and let G1 perform. Stop: hold G1.\nG1 hand: thumb, index and middle; ring/little motion has no matching joint.')
            note.setWordWrap(True)
            layout.addWidget(note)
        self.buttons = {}
        if not self.g1:
            controls = QtWidgets.QHBoxLayout()
            layout.addLayout(controls)
            for label,callback in [("Stop tracking",self.toggle_tracking),("Calibrate neutral",runtime.calibrate),
                                   ("Follow: OFF",self.toggle_follow),("Record",runtime.record),
                                   ("Stop + save",runtime.stop_record),("Load + replay",self.load),
                                   ("Stop replay",runtime.stop_replay),("Reset simulation",self.reset)]:
                button = QtWidgets.QPushButton(label)
                button.clicked.connect(lambda checked=False,fn=callback:self.action(fn))
                controls.addWidget(button)
                self.buttons[label] = button
            controls.addWidget(QtWidgets.QLabel("Playback speed"))
            self.speed = QtWidgets.QDoubleSpinBox()
            self.speed.setRange(.25,2.)
            self.speed.setSingleStep(.1)
            self.speed.setValue(1.)
            controls.addWidget(self.speed)
        views = QtWidgets.QHBoxLayout()
        layout.addLayout(views,3)
        self.camera_image,self.sim_image = QtWidgets.QLabel(),QtWidgets.QLabel()
        for view in (self.camera_image,self.sim_image):
            view.setMinimumSize(400,300)
            view.setAlignment(QtCore.Qt.AlignCenter)
            views.addWidget(view)
        measurements = QtWidgets.QHBoxLayout()
        layout.addLayout(measurements,2)
        left = QtWidgets.QVBoxLayout()
        measurements.addLayout(left,1)
        self.values = QtWidgets.QLabel()
        self.values.setTextInteractionFlags(QtCore.Qt.TextSelectableByMouse)
        self.values.setStyleSheet("font-family:monospace; font-size:14px")
        left.addWidget(self.values)
        self.human_values=QtWidgets.QLabel()
        self.human_values.setStyleSheet('font-family:monospace; font-size:12px')
        if self.g1:
            left.addWidget(self.human_values)
        self.plot = TracePlot()
        left.addWidget(self.plot)
        self.table = QtWidgets.QTableWidget(20,6)
        self.table.setHorizontalHeaderLabels(["Joint / proxy","Human °","Target °","Actual °","Human °/s","Robot °/s"])
        self.table.horizontalHeader().setSectionResizeMode(QtWidgets.QHeaderView.Stretch)
        self.table.verticalHeader().setVisible(False)
        self.table.setEditTriggers(QtWidgets.QAbstractItemView.NoEditTriggers)
        for i,name in enumerate(JOINT_NAMES):
            for j in range(6):
                self.table.setItem(i,j,QtWidgets.QTableWidgetItem(name if j==0 else "—"))
        self.robot_table=QtWidgets.QTableWidget(len(runtime.sim.names),4)
        self.robot_table.setHorizontalHeaderLabels(['G1 joint' if self.g1 else 'Robot joint','Target °','Actual °','Velocity °/s'])
        self.robot_table.horizontalHeader().setSectionResizeMode(QtWidgets.QHeaderView.ResizeToContents)
        self.robot_table.verticalHeader().setVisible(False)
        self.robot_table.setEditTriggers(QtWidgets.QAbstractItemView.NoEditTriggers)
        for i,name in enumerate(runtime.sim.names):
            for j in range(4):
                self.robot_table.setItem(i,j,QtWidgets.QTableWidgetItem(name if j==0 else '—'))
        if self.g1:
            self.table.setParent(root)
            self.table.hide()
            measurements.addWidget(self.robot_table,1)
        else:
            tabs=QtWidgets.QTabWidget()
            tabs.addTab(self.table,'Human finger estimates')
            tabs.addTab(self.robot_table,'Robot joints')
            measurements.addWidget(tabs,1)
        self.status_label = QtWidgets.QLabel()
        self.status_label.setWordWrap(True)
        layout.addWidget(self.status_label)
        self.setStyleSheet("QMainWindow,QWidget {background:#15202c; color:#e1eaf3;} QPushButton {padding:8px;background:#284357;border:1px solid #42637a;border-radius:4px;} QTableWidget {font-size:12px;} QHeaderView::section {background:#284357;}")
        self.last_render,self.last_values = 0,0
        self.next_render = time.monotonic()
        self.timer = QtCore.QTimer(self)
        self.timer.timeout.connect(self.tick)
        self.timer.start(8)

    def action(self,fn):
        try:
            fn()
        except Exception as exc:
            self.rt.status = str(exc)

    def start_stop(self):
        if self.rt.execution:
            self.rt.stop_execution()
        else:
            if self.rt.teaching:
                self.rt.fit_skill()
            self.rt.execute_skill()

    def select_view(self,index):
        if index==0:
            self.view.lookat[:]=self.rt.sim.home
            self.view.distance,self.view.azimuth,self.view.elevation=.55,-45,-12
        else:
            self.view.lookat[:]=[.12,0,.85]
            self.view.distance,self.view.azimuth,self.view.elevation=1.8,-45,-12

    def toggle_tracking(self):
        self.rt.tracking = not self.rt.tracking
        if self.rt.worker:
            self.rt.worker.enabled = self.rt.tracking
        self.buttons["Stop tracking"].setText("Stop tracking" if self.rt.tracking else "Start tracking")

    def toggle_follow(self):
        if self.rt.teaching or self.rt.execution:
            raise ValueError('Stop teaching/performance before optional live following')
        if self.rt.replay:
            raise ValueError("Stop replay before enabling live following")
        if self.rt.sim.neutral is None:
            raise ValueError("Calibrate neutral pose first")
        self.rt.follow = not self.rt.follow

    def reset(self):
        if self.rt.recorder:
            raise ValueError("Stop recording before resetting")
        self.rt.stop_replay()
        self.rt.stop_execution()
        self.rt.sim.reset()

    def load_skill(self):
        path,_=QtWidgets.QFileDialog.getOpenFileName(self,'Select learned motion skill',str(self.rt.skill_path or ''),'Skill JSON (*.json)')
        if path:
            self.rt.load_skill(path)

    def load(self):
        path = QtWidgets.QFileDialog.getExistingDirectory(self,"Select session directory")
        if path:
            self.rt.load_replay(path)

    def tick(self):
        try:
            if self.rt.replay and not self.g1:
                self.rt.replay.speed = self.speed.value()
            new = self.rt.tick()
            if new:
                self.plot.add(self.rt.sample)
            now = time.monotonic()
            if now >= self.next_render:
                self.next_render = max(self.next_render+1/30,now)
                self.last_render = now
                if self.rt.frame is not None:
                    self.camera_image.setPixmap(pixmap(camera_overlay(self.rt.frame,self.rt.sample)).scaled(
                        self.camera_image.size(),QtCore.Qt.KeepAspectRatio,QtCore.Qt.SmoothTransformation))
                else:
                    self.camera_image.setText("REPLAY — recorded targets" if self.rt.replay else
                        "LEARNED SKILL\nCamera is not controlling G1" if self.rt.execution or getattr(self.rt.args,'skill',None) else
                        "SYNTHETIC INPUT\nUse live mode for the RealSense image")
                self.renderer.update_scene(self.rt.sim.data,camera=self.view,scene_option=self.scene_option)
                self.sim_image.setPixmap(pixmap(self.renderer.render()).scaled(self.sim_image.size(),QtCore.Qt.KeepAspectRatio))
                self.rt.render_count += 1
            if now-self.last_values >= .1:
                self.last_values = now
                self.update_values()
            if self.rt.args.seconds and now-self.rt.started >= self.rt.args.seconds:
                self.close()
        except Exception as exc:
            self.rt.status = "Runtime error: "+str(exc)
            self.rt.sim.hold()
            self.rt.follow = False
            self.status_label.setText(self.rt.status)

    def update_values(self):
        row = self.rt.sample
        valid = row.get("valid",False)
        def vector(key,multiplier=1):
            value = row.get(key) if valid else None
            return "unavailable" if value is None else " / ".join(f"{x*multiplier:7.1f}" for x in value)
        self.values.setText(
            f"{row.get('input_kind','waiting').upper()} | {row.get('side','')} | Camera {'VALID' if valid else 'INVALID'}\n"
            f"Robot mode: {row.get('robot_mode','hold')} | IK reachable: {row.get('ik_reachable','n/a')}\n"
            f"Camera-frame XYZ [mm]: {vector('palm_position_m',1000)}\n"
            f"Palm R/P/Y [deg]:      {vector('palm_rpy_deg')}\n"
            f"Linear [mm/s]:         {vector('linear_velocity_m_s',1000)}\n"
            f"Angular [deg/s]:       {vector('angular_velocity_rad_s',180/np.pi)}\n"
            f"Age {row.get('measurement_age_ms',0):.0f} ms | Tracking {row.get('tracking_fps',0):.1f} Hz\n"
            f"Processing {row.get('processing_ms',0):.1f} ms | Sim RTF {row.get('simulation_rtf',0):.2f}\n"
            f"Calibrated: {self.rt.sim.neutral is not None} | Limited target: {row.get('target_clipped',False)}\n"
            "Finger angles: model estimates; thumb CMC/MCP/IP proxies")
        for col,key in enumerate(("human_joints_rad","robot_target_joints_rad","robot_actual_joints_rad",
                                  "human_joint_velocity_rad_s","robot_actual_joint_velocity_rad_s"),1):
            values = row.get(key)
            if self.g1 and key.startswith('robot'):
                values=None
            if key.startswith("human") and not valid:
                values = None
            for i in range(20):
                self.table.item(i,col).setText("—" if values is None else f"{np.rad2deg(values[i]):.1f}")
        for column,key in enumerate(('robot_target_joints_rad','robot_actual_joints_rad','robot_actual_joint_velocity_rad_s'),1):
            values=row.get(key)
            for i in range(len(self.rt.sim.names)):
                self.robot_table.item(i,column).setText('—' if values is None else f'{np.rad2deg(values[i]):.1f}')
        if self.g1:
            self.teach_button.setEnabled(not self.rt.teaching and self.rt.execution is None)
            self.start_button.setText('Stop' if self.rt.execution else 'Start')
            self.start_button.setEnabled(self.rt.teaching or self.rt.skill is not None)
            angles=row.get('human_joints_rad') if valid else None
            lines=['Human angles °: spread / flex / PIP / DIP']
            for i,name in enumerate(FINGERS):
                values='unavailable' if angles is None else ' / '.join(f'{v:5.1f}' for v in np.rad2deg(angles[4*i:4*i+4]))
                lines.append(f'{name:7s} {values}')
            self.human_values.setText('\n'.join(lines))
        else:
            self.buttons["Follow: OFF"].setText("Follow: ON" if self.rt.follow else "Follow: OFF")
        self.status_label.setText(row.get("reason","")+" | "+self.rt.status+
                                  (" | RECORDING" if self.rt.recorder else ""))

    def closeEvent(self,event):
        self.timer.stop()
        self.renderer.close()
        event.accept()


def run_ui(runtime):
    # OpenCV wheels set a private Qt plugin directory. Use system PyQt5 plugins.
    os.environ["QT_QPA_PLATFORM_PLUGIN_PATH"] = QtCore.QLibraryInfo.location(QtCore.QLibraryInfo.PluginsPath)
    app = QtWidgets.QApplication.instance() or QtWidgets.QApplication([])
    window = Window(runtime)
    window.show()
    app.exec_()

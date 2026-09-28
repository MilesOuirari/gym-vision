import csv
import json
import time
from pathlib import Path
import numpy as np


def clean(value):
    if isinstance(value,np.ndarray):
        return clean(value.tolist())
    if isinstance(value,np.generic):
        return clean(value.item())
    if isinstance(value,float) and not np.isfinite(value):
        return None
    if isinstance(value,dict):
        return {k:clean(v) for k,v in value.items()}
    if isinstance(value,(list,tuple)):
        return [clean(v) for v in value]
    return value


class Recorder:
    def __init__(self,path,metadata,raw=False):
        self.path = Path(path)
        self.path.mkdir(parents=True,exist_ok=False)
        self.start = time.monotonic()
        self.metadata = clean({"schema_version":1,"created_unix_s":time.time(),**metadata})
        (self.path/"metadata.json").write_text(json.dumps(self.metadata,indent=2))
        self.file = (self.path/"samples.jsonl").open("w")
        self.raw, self.count = raw,0
        if raw:
            (self.path/"frames").mkdir()

    def write(self,sample,frame=None):
        row = clean({**sample,"session_time_s":time.monotonic()-self.start})
        if self.raw and frame is not None:
            name = f"frames/{self.count:07d}.npz"
            np.savez_compressed(self.path/name,rgb=frame["rgb"],depth=frame["depth"])
            row["raw_frame"] = name
        self.file.write(json.dumps(row,allow_nan=False)+"\n")
        self.file.flush()
        self.count += 1

    def close(self):
        self.file.close()
        export_csv(self.path)


def flatten(value,prefix=""):
    output = {}
    if isinstance(value,dict):
        for k,v in value.items():
            output.update(flatten(v,f"{prefix}.{k}" if prefix else k))
    elif isinstance(value,list):
        for i,v in enumerate(value):
            output.update(flatten(v,f"{prefix}.{i}"))
    else:
        output[prefix] = value
    return output


def export_csv(path):
    path = Path(path)
    keys = set()
    with (path/"samples.jsonl").open() as stream:
        for line in stream:
            keys.update(flatten(json.loads(line)))
    with (path/"numeric.csv").open("w",newline="") as out:
        writer = csv.DictWriter(out,fieldnames=sorted(keys))
        writer.writeheader()
        with (path/"samples.jsonl").open() as stream:
            for line in stream:
                writer.writerow(flatten(json.loads(line)))


class Replay:
    def __init__(self,path):
        self.path = Path(path)
        self.metadata = json.loads((self.path/"metadata.json").read_text())
        if self.metadata.get("schema_version") != 1:
            raise ValueError("Unsupported session schema")
        self.samples = [json.loads(line) for line in (self.path/"samples.jsonl").read_text().splitlines() if line.strip()]
        if not self.samples:
            raise ValueError("Session has no samples")
        last = -1
        for row in self.samples:
            t = row["session_time_s"]
            if not np.isfinite(t) or t < last:
                raise ValueError("Session timestamps must be finite and ordered")
            last = t
            count=len(self.metadata.get('robot_joint_names',range(20)))
            commands=np.asarray(row['robot_target_joints_rad'],float)
            if commands.shape!=(count,) or not np.isfinite(commands).all():
                raise ValueError('Invalid replay robot joint commands')
            poses=list(row['robot_arms'].values()) if 'robot_arms' in row else [row]
            for pose in poses:
                for key,shape in (("robot_target_position_m",(3,)),("robot_target_quaternion_xyzw",(4,))):
                    a=np.asarray(pose[key],float)
                    if a.shape!=shape or not np.isfinite(a).all():
                        raise ValueError(f'Invalid replay field: {key}')
                if abs(np.linalg.norm(pose['robot_target_quaternion_xyzw'])-1)>.01:
                    raise ValueError('Invalid replay quaternion')
        self.index, self.time, self.speed, self.finished = 0,0.,1.,False

    def advance(self,dt):
        self.time += dt*self.speed
        output = None
        while self.index < len(self.samples) and self.samples[self.index]["session_time_s"] <= self.time:
            output = self.samples[self.index]
            self.index += 1
        self.finished = self.index == len(self.samples)
        return output

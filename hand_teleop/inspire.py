"""Read the installed Inspire FTP URDF into MJCF without ROS or asset copies."""
import xml.etree.ElementTree as ET
import numpy as np
from scipy.spatial.transform import Rotation


def numbers(values):
    return ' '.join(map(str, values))


def transform(origin):
    if origin is None:
        return {}
    rotation = Rotation.from_euler('xyz', np.fromstring(origin.get('rpy', '0 0 0'), sep=' '))
    return dict(pos=origin.get('xyz', '0 0 0'), quat=numbers(rotation.as_quat()[[3, 0, 1, 2]]))


def attach_ftp(root, wrist, description_dir, side):
    """Preserve source transforms, masses, full inertias, limits and mimic ratios.

    Six actuated coordinates and six passive coupled hinges form five fingers.
    Only visual meshes are loaded: this prototype does not simulate contacts.
    """
    path = description_dir / 'inspire_hand' / f'FTP_{side}_hand.urdf'
    urdf = ET.parse(path).getroot()
    links = {link.get('name'): link for link in urdf.findall('link')}
    children = {}
    for joint in urdf.findall('joint'):
        children.setdefault(joint.find('parent').get('link'), []).append(joint)
    asset = root.find('asset')
    equality = ET.SubElement(root, 'equality')
    active, mimic, velocities = [], [], {}

    def add(parent, joint):
        name = joint.find('child').get('link')
        link = links[name]
        body = ET.SubElement(parent, 'body', name=name, **transform(joint.find('origin')))
        inertial = link.find('inertial')
        if inertial is not None:
            inertia = inertial.find('inertia')
            matrix = np.array([[float(inertia.get(k)) for k in row]
                               for row in [('ixx','ixy','ixz'), ('ixy','iyy','iyz'), ('ixz','iyz','izz')]])
            origin = inertial.find('origin')
            r = Rotation.from_euler('xyz', np.fromstring(origin.get('rpy','0 0 0'), sep=' ')).as_matrix()
            matrix = r @ matrix @ r.T
            ET.SubElement(body, 'inertial', pos=origin.get('xyz','0 0 0'),
                          mass=inertial.find('mass').get('value'),
                          fullinertia=numbers(matrix[[0,1,2,0,0,1],[0,1,2,1,2,2]]))
        for i, visual in enumerate(link.findall('visual')):
            mesh = visual.find('geometry/mesh')
            mesh_name = f'inspire_{name}_{i}'
            mesh_path = (description_dir / mesh.get('filename')).resolve()
            if not mesh_path.is_file():
                raise FileNotFoundError(mesh_path)
            ET.SubElement(asset, 'mesh', name=mesh_name, file=str(mesh_path), scale=mesh.get('scale','1 1 1'))
            color = visual.find('material/color')
            ET.SubElement(body, 'geom', type='mesh', mesh=mesh_name, group='1',
                          rgba=color.get('rgba') if color is not None else '.85 .85 .85 1',
                          contype='0', conaffinity='0', **transform(visual.find('origin')))
        if joint.get('type') == 'revolute':
            jname = joint.get('name')
            limit = joint.find('limit')
            ET.SubElement(body, 'joint', name=jname, type='hinge', axis=joint.find('axis').get('xyz'),
                          range=f"{limit.get('lower')} {limit.get('upper')}",
                          damping='.05', armature='.0002', actuatorfrcrange=f"-{limit.get('effort')} {limit.get('effort')}")
            velocities[jname] = float(limit.get('velocity'))
            coupling = joint.find('mimic')
            if coupling is None:
                active.append(jname)
            else:
                source = coupling.get('joint')
                multiplier, offset = float(coupling.get('multiplier','1')), float(coupling.get('offset','0'))
                mimic.append((jname, source, multiplier, offset))
                ET.SubElement(equality, 'joint', joint1=jname, joint2=source,
                              polycoef=f'{offset} {multiplier} 0 0 0', solref='.004 1')
        for child in children.get(name, []):
            add(body, child)
        return body

    palm = add(wrist, children[f'{side}_wrist_yaw_link'][0])
    # Canonical tracked hand axes: X little-to-index, Y wrist-to-fingers.
    xsign=1 if side=='left' else -1
    basis=np.array([[xsign,0,0],[0,0,-xsign],[0,1,0]])
    ET.SubElement(palm, 'site', name='controlled_palm', pos='0 0 .105',
                  quat=numbers(Rotation.from_matrix(basis).as_quat()[[3,0,1,2]]),
                  size='.004', rgba='0 .8 .9 1')
    return path, active, mimic, velocities

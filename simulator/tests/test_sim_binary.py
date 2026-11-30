"""Meaningful wrong-architecture/device-vs-simulator/fat-ar regression cases."""
import io
import json
from pathlib import Path
import struct
import sys
import tempfile
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from inspect_sim_binary import inspect,CPU

def obj(cpu,platform):
    command=struct.pack('<6I',0x32,24,platform,0x100000,0x1a0000,0)
    return struct.pack('<IiiIIIII',0xfeedfacf,cpu,0,1,1,len(command),0,0)+command
def ar(body):
    header=b'object.o/       '+b'0           '+b'0     '+b'0     '+b'100644  '+str(len(body)).encode().ljust(10)+b'`\n'
    assert len(header)==60
    return b'!<arch>\n'+header+body+(b'\n' if len(body)%2 else b'')
def fat(first,second):
    a=ar(first);b=ar(second);start=48
    return struct.pack('>II',0xcafebabe,2)+struct.pack('>iiIII',CPU['x86_64'],0,start,len(a),0)+struct.pack('>iiIII',CPU['arm64'],0,start+len(a),len(b),0)+a+b
def mixed_ar(bodies):return b'!<arch>\n'+b''.join(ar(body)[8:] for body in bodies)
class Tests(unittest.TestCase):
    def setUp(self):
        parent=Path(__file__).resolve().parents[1]/'.temporary-tests';parent.mkdir(exist_ok=True)
        self.tmp=tempfile.TemporaryDirectory(dir=parent);self.root=Path(self.tmp.name)
    def tearDown(self):self.tmp.cleanup()
    def file(self,name,body):p=self.root/name;p.write_bytes(body);return p
    def test_fat_archive_selects_actual_arm64_after_x86_members(self):
        p=self.file('fat.a',fat(obj(CPU['x86_64'],7),obj(CPU['arm64'],7)))
        self.assertEqual(inspect(p,'arm64')['actualSimulatorObjects'][0]['cpuType'],CPU['arm64'])
    def test_same_arm64_device_is_rejected(self):
        with self.assertRaises(ValueError):inspect(self.file('device',obj(CPU['arm64'],2)),'arm64')
    def test_missing_required_arch_rejected(self):
        with self.assertRaises(ValueError):inspect(self.file('x86',obj(CPU['x86_64'],7)),'arm64')
    def test_truncated_fat_table_rejected(self):
        with self.assertRaises(ValueError):inspect(self.file('bad',struct.pack('>II',0xcafebabe,2)),'arm64')
    def test_fat_slice_bounds_rejected(self):
        p=self.file('bad-offset',struct.pack('>IIiiIII',0xcafebabe,1,CPU['arm64'],0,500,100,0))
        with self.assertRaises(ValueError):inspect(p,'arm64')
    def test_x86_simulator_can_be_observed_without_arm_assumption(self):
        self.assertTrue(inspect(self.file('x86.a',ar(obj(CPU['x86_64'],7))),'x86_64')['simulatorPlatform7Observed'])
    def test_mixed_plain_ar_skips_foreign_cpu_before_actual_target(self):
        result=inspect(self.file('mixed.a',mixed_ar([obj(CPU['x86_64'],7),obj(CPU['arm64'],7)])),'arm64')
        self.assertEqual(result['foreignCpuObjectsSkipped'],1)
        self.assertEqual(result['actualSimulatorObjects'][0]['cpuType'],CPU['arm64'])
    def test_foreign_only_plain_ar_is_not_target_proof(self):
        with self.assertRaisesRegex(ValueError,'unknown/missing-within-bound'):inspect(self.file('foreign.a',mixed_ar([obj(CPU['x86_64'],7),obj(CPU['x86_64'],2)])),'arm64')
    def test_mixed_plain_ar_matching_cpu_device_still_rejected(self):
        with self.assertRaises(ValueError):inspect(self.file('mixed-device.a',mixed_ar([obj(CPU['x86_64'],7),obj(CPU['arm64'],2)])),'arm64')
if __name__=='__main__':unittest.main(verbosity=2)

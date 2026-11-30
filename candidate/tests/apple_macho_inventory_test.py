"""Small binary-format fixtures, not real Apple SDK slice evidence."""
import argparse
import io
import json
from pathlib import Path
import struct
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from apple_macho_inventory import inspect_binary

def macho(platform,cpu=0x100000c):
    command=struct.pack('<6I',0x32,24,platform,0,0,0)
    return struct.pack('<8I',0xfeedfacf,cpu,0,1,1,len(command),0,0)+command

class BinaryTests(unittest.TestCase):
    def inspect(self,body):return inspect_binary(io.BytesIO(body),len(body))
    def test_arm64_platform_is_read_not_inferred(self):
        self.assertEqual(self.inspect(macho(2))['platforms'],[{'id':2,'name':'ios-device'}])
        self.assertEqual(self.inspect(macho(7))['platforms'],[{'id':7,'name':'ios-simulator'}])
    def test_static_archive_actual_object_load_command(self):
        body=macho(7);header=b'object.o/       '+b'0           '+b'0     '+b'0     '+b'100644  '+str(len(body)).encode().ljust(10)+b'`\n'
        archive=b'!<arch>\n'+header+body
        self.assertEqual(len(header),60);record=self.inspect(archive)
        self.assertEqual(record['kind'],'static-archive');self.assertEqual(record['platforms'][0]['id'],7)
    def test_fat_preserves_platform_of_each_same_arch_slice(self):
        first=macho(2);second=macho(7);offset=8+2*20
        body=struct.pack('>II',0xcafebabe,2)+struct.pack('>5I',0x100000c,0,offset,len(first),0)+struct.pack('>5I',0x100000c,0,offset+len(first),len(second),0)+first+second
        self.assertEqual([p['id'] for p in self.inspect(body)['platforms']],[2,7])
    def test_out_of_range_command_rejected(self):
        body=bytearray(macho(7));struct.pack_into('<I',body,36,4096)
        with self.assertRaises(ValueError):self.inspect(body)
    def test_old_ios_command_does_not_claim_simulator(self):
        command=struct.pack('<4I',0x25,16,0,0);body=struct.pack('<8I',0xfeedfacf,0x100000c,0,1,1,len(command),0,0)+command
        result=self.inspect(body);self.assertEqual(result['platforms'],[]);self.assertEqual(result['legacyIosDeviceVsSimulator'],'UNSPECIFIED')

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--report',type=Path,required=True);args=parser.parse_args()
    result=unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(BinaryTests))
    report={'passed':result.wasSuccessful(),'checks':result.testsRun,'scope':'Synthetic binary-format parsing only, not actual Apple SDK evidence.'};args.report.write_bytes((json.dumps(report,indent=2)+'\n').encode());return 0 if result.wasSuccessful() else 1
if __name__=='__main__':raise SystemExit(main())

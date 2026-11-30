"""Read the selected real Mach-O architecture, including fat static archives.

Only headers/load commands are read from ar members. No lipo-thin copy, engine
execution, symbol dump or interpretation of a plist architecture as proof.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct

CPU={'arm64':0x0100000c,'x86_64':0x01000007}

def read_at(stream,offset,size,bound):
    if offset<0 or size<0 or offset+size>bound:raise ValueError('Binary region exceeds actual file')
    stream.seek(offset);data=stream.read(size)
    if len(data)!=size:raise ValueError('Truncated actual binary')
    return data

def regions(stream,start,size,bound):
    header=read_at(stream,start,min(size,8),bound)
    if len(header)<4:raise ValueError('Truncated binary magic')
    magic=header[:4]
    variants={b'\xca\xfe\xba\xbe':('>',False),b'\xbe\xba\xfe\xca':('<',False),b'\xca\xfe\xba\xbf':('>',True),b'\xbf\xba\xfe\xca':('<',True)}
    if magic not in variants:return [(None,start,size)]
    endian,wide=variants[magic];count=struct.unpack(endian+'I',header[4:8])[0]
    if not 1<=count<=16:raise ValueError('Fat architecture count outside closed bound')
    fmt=endian+('iiQQII' if wide else 'iiIII');step=struct.calcsize(fmt);out=[]
    table=read_at(stream,start+8,count*step,bound)
    for i in range(count):
        cpu,_subtype,offset,length,*_rest=struct.unpack_from(fmt,table,i*step)
        if offset<8+count*step or length<4 or offset+length>size:raise ValueError('Invalid fat slice bounds')
        out.append((cpu,start+offset,length))
    return out

def macho(stream,start,size,bound):
    header=read_at(stream,start,min(32,size),bound)
    magic=header[:4]
    if magic not in [b'\xcf\xfa\xed\xfe',b'\xfe\xed\xfa\xcf']:return None
    endian='<' if magic==b'\xcf\xfa\xed\xfe' else '>'
    if len(header)<32:raise ValueError('Truncated 64-bit Mach-O')
    _magic,cpu,_sub,filetype,count,commands_size,_flags,_reserved=struct.unpack(endian+'IiiIIIII',header)
    if count>4096 or commands_size>1024*1024 or 32+commands_size>size:raise ValueError('Mach-O commands exceed closed bound')
    commands=read_at(stream,start+32,commands_size,bound);offset=0;platforms=[]
    for _ in range(count):
        if offset+8>len(commands):raise ValueError('Truncated load-command header')
        command,length=struct.unpack_from(endian+'II',commands,offset)
        if length<8 or offset+length>len(commands):raise ValueError('Invalid load-command bounds')
        if command==0x32:
            if length<24:raise ValueError('Truncated LC_BUILD_VERSION')
            platform,minos,sdk,_tools=struct.unpack_from(endian+'IIII',commands,offset+8)
            platforms.append({'platform':platform,'minimumOS':minos,'sdk':sdk})
        offset+=length
    return {'cpuType':cpu,'fileType':filetype,'buildVersions':platforms}

def inspect(path,arch):
    path=Path(path);bound=path.stat().st_size;cpu=CPU[arch];found=[];scanned=0;foreign=0
    with path.open('rb') as stream:
        matches=[]
        for declared,start,size in regions(stream,0,bound,bound):
            if declared is None or declared==cpu:matches.append((start,size))
        if len(matches)!=1:raise ValueError('Required actual architecture is absent or ambiguous')
        start,size=matches[0]
        if read_at(stream,start,min(size,8),bound)==b'!<arch>\n':
            offset=start+8;end=start+size
            while offset+60<=end and scanned<256 and len(found)<8:
                header=read_at(stream,offset,60,bound)
                if header[58:60]!=b'`\n':raise ValueError('Invalid actual ar header')
                name=header[:16].decode('ascii').strip();length=int(header[48:58].decode('ascii').strip());payload=offset+60
                if payload+length>end:raise ValueError('Actual ar member exceeds selected slice')
                name_bytes=int(name[3:]) if name.startswith('#1/') else 0
                if name_bytes>length or name_bytes>4096:raise ValueError('Invalid BSD archive member name')
                record=macho(stream,payload+name_bytes,length-name_bytes,bound)
                if record is not None:
                    if record['cpuType']==cpu:found.append(record)
                    else:foreign+=1
                scanned+=1;offset=payload+length+(length%2)
        else:
            record=macho(stream,start,size,bound)
            if record is not None:found.append(record)
    if not found:raise ValueError('No matching target object found within bounded scan; architecture proof is unknown/missing-within-bound')
    if any(r['cpuType']!=cpu or not r['buildVersions'] or any(v['platform']!=7 for v in r['buildVersions']) for r in found):
        raise ValueError('Actual selected architecture is not proven iOS Simulator platform7')
    with path.open('rb') as stream:sha=hashlib.file_digest(stream,'sha256').hexdigest()
    return {'path':str(path),'bytes':bound,'sha256':sha,'selectedArchitecture':arch,'actualSimulatorObjects':found,'archiveMembersScanned':scanned,'foreignCpuObjectsSkipped':foreign,'maximumMatchingTargetObjects':8,'maximumArMemberHeaders':256,'simulatorPlatform7Observed':True}

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--binary',type=Path,required=True);parser.add_argument('--arch',choices=CPU,required=True);parser.add_argument('--report',type=Path,required=True);a=parser.parse_args()
    result=inspect(a.binary,a.arch);a.report.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'arch':a.arch,'objects':len(result['actualSimulatorObjects']),'platform7':True}))
if __name__=='__main__':main()

"""Read Mach-O platform load commands without loading/executing a binary."""
import struct

PLATFORMS={1:'macos',2:'ios-device',3:'tvos-device',4:'watchos-device',5:'bridgeos',6:'maccatalyst',7:'ios-simulator',8:'tvos-simulator',9:'watchos-simulator',10:'driverkit',11:'visionos-device',12:'visionos-simulator'}
THIN={b'\xce\xfa\xed\xfe':('<',28),b'\xcf\xfa\xed\xfe':('<',32),b'\xfe\xed\xfa\xce':('>',28),b'\xfe\xed\xfa\xcf':('>',32)}
FAT={b'\xca\xfe\xba\xbe':('>',False),b'\xbe\xba\xfe\xca':('<',False),b'\xca\xfe\xba\xbf':('>',True),b'\xbf\xba\xfe\xca':('<',True)}

def inspect_binary(stream,size,base=0,depth=0):
    if depth>3 or size<4:return {'kind':'not-macho','platforms':[]}
    stream.seek(base);magic=stream.read(4)
    if magic in THIN:
        endian,header_size=THIN[magic];stream.seek(base);header=stream.read(header_size)
        if len(header)!=header_size:return {'kind':'truncated','platforms':[]}
        cpu,subtype,_,count,commands_size=struct.unpack_from(endian+'5I',header,4)
        if count>65536 or commands_size>1024*1024 or header_size+commands_size>size:raise ValueError('Invalid Mach-O load-command bound')
        commands=stream.read(commands_size);offset=0;platforms=[];legacy=[]
        for _ in range(count):
            if offset+8>len(commands):raise ValueError('Truncated Mach-O load command')
            command,length=struct.unpack_from(endian+'II',commands,offset)
            if length<8 or offset+length>len(commands):raise ValueError('Invalid Mach-O load command size')
            if command==0x32:
                if length<24:raise ValueError('Truncated LC_BUILD_VERSION')
                value=struct.unpack_from(endian+'I',commands,offset+8)[0];platforms.append({'id':value,'name':PLATFORMS.get(value,'unknown')})
            elif command in (0x24,0x25,0x2f,0x30):legacy.append(hex(command))
            offset+=length
        return {'kind':'macho','cpuType':cpu,'cpuSubtype':subtype,'platforms':platforms,'legacyMinimumCommands':legacy,'legacyIosDeviceVsSimulator':'UNSPECIFIED' if '0x25' in legacy else None}
    if magic in FAT:
        endian,is64=FAT[magic];count=struct.unpack(endian+'I',stream.read(4))[0]
        if count>32:raise ValueError('Unexpected fat Mach-O slice count')
        shape=endian+('IIQQII' if is64 else 'IIIII');length=struct.calcsize(shape);table=stream.read(count*length);slices=[]
        for index in range(count):
            fields=struct.unpack_from(shape,table,index*length);offset,member_size=fields[2:4]
            if offset<8+count*length or offset+member_size>size:raise ValueError('Fat slice is outside its container')
            slices.append((offset,member_size,fields[0]))
        records=[]
        for offset,member_size,cpu in sorted(slices):records.append({'cpuType':cpu,'payload':inspect_binary(stream,member_size,base+offset,depth+1)})
        return {'kind':'fat','slices':records,'platforms':[p for row in records for p in row['payload']['platforms']]}
    stream.seek(base)
    if stream.read(8)==b'!<arch>\n':
        position=8;objects=[]
        while position+60<=size and len(objects)<8:
            stream.seek(base+position);header=stream.read(60)
            if header[58:]!=b'`\n':raise ValueError('Invalid static archive header')
            member_size=int(header[48:58].decode('ascii').strip());name=header[:16].decode('ascii','replace').strip();offset=position+60
            if member_size<0 or offset+member_size>size:raise ValueError('Static archive member is outside its container')
            payload_size=member_size
            if name.startswith('#1/'):
                name_size=int(name[3:]);stream.seek(base+offset);name=stream.read(name_size).decode('utf-8','replace').rstrip('\0');offset+=name_size;payload_size-=name_size
            if payload_size>=4 and not name.startswith(('/', '__.SYMDEF')):
                payload=inspect_binary(stream,payload_size,base+offset,depth+1)
                if payload['kind'] in ('macho','fat'):objects.append({'name':name[:256],'payload':payload})
            position+=60+member_size+(member_size%2)
        return {'kind':'static-archive','sampledObjects':objects,'objectSampleLimit':8,'allMembersInspected':position+60>size,'platforms':[p for row in objects for p in row['payload']['platforms']]}
    return {'kind':'not-macho','platforms':[]}

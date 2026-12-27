import struct, math, sys, os

CRC_TABLE = [0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401,
             0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400]


def crc16(data, crc=0):
    for b in data:
        tmp = CRC_TABLE[crc & 0xF]
        crc = (crc >> 4) & 0x0FFF
        crc = crc ^ tmp ^ CRC_TABLE[b & 0xF]
        tmp = CRC_TABLE[crc & 0xF]
        crc = (crc >> 4) & 0x0FFF
        crc = crc ^ tmp ^ CRC_TABLE[(b >> 4) & 0xF]
    return crc


ENUM, SINT8, UINT8, SINT16, UINT16, SINT32, UINT32, STRING, UINT32Z, BYTE = 0x00, 0x01, 0x02, 0x83, 0x84, 0x85, 0x86, 0x07, 0x8C, 0x0D
FMT = {ENUM: 'B', SINT8: 'b', UINT8: 'B', SINT16: 'h', UINT16: 'H', SINT32: 'i', UINT32: 'I', UINT32Z: 'I'}


def definition(local, glob, fields, dev=None):
    h = 0x40 | local | (0x20 if dev else 0)
    out = bytes([h, 0, 0]) + struct.pack('<HB', glob, len(fields))
    for (n, sz, bt) in fields:
        out += bytes([n, sz, bt])
    if dev:
        out += bytes([len(dev)])
        for (n, sz, idx) in dev:
            out += bytes([n, sz, idx])
    return out


def data(local, fields, values):
    out = bytes([local])
    for (n, sz, bt), v in zip(fields, values):
        if bt == STRING:
            b = v.encode() + b'\0'
            out += b.ljust(sz, b'\0')
        elif bt == BYTE:
            out += bytes(v).ljust(sz, b'\xff')
        else:
            out += struct.pack('<' + FMT[bt], v)
    return out


def wrap(body, bad_crc=False):
    hdr = struct.pack('<BBHI4s', 14, 0x20, 2133, len(body), b'.FIT')
    hdr += struct.pack('<H', crc16(hdr))
    crc = crc16(body, crc16(hdr))
    if bad_crc:
        crc ^= 0xFFFF
    return hdr + body + struct.pack('<H', crc)


T0 = 1_100_000_000  # FIT epoch seconds (~2024)


def activity(n_records, with_power=True):
    body = b''
    fid = [(0, 1, ENUM), (1, 2, UINT16), (2, 2, UINT16), (3, 4, UINT32Z), (4, 4, UINT32)]
    body += definition(0, 0, fid) + data(0, fid, [4, 1, 3121, 12345, T0])
    ev = [(253, 4, UINT32), (0, 1, ENUM), (1, 1, ENUM)]
    body += definition(1, 21, ev) + data(1, ev, [T0, 0, 0])
    rec = [(253, 4, UINT32), (0, 4, SINT32), (1, 4, SINT32), (5, 4, UINT32), (73, 4, UINT32), (78, 4, UINT32),
           (3, 1, UINT8), (4, 1, UINT8), (7, 2, UINT16), (13, 1, SINT8)]
    body += definition(2, 20, rec)
    dist = 0.0
    for i in range(n_records):
        sp = 8 + 2 * math.sin(i / 300)
        dist += sp
        lat = int((40.0 + 0.01 * math.sin(i / 5000)) * (2 ** 31) / 180)
        lon = int((-105.0 + i * 1e-6) * (2 ** 31) / 180)
        alt = int((1600 + 50 * math.sin(i / 2000) + 500) * 5)
        body += data(2, rec, [T0 + i, lat, lon, int(dist * 100), int(sp * 1000), alt,
                              140 + int(20 * math.sin(i / 700)), 85 + int(5 * math.sin(i / 50)),
                              (200 + int(80 * math.sin(i / 90))) if with_power else 0xFFFF, 22])
    lap = [(253, 4, UINT32), (2, 4, UINT32), (7, 4, UINT32), (8, 4, UINT32), (9, 4, UINT32)]
    body += definition(3, 19, lap) + data(3, lap, [T0 + n_records, T0, n_records * 1000, n_records * 1000, int(dist * 100)])
    ses = [(253, 4, UINT32), (2, 4, UINT32), (7, 4, UINT32), (8, 4, UINT32), (9, 4, UINT32), (5, 1, ENUM), (6, 1, ENUM)]
    body += definition(4, 18, ses) + data(4, ses, [T0 + n_records, T0, n_records * 1000, n_records * 1000, int(dist * 100), 2, 0])
    act = [(253, 4, UINT32), (0, 4, UINT32), (1, 2, UINT16), (2, 1, ENUM), (3, 1, ENUM), (4, 1, ENUM)]
    body += definition(5, 34, act) + data(5, act, [T0 + n_records, n_records * 1000, 1, 0, 26, 1])
    return body


def compressed():
    body = b''
    fid = [(0, 1, ENUM), (1, 2, UINT16), (2, 2, UINT16), (4, 4, UINT32)]
    body += definition(0, 0, fid) + data(0, fid, [4, 1, 3121, T0])
    full = [(253, 4, UINT32), (3, 1, UINT8)]
    body += definition(1, 20, full) + data(1, full, [T0, 100])
    small = [(3, 1, UINT8)]
    body += definition(2, 20, small)
    for i in range(1, 11):
        hdr = 0x80 | (2 << 5) | (i & 0x1F)
        body += bytes([hdr, 100 + i])
    return body


def devfields():
    body = b''
    fid = [(0, 1, ENUM), (1, 2, UINT16), (2, 2, UINT16), (4, 4, UINT32)]
    body += definition(0, 0, fid) + data(0, fid, [4, 1, 3121, T0])
    ddi = [(3, 1, UINT8), (1, 16, BYTE)]
    body += definition(1, 207, ddi) + data(1, ddi, [0, list(range(1, 17))])
    fd = [(0, 1, UINT8), (1, 1, UINT8), (2, 1, UINT8), (3, 16, STRING), (8, 8, STRING), (14, 2, UINT16)]
    body += definition(2, 206, fd) + data(2, fd, [0, 0, 0x84, 'Core Temp', 'C', 20])
    body += data(2, fd, [0, 1, 0x02, 'Stryd Mode', '', 20]) if False else b''
    rec = [(253, 4, UINT32), (3, 1, UINT8)]
    dv = [(0, 2, 0)]
    body += definition(3, 20, rec, dv)
    for i in range(10):
        body += bytes([3]) + struct.pack('<IB', T0 + i, 120 + i) + struct.pack('<H', 3700 + i)
    return body


out = sys.argv[1]
os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'synth_6500.fit'), 'wb').write(wrap(activity(6500)))
open(os.path.join(out, 'synth_10h.fit'), 'wb').write(wrap(activity(36000)))
open(os.path.join(out, 'synth_24h.fit'), 'wb').write(wrap(activity(86400)))
open(os.path.join(out, 'synth_compressed.fit'), 'wb').write(wrap(compressed()))
open(os.path.join(out, 'synth_dev.fit'), 'wb').write(wrap(devfields()))
open(os.path.join(out, 'synth_badcrc.fit'), 'wb').write(wrap(activity(6500), bad_crc=True))
full = wrap(activity(6500))
open(os.path.join(out, 'synth_truncated.fit'), 'wb').write(full[:int(len(full) * 0.6)])
for f in sorted(os.listdir(out)):
    print(f, os.path.getsize(os.path.join(out, f)))

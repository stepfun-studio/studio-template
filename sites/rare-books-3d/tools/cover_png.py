"""8-bit RGB/RGBA cover encoder and strict structural validator (stdlib only).

Generate from tightly packed, row-major RGB/RGBA bytes, not filtered PNG rows:
  python3 tools/cover_png.py --pixels /tmp/frame.rgb --channels 3
Validate the checked-in cover without modifying it:
  python3 tools/cover_png.py --check
Paths are relative to this template, regardless of the current directory.
"""
import argparse
from pathlib import Path
import struct
import zlib

SIGNATURE = b"\x89PNG\r\n\x1a\n"
COLOR_TYPES = {3: 2, 4: 6}
COVER = Path(__file__).resolve().parents[1] / "preview" / "cover.png"
WIDTH, HEIGHT = 1200, 600


def chunk(kind, payload):
    return (struct.pack(">I", len(payload)) + kind + payload
            + struct.pack(">I", zlib.crc32(kind + payload)))


def encode_png(pixels, width, height, channels):
    """One channel count drives both the IHDR color type and scanline stride."""
    if channels not in COLOR_TYPES:
        raise ValueError("channels must be 3 (RGB) or 4 (RGBA)")
    if not (0 < width <= 0x7fffffff and 0 < height <= 0x7fffffff):
        raise ValueError("dimensions must be positive PNG dimensions")
    stride = width * channels
    if len(pixels) != stride * height:
        raise ValueError(f"pixel length {len(pixels)} != {stride * height}")
    rows = b"".join(b"\0" + pixels[y * stride:(y + 1) * stride]
                    for y in range(height))
    header = struct.pack(">IIBBBBB", width, height, 8,
                         COLOR_TYPES[channels], 0, 0, 0)
    result = (SIGNATURE + chunk(b"IHDR", header)
              + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))
    validate_png(result, (width, height))
    return result


def validate_png(data, expected_size=None):
    """Validate CRCs, chunk bounds/order, zlib completion and exact row lengths.

    Deliberately restricted to the encoder's 8-bit non-interlaced RGB/RGBA PNGs.
    This is not a replacement for a real image decoder or browser verification.
    """
    if data[:8] != SIGNATURE:
        raise ValueError("invalid PNG signature")
    pos, kinds, idat = 8, [], []
    header = None
    ended_idat = False
    while pos < len(data):
        if pos + 12 > len(data):
            raise ValueError("truncated chunk")
        length = struct.unpack_from(">I", data, pos)[0]
        end = pos + 12 + length
        if end > len(data):
            raise ValueError("chunk exceeds file length")
        kind, payload = data[pos + 4:pos + 8], data[pos + 8:end - 4]
        crc = struct.unpack_from(">I", data, end - 4)[0]
        if crc != zlib.crc32(kind + payload):
            raise ValueError(f"{kind!r} CRC mismatch")
        if not kinds and kind != b"IHDR":
            raise ValueError("IHDR must be first")
        if kind == b"IHDR":
            if kinds or length != 13:
                raise ValueError("invalid or duplicate IHDR")
            header = struct.unpack(">IIBBBBB", payload)
        elif kind == b"IDAT":
            if ended_idat:
                raise ValueError("non-consecutive IDAT")
            idat.append(payload)
        elif kind == b"IEND":
            if length or not idat or end != len(data):
                raise ValueError("invalid IEND or trailing data")
        else:
            raise ValueError(f"unsupported chunk {kind!r}")
        if idat and kind != b"IDAT":
            ended_idat = True
        kinds.append(kind)
        pos = end
    if not kinds or kinds[-1] != b"IEND":
        raise ValueError("missing IEND")
    width, height, depth, color_type, compression, filtering, interlace = header
    if (not width or not height or depth != 8 or color_type not in (2, 6)
            or compression or filtering or interlace):
        raise ValueError("expected 8-bit non-interlaced RGB/RGBA")
    if expected_size and (width, height) != expected_size:
        raise ValueError(f"unexpected dimensions {(width, height)}")
    channels = 3 if color_type == 2 else 4
    stride = 1 + width * channels
    expected = height * stride
    inflater = zlib.decompressobj()
    rows = inflater.decompress(b"".join(idat), expected + 1)
    if (len(rows) != expected or not inflater.eof
            or inflater.unused_data or inflater.unconsumed_tail):
        raise ValueError(f"invalid pixel stream: {len(rows)} bytes, expected {expected}")
    if any(rows[y * stride] > 4 for y in range(height)):
        raise ValueError("invalid PNG row filter")
    return {"width": width, "height": height, "channels": channels,
            "color_type": color_type, "inflated_bytes": len(rows),
            "chunks": [kind.decode("ascii") for kind in kinds]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--pixels", type=Path, help="tightly packed RGB/RGBA input")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--channels", type=int, choices=(3, 4), default=3)
    args = parser.parse_args()
    if args.check:
        print(validate_png(COVER.read_bytes(), (WIDTH, HEIGHT)))
    else:
        # Encode and validate completely before touching the destination.
        encoded = encode_png(args.pixels.read_bytes(), WIDTH, HEIGHT, args.channels)
        COVER.write_bytes(encoded)
        print(validate_png(encoded, (WIDTH, HEIGHT)))


if __name__ == "__main__":
    main()

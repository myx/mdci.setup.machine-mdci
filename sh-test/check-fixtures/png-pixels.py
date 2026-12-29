"""png-pixels.py <file.png> [<x> <y>]... -- prints <width>x<height> of the header, then each asked pixel as rrggbbaa. Takes the 8-bit RGB or RGBA files that a browser writes."""
import struct
import sys
import zlib

fileBytes = open(sys.argv[1], "rb").read()
if fileBytes[:8] != b"\x89PNG\r\n\x1a\n":
    sys.exit("no PNG file: " + sys.argv[1])
imageWidth, imageHeight, bitDepth, colourType = struct.unpack(">IIBB", fileBytes[16:26])
foundWords = ["%dx%d" % (imageWidth, imageHeight)]
if sys.argv[2:]:
    if bitDepth != 8 or colourType not in (2, 6):
        sys.exit("depth %d, colour type %d is not read" % (bitDepth, colourType))
    pixelSize = 4 if colourType == 6 else 3
    chunkStart, packedData = 8, b""
    while chunkStart < len(fileBytes):
        chunkLength = struct.unpack(">I", fileBytes[chunkStart : chunkStart + 4])[0]
        if fileBytes[chunkStart + 4 : chunkStart + 8] == b"IDAT":
            packedData += fileBytes[chunkStart + 8 : chunkStart + 8 + chunkLength]
        chunkStart += chunkLength + 12
    plainData = zlib.decompress(packedData)
    rowSize = imageWidth * pixelSize
    pixelRows, lastRow = [], bytearray(rowSize)
    for rowStart in range(0, imageHeight * (rowSize + 1), rowSize + 1):
        filterType, pixelRow = plainData[rowStart], bytearray(plainData[rowStart + 1 : rowStart + 1 + rowSize])
        for byteAt in range(rowSize):
            leftByte = pixelRow[byteAt - pixelSize] if byteAt >= pixelSize else 0
            upByte, cornerByte = lastRow[byteAt], lastRow[byteAt - pixelSize] if byteAt >= pixelSize else 0
            nearByte = leftByte + upByte - cornerByte
            paethByte = min((leftByte, upByte, cornerByte), key=lambda oneByte: abs(nearByte - oneByte))
            pixelRow[byteAt] = (pixelRow[byteAt] + (0, leftByte, upByte, (leftByte + upByte) // 2, paethByte)[filterType]) & 255
        pixelRows.append(pixelRow)
        lastRow = pixelRow
    for askedX, askedY in zip(sys.argv[2::2], sys.argv[3::2]):
        foundWords.append((bytes(pixelRows[int(askedY)][int(askedX) * pixelSize : (int(askedX) + 1) * pixelSize]) + b"\xff")[:4].hex())
print(" ".join(foundWords))

import AppKit
import Compression
import ImageIO
import zlib

private let invalid = CocoaError(.fileReadCorruptFile)

private extension Data {
    func number<T: FixedWidthInteger>(_ offset: Int, _ type: T.Type) throws -> Int {
        guard offset >= 0, offset + MemoryLayout<T>.size <= count else { throw invalid }
        return withUnsafeBytes { Int(T(littleEndian: $0.loadUnaligned(fromByteOffset: offset, as: type))) }
    }

    func short(_ offset: Int) throws -> Int { try number(offset, UInt16.self) }
    func long(_ offset: Int) throws -> Int { try number(offset, UInt32.self) }
}

private func extractPreview(_ archive: Data) throws -> Data {
    guard archive.count >= 22, archive.count <= 520 << 20 else { throw invalid }
    let start = archive.count - 22
    let end = try stride(from: start, through: max(0, start - 65535), by: -1).first {
        try archive.long($0) == 0x06054b50 && archive.short($0 + 20) == start - $0
    }
    guard let end, try archive.short(end + 10) <= 4096 else { throw invalid }
    var index = try archive.long(end + 16)
    let name = Data("preview.png".utf8)
    for _ in 0..<(try archive.short(end + 10)) {
        guard try archive.long(index) == 0x02014b50 else { throw invalid }
        let length = try archive.short(index + 28)
        let next = try index + 46 + length + archive.short(index + 30) + archive.short(index + 32)
        guard next <= end else { throw invalid }
        if length == name.count && archive[index + 46 ..< index + 46 + length] == name {
            let method = try archive.short(index + 10)
            let compressed = try archive.long(index + 20)
            let size = try archive.long(index + 24)
            let local = try archive.long(index + 42)
            let dataStart = try local + 30 + archive.short(local + 26) + archive.short(local + 28)
            guard size >= 45, size <= 8 << 20, compressed > 0, compressed <= 9 << 20,
                  dataStart + compressed <= end, try archive.long(local) == 0x04034b50,
                  try archive.short(local + 26) == length,
                  archive[local + 30 ..< local + 30 + length] == name else { throw invalid }
            let stored = archive.subdata(in: dataStart ..< dataStart + compressed)
            var png: Data
            if method == 0 && size == compressed {
                png = stored
            } else if method == 8 {
                png = Data(count: size + 1)
                let written = png.withUnsafeMutableBytes { output in
                    stored.withUnsafeBytes { input in
                        compression_decode_buffer(output.bindMemory(to: UInt8.self).baseAddress!, size + 1,
                                                  input.bindMemory(to: UInt8.self).baseAddress!, compressed,
                                                  nil, COMPRESSION_ZLIB)
                    }
                }
                guard written == size else { throw invalid }
                png.count = size
            } else { throw invalid }
            let checksum = png.withUnsafeBytes { crc32(0, $0.bindMemory(to: UInt8.self).baseAddress, UInt32(size)) }
            guard try archive.long(index + 16) == checksum else { throw invalid }
            return png
        }
        index = next
    }
    throw invalid
}

func designPreview(_ url: URL) throws -> NSImage {
    let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize
    guard let size, size <= 520 << 20 else { throw invalid }
    let png = try extractPreview(Data(contentsOf: url, options: .alwaysMapped))
    guard png.starts(with: [137, 80, 78, 71, 13, 10, 26, 10]),
          let source = CGImageSourceCreateWithData(png as CFData, nil),
          let metadata = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
          let width = metadata[kCGImagePropertyPixelWidth] as? Int,
          let height = metadata[kCGImagePropertyPixelHeight] as? Int,
          width > 0, height > 0, width <= 16777216 / height,
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else { throw invalid }
    return NSImage(cgImage: image, size: NSSize(width: width, height: height))
}

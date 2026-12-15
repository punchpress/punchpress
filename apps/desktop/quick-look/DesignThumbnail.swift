import QuickLookThumbnailing
import AppKit

@objc(DesignThumbnail)
final class DesignThumbnail: QLThumbnailProvider {
    override func provideThumbnail(for request: QLFileThumbnailRequest,
                                   _ handler: @escaping (QLThumbnailReply?, Error?) -> Void) {
        do {
            let image = try designPreview(request.fileURL)
            let scale = min(request.maximumSize.width / image.size.width, request.maximumSize.height / image.size.height)
            let size = CGSize(width: image.size.width * scale, height: image.size.height * scale)
            handler(QLThumbnailReply(contextSize: size, currentContextDrawing: {
                image.draw(in: NSRect(origin: .zero, size: size))
                return true
            }), nil)
        } catch { handler(nil, error) }
    }
}

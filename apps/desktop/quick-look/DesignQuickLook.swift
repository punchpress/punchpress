import AppKit
import QuickLookUI

@objc(DesignQuickLook)
final class DesignQuickLook: NSViewController, QLPreviewingController {
    override func loadView() {
        let image = NSImageView()
        image.imageScaling = .scaleProportionallyUpOrDown
        view = image
    }

    func preparePreviewOfFile(at url: URL, completionHandler handler: @escaping (Error?) -> Void) {
        do {
            let image = try designPreview(url)
            preferredContentSize = image.size
            (view as? NSImageView)?.image = image
            handler(nil)
        } catch { handler(error) }
    }
}

import ARKit
import AVFoundation
import Capacitor
import CoreVideo
import UIKit
import WebKit
import simd

/// A single local camera session behind the transparent game view. Only
/// orientation, local translations, light and a horizontal hit are sampled.
/// No captured image, world map or location is passed to another device.
@objc(ArenaTracking)
public final class ArenaTracking: CAPPlugin, CAPBridgedPlugin, ARSCNViewDelegate {
    public let identifier = "ArenaTracking"
    public let jsName = "ArenaTracking"
    public let pluginMethods: [CAPPluginMethod] = [
        "availability", "start", "stop", "setZoom", "setMark"
    ].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private var camera: ARSCNView?
    private weak var web: WKWebView?
    private var wasOpaque = true
    private var previousBackground: UIColor?
    private var previousScroll: UIColor?
    private var previousPage: UIColor?
    private var link: CADisplayLink?
    private var background: NSObjectProtocol?
    private var lastTime: TimeInterval = 0
    private var lastDepth: TimeInterval = 0
    private var first: ARAnchor?
    private var second: ARAnchor?

    @objc public func availability(_ call: CAPPluginCall) {
        call.resolve(["supported": ARWorldTrackingConfiguration.isSupported])
    }

    @objc public func start(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self, self.camera == nil, ARWorldTrackingConfiguration.isSupported,
                  AVCaptureDevice.authorizationStatus(for: .video) == .authorized,
                  let web = self.bridge?.webView, let parent = web.superview,
                  web.window?.windowScene?.activationState == .foregroundActive else {
                call.reject("Foreground camera access and world tracking are required.")
                return
            }
            let view = ARSCNView(frame: web.frame)
            view.delegate = self
            view.automaticallyUpdatesLighting = false
            view.antialiasingMode = .none
            view.isUserInteractionEnabled = false
            view.preferredFramesPerSecond = 60
            view.translatesAutoresizingMaskIntoConstraints = false
            parent.insertSubview(view, belowSubview: web)
            NSLayoutConstraint.activate([
                view.leadingAnchor.constraint(equalTo: web.leadingAnchor),
                view.topAnchor.constraint(equalTo: web.topAnchor),
                view.trailingAnchor.constraint(equalTo: web.trailingAnchor),
                view.bottomAnchor.constraint(equalTo: web.bottomAnchor)
            ])
            self.camera = view
            self.web = web
            self.previousScroll = web.scrollView.backgroundColor
            self.previousPage = web.underPageBackgroundColor
            self.previousBackground = web.backgroundColor
            self.wasOpaque = web.isOpaque
            web.isOpaque = false
            web.backgroundColor = .clear
            web.underPageBackgroundColor = .clear
            web.scrollView.backgroundColor = .clear
            let config = ARWorldTrackingConfiguration()
            config.worldAlignment = .gravity
            config.planeDetection = [.horizontal]
            config.isLightEstimationEnabled = true
            config.isAutoFocusEnabled = true
            if call.getBool("depth", true), ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) {
                config.frameSemantics.insert(.sceneDepth)
            }
            view.session.run(config, options: [.resetTracking, .removeExistingAnchors])
            self.background = NotificationCenter.default.addObserver(
                forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main
            ) { [weak self] _ in self?.interrupted() }
            let clock = CADisplayLink(target: self, selector: #selector(self.frame))
            clock.preferredFramesPerSecond = 60
            clock.add(to: .main, forMode: .common)
            self.link = clock
            call.resolve()
        }
    }

    @objc public func setMark(_ call: CAPPluginCall) {
        let index = call.getInt("index", -1)
        let x = call.getFloat("x", 0), y = call.getFloat("y", 0), z = call.getFloat("z", 0)
        DispatchQueue.main.async { [weak self] in
            guard let self, let session = self.camera?.session, (0...2).contains(index),
                  x.isFinite, y.isFinite, z.isFinite else {
                call.reject("A live horizontal plane is required.")
                return
            }
            if index < 2, let old = self.first {
                session.remove(anchor: old)
                self.first = nil
            }
            if let old = self.second {
                session.remove(anchor: old)
                self.second = nil
            }
            if index > 0 {
                var pose = matrix_identity_float4x4
                pose.columns.3 = SIMD4<Float>(x, y, -z, 1)
                let anchor = ARAnchor(name: index == 1 ? "A" : "B", transform: pose)
                if index == 1 { self.first = anchor } else { self.second = anchor }
                session.add(anchor: anchor)
            }
            call.resolve()
        }
    }

    @objc public func setZoom(_ call: CAPPluginCall) {
        let zoom = CGFloat(min(5, max(1, call.getDouble("zoom", 1))))
        DispatchQueue.main.async { [weak self] in
            self?.camera?.transform = CGAffineTransform(scaleX: zoom, y: zoom)
            call.resolve()
        }
    }

    @objc public func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.closeCamera()
            call.resolve()
        }
    }

    private func closeCamera() {
        if let background { NotificationCenter.default.removeObserver(background) }
        background = nil
        link?.invalidate()
        link = nil
        camera?.delegate = nil
        camera?.session.pause()
        camera?.removeFromSuperview()
        camera = nil
        web?.isOpaque = wasOpaque
        web?.backgroundColor = previousBackground
        web?.underPageBackgroundColor = previousPage
        web?.scrollView.backgroundColor = previousScroll
        web = nil
        first = nil
        second = nil
        lastTime = 0
        lastDepth = 0
    }

    private func interrupted() {
        guard camera != nil else { return }
        closeCamera()
        notifyListeners("arenaPose", data: ["error": true])
    }

    public func sessionWasInterrupted(_ session: ARSession) {
        DispatchQueue.main.async { [weak self] in
            if self?.camera?.session === session { self?.interrupted() }
        }
    }

    public func session(_ session: ARSession, didFailWithError error: Error) {
        sessionWasInterrupted(session)
    }

    private func position(_ matrix: simd_float4x4) -> [String: Any] {
        let t = matrix.columns.3
        return ["x": t.x, "y": t.y, "z": -t.z]
    }

    // Sample only the native scene-depth plane. Screen-space cell centres
    // are transformed back into the sensor crop for either landscape side.
    // The image remains locked only while we read the 24 x 14 samples.
    private func clearance(_ frame: ARFrame, _ orientation: UIInterfaceOrientation,
                           _ size: CGSize) -> [Int]? {
        guard frame.timestamp - lastDepth >= 0.09, let depth = frame.sceneDepth else { return nil }
        lastDepth = frame.timestamp
        let map = depth.depthMap
        guard CVPixelBufferGetPixelFormatType(map) == kCVPixelFormatType_DepthFloat32,
              CVPixelBufferLockBaseAddress(map, .readOnly) == kCVReturnSuccess else { return nil }
        defer { CVPixelBufferUnlockBaseAddress(map, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(map) else { return nil }
        let width = CVPixelBufferGetWidth(map), height = CVPixelBufferGetHeight(map)
        let stride = CVPixelBufferGetBytesPerRow(map)
        let confidence = depth.confidenceMap
        var indices: UnsafeMutableRawPointer?
        var indexStride = 0
        if let confidence {
            guard CVPixelBufferGetWidth(confidence) == width,
                  CVPixelBufferGetHeight(confidence) == height,
                  CVPixelBufferLockBaseAddress(confidence, .readOnly) == kCVReturnSuccess else { return nil }
            indices = CVPixelBufferGetBaseAddress(confidence)
            indexStride = CVPixelBufferGetBytesPerRow(confidence)
        }
        defer {
            if let confidence { CVPixelBufferUnlockBaseAddress(confidence, .readOnly) }
        }
        let transform = frame.displayTransform(for: orientation, viewportSize: size).inverted()
        var grid = [Int](repeating: 0, count: 24 * 14)
        for i in grid.indices {
            let location = CGPoint(x: (CGFloat(i % 24) + 0.5) / 24,
                                   y: (CGFloat(i / 24) + 0.5) / 14).applying(transform)
            guard location.x >= 0, location.y >= 0, location.x < 1, location.y < 1 else { continue }
            let x = Int(location.x * CGFloat(width)), y = Int(location.y * CGFloat(height))
            if let indices, indices.load(fromByteOffset: y * indexStride + x, as: UInt8.self) == 0 {
                continue
            }
            let z = base.load(fromByteOffset: y * stride + x * MemoryLayout<Float>.stride, as: Float.self)
            if z >= 0.15 && z <= 12.5 { grid[i] = Int((z * 20).rounded()) }
        }
        return grid
    }

    @objc private func frame() {
        guard let view = camera, let frame = view.session.currentFrame, frame.timestamp > lastTime,
              let orientation = view.window?.windowScene?.interfaceOrientation,
              view.bounds.width > 0, view.bounds.height > 0 else { return }
        lastTime = frame.timestamp
        guard case .normal = frame.camera.trackingState else {
            notifyListeners("arenaPose", data: ["tracking": false])
            return
        }
        let size = view.bounds.size
        let pose = frame.camera.viewMatrix(for: orientation).inverse
        let lens = frame.camera.projectionMatrix(for: orientation, viewportSize: size, zNear: 0.05, zFar: 50)
        var data = position(pose)
        data["tracking"] = true
        data["yaw"] = atan2(-pose.columns.2.x, pose.columns.2.z)
        data["pitch"] = asin(min(1, max(-1, -pose.columns.2.y)))
        data["roll"] = atan2(pose.columns.0.y, pose.columns.1.y)
        data["fov"] = 2 * atan(1 / lens.columns.1.y) * 180 / Float.pi
        for (key, pin) in [("a", first), ("b", second)] {
            guard let pin else { continue }
            guard let anchor = frame.anchors.first(where: { $0.identifier == pin.identifier }) else {
                notifyListeners("arenaPose", data: ["tracking": false])
                return
            }
            data[key] = position(anchor.transform)
        }
        let centre = CGPoint(x: size.width / 2, y: size.height / 2)
        if pose.columns.2.y > 0.08,
           let query = view.raycastQuery(from: centre, allowing: .existingPlaneGeometry, alignment: .horizontal) {
            for hit in view.session.raycast(query) where hit.anchor is ARPlaneAnchor {
                let drop = pose.columns.3.y - hit.worldTransform.columns.3.y
                if drop >= 0.7 && drop <= 2.4 {
                    data["surface"] = position(hit.worldTransform)
                    break
                }
            }
        }
        if let samples = clearance(frame, orientation, size) { data["depth"] = samples }
        if let light = frame.lightEstimate {
            data["lux"] = light.ambientIntensity
            data["kelvin"] = light.ambientColorTemperature
        }
        notifyListeners("arenaPose", data: data)
    }
}

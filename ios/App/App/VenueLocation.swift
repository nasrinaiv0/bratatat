import Capacitor
import CoreLocation
import UIKit
import WebKit

/// Explicit, foreground-only venue checks. Discard each CLLocation after
/// emitting its eligibility fields and stop on cancellation or background.
@objc(VenueLocation)
public final class VenueLocation: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "VenueLocation"
    public let jsName = "VenueLocation"
    public let pluginMethods: [CAPPluginMethod] = [
        "start", "stop"
    ].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private var source: CLLocationManager?
    private var session = 0
    private var background: NSObjectProtocol?

    @objc public func start(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            let id = call.getInt("session", 0)
            guard let self, self.source == nil, id > 0,
                  self.bridge?.webView?.window?.windowScene?.activationState == .foregroundActive else {
                call.reject("A foreground location check is required.")
                return
            }
            self.session = id
            let manager = CLLocationManager()
            self.source = manager
            self.background = NotificationCenter.default.addObserver(
                forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main
            ) { [weak self] _ in self?.interrupt("unavailable") }
            manager.delegate = self
            manager.desiredAccuracy = kCLLocationAccuracyBest
            manager.distanceFilter = kCLDistanceFilterNone
            manager.pausesLocationUpdatesAutomatically = false
            if manager.authorizationStatus == .notDetermined {
                manager.requestWhenInUseAuthorization()
            } else {
                self.locationManagerDidChangeAuthorization(manager)
            }
            call.resolve()
        }
    }

    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard manager === source, manager.authorizationStatus != .notDetermined else { return }
        guard manager.authorizationStatus == .authorizedWhenInUse || manager.authorizationStatus == .authorizedAlways,
              manager.accuracyAuthorization == .fullAccuracy else {
            interrupt("denied")
            return
        }
        manager.startUpdatingLocation()
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard manager === source, let fix = locations.last else { return }
        if fix.sourceInformation?.isSimulatedBySoftware == true {
            interrupt("mocked")
            return
        }
        guard CLLocationCoordinate2DIsValid(fix.coordinate),
              fix.horizontalAccuracy > 0, fix.horizontalAccuracy <= 25,
              fix.timestamp.timeIntervalSinceNow > -15 else { return }
        var sample: [String: Any] = [
            "lat": fix.coordinate.latitude, "lon": fix.coordinate.longitude,
            "accuracy": fix.horizontalAccuracy,
            "at": fix.timestamp.timeIntervalSince1970 * 1000, "session": session
        ]
        if fix.speed >= 0 { sample["speed"] = fix.speed }
        notifyListeners("venueFix", data: sample)
    }

    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        guard manager === source else { return }
        if (error as? CLError)?.code != .locationUnknown { interrupt("unavailable") }
    }

    @objc public func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            if self?.session == call.getInt("session", 0) { self?.close() }
            call.resolve()
        }
    }

    private func interrupt(_ reason: String) {
        let id = session
        close()
        if id > 0 { notifyListeners("venueFix", data: ["session": id, "error": reason]) }
    }

    private func close() {
        source?.stopUpdatingLocation()
        source?.delegate = nil
        source = nil
        session = 0
        if let background { NotificationCenter.default.removeObserver(background) }
        background = nil
    }

    deinit {
        if let background { NotificationCenter.default.removeObserver(background) }
    }
}

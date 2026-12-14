import AVFoundation
import Capacitor
import LocalAuthentication
import Security
import UIKit

@objc(VoltMobile)
public final class VoltMobile: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VoltMobile"
    public let jsName = "VoltMobile"
    public let pluginMethods: [CAPPluginMethod] = [
        "sessionInfo", "writeSession", "readSession", "removeSession",
        "deviceState", "gameMode", "requestLan"
    ].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private let service = "com.nasrinai.bratatat.session"
    private let queue = DispatchQueue(label: "com.nasrinai.bratatat.vault")
    private var interruption: NSObjectProtocol?

    public override func load() {
        interruption = NotificationCenter.default.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: AVAudioSession.sharedInstance(), queue: .main
        ) { [weak self] notification in
            guard let code = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                  let type = AVAudioSession.InterruptionType(rawValue: code) else { return }
            self?.notifyListeners("audioFocus", data: ["allowed": type == .ended])
        }
    }

    deinit {
        if let token = interruption { NotificationCenter.default.removeObserver(token) }
    }

    private var query: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: service,
         kSecAttrAccount as String: "session"]
    }

    private func canLock() -> Bool {
        LAContext().canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
    }

    @objc func sessionInfo(_ call: CAPPluginCall) {
        queue.async {
            var request = self.query
            let context = LAContext()
            context.interactionNotAllowed = true
            request[kSecUseAuthenticationContext as String] = context
            request[kSecReturnAttributes as String] = true
            var entry: CFTypeRef?
            let status = SecItemCopyMatching(request as CFDictionary, &entry)
            let item = entry as? [String: Any]
            let locked = status == errSecInteractionNotAllowed ||
                (item?[kSecAttrLabel as String] as? String) == "biometric"
            call.resolve(["available": status == errSecSuccess || locked,
                          "locked": locked, "biometric": self.canLock()])
        }
    }

    @objc func writeSession(_ call: CAPPluginCall) {
        guard let token = call.getString("token"), (24...256).contains(token.utf8.count) else {
            call.reject("Invalid session.")
            return
        }
        let locked = call.getBool("locked") ?? false
        queue.async {
            var record = self.query
            record[kSecValueData as String] = Data(token.utf8)
            record[kSecAttrLabel as String] = locked ? "biometric" : "device"
            if locked {
                guard self.canLock(), let access = SecAccessControlCreateWithFlags(
                    nil, kSecAttrAccessibleWhenUnlockedThisDeviceOnly, .biometryCurrentSet, nil
                ) else {
                    call.reject("Biometric unlock unavailable.")
                    return
                }
                record[kSecAttrAccessControl as String] = access
            } else {
                record[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            }
            SecItemDelete(self.query as CFDictionary)
            if SecItemAdd(record as CFDictionary, nil) == errSecSuccess {
                call.resolve()
            } else {
                call.reject("Could not save the session.")
            }
        }
    }

    @objc func readSession(_ call: CAPPluginCall) {
        queue.async {
            var request = self.query
            request[kSecReturnData as String] = true
            let context = LAContext()
            context.localizedReason = "Unlock your BRATATAT session on this device."
            request[kSecUseAuthenticationContext as String] = context
            var item: CFTypeRef?
            let status = SecItemCopyMatching(request as CFDictionary, &item)
            if status == errSecItemNotFound {
                call.resolve()
            } else if status == errSecSuccess, let bytes = item as? Data,
                      let token = String(data: bytes, encoding: .utf8) {
                call.resolve(["token": token])
            } else {
                call.reject("Session locked. Try again or sign in.")
            }
        }
    }

    @objc func removeSession(_ call: CAPPluginCall) {
        queue.async {
            let status = SecItemDelete(self.query as CFDictionary)
            if status == errSecSuccess || status == errSecItemNotFound { call.resolve() }
            else { call.reject("Could not clear the session.") }
        }
    }

    @objc func deviceState(_ call: CAPPluginCall) {
        let process = ProcessInfo.processInfo
        let level: Int
        switch process.thermalState {
        case .nominal: level = 0
        case .fair: level = 1
        case .serious: level = 3
        case .critical: level = 4
        @unknown default: level = 2
        }
        call.resolve(["thermal": level, "batterySaver": process.isLowPowerModeEnabled,
                      "lowMemory": process.physicalMemory <= 3 * 1024 * 1024 * 1024,
                      "pushConfigured": Bundle.main.object(forInfoDictionaryKey: "BratatatRemoteNotifications") as? Bool ?? false])
    }

    @objc func gameMode(_ call: CAPPluginCall) {
        let active = call.getBool("active") ?? false
        let audio = call.getBool("audio") ?? true
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = active
            if active && audio {
                try? AVAudioSession.sharedInstance().setCategory(.ambient)
                try? AVAudioSession.sharedInstance().setActive(true)
            }
            call.resolve()
        }
    }

    @objc func requestLan(_ call: CAPPluginCall) {
        // iOS presents the Local Network prompt when the first LAN socket opens.
        call.resolve(["granted": true])
    }
}

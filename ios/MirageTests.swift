import Foundation

@main
struct MirageTests {
    static func main() throws {
        func sample(_ tag: String, draft: Bool = false, beta: Bool = false, size: Int = 128,
                    owner: String = "aqsyloo", filename: String = "Vanta-unsigned.ipa") -> [String: Any] {
            let address = "https://github.com/\(owner)/Vanta/releases/download/\(tag)/\(filename)"
            return ["tag_name": tag, "prerelease": beta, "draft": draft, "assets": [
                ["browser_download_url": address, "name": filename, "state": "uploaded", "size": size]
            ]]
        }
        func tag(_ input: [[String: Any]]) throws -> String? {
            let json = try JSONSerialization.data(withJSONObject: input)
            return try AppleRelease.latest(in: json, current: "1.14.0")?.tag_name
        }
        let skipped = try tag([
            sample("v1.13.1"), sample("v1.14.0"), sample("v1.15.0", draft: true),
            sample("v1.16.0", beta: true), sample("v1.19.0-alpha.1"), sample("v2.0.0", size: 0),
            sample("v3.0.0", owner: "other"), sample("v4.0.0", filename: "Vanta-Setup-x64.exe"),
            sample("v1.19.0/../main"), sample("v1.14.01")
        ])
        precondition(skipped == nil)
        let stable = try tag([sample("v1.14.2"), sample("v1.14.10"), sample("v1.14.3")])
        precondition(stable == "v1.14.10")
        do {
            _ = try AppleRelease.latest(in: Data("{}".utf8), current: "1.14.0")
            preconditionFailure("An API error must not be reported as current")
        } catch { }
        precondition(MirageGesture.opens(98, velocity: 0))
        precondition(MirageGesture.opens(32, velocity: 742))
        precondition(!MirageGesture.opens(50, velocity: 85))
        precondition(!MirageGesture.opens(97, velocity: -700))
        precondition(MirageGesture.dismisses(-95, width: 185, speed: -400))
        precondition(!MirageGesture.dismisses(36, width: 185, speed: 500))
        precondition(!MirageGesture.dismisses(-95, width: 185, speed: 700))
        precondition(MirageSearch.shortcut("@YouTube test")?.host == "www.youtube.com")
        precondition(MirageSearch.shortcut("@steam игры")?.host == "store.steampowered.com")
        precondition(MirageSearch.shortcut("@github C++ #1")?.query == "q=C%2B%2B%20%231")
        precondition(MirageSearch.shortcut("@github ") == nil)
        print("Mirage release selection, gesture decisions and search shortcuts OK")
    }
}

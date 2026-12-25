import Foundation
import CoreGraphics

// Use the same thresholds on the full address field and the compact capsule.
// A short flick can commit. Reversing towards the starting point cancels it.
enum GlideAddress {
    static func step(_ delta: CGSize, projected: CGFloat) -> Int {
        let x = delta.width
        guard abs(x) > max(32, abs(delta.height)*1.5),
              x*projected > 0, abs(projected) >= abs(x)-14,
              abs(x) >= 60 || abs(projected) >= 108 else {return 0}
        return x < 0 ? 1 : -1
    }
}

// Keep the card and the live surface on the same transform at lift-off.
// The pull is local to one card and never publishes to Session.
enum GlideCard {
    static func rect(from source: CGRect, in stage: CGSize, travel: CGFloat) -> CGRect {
        guard source.width > 0, stage.width > 0, stage.height > 0, travel != 0 else {return source}
        let progress = min(1, abs(travel) / max(185, stage.height * 0.35))
        let eased = progress * (2 - progress)
        let targetWidth = min(stage.width * 0.90, stage.height * 0.68)
        let width = source.width + max(0, targetWidth - source.width) * eased
        let height = source.height * width / source.width
        let midX = source.midX + (stage.width / 2 - source.midX) * eased
        let midY = source.midY + (stage.height / 2 - source.midY) * eased + travel * (1 - progress) * 0.38
        return CGRect(x: midX - width / 2, y: midY - height / 2, width: width, height: height)
    }
}

enum GlideScene {
    static func index(base: Int, count: Int, hour: Int, rotation: Int) -> Int {
        guard count > 0 else {return 0}
        let offset = rotation == 1 ? hour / 6 : (rotation == 2 ? hour : 0)
        return (min(count - 1, max(0, base)) + max(0, offset)) % count
    }
}

// A peer identifier only labels a previously recognized PC. It must not be
// used as a certificate pin, invitation or substitute for Windows approval.
enum GlidePeer {
    static func validated(_ raw: String?) -> String? {
        guard let raw, raw.utf8.count == 64,
              raw.utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) })
        else {return nil}
        return raw
    }
    static func adding(_ peer: String, to previous: [String]) -> [String] {
        guard let value = validated(peer) else {return previous}
        return Array(([value] + previous.filter { $0 != value }).prefix(12))
    }
}

struct GlideMark: Identifiable, Equatable {
    struct Position: Codable, Equatable {
        let url: String
        let ratio: Double
        let seconds: Double
    }
    let id = UUID()
    let address: String
    let position: Position?
    let date = Date()

    init?(kind: String, value: String) {
        if kind == "link", RelayNode.safe(value) {
            address = value
            position = nil
        } else if kind == "resume", value.utf8.count <= 65536,
                  let mark = try? JSONDecoder().decode(Position.self, from: Data(value.utf8)),
                  RelayNode.safe(mark.url), (0...1).contains(mark.ratio),
                  (0...604800).contains(mark.seconds) {
            address = mark.url
            position = mark
        } else {return nil}
    }

    func prepending(to collection: [Self]) -> [Self] {
        Array(([self] + collection.filter { $0.address != address }).prefix(50))
    }
}

// Link 4 appearance messages are plain text on older peers.
// Accept only canonical catalogue numbers, never remote image addresses.
struct LumenLook {
    let index: Int
    let finish: Int
    static let names = ["Crystal", "Frost", "Obsidian", "Diamond"]
    init?(_ raw:String) {
        let p=raw.split(separator:":", omittingEmptySubsequences:false)
        guard p.count==4,p[0]=="VANTA",p[1]=="L4",let n=Int(p[2]),let m=Int(p[3]),
              (1...104).contains(n), Self.names.indices.contains(m),
              raw=="VANTA:L4:\(n):\(m)" else {return nil}
        index=n-1
        finish=m
    }
}

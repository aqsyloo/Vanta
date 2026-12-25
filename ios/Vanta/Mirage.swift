import Foundation

// Shared with a Foundation-only test executable. The page never supplies a
// release URL. Only stable tags with this exact repository's IPA qualify.
struct AppleRelease: Decodable {
    let tag_name: String
    let draft: Bool
    let prerelease: Bool
    let assets: [Asset]
    struct Asset: Decodable {
        let name: String
        let browser_download_url: String
        let state: String
        let size: Int
    }

    private static let repository = "https://github.com/aqsyloo/Vanta/releases/"
    static let feed = URL(string: "https://api.github.com/repos/aqsyloo/Vanta/releases?per_page=30")!
    var notes: URL { URL(string: Self.repository + "tag/" + tag_name)! }

    private static func parts(_ value: String) -> [Int]? {
        let items = value.split(separator: ".", omittingEmptySubsequences: false)
        guard items.count == 3 else { return nil }
        let numbers = items.compactMap { Int($0) }
        guard numbers.count == 3, numbers.allSatisfy({ (0...99999).contains($0) }),
              numbers.map({ String($0) }).joined(separator: ".") == value else { return nil }
        return numbers
    }

    static func latest(in data: Data, current: String) throws -> AppleRelease? {
        guard data.count <= 4_194_304, var best = parts(current) else { throw URLError(.cannotParseResponse) }
        let releases = try JSONDecoder().decode([AppleRelease].self, from: data)
        var found: AppleRelease?
        for release in releases where !release.draft && !release.prerelease {
            let tag = release.tag_name
            guard tag.first == "v", let number = parts(String(tag.dropFirst())),
                  best.lexicographicallyPrecedes(number),
                  release.assets.contains(where: {
                      $0.name == "Vanta-unsigned.ipa" && $0.size > 0 && $0.state == "uploaded"
                      && $0.browser_download_url == repository + "download/" + tag + "/Vanta-unsigned.ipa"
                  }) else { continue }
            found = release
            best = number
        }
        return found
    }
}

enum MirageGesture {
    // All distances and speeds are signed. A reversal before release must
    // cancel even when the peak translation would otherwise have committed.
    static func opens(_ travel: CGFloat, velocity: CGFloat) -> Bool {
        guard travel >= 22, velocity > -165 else { return false }
        return travel >= 86 || velocity > 630
    }
    static func dismisses(_ distance: CGFloat, width: CGFloat, speed: CGFloat) -> Bool {
        guard width > 1, abs(speed) < 180 || distance * speed > 0 else { return false }
        return abs(distance) > width * 0.33 ||
            (abs(distance) > max(36, width * 0.22) && abs(speed) > 720)
    }
}

enum MirageSearch {
    static func shortcut(_ text: String) -> URL? {
        let words = text.split(maxSplits: 1, whereSeparator: { $0.isWhitespace })
        guard words.count == 2 else { return nil }
        let query = words[1].trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty else { return nil }
        let destination: String, key: String
        switch words[0].lowercased() {
        case "@youtube": destination = "https://www.youtube.com/results"; key = "search_query"
        case "@steam": destination = "https://store.steampowered.com/search/"; key = "term"
        case "@github": destination = "https://github.com/search"; key = "q"
        default: return nil
        }
        var components = URLComponents(string: destination)
        components?.queryItems = [URLQueryItem(name: key, value: query)]
        let encoded = components?.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        components?.percentEncodedQuery = encoded
        return components?.url
    }
}

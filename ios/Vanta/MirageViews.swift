import SwiftUI

final class MirageUpdates: ObservableObject {
    enum Status { case idle, checking, current, available(AppleRelease), offline }
    @Published private(set) var status: Status = .idle
    private var nextCheck = Date.distantPast
    private var generation = UUID()

    var available: AppleRelease? {
        if case .available(let item) = status { return item }
        return nil
    }
    var busy: Bool {
        if case .checking = status { return true }
        return false
    }

    // Only the foreground, normal browser schedules checks. Private views
    // neither fetch nor expose update metadata. Manual checks use the same path.
    @MainActor func check(automatic: Bool) async {
        guard !busy, !automatic || Date() >= nextCheck, !Task.isCancelled else { return }
        let id = UUID()
        generation = id
        let previous = status
        status = .checking
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.httpCookieStorage = nil
        config.urlCredentialStorage = nil
        config.urlCache = nil
        config.timeoutIntervalForResource = 18
        let session = URLSession(configuration: config)
        defer { session.finishTasksAndInvalidate() }
        var request = URLRequest(url: AppleRelease.feed, timeoutInterval: 12)
        request.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        request.setValue("VANTA-iOS", forHTTPHeaderField: "User-Agent")
        do {
            let (bytes, response) = try await session.data(for: request)
            guard response.url == AppleRelease.feed,
                  (response as? HTTPURLResponse)?.statusCode == 200,
                  let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
            else { throw URLError(.badServerResponse) }
            let release = try await Task.detached(priority: .utility) {
                try AppleRelease.latest(in: bytes, current: version)
            }.value
            try Task.checkCancellation()
            guard generation == id else { return }
            status = release.map(Status.available) ?? .current
            nextCheck = Date().addingTimeInterval(86_400)
        } catch {
            guard generation == id else { return }
            if Task.isCancelled { status = previous }
            else {
                status = .offline
                nextCheck = Date().addingTimeInterval(3_600)
            }
        }
    }
}

struct MirageUpdateSettings: View {
    @EnvironmentObject private var updates: MirageUpdates
    @AppStorage("mirage.checkIPA") private var automatic = false
    let ru: Bool
    var body: some View {
        Section {
            Toggle(ru ? "Проверять в обычном режиме" : "Check in regular browsing", isOn: $automatic)
            Button {
                Task { await updates.check(automatic: false) }
            } label: {
                HStack {
                    Label(ru ? "Проверить обновления" : "Check for updates", systemImage: "arrow.triangle.2.circlepath")
                    if updates.busy { Spacer(); ProgressView() }
                }
            }.disabled(updates.busy).accessibilityIdentifier("checkUpdates")
            switch updates.status {
            case .available(let release):
                Link(destination: release.notes) {
                    Label((ru ? "Обновить на GitHub · " : "Update on GitHub · ") + release.tag_name,
                          systemImage: "arrow.down.circle.fill")
                }
            case .current:
                Text(ru ? "Установлена последняя версия для iOS" : "Latest iOS version installed")
                    .foregroundStyle(.secondary)
            case .offline:
                Text(ru ? "Не удалось связаться с GitHub. Повторите позже." : "Could not check GitHub. Try again later.")
                    .foregroundStyle(.secondary)
            default: EmptyView()
            }
        } header: {
            Text("GitHub · VANTA 1.15.0")
        } footer: {
            Text(ru
                 ? "Проверяется список релизов GitHub при открытии браузера. Адреса вкладок не передаются. Для установки подпишите IPA и виджет."
                 : "Checks the GitHub release list when you open the browser. No tab URLs are sent. Sign the IPA and widget before installing.")
        }
    }
}

// One object drives the floating toolbar pull without publishing every point
// to the shared tab list or the WKWebView hosting hierarchy.
final class MiragePull: ObservableObject {
    @Published var distance: CGFloat = 0
    func reset(quiet: Bool) {
        guard distance != 0 else { return }
        withAnimation(quiet ? nil : .interactiveSpring(response: 0.25, dampingFraction: 0.91)) {
            distance = 0
        }
    }
}
struct MiragePullSurface: ViewModifier {
    @ObservedObject var pull: MiragePull
    let quiet: Bool
    let height: CGFloat
    let topBar: Bool
    @ViewBuilder func body(content: Content) -> some View {
        if quiet { content }
        else {
            let dy = min(height*0.36, max(0, pull.distance))
            let progress = min(1,dy/160)
            content
                .clipShape(RoundedRectangle(cornerRadius: 28*progress,style:.continuous))
                .scaleEffect(1 - dy/max(1,height),anchor:topBar ? .center:.top)
                .offset(y:topBar ? -dy*0.58 : -dy*0.05)
        }
    }
}

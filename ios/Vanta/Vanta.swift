import SwiftUI
import WebKit

@main
struct VantaApp: App {
    var body: some Scene {
        WindowGroup {
            Browser()
                .preferredColorScheme(.dark)
                .tint(.mint)
        }
    }
}

enum Address {
    static func resolve(_ text: String) -> URL? {
        let term = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !term.isEmpty else { return nil }
        if !term.contains(where: { $0.isWhitespace }), term.contains(".") || term.contains("://") {
            let raw = term.contains("://") ? term : "https://" + term
            guard let u = URL(string: raw), let scheme = u.scheme?.lowercased(),
                  ["http", "https"].contains(scheme), u.host?.isEmpty == false,
                  u.user == nil, u.password == nil else { return nil }
            return u
        }
        var search = URLComponents(string: "https://duckduckgo.com/")
        search?.queryItems = [URLQueryItem(name: "q", value: term)]
        return search?.url
    }
}

final class Page: NSObject, ObservableObject, Identifiable, WKNavigationDelegate, WKUIDelegate {
    let id = UUID()
    let web: WKWebView
    @Published var location = ""
    @Published var title = ""
    @Published var loading = false
    @Published var progress = 0.0
    @Published var back = false
    @Published var forward = false
    @Published var failed = false
    private var observations = [NSKeyValueObservation]()
    var newTab: ((URL) -> Void)?

    override init() {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        web = WKWebView(frame: .zero, configuration: config)
        super.init()
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        observations = [
            web.observe(\.url, options: [.new]) { [weak self] view, _ in
                if let url = view.url { self?.location = url.absoluteString }
            },
            web.observe(\.title) { [weak self] view, _ in self?.title = view.title ?? "" },
            web.observe(\.estimatedProgress) { [weak self] view, _ in self?.progress = view.estimatedProgress },
            web.observe(\.isLoading) { [weak self] view, _ in self?.loading = view.isLoading },
            web.observe(\.canGoBack) { [weak self] view, _ in self?.back = view.canGoBack },
            web.observe(\.canGoForward) { [weak self] view, _ in self?.forward = view.canGoForward }
        ]
    }

    func visit(_ address: URL) {
        guard ["http", "https"].contains(address.scheme?.lowercased() ?? "") else { return }
        failed = false
        location = address.absoluteString
        web.load(URLRequest(url: address))
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.targetFrame?.isMainFrame == true {
            guard let url = action.request.url, ["http", "https"].contains(url.scheme?.lowercased() ?? "") else {
                decisionHandler(.cancel)
                return
            }
        }
        decisionHandler(.allow)
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if action.targetFrame == nil, action.navigationType == .linkActivated, let url = action.request.url,
           ["http", "https"].contains(url.scheme?.lowercased() ?? "") { newTab?(url) }
        return nil
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { failed = true }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { failed = true }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { failed = true }
}

final class Session: ObservableObject {
    @Published var tabs = [Page]()
    @Published var active: Page
    @Published var bookmarks = UserDefaults.standard.stringArray(forKey: "bookmarks") ?? []
    init() {
        active = Page()
        append(active)
    }
    func append(_ page: Page) {
        page.newTab = { [weak self] url in self?.open(url) }
        tabs.append(page)
        active = page
    }
    func open(_ url: URL? = nil) {
        let page = Page()
        append(page)
        if let url { page.visit(url) }
    }
    func close(_ page: Page) {
        guard let index = tabs.firstIndex(where: { $0 === page }) else { return }
        page.web.stopLoading()
        page.web.pauseAllMediaPlayback(completionHandler: nil)
        tabs.remove(at: index)
        if tabs.isEmpty { open() }
        else if active === page { active = tabs[min(index, tabs.count - 1)] }
    }
    func toggle(_ url: String) {
        guard !url.isEmpty else { return }
        if bookmarks.contains(url) { bookmarks.removeAll { $0 == url } }
        else { bookmarks.insert(url, at: 0) }
        UserDefaults.standard.set(bookmarks, forKey: "bookmarks")
    }
}

struct WebSurface: UIViewRepresentable {
    let page: Page
    func makeUIView(context: Context) -> WKWebView { page.web }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

struct TabPill: View {
    @ObservedObject var page: Page
    @ObservedObject var session: Session
    let ru: Bool
    var body: some View {
        HStack(spacing: 0) {
            Button {
                session.active = page
            } label: {
                Text(page.title.isEmpty ? (URL(string: page.location)?.host ?? (ru ? "Новая вкладка" : "New tab")) : page.title)
                    .font(.subheadline).lineLimit(1).frame(width: 116, height: 44, alignment: .leading)
            }
            Button { session.close(page) } label: {
                Image(systemName: "xmark").font(.caption).frame(width: 44, height: 44)
            }.accessibilityLabel(ru ? "Закрыть" : "Close")
        }
        .padding(.leading, 14)
        .foregroundStyle(session.active === page ? Color.white : Color.secondary)
        .background(session.active === page ? Color.white.opacity(0.10) : Color.clear, in: RoundedRectangle(cornerRadius: 13))
        .overlay(alignment: .bottom) {
            if session.active === page { Capsule().fill(.mint).frame(height: 2).padding(.horizontal, 12) }
        }
    }
}

struct Browser: View {
    @StateObject private var session = Session()
    @AppStorage("ru") private var ru = Locale.preferredLanguages.first?.hasPrefix("ru") ?? false
    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 6) {
                Image("Mark").resizable().scaledToFit().frame(width: 25).padding(.leading, 12)
                ScrollViewReader { reader in
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 3) {
                            ForEach(session.tabs) { tab in
                                TabPill(page: tab, session: session, ru: ru).id(tab.id)
                            }
                        }
                    }
                    .onChange(of: session.active.id) { id in
                        withAnimation(.easeOut(duration: 0.18)) { reader.scrollTo(id, anchor: .center) }
                    }
                }
                Button { session.open() } label: {
                    Image(systemName: "plus").frame(width: 44, height: 44)
                }.accessibilityLabel(ru ? "Новая вкладка" : "New tab").keyboardShortcut("t")
            }.padding(.top, 4)
            PageView(page: session.active, session: session, ru: $ru).id(session.active.id)
        }
        .background(Color(red: 0.048, green: 0.052, blue: 0.064).ignoresSafeArea())
    }
}

struct PageView: View {
    @ObservedObject var page: Page
    @ObservedObject var session: Session
    @Binding var ru: Bool
    @State private var address = ""
    @State private var invalid = false
    @State private var showLibrary = false
    @FocusState private var focus: Bool
    @Environment(\.horizontalSizeClass) private var size

    private func tr(_ a: String, _ b: String) -> String { ru ? a : b }
    private func control(_ icon: String, _ label: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { Image(systemName: icon).frame(width: 44, height: 44) }.accessibilityLabel(label)
    }
    private var tools: some View {
        HStack(spacing: size == .regular ? 0 : 14) {
            control("chevron.left", tr("Назад", "Back")) { page.web.goBack() }.disabled(!page.back)
            control("chevron.right", tr("Вперёд", "Forward")) { page.web.goForward() }.disabled(!page.forward)
            control("book", tr("Закладки", "Bookmarks")) { showLibrary = true }
            control(session.bookmarks.contains(page.location) ? "star.fill" : "star", tr("Избранное", "Favorite")) {
                session.toggle(page.location)
            }.disabled(page.location.isEmpty)
            Button { ru.toggle() } label: {
                Text(ru ? "EN" : "RU").font(.subheadline.bold()).frame(width: 44, height: 44)
            }
        }
    }
    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                if size == .regular { tools }
                HStack(spacing: 0) {
                    Image(systemName: "magnifyingglass").foregroundStyle(.secondary).padding(.horizontal, 10)
                    TextField(tr("Поиск или адрес", "Search or enter an address"), text: $address)
                        .keyboardType(.webSearch).textInputAutocapitalization(.never).autocorrectionDisabled()
                        .focused($focus).submitLabel(.go)
                        .onSubmit {
                            if let url = Address.resolve(address) { page.visit(url); focus = false }
                            else { invalid = true }
                        }
                    control(page.loading ? "xmark" : "arrow.clockwise", tr("Обновить или остановить", "Reload or stop")) {
                        if page.loading { page.web.stopLoading() }
                        else if page.failed, let target = URL(string: page.location) { page.visit(target) }
                        else { page.web.reload() }
                    }.disabled(page.location.isEmpty)
                }.background(.white.opacity(0.07), in: Capsule())
            }.padding(9)
            ProgressView(value: page.progress).opacity(page.loading ? 1 : 0).frame(height: 2)
            if page.location.isEmpty {
                VStack(spacing: 16) {
                    Spacer()
                    Image("Mark").resizable().scaledToFit().frame(width: 86)
                    Text("VANTA").font(.largeTitle.bold()).tracking(7)
                    Text("P H A N T O M").font(.caption).foregroundStyle(.secondary)
                    Button(tr("Начать поиск", "Search the web")) { focus = true }.buttonStyle(.bordered)
                    Spacer()
                }.frame(maxWidth: .infinity)
                    .background(RadialGradient(colors: [.white.opacity(0.09), .clear], center: .center, startRadius: 2, endRadius: 350))
            } else if page.failed {
                VStack(spacing: 14) {
                    Spacer()
                    Text(tr("Страница недоступна", "Page unavailable"))
                    Button(tr("Повторить", "Try again")) { if let url = URL(string: page.location) { page.visit(url) } }
                    Spacer()
                }
            } else {
                WebSurface(page: page)
            }
            if size != .regular { tools }
        }
        .onAppear { address = page.location }
        .onChange(of: page.location) { value in if !focus { address = value } }
        .onChange(of: focus) { value in if !value { address = page.location } }
        .alert(tr("Укажите адрес HTTP или HTTPS", "Enter an HTTP or HTTPS address"), isPresented: $invalid) {
            Button("OK") {}
        }
        .sheet(isPresented: $showLibrary) {
            NavigationStack {
                List {
                    ForEach(session.bookmarks, id: \.self) { link in
                        Button {
                            if let url = URL(string: link) { page.visit(url); showLibrary = false }
                        } label: {
                            Text(link).lineLimit(2)
                        }.swipeActions {
                            Button(role: .destructive) { session.toggle(link) } label: { Image(systemName: "trash") }
                        }
                    }
                }.navigationTitle(tr("Закладки", "Bookmarks"))
                    .toolbar { Button(tr("Готово", "Done")) { showLibrary = false } }
            }
        }
    }
}

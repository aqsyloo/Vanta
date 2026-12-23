import CryptoKit
import Security
import UniformTypeIdentifiers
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
    static func valid(_ u:URL)->Bool {
        u.scheme?.lowercased()=="https" && u.host?.isEmpty == false && u.user == nil && u.password == nil
    }
    static func resolve(_ text: String) -> URL? {
        let term = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !term.isEmpty else { return nil }
        if !term.contains(where: { $0.isWhitespace }), term.contains(".") || term.contains("://") {
            let raw = term.contains("://") ? term : "https://" + term
            guard let u = URL(string: raw), Address.valid(u) else { return nil }
            return u
        }
        let engines=["https://duckduckgo.com/","https://www.google.com/search","https://www.bing.com/search"]
        var search = URLComponents(string:engines[min(2,max(0,UserDefaults.standard.integer(forKey:"engine")))])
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

    let secret:Bool
    @Published var group=""
    var pending=false
    var finished:((String)->Void)?
    init(secret:Bool=false) {
        self.secret=secret
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        if secret {config.websiteDataStore = .nonPersistent()}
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

    func activate() {
        if pending, let url = URL(string:location) { visit(url) }
    }
    func refreshRules() {
        let user = web.configuration.userContentController
        user.removeAllContentRuleLists()
        if UserDefaults.standard.object(forKey:"shield") as? Bool == false { return }
        if let filter = Page.filter { user.add(filter) }
    }
    static var filter: WKContentRuleList?
    static var compiling = false
    static var callbacks = [()->Void]()
    static func prepare(_ action:@escaping ()->Void) {
        if filter != nil { action();return }
        callbacks.append(action)
        if compiling { return }
        compiling=true
        // WebKit's content rule syntax excludes alternation. Give each host its own rule.
        let hosts=["doubleclick.net","googlesyndication.com","google-analytics.com","hotjar.com","adnxs.com","clarity.ms","scorecardresearch.com","mc.yandex.ru","adsrvr.org","adfox.ru","connect.facebook.net","adservice.google.com","criteo.com","taboola.com","outbrain.com"]
        let list:[[String:Any]]=hosts.map { host in
            ["trigger":["url-filter":"^https?://([^/]*\\.)?"+host.replacingOccurrences(of:".",with:"\\.")+"/","load-type":["third-party"]] as [String:Any], "action":["type":"block"]]
        }
        guard let bytes=try? JSONSerialization.data(withJSONObject:list), let json=String(data:bytes,encoding:.utf8) else { compiling=false;let ready=callbacks;callbacks=[];ready.forEach{$0()};return }
        WKContentRuleListStore.default().compileContentRuleList(forIdentifier:"Pulse15", encodedContentRuleList:json) { value,_ in
            filter=value; compiling=false
            let ready=callbacks;callbacks=[]
            ready.forEach{$0()}
        }
    }

    func visit(_ address: URL) {
        guard Address.valid(address) else {return}
        pending=false
        failed=false
        location=address.absoluteString
        Page.prepare { [weak self] in
            guard let self,self.location==address.absoluteString else {return}
            self.refreshRules()
            self.web.load(URLRequest(url:address))
        }
    }
    func webView(_ view:WKWebView,didFinish navigation:WKNavigation!) {
        if let url=view.url,Address.valid(url) { finished?(url.absoluteString) }
    }
    func webView(_ view:WKWebView,decidePolicyFor response:WKNavigationResponse,decisionHandler:@escaping(WKNavigationResponsePolicy)->Void) {
        let header=(response.response as? HTTPURLResponse)?.value(forHTTPHeaderField:"Content-Disposition") ?? ""
        if response.isForMainFrame && (!response.canShowMIMEType || header.lowercased().contains("attachment")) { decisionHandler(secret ? .cancel : .download) }
        else {decisionHandler(.allow)}
    }
    func webView(_ view:WKWebView,navigationAction:WKNavigationAction,didBecome download:WKDownload) {download.delegate=Downloads.shared}
    func webView(_ view:WKWebView,navigationResponse:WKNavigationResponse,didBecome download:WKDownload) {download.delegate=Downloads.shared}

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.targetFrame?.isMainFrame == true {
            guard let url = action.request.url, Address.valid(url) else {
                decisionHandler(.cancel)
                return
            }
        }
        if action.shouldPerformDownload {
            guard !secret, let url=action.request.url, Address.valid(url) else {decisionHandler(.cancel);return}
            decisionHandler(.download)
        } else {decisionHandler(.allow)}
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if action.targetFrame == nil, action.navigationType == .linkActivated, let url = action.request.url,
           Address.valid(url) { newTab?(url) }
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
    @Published var history = UserDefaults.standard.stringArray(forKey: "history") ?? []
    @Published var showConnect = false
    let link = PulseLink()
    init() {
        active = Page()
        let rows = UserDefaults.standard.array(forKey: "pulse.tabs") as? [[String:String]] ?? []
        for record in rows.prefix(24) {
            guard let str = record["url"], let url = URL(string: str), Address.valid(url) else { continue }
            let page = Page()
            page.group = record["group"] ?? ""
            page.location = str
            page.pending = true
            append(page)
        }
        if tabs.isEmpty { append(active) }
        active=tabs[min(max(0,UserDefaults.standard.integer(forKey:"pulse.current")),tabs.count-1)]
        active.activate()
    }
    func save() {
        var normal = tabs.filter { !$0.secret && !$0.location.isEmpty }
        while normal.count>24 { normal.remove(at:normal.first === active ? 1:0) }
        UserDefaults.standard.set(normal.firstIndex(where:{$0 === active}) ?? 0,forKey:"pulse.current")
        UserDefaults.standard.set(normal.map { ["url":$0.location, "group":$0.group] }, forKey:"pulse.tabs")
    }
    func append(_ page: Page) {
        page.newTab = { [weak self,weak page] url in
            guard let page else { return }
            self?.open(url, secret:page.secret, group:page.group)
        }
        page.finished = { [weak self, weak page] url in
            guard let self, let page, !page.secret, self.tabs.contains(where:{$0 === page}) else { return }
            self.history.removeAll { $0 == url }
            self.history.insert(url,at:0)
            self.history = Array(self.history.prefix(200))
            UserDefaults.standard.set(self.history,forKey:"history")
            self.save()
        }
        tabs.append(page)
        active = page
    }
    var visibleTabs:[Page] { tabs.filter{$0.secret==active.secret} }
    func switchTo(_ page:Page) {
        active = page
        page.activate()
        save()
    }
    func open(_ url: URL? = nil, secret: Bool = false, group:String = "") {
        let page = Page(secret: secret)
        page.group = group
        append(page)
        if let url { page.visit(url) }
        save()
    }
    func close(_ page: Page) {
        guard let index = tabs.firstIndex(where: { $0 === page }) else { return }
        page.web.stopLoading()
        page.web.pauseAllMediaPlayback(completionHandler: nil)
        tabs.remove(at:index)
        if tabs.isEmpty { open() }
        else if active === page {
            let neighbor=tabs.dropFirst(index).first(where:{$0.secret==page.secret}) ?? tabs.last(where:{$0.secret==page.secret})
            switchTo(neighbor ?? tabs[min(index,tabs.count-1)])
        }
        save()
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
                session.switchTo(page)
            } label: {
                if page.secret { Image(systemName:"lock.fill").font(.caption) }
                if !page.group.isEmpty { Text(page.group).font(.caption).lineLimit(1).frame(maxWidth:64) }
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

struct TabIndexRow:View {
    @ObservedObject var page:Page
    let current:Bool
    let ru:Bool
    let choose:()->Void
    let close:()->Void
    var body:some View {
        let host=URL(string:page.location)?.host ?? ""
        let title=page.title.isEmpty ? (host.isEmpty ? (ru ? "Новая вкладка":"New tab") : host) : page.title
        HStack(spacing:4) {
            Button(action:choose) {
                HStack(spacing:12) {
                    Image(systemName:page.secret ? "lock.fill" : (host.isEmpty ? "house":"globe"))
                        .frame(width:36,height:36)
                        .foregroundStyle(current ? Color.mint : Color.secondary)
                        .background(.white.opacity(0.06),in:RoundedRectangle(cornerRadius:11))
                    VStack(alignment:.leading,spacing:4) {
                        Text(verbatim:title).font(.body.weight(.medium)).lineLimit(1)
                        let subtitle=[page.group,host].filter{!$0.isEmpty}.joined(separator:"  ·  ")
                        Text(verbatim:subtitle.isEmpty ? "VANTA" : subtitle)
                            .font(.caption).lineLimit(1).foregroundStyle(.secondary)
                    }
                    Spacer(minLength:0)
                    if current { Image(systemName:"checkmark.circle.fill").foregroundStyle(.mint) }
                }.frame(minHeight:52).contentShape(Rectangle())
            }.buttonStyle(.plain)
            Button(action:close) {
                Image(systemName:"xmark").font(.callout).frame(width:44,height:44)
            }.buttonStyle(.borderless).foregroundStyle(.secondary)
                .accessibilityLabel((ru ? "Закрыть вкладку, ":"Close tab, ")+title)
        }.listRowBackground(current ? Color.mint.opacity(0.11) : Color.white.opacity(0.045))
    }
}

struct TabIndex:View {
    @ObservedObject var session:Session
    let ru:Bool
    @State private var query=""
    @Environment(\.dismiss) var dismiss
    var title:String {
        let label=session.active.secret ? (ru ? "Приватные":"Private tabs") : (ru ? "Все вкладки":"All tabs")
        return label+" · "+String(session.visibleTabs.count)
    }
    var matches:[Page] {
        let needle=query.trimmingCharacters(in:.whitespacesAndNewlines)
        return session.visibleTabs.filter { page in
            let name=page.title.isEmpty && page.location.isEmpty ? (ru ? "Новая вкладка":"New tab") : page.title
            return needle.isEmpty || [name,page.location,page.group].contains(where:{$0.localizedCaseInsensitiveContains(needle)})
        }
    }
    var body:some View {
        NavigationStack {
            List {
                ForEach(matches) { page in
                    TabIndexRow(page:page,current:session.active===page,ru:ru,choose:{
                        session.switchTo(page)
                        dismiss()
                    },close:{
                        if session.visibleTabs.count==1 { dismiss() }
                        session.close(page)
                    })
                }
                if matches.isEmpty {
                    Text(ru ? "Вкладок не найдено":"No matching tabs").foregroundStyle(.secondary)
                }
            }
            .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
            .searchable(text:$query,placement:.navigationBarDrawer(displayMode:.always),prompt:ru ? "Название, адрес или группа":"Title, address or group")
            .toolbar {
                ToolbarItem(placement:.cancellationAction) {Button(ru ? "Готово":"Done"){dismiss()}}
                ToolbarItem(placement:.primaryAction) {
                    Button { session.open(secret:session.active.secret,group:session.active.group);dismiss() } label:{
                        Image(systemName:"plus")
                    }.accessibilityLabel(ru ? "Новая вкладка":"New tab")
                }
            }
        }.presentationDragIndicator(.visible)
        #if targetEnvironment(simulator)
        .onAppear {
            guard ProcessInfo.processInfo.arguments.contains("-VantaTabsQA") else{return}
            let signal=URL(fileURLWithPath:NSTemporaryDirectory()).appendingPathComponent("tabs-visible")
            try? Data("ready".utf8).write(to:signal,options:.atomic)
        }
        #endif
    }
}

struct Browser: View {
    @State private var showTabs=false
    @StateObject private var session = Session()
    @AppStorage("ru") private var ru = Locale.preferredLanguages.first?.hasPrefix("ru") ?? false
    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 6) {
                Image("Mark").resizable().scaledToFit().frame(width: 25).padding(.leading, 12)
                ScrollViewReader { reader in
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 3) {
                            ForEach(session.visibleTabs) { tab in
                                TabPill(page: tab, session: session, ru: ru).id(tab.id)
                            }
                        }
                    }
                    .onChange(of: session.active.id) { id in
                        withAnimation(.easeOut(duration: 0.18)) { reader.scrollTo(id, anchor: .center) }
                    }
                }
                Button {showTabs=true} label:{
                    let count=session.visibleTabs.count
                    Text(count>99 ? "99+" : String(count))
                        .font(.system(size:13,weight:.semibold,design:.rounded))
                        .monospacedDigit().minimumScaleFactor(0.72).lineLimit(1)
                        .frame(width:24,height:24)
                        .overlay(RoundedRectangle(cornerRadius:7).stroke(lineWidth:1.6))
                        .frame(width:44,height:44).contentShape(Rectangle())
                }
                .accessibilityLabel(ru ? "Все вкладки":"All tabs")
                .accessibilityValue(String(session.visibleTabs.count))
                .accessibilityIdentifier("tabOverview")
                .keyboardShortcut("o",modifiers:[.command,.shift])
                Button { session.open(secret:session.active.secret,group:session.active.group) } label: {
                    Image(systemName: "plus").frame(width: 44, height: 44)
                }.accessibilityLabel(ru ? "Новая вкладка" : "New tab").keyboardShortcut("t")
            }.padding(.top, 4)
            PageView(page: session.active, session: session, ru: $ru).id(session.active.id)
        }
        .background(Color(red: 0.048, green: 0.052, blue: 0.064).ignoresSafeArea())
        .sheet(isPresented:$showTabs){TabIndex(session:session,ru:ru)}
        #if targetEnvironment(simulator)
        .task {
            // The disposable simulator takes the start screenshot first.
            // Keep the same process alive so a slow relaunch cannot capture SpringBoard.
            guard ProcessInfo.processInfo.arguments.contains("-VantaTabsQA") else { return }
            let signal=URL(fileURLWithPath:NSTemporaryDirectory()).appendingPathComponent("show-tabs")
            for _ in 0..<480 {
                if Task.isCancelled {return}
                if FileManager.default.fileExists(atPath:signal.path) {
                    try? FileManager.default.removeItem(at:signal)
                    session.open()
                    showTabs=true
                    return
                }
                try? await Task.sleep(nanoseconds:500_000_000)
            }
        }
        #endif
        .onOpenURL { url in
            guard url.scheme=="vanta",url.host=="pair",!session.active.secret,!session.showConnect else{return}
            session.link.disconnect()
            session.link.code=url.absoluteString
            session.showConnect=true
        }
        .sheet(isPresented:$session.showConnect){ConnectSheet(session:session,link:session.link,ru:ru)}
    }
}

struct PageView: View {
    @ObservedObject var page: Page
    @ObservedObject var session: Session
    @Binding var ru: Bool
    @State private var address = ""
    @State private var invalid = false
    @State private var showPulse = false
    @State private var showLibrary = false
    @FocusState private var focus: Bool
    @Environment(\.horizontalSizeClass) private var size

    private func tr(_ a: String, _ b: String) -> String { ru ? a : b }
    private func control(_ icon: String, _ label: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { Image(systemName: icon).frame(width: 44, height: 44) }.accessibilityLabel(label)
    }
    private var tools: some View {
        HStack(spacing: size == .regular ? 0 : 3) {
            control("chevron.left", tr("Назад", "Back")) { page.web.goBack() }.disabled(!page.back)
            control("chevron.right", tr("Вперёд", "Forward")) { page.web.goForward() }.disabled(!page.forward)
            control("book", tr("Закладки", "Bookmarks")) { showLibrary = true }.disabled(page.secret)
            control(!page.secret && session.bookmarks.contains(page.location) ? "star.fill" : "star", tr("Избранное", "Favorite")) {
                session.toggle(page.location)
            }.disabled(page.location.isEmpty || page.secret)
            control("ellipsis.circle",tr("Меню","Menu")){showPulse=true}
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
                Launchpad(page:page,session:session,ru:ru){focus=true}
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
        .alert(tr("Укажите адрес HTTPS", "Enter an HTTPS address"), isPresented: $invalid) {
            Button("OK") {}
        }
        .sheet(isPresented:$showPulse) {PulseSettings(session:session,page:page,ru:$ru)}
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


final class Downloads: NSObject, ObservableObject, WKDownloadDelegate {
    static let shared = Downloads()
    @Published var transfers = [ObjectIdentifier:String]()
    @Published var files = [URL]()
    @Published var failed = false
    private var jobs = [ObjectIdentifier:WKDownload]()
    private var paths = [ObjectIdentifier:URL]()
    let dir = FileManager.default.urls(for:.documentDirectory,in:.userDomainMask)[0].appendingPathComponent("Downloads")
    override init() {
        super.init()
        try? FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
        refresh()
    }
    func refresh() {
        files=((try? FileManager.default.contentsOfDirectory(at:dir,includingPropertiesForKeys:nil)) ?? []).filter{!paths.values.contains($0)}.sorted{$0.lastPathComponent < $1.lastPathComponent}
    }
    func destination(_ proposed:String)->URL {
        let safe=String((proposed as NSString).lastPathComponent.filter { $0.isLetter || $0.isNumber || "-_. ".contains($0) }.prefix(48))
        return dir.appendingPathComponent(String(UUID().uuidString.prefix(8))+"-"+safe)
    }
    func download(_ download:WKDownload,decideDestinationUsing response:URLResponse,suggestedFilename:String,completionHandler:@escaping(URL?)->Void) {
        let id=ObjectIdentifier(download), dest=destination(suggestedFilename)
        transfers[id]=suggestedFilename; jobs[id]=download; paths[id]=dest
        completionHandler(dest)
    }
    func stop(_ id:ObjectIdentifier) {
        jobs[id]?.cancel { _ in }
        if let file=paths[id] { try? FileManager.default.removeItem(at:file) }
        done(id)
    }
    func done(_ id:ObjectIdentifier) {
        transfers[id]=nil;paths[id]=nil;jobs[id]=nil;refresh()
    }
    func downloadDidFinish(_ download:WKDownload) {done(ObjectIdentifier(download))}
    func download(_ download:WKDownload,didFailWithError error:Error,resumeData:Data?) {
        let id=ObjectIdentifier(download)
        if let file=paths[id] { try? FileManager.default.removeItem(at:file) }
        if jobs[id] != nil { failed=true }
        done(id)
    }
}

struct PulseBackground: View {
    @AppStorage("sky") var sky=0
    @Environment(\.accessibilityReduceMotion) var reduce
    @Environment(\.scenePhase) var phase
    var body: some View {
        TimelineView(.animation(minimumInterval:1.0/20,paused:reduce || phase != .active || sky==3)) { clock in
            Canvas { c,s in
                let t=clock.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy:120)*Double.pi/60
                let r=min(s.width,s.height)
                let center=CGPoint(x:s.width*0.82+cos(t)*12,y:s.height*0.69+sin(t)*19)
                let accent=[Color.mint,Color.indigo,Color.orange,Color.gray][min(max(0,sky),3)]
                c.fill(Path(CGRect(origin:.zero,size:s)),with:.radialGradient(Gradient(colors:[accent.opacity(0.28),.clear]),center:center,startRadius:0,endRadius:r*0.8))
                if sky==3 { return }
                for k in 0..<126 {
                    let x=(Double(k)*0.618).truncatingRemainder(dividingBy:1)*s.width
                    let y=(Double(k*k+5)*0.381).truncatingRemainder(dividingBy:1)*s.height
                    let d=Double(k%3)/2+0.65
                    c.fill(Path(ellipseIn:CGRect(x:x,y:y,width:d,height:d)),with:.color(.white.opacity(0.34+0.25*sin(t*4+Double(k)))))
                }
                c.translateBy(x:center.x,y:center.y)
                c.rotate(by:.degrees(-18+5*sin(t)))
                for i in 0..<32 {
                    let w=r*(0.78+Double(i)*0.016)
                    c.stroke(Path(ellipseIn:CGRect(x:-w,y:-w*0.15,width:w*2,height:w*0.30)),with:.color(accent.opacity(0.21-Double(i)*0.006)),lineWidth:0.6)
                }
                let rect=CGRect(x:-r*0.21,y:-r*0.21,width:r*0.42,height:r*0.42)
                c.fill(Path(ellipseIn:rect),with:.linearGradient(Gradient(colors:[accent.opacity(0.8),Color(white:0.04),.black]),startPoint:CGPoint(x:0,y:-r*0.23),endPoint:CGPoint(x:0,y:-r*0.04)))
            }
        }.allowsHitTesting(false)
    }
}

struct Launchpad:View {
    @ObservedObject var page:Page
    @ObservedObject var session:Session
    var ru:Bool
    let search:()->Void
    @Environment(\.verticalSizeClass) private var vertical
    var body: some View {
        ZStack {
            PulseBackground()
            ScrollView {
                VStack(spacing:16) {
                    Image("Mark").resizable().scaledToFit().frame(width:76,height:76)
                    Text("VANTA").font(.largeTitle.bold()).tracking(7)
                    Text(page.secret ? (ru ? "ПРИВАТНАЯ" : "PRIVATE") : "PULSE")
                        .font(.caption.bold()).tracking(5).foregroundStyle(.mint)
                    Button(action:search) {
                        Label(ru ? "Начать поиск":"Search the web",systemImage:"magnifyingglass")
                            .padding(.horizontal,22).frame(height:50)
                    }.background(.ultraThinMaterial,in:Capsule())
                    if !page.secret {
                        HStack(spacing:16) {
                            ForEach(Array((session.bookmarks.isEmpty ? ["https://github.com","https://www.youtube.com","https://wikipedia.org"] : session.bookmarks).prefix(3)),id:\.self) { link in
                                Button { if let url=URL(string:link){page.visit(url)} } label: {
                                    let host=URL(string:link)?.host?.replacingOccurrences(of:"www.",with:"") ?? ""
                                    VStack(spacing:7) {
                                        Text(String(host.prefix(1)).uppercased()).font(.headline).frame(width:44,height:44)
                                            .background(.thinMaterial,in:RoundedRectangle(cornerRadius:15))
                                        Text(host.components(separatedBy:".").first ?? host).font(.caption).lineLimit(1)
                                    }.frame(width:74)
                                }.foregroundStyle(.white)
                            }
                        }.padding(.top,12)
                    }
                }.frame(maxWidth:.infinity).padding(.top,vertical == .compact ? 12 : 88)
            }
        }
    }
}

struct PulseSettings:View {
    @ObservedObject var session:Session
    @ObservedObject var page:Page
    @ObservedObject var downloads = Downloads.shared
    @Binding var ru:Bool
    @AppStorage("sky") private var sky=0
    @AppStorage("shield") private var shield=true
    @AppStorage("engine") private var engine=0
    @State private var group=""
    @State private var translation=false
    @Environment(\.dismiss) var dismiss
    func tr(_ en:String,_ rs:String)->String { ru ? rs : en }
    var body:some View {
        NavigationStack {
            List {
                Section("VANTA  /  PULSE  1.5.0") {
                    Button {
                        dismiss()
                        if let other=session.tabs.last(where:{$0.secret != page.secret}){session.switchTo(other)}
                        else {session.open(secret:!page.secret)}
                    } label: {
                        Label(page.secret ? tr("Normal tabs","Обычные вкладки") : tr("Private tabs","Приватные вкладки"),systemImage:page.secret ? "eye":"eye.slash")
                    }
                    if !page.secret {
                        Button { dismiss(); DispatchQueue.main.asyncAfter(deadline:.now()+0.38) { session.showConnect=true } } label: { Label("VANTA Connect",systemImage:"qrcode") }
                        Button { translation=true } label: { Label(tr("Translate page","Перевести страницу"),systemImage:"character.bubble") }.disabled(page.location.isEmpty)
                        history
                        downloadsView
                    }
                }
                Section(tr("Tabs","Вкладки")) {
                    HStack {
                        TextField(tr("Group name","Имя группы"),text:$group)
                        Button(tr("Apply","Применить")) { page.group=String(group.prefix(36));session.save() }.buttonStyle(.borderless)
                    }
                    ForEach(Array(Set(session.tabs.filter{$0.secret==page.secret}.map{$0.group})).sorted(),id:\.self) { key in
                        DisclosureGroup(key.isEmpty ? tr("Ungrouped","Без группы"):key) {
                            ForEach(session.tabs.filter{$0.secret==page.secret && $0.group==key}) { tab in
                                Button(tab.title.isEmpty ? (tab.location.isEmpty ? "VANTA":tab.location):tab.title) { dismiss();session.switchTo(tab) }.lineLimit(1)
                            }
                        }
                    }
                }
                Section(tr("Settings","Настройки")) {
                    Toggle(tr("Block ads and trackers","Блокировать рекламу и трекеры"),isOn:$shield)
                        .onChange(of:shield){ _ in session.tabs.forEach{$0.refreshRules()} }
                    Picker(tr("Search","Поиск"),selection:$engine) {
                        ForEach(0..<3,id:\.self){ i in Text(["DuckDuckGo","Google","Bing"][i]).tag(i) }
                    }
                    Picker(tr("Wallpaper","Обои"),selection:$sky) {
                        ForEach(0..<4,id:\.self){ i in Text(["Pulse","Nebula","Solar",tr("Still","Статика")][i]).tag(i) }
                    }
                    Toggle("Русский",isOn:$ru)
                }
            }.navigationTitle(tr("Menu","Меню")).navigationBarTitleDisplayMode(.inline)
                .toolbar { Button(tr("Done","Готово")){dismiss()} }.onAppear {group=page.group}
                .alert(tr("Share this URL with Google Translate?","Передать адрес страницы в Google Переводчик?"),isPresented:$translation) {
                    Button(tr("Translate","Перевести")){
                        var u=URLComponents(string:"https://translate.google.com/translate")
                        u?.queryItems=[URLQueryItem(name:"sl",value:"auto"),URLQueryItem(name:"tl",value:ru ? "ru":"en"),URLQueryItem(name:"u",value:page.location)]
                        if let url=u?.url { dismiss();session.open(url) }
                    }
                    Button(tr("Cancel","Отмена"),role:.cancel){}
                }
        }
    }
    var history:some View {
        NavigationLink {
            List {
                Button(tr("Clear history","Очистить историю"),role:.destructive){
                    session.history=[];UserDefaults.standard.removeObject(forKey:"history")
                }
                ForEach(session.history,id:\.self){ item in
                    Button(item){ if let url=URL(string:item){dismiss();page.visit(url)} }.lineLimit(2)
                }
            }.navigationTitle(tr("History","История"))
        } label: {Label(tr("History","История"),systemImage:"clock")}
    }
    var downloadsView:some View {
        NavigationLink {
            List {
                if downloads.failed {Text(tr("A download failed","Не удалось загрузить файл"))}
                ForEach(Array(downloads.transfers.keys),id:\.self){ k in
                    HStack {Text(downloads.transfers[k] ?? "");Button(tr("Cancel","Отмена")){downloads.stop(k)}}
                }
                ForEach(downloads.files,id:\.self) { url in
                    ShareLink(item:url){Text(url.lastPathComponent)}.swipeActions {
                        Button(role:.destructive){try? FileManager.default.removeItem(at:url);downloads.refresh()} label:{Image(systemName:"trash")}
                    }
                }
                if downloads.files.isEmpty && downloads.transfers.isEmpty {Text(tr("No downloads yet","Нет загрузок"))}
            }.navigationTitle(tr("Downloads","Загрузки"))
        } label: {Label(tr("Downloads","Загрузки"),systemImage:"arrow.down.circle")}
    }
}


// Trust only the single ephemeral certificate shown on the desktop. This
// delegate is never attached to WebKit, website requests or downloads.
final class PairTrust: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    let pin:String
    init(_ pin:String) { self.pin=pin }
    func urlSession(_ session:URLSession, didReceive challenge:URLAuthenticationChallenge, completionHandler:@escaping(URLSession.AuthChallengeDisposition, URLCredential?)->Void) {
        let p=challenge.protectionSpace
        guard p.authenticationMethod==NSURLAuthenticationMethodServerTrust,
              let trust=p.serverTrust,
              let cert=(SecTrustCopyCertificateChain(trust) as? [SecCertificate])?.first else {
            completionHandler(.cancelAuthenticationChallenge,nil);return
        }
        let digest=SHA256.hash(data:SecCertificateCopyData(cert) as Data).map{String(format:"%02x",$0)}.joined()
        if digest==pin {completionHandler(.useCredential,URLCredential(trust:trust))}
        else {completionHandler(.cancelAuthenticationChallenge,nil)}
    }
    func urlSession(_ session:URLSession, task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping(URLRequest?)->Void) {completionHandler(nil)}
}

final class PulseLink:ObservableObject {
    @Published var code=""
    @Published var state=""
    @Published var host=""
    @Published var busy=false
    @Published var offer:[String:Any]=[:]
    @Published var text=""
    private var device=UUID().uuidString
    var identifier:String { String(device.prefix(6)) }
    func disconnect() {
        device=UUID().uuidString;host="";code="";state="";offer=[:];text="";busy=false
    }
    func request(_ op:String,kind:String="",title:String="",data:String="",received:@escaping([String:Any])->Void={_ in}) {
        if busy {return}
        let parsed=URLComponents(string:code.trimmingCharacters(in:.whitespacesAndNewlines))
        func param(_ name:String)->String { parsed?.queryItems?.first(where:{$0.name==name})?.value ?? "" }
        let ip=param("ip"), pin=param("pin"),key=param("key")
        let bytes=ip.components(separatedBy:".").compactMap{UInt8($0)}
        guard parsed?.scheme=="vanta", parsed?.host=="pair", bytes.count==4,
              bytes.map({String($0)}).joined(separator:".")==ip,
              bytes[0]==10 || (bytes[0]==192 && bytes[1]==168) || (bytes[0]==172 && (16...31).contains(bytes[1])),
              let port=UInt16(param("port")),port>1023,
              pin.count==64, pin.allSatisfy({$0.isHexDigit}),key.count==64,key.allSatisfy({$0.isHexDigit}),
              let url=URL(string:"https://\(ip):\(port)/pulse") else {state="invalid";return}
        if data.utf8.count>5600000 {state="limit";return}
        let client=device
        var req=URLRequest(url:url)
        req.httpMethod="POST"
        req.setValue("application/json",forHTTPHeaderField:"Content-Type")
        let packet:[String:Any]=["client":client,"name":"VANTA · Apple","key":key,"op":op,"kind":kind,"title":String(title.prefix(96)),"data":data,"seq":offer["seq"] as? Int ?? 0]
        req.httpBody=try? JSONSerialization.data(withJSONObject:packet,options:.withoutEscapingSlashes)
        let config=URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest=12;config.httpCookieStorage=nil;config.urlCache=nil
        let net=URLSession(configuration:config,delegate:PairTrust(pin),delegateQueue:nil)
        busy=true;host=ip
        net.dataTask(with:req){ bytes,_,_ in
            defer {net.finishTasksAndInvalidate()}
            DispatchQueue.main.async {
                guard client==self.device else{return}
                self.busy=false
                guard let bytes,bytes.count<5800000,let packet=(try? JSONSerialization.jsonObject(with:bytes)) as? [String:Any] else { self.state="error";return }
                self.state=packet["state"] as? String ?? "error"
                self.offer=packet["offer"] as? [String:Any] ?? [:]
                if let p=packet["payload"] as? [String:Any] { received(p) }
            }
        }.resume()
    }
}

struct ConnectSheet:View {
    @ObservedObject var session:Session
    @ObservedObject var link:PulseLink
    @Environment(\.dismiss) var dismiss
    var ru:Bool
    @State private var note=""
    @State private var file=false
    func tr(_ en:String,_ rs:String)->String{ru ? rs:en}
    var status:String {
        switch link.state {
        case "paired":return tr("Connected","Подключено")
        case "pending":return tr("Approve the device on Windows, then refresh.","Подтвердите устройство на ПК и обновите.")
        case "sent":return tr("Waiting for the recipient","Ожидание получателя")
        case "busy":return tr("Another item is pending","Есть непринятая передача")
        case "limit":return tr("Limit is 4 MiB","Ограничение 4 МиБ")
        case "":return tr("Only pair with your own PC.","Подключайтесь только к своему ПК.")
        default:return tr("Check the pairing link and Wi-Fi.","Проверьте ссылку и Wi-Fi.")
        }
    }
    func accept(_ item:[String:Any]) {
        guard let kind=item["kind"] as? String,let raw=item["data"] as? String else{return}
        switch kind {
        case "text":link.text=raw
        case "link":if let url=URL(string:raw),Address.valid(url){dismiss();session.open(url)}
        case "marks":
            if let list=try? JSONDecoder().decode([String].self,from:Data(raw.utf8)){
                for s in list.prefix(500) { if let u=URL(string:s),Address.valid(u),!session.bookmarks.contains(s){session.toggle(s)} }
            }
        case "file":
            if let bytes=Data(base64Encoded:raw),bytes.count<=4194304 {
                do {try bytes.write(to:Downloads.shared.destination(item["title"] as? String ?? "file"),options:.withoutOverwriting);Downloads.shared.refresh();link.text=tr("Saved to Downloads","Сохранено в загрузках")}
                catch {link.state="error"}
            }
        default: break
        }
    }
    var body:some View {
        NavigationStack {
            List {
                Section("Wi-Fi  /  \(link.host)") {
                    if !link.host.isEmpty { Text("ID  ·  \(link.identifier)").font(.headline.monospaced()) }
                    if link.host.isEmpty {
                        Text(tr("Scan the QR code in VANTA on Windows with Camera, or paste its link here.","Отсканируйте QR-код в VANTA на ПК камерой или вставьте ссылку."))
                        if let ip=URLComponents(string:link.code)?.queryItems?.first(where:{$0.name=="ip"})?.value {Text(verbatim:ip)}
                        SecureField("vanta://pair",text:$link.code).textInputAutocapitalization(.never).autocorrectionDisabled()
                    }
                    Text(status)
                    Button(link.host.isEmpty ? tr("Connect","Подключиться"):tr("Refresh","Обновить")){link.request("poll")}
                    if !link.host.isEmpty {
                        Button(tr("Disconnect","Отключиться"),role:.destructive){link.disconnect()}
                    }
                }
                if !link.offer.isEmpty {
                    Section(tr("Incoming","Входящая передача")) {
                        Text(link.offer["title"] as? String ?? "VANTA").lineLimit(3)
                        Text((link.offer["kind"] as? String ?? "")+" · "+String(link.offer["size"] as? Int ?? 0)+" B")
                        Button(tr("Accept","Принять")){link.request("take",received:accept)}
                        Button(tr("Decline","Отклонить"),role:.destructive){link.request("reject")}
                    }
                }
                if !link.text.isEmpty { Text(link.text).textSelection(.enabled) }
                if !link.host.isEmpty && ["paired","sent","busy","limit"].contains(link.state) && !session.active.secret {
                    Section(tr("Send to Windows","На компьютер")) {
                        Button(tr("Current tab","Текущая вкладка")){
                            link.request("send",kind:"link",title:session.active.title,data:session.active.location)
                        }.disabled(session.active.location.isEmpty)
                        TextField(tr("Text","Текст"),text:$note)
                        Button(tr("Send text","Отправить текст")){link.request("send",kind:"text",title:"Text",data:note)}.disabled(note.isEmpty)
                        Button(tr("Bookmarks","Закладки")){
                            if let data=try? JSONEncoder().encode(Array(session.bookmarks.prefix(500))) {link.request("send",kind:"marks",title:"Bookmarks",data:String(decoding:data,as:UTF8.self))}
                        }
                        Button(tr("File up to 4 MiB","Файл до 4 МиБ")){file=true}
                    }
                }
            }.disabled(link.busy).navigationTitle("VANTA Connect").navigationBarTitleDisplayMode(.inline)
                .toolbar { Button(tr("Done","Готово")){dismiss()} }
                .fileImporter(isPresented:$file,allowedContentTypes:[.data]) { value in
                    guard case let .success(url)=value else{return}
                    let access=url.startAccessingSecurityScopedResource()
                    defer { if access { url.stopAccessingSecurityScopedResource() } }
                    guard let handle=try? FileHandle(forReadingFrom:url) else {link.state="error";return}
                    defer {try? handle.close()}
                    guard let bytes=try? handle.read(upToCount:4194305),bytes.count<=4194304 else {link.state="limit";return}
                    link.request("send",kind:"file",title:url.lastPathComponent,data:bytes.base64EncodedString())
                }
        }
    }
}

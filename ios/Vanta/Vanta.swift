import CryptoKit
import Security
import UniformTypeIdentifiers
import SwiftUI
import Photos
import WebKit
import LocalAuthentication

@main
struct VantaApp: App {
    var body: some Scene {
        WindowGroup(for: RelayWindowSeed.self) { $seed in
            Browser(window: seed)
                .preferredColorScheme(.dark)
                .tint(Color(red:0.74,green:0.85,blue:1))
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
        if let shortcut = MirageSearch.shortcut(term) { return shortcut }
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

final class Page: NSObject, ObservableObject, Identifiable, WKNavigationDelegate, WKUIDelegate, UIGestureRecognizerDelegate {
    let id = UUID()
    var parentID: UUID?
    private var surface:WKWebView?
    var web:WKWebView {
        if let surface {return surface}
        let view=makeSurface()
        surface=view
        return view
    }
    @Published var pinned=false
    @Published var compact=false
    private var chromeTravel:CGFloat=0
    var idleSince=Date()
    var scrollY:CGFloat=0
    var live:Bool {surface != nil}
    func releaseSurface() {
        observations.removeAll()
        surface?.stopLoading()
        surface?.pauseAllMediaPlayback(completionHandler:nil)
        surface?.navigationDelegate=nil
        surface?.uiDelegate=nil
        menuOpen=false
        inlinePhoto=nil
        surface=nil
        back=false
        forward=false
        compact=false
        pending = !location.isEmpty
    }
    func sleepIfSafe(_ eligible:@escaping ()->Bool) {
        guard !secret,!pinned,!loading,!failed,let view=surface,view.window==nil,let before=view.url else{return}
        view.evaluateJavaScript("document.querySelector('input:not([type=hidden]),textarea,[contenteditable=true],iframe,video,audio')===null") { [weak self,weak view] value,_ in
            guard let self,let view,self.surface===view,view.window==nil,view.url==before,
                  !self.loading,!self.pinned,eligible(),value as? Bool == true else{return}
            self.scrollY=view.scrollView.contentOffset.y
            self.releaseSurface()
        }
    }
    private static let previews:NSCache<NSUUID,UIImage> = {
        let cache=NSCache<NSUUID,UIImage>()
        cache.countLimit=16
        cache.totalCostLimit=16*1024*1024
        return cache
    }()
    private var revision=0
    var thumbnail:UIImage? { Self.previews.object(forKey:id as NSUUID) }
    func clearPreview() {
        revision += 1
        Self.previews.removeObject(forKey:id as NSUUID)
    }
    func capture() {
        guard !secret,!pending,!location.isEmpty,let web=surface,web.window != nil,web.bounds.width>0,web.bounds.height>0 else{return}
        revision += 1
        let request=revision
        let options=WKSnapshotConfiguration()
        options.snapshotWidth=NSNumber(value: min(web.bounds.width, (web.bounds.width > 600 ? 640.0 : 416.0)/web.traitCollection.displayScale))
        options.afterScreenUpdates=false
        web.takeSnapshot(with:options) { [weak self] image,_ in
            guard let self,request==self.revision,let image,let bitmap=image.cgImage else{return}
            Self.previews.setObject(image,forKey:self.id as NSUUID,cost:bitmap.bytesPerRow*bitmap.height)
            self.objectWillChange.send()
        }
    }
    var resumePosition:(url:String,ratio:Double,seconds:Double)?
    // Per-page draft lives only in memory. It never enters session exports.
    var addressDraft: String?
    @Published var location = "" { didSet { if location != oldValue {clearPreview()} } }
    @Published var title = ""
    @Published var loading = false
    @Published var progress = 0.0
    @Published var back = false
    @Published var forward = false
    @Published var failed = false
    private var observations = [NSKeyValueObservation]()
    var newTab: ((URL) -> Void)?
    var preview: ((URL)->Void)?
    var origin:String {
        guard let u=URL(string:location), Address.valid(u),let host=u.host else{return ""}
        return "https://"+host.lowercased()+((u.port ?? 443)==443 ? "" : ":\(u.port!)")
    }
    var protectedSite:Bool {secret || !UserDefaults.standard.bool(forKey:"except:"+origin)}
    @Published var accent=Color(red:0.67,green:0.83,blue:1)
    func webView(_ view:WKWebView,contextMenuConfigurationForElement element:WKContextMenuElementInfo,completionHandler:@escaping(UIContextMenuConfiguration?)->Void){
        guard let u=element.linkURL,Address.valid(u),!secret,preview != nil else {completionHandler(nil);return}
        let ru=UserDefaults.standard.bool(forKey:"ru")
        let label=URLComponents(url:u,resolvingAgainstBaseURL:false)?.percentEncodedHost ?? u.host ?? ""
        completionHandler(UIContextMenuConfiguration(identifier:nil,previewProvider:{
            // Nothing loads until the user explicitly chooses Flow or Open.
            let summary=UIHostingController(rootView:GlideLinkPreview(host:label,url:u,ru:ru))
            summary.preferredContentSize=CGSize(width:320,height:170)
            return summary
        }){ [weak self] defaults in
            UIMenu(children:[UIAction(title:ru ? "Открыть в новой вкладке":"Open in new tab",image:UIImage(systemName:"plus.square.on.square")){_ in self?.newTab?(u)},
                UIAction(title:ru ? "Мини-окно Flow":"Preview in Flow",image:UIImage(systemName:"rectangle.inset.filled")){_ in self?.preview?(u)},
                UIAction(title:ru ? "Отправить через VANTA Link":"Send via VANTA Link",image:UIImage(systemName:"paperplane")){_ in self?.shareViaLink?(u)}]+defaults)
        })
    }

    let secret:Bool
    var shareViaLink: ((URL)->Void)?
    @Published var group=""
    var pending=false
    var finished:((String)->Void)?
    init(secret:Bool=false) {
        self.secret=secret
        super.init()
    }
    // WebKit can omit the callout on inline images. Leave links and remote
    // resources with WebKit and never ask the page to send us a file.
    @Published var inlinePhoto:Data?
    @Published var photoStatus=""
    private var menuOpen=false
    func webView(_ webView:WKWebView,contextMenuWillPresentForElement elementInfo:WKContextMenuElementInfo) {
        menuOpen=true
    }
    func webView(_ webView:WKWebView,contextMenuForElement elementInfo:WKContextMenuElementInfo,willCommitWithAnimator animator:UIContextMenuInteractionCommitAnimating) {
        guard !secret,let url=elementInfo.linkURL,Address.valid(url) else{return}
        animator.addCompletion { [weak self] in self?.preview?(url) }
    }
    func webView(_ webView:WKWebView,contextMenuDidEndForElement elementInfo:WKContextMenuElementInfo) {
        menuOpen=false
    }
    func gestureRecognizer(_ gestureRecognizer:UIGestureRecognizer,shouldRecognizeSimultaneouslyWith otherGestureRecognizer:UIGestureRecognizer)->Bool { true }
    @objc private func inlineImagePress(_ press:UILongPressGestureRecognizer) {
        guard press.state == .ended, !menuOpen, let view=surface, view.window != nil,
              !view.scrollView.isDragging, view.bounds.width>0 else {return}
        let at=press.location(in:view)
        guard view.bounds.height>0,view.bounds.contains(at) else{return}
        let x=at.x/view.bounds.width, y=at.y/view.bounds.height
        let script="""
        (() => {
          const v=window.visualViewport;
          const img=document.elementFromPoint(\(x)*v.width,\(y)*v.height);
          if (!(img instanceof HTMLImageElement) || img.closest('a,button') || !img.naturalWidth) return null;
          const s=img.currentSrc;
          if (!s || s.length>6291456 || !/^data:image[/](png|jpeg|gif|webp);base64,/i.test(s)) return null;
          return s.slice(s.indexOf(',')+1);
        })()
        """
        let url=view.url
        view.evaluateJavaScript(script,in:nil,in:.defaultClient) { [weak self,weak view] result in
            guard let self,let view,self.surface===view,view.url==url,!self.menuOpen,
                  let window=view.window,window.rootViewController?.presentedViewController == nil,
                  case .success(let value)=result, let encoded=value as? String,
                  let data=Data(base64Encoded:encoded,options:.ignoreUnknownCharacters), !data.isEmpty else {return}
            self.inlinePhoto=data
        }
    }
    func saveInline(_ data:Data,ru:Bool) {
        Task { @MainActor in
            let status=await PHPhotoLibrary.requestAuthorization(for:.addOnly)
            guard status == .authorized || status == .limited else {
                photoStatus=ru ? "Разрешите добавлять фото в настройках VANTA." : "Allow VANTA to add photos in Settings."
                return
            }
            do {
                try await PHPhotoLibrary.shared().performChanges {
                    PHAssetCreationRequest.forAsset().addResource(with:.photo,data:data,options:nil)
                }
                photoStatus=ru ? "Изображение сохранено" : "Image saved"
            } catch {
                photoStatus=ru ? "Не удалось сохранить изображение" : "Could not save this image"
            }
        }
    }
    private func makeSurface()->WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.preferences.isElementFullscreenEnabled = true
        config.allowsPictureInPictureMediaPlayback = true
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        if secret {config.websiteDataStore = .nonPersistent()}
        let web = WKWebView(frame: .zero, configuration: config)
        web.allowsLinkPreview = !secret
        web.navigationDelegate = self
        web.uiDelegate = self
        if !secret {
            let press=UILongPressGestureRecognizer(target:self,action:#selector(inlineImagePress(_:)))
            press.minimumPressDuration=0.6
            press.cancelsTouchesInView=false
            press.delegate=self
            web.addGestureRecognizer(press)
        }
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
        observations.append(web.scrollView.observe(\.contentOffset,options:[.old,.new]) { [weak self] scroll,change in
            guard let self,scroll.isDragging,let old=change.oldValue?.y else{return}
            let y=scroll.contentOffset.y
            let delta=y-old
            guard abs(delta)<100, y<=max(0,scroll.contentSize.height-scroll.bounds.height) else{return}
            if delta*self.chromeTravel<0 {self.chromeTravel=0}
            self.chromeTravel += delta
            if y<24 || self.chromeTravel < -14 {
                if self.compact { self.compact=false }
                self.chromeTravel=0
            } else if y>80 && self.chromeTravel>24 && !self.compact &&
                        scroll.contentSize.height > scroll.bounds.height+168 {
                self.compact=true
                self.chromeTravel=0
            }
        })
        return web
    }

    func activate() {
        if pending, let url = URL(string:location) { visit(url) }
    }
    func refreshRules() {
        guard let user = surface?.configuration.userContentController else{return}
        user.removeAllContentRuleLists()
        if UserDefaults.standard.object(forKey:"shield") as? Bool == false { return }
        if protectedSite,let filter = Page.filter { user.add(filter) }
    }
    static func hosts(_ input:String)->[String] {
        Array(input.lowercased().split(whereSeparator:{$0.isWhitespace || $0==","}).map(String.init).filter {
            $0.count<=160 && $0.range(of:"^[a-z0-9-]+(\\.[a-z0-9-]+)+$",options:.regularExpression) != nil
        }.prefix(128))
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
        let hosts=["doubleclick.net","googlesyndication.com","google-analytics.com","hotjar.com","adnxs.com","clarity.ms","scorecardresearch.com","mc.yandex.ru","adsrvr.org","adfox.ru","connect.facebook.net","adservice.google.com","criteo.com","taboola.com","outbrain.com"] + hosts(UserDefaults.standard.string(forKey:"blockList") ?? "")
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
        if !pending {addressDraft=nil}
        pending=false
        compact=false
        failed=false
        location=address.absoluteString
        Page.prepare { [weak self] in
            guard let self,self.location==address.absoluteString else {return}
            let view=self.web
            self.refreshRules()
            view.load(URLRequest(url:address))
        }
    }
    func webView(_ view:WKWebView,didFinish navigation:WKNavigation!) {
        if let mark=resumePosition {
            resumePosition=nil
            if !secret,view.url?.absoluteString==mark.url {
                view.callAsyncJavaScript("scrollTo(0, Math.max(0,document.documentElement.scrollHeight-innerHeight)*ratio); const v=document.querySelector('video'); if(v&&seconds>0)v.currentTime=seconds",arguments:["ratio":mark.ratio,"seconds":mark.seconds],in:nil,in:.defaultClient,completionHandler:nil)
            }
        }
        accent=Color(uiColor:view.themeColor ?? .systemTeal)
        if protectedSite && UserDefaults.standard.bool(forKey:"cookies") {
            view.evaluateJavaScript("(()=>{const e=document.querySelector('#onetrust-reject-all-handler,#CybotCookiebotDialogBodyButtonDecline,#didomi-notice-disagree-button');if(e?.tagName==='BUTTON'&&e.offsetWidth&&e.offsetHeight&&!e.disabled&&!e.form){e.click();return true}return false})()",in:nil,in:.defaultClient,completionHandler:nil)
        }
        if scrollY>0 {view.scrollView.setContentOffset(CGPoint(x:0,y:scrollY),animated:false);scrollY=0}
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
            if url.host != webView.url?.host || url.port != webView.url?.port {
                let controller=webView.configuration.userContentController
                controller.removeAllContentRuleLists()
                let key="except:https://"+(url.host?.lowercased() ?? "")+((url.port ?? 443)==443 ? "" : ":\(url.port!)")
                if UserDefaults.standard.object(forKey:"shield") as? Bool != false,secret || !UserDefaults.standard.bool(forKey:key),let rule=Page.filter {controller.add(rule)}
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
    @Published var grid=false
    @Published var peek:Page?
    func preview(_ url:URL){
        guard !active.secret,Address.valid(url) else{return}
        let mini=Page(secret:true)
        mini.visit(url)
        peek=mini
    }
    @Published var searchTarget:UUID?
    @Published var showConnect = false
    var sharingURL:URL?
    @Published var showTrails = false
    @Published var closedBranch = [RelaySnapshot]()
    var sendRoot: UUID?
    let independent: Bool
    let link = PulseLink()
    @Published var closed = [[String:String]]()
    @Published var lockError=false
    @Published var offline:[Article]=Article.load()
    func feedback(){
        if UserDefaults.standard.object(forKey:"touch") as? Bool != false {UISelectionFeedbackGenerator().selectionChanged()}
    }
    func trim(_ force:Bool=false) {
        let eco=UserDefaults.standard.bool(forKey:"eco") || ProcessInfo.processInfo.isLowPowerModeEnabled
        for p in tabs where p !== active && p.live && (force || Date().timeIntervalSince(p.idleSince) > (eco ? 60 : 300)) {
            p.sleepIfSafe { [weak self,weak p] in self?.active !== p }
        }
    }
    func authenticate(_ success:@escaping ()->Void) {
        let auth=LAContext()
        auth.localizedFallbackTitle=""
        guard auth.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,error:nil) else{lockError=true;return}
        auth.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,localizedReason:"VANTA · Private tabs") { ok,_ in
            DispatchQueue.main.async {
                if ok && UIApplication.shared.applicationState != .background {success()}
            }
        }
    }
    func mode(_ secret:Bool) {
        guard secret != active.secret else{return}
        let apply={ [weak self] in
            guard let self else{return}
            if let other=self.tabs.last(where:{$0.secret==secret}) {self.switchTo(other)}
            else {self.open(secret:secret)}
        }
        if secret && UserDefaults.standard.bool(forKey:"bio") {authenticate(apply)}
        else {apply()}
    }
    func pin(_ page:Page) {
        guard let i=tabs.firstIndex(where:{$0===page}) else{return}
        tabs.remove(at:i)
        page.pinned.toggle()
        tabs.insert(page,at:tabs.prefix(while:{$0.pinned}).count)
        feedback();save()
    }
    func move(_ raw:String,to page:Page)->Bool {
        guard page.secret==active.secret else{return false}
        guard let src=tabs.firstIndex(where:{$0.id.uuidString==raw && $0.secret==page.secret && $0.pinned==page.pinned}),
              let dst=tabs.firstIndex(where:{$0===page}),src != dst else{return false}
        let p=tabs.remove(at:src)
        tabs.insert(p,at:dst)
        feedback();save()
        return true
    }
    // Open a dropped link next to its target without replacing that page.
    func dropLink(_ url:URL, beside page:Page) -> Bool {
        guard Address.valid(url), page.secret == active.secret,
              tabs.contains(where: { $0 === page }) else { return false }
        let item = Page(secret:page.secret)
        item.group = page.group
        if !page.secret { item.parentID = page.id }
        append(item)
        if let i = tabs.firstIndex(where: { $0 === page }) {
            let position = max(i + 1, tabs.prefix(while: { $0.pinned }).count)
            tabs.removeLast()
            tabs.insert(item, at:position)
        }
        item.visit(url)
        grid = false
        save()
        return true
    }
    func adjacent(_ delta:Int)->Page? {
        let list=visibleTabs
        guard let i=list.firstIndex(where:{$0===active}),list.indices.contains(i+delta) else{return nil}
        return list[i+delta]
    }
    func step(_ delta:Int){
        if let next=adjacent(delta){switchTo(next)}
    }
    func reopen(){
        guard !active.secret,let row=closed.popLast() else{return}
        open(row["url"].flatMap {URL(string:$0)},group:row["group"] ?? "")
        if row["pin"]=="1" {pin(active)}
    }
    func closeMode() {
        let mode=active.secret
        let closing=visibleTabs
        for p in closing where p !== active {close(p)}
        if active.secret==mode {close(active)}
    }
    init(window: RelayWindowSeed? = nil) {
        independent = window != nil
        active = Page()
        if let window {
            append(active)
            if let raw = window.url, let url = URL(string:raw), Address.valid(url) { active.visit(url) }
            return
        }
        let defaults = UserDefaults.standard
        let saved = defaults.dictionary(forKey:"continuum.session")
        let rows = saved?["tabs"] as? [[String:String]] ?? defaults.array(forKey:"pulse.tabs") as? [[String:String]] ?? []
        let current = saved?["current"] as? Int ?? defaults.integer(forKey:"pulse.current")
        var restored = [Int: Page]()
        for (index, record) in rows.enumerated() {
            guard let str = record["url"], let url = URL(string: str), Address.valid(url) else { continue }
            let page = Page()
            page.group = record["group"] ?? ""
            page.pinned = record["pin"]=="1"
            page.title = record["title"] ?? ""
            page.location = str
            page.pending = true
            restored[index] = page
            append(page, activate:false)
        }
        for (index, page) in restored {
            if let parent = Int(rows[index]["parent"] ?? ""), parent != index { page.parentID = restored[parent]?.id }
        }
        if tabs.isEmpty { append(active) }
        active = restored[current] ?? tabs[0]
        active.activate()
    }
    func save() {
        guard !independent else { return }
        let normal = tabs.filter { !$0.secret && !$0.location.isEmpty }
        let defaults = UserDefaults.standard
        let previous = defaults.dictionary(forKey:"continuum.session")?["current"] as? Int ?? 0
        let index = normal.firstIndex(where:{$0 === active}) ?? min(previous,max(0,normal.count-1))
        let lookup = Dictionary(uniqueKeysWithValues: normal.enumerated().map { ($0.element.id, $0.offset) })
        let rows = normal.map { ["parent":String($0.parentID.flatMap { lookup[$0] } ?? -1), "url":$0.location, "title":String($0.title.prefix(256)), "group":$0.group,"pin":$0.pinned ? "1":"0"] }
        defaults.set(["current":index,"tabs":rows] as [String:Any],forKey:"continuum.session")
        if defaults.object(forKey:"pulse.tabs") != nil {
            defaults.removeObject(forKey:"pulse.tabs")
            defaults.removeObject(forKey:"pulse.current")
        }
    }
    func append(_ page: Page, activate:Bool = true) {
        page.preview = { [weak self,weak page] url in
            guard let page,self?.active===page else{return}
            self?.preview(url)
        }
        page.shareViaLink = { [weak self,weak page] url in
            guard let self,let page,self.active===page,!page.secret,RelayNode.safe(url.absoluteString) else{return}
            self.sharingURL=url
            self.showConnect=true
        }
        page.newTab = { [weak self,weak page] url in
            guard let page,self?.active===page else { return }
            self?.open(url, secret:page.secret, group:page.group, parent:page)
        }
        page.finished = { [weak self, weak page] url in
            guard let self, let page, !page.secret, self.tabs.contains(where:{$0 === page}) else { return }
            self.history = UserDefaults.standard.stringArray(forKey:"history") ?? []
            self.history.removeAll { $0 == url }
            self.history.insert(url,at:0)
            self.history = Array(self.history.prefix(200))
            UserDefaults.standard.set(self.history,forKey:"history")
            self.save()
        }
        if activate && active !== page && tabs.contains(where:{$0 === active}) {active.capture();active.idleSince=Date()}
        tabs.append(page)
        if activate { active = page }
    }
    var visibleTabs:[Page] { tabs.filter{$0.secret==active.secret} }
    func switchTo(_ page:Page) {
        guard tabs.contains(where:{$0 === page}) else{return}
        if page.secret {peek=nil}
        if active === page {page.activate();return}
        if active !== page && tabs.contains(where:{$0 === active}) {active.capture();active.idleSince=Date();feedback()}
        active = page
        page.activate()
        save()
    }
    func open(_ url: URL? = nil, secret: Bool = false, group:String = "", parent:Page? = nil) {
        if secret {peek=nil}
        let page = Page(secret: secret)
        page.group = group
        if !secret, let parent, !parent.secret { page.parentID = parent.id }
        append(page)
        if let url { page.visit(url) }
        save()
    }
    func close(_ page: Page) {
        guard let index = tabs.firstIndex(where: { $0 === page }) else { return }
        if !page.secret {
            for child in tabs where child.parentID == page.id { child.parentID = page.parentID }
            closed.append(["url":page.location,"group":page.group,"pin":page.pinned ? "1":"0"])
            if closed.count>12 {closed.removeFirst()}
        }
        feedback()
        page.clearPreview()
        page.addressDraft=nil
        page.newTab=nil
        page.releaseSurface()
        tabs.remove(at:index)
        if tabs.isEmpty { open() }
        else if active === page {
            let neighbor=tabs.dropFirst(index).first(where:{$0.secret==page.secret}) ?? tabs.last(where:{$0.secret==page.secret})
            if let neighbor {switchTo(neighbor)}
            else if page.secret,let normal=tabs.last {switchTo(normal)}
            else {open()}
        }
        save()
    }
    func toggle(_ url: String) {
        guard !url.isEmpty else { return }
        bookmarks = UserDefaults.standard.stringArray(forKey:"bookmarks") ?? []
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
    @Environment(\.accessibilityReduceMotion) private var quiet
    var body: some View {
        HStack(spacing: 0) {
            Button {
                session.switchTo(page)
            } label: {
                if page.pinned { Image(systemName:"pin.fill").font(.caption).foregroundStyle(.mint) }
                if page.secret { Image(systemName:"lock.fill").font(.caption) }
                if !page.group.isEmpty { Text(page.group).font(.caption).lineLimit(1).frame(maxWidth:64) }
                Text(page.title.isEmpty ? (URL(string: page.location)?.host ?? (ru ? "Новая вкладка" : "New tab")) : page.title)
                    .font(.subheadline).lineLimit(1).frame(width: 116, height: 44, alignment: .leading)
            }
            .dropDestination(for:URL.self) {urls,_ in
                guard urls.count == 1, let url=urls.first else{return false}
                return session.dropLink(url,beside:page)
            }
            Button { session.close(page) } label: {
                Image(systemName: "xmark").font(.caption).frame(width: 44, height: 44)
            }.accessibilityLabel(ru ? "Закрыть" : "Close")
        }
        .padding(.leading, 14)
        .foregroundStyle(session.active === page ? Color.white : Color.secondary)
        .background {
            if session.active === page {
                Color.clear.glassSurface(Capsule(),tint:page.accent.opacity(0.17)).allowsHitTesting(false)
                    .transition(.opacity)
            }
        }
        .animation(quiet ? nil:.easeOut(duration:0.14),value:session.active===page)
    }
}

// Keep taps exclusive with horizontal drags, even when a short drag ends
// inside the same card. A vertical gesture belongs to the enclosing scroll view.
private struct CardTouchSurface:UIViewRepresentable {
    let title:String
    let choose:()->Void
    let drag:(CGFloat)->Void
    let finish:(CGFloat,CGFloat)->Void
    let pull:(CGFloat)->Void
    let releasePull:(CGFloat,CGFloat)->Void
    let menu:()->UIMenu

    final class Surface:UIView,UIGestureRecognizerDelegate,UIContextMenuInteractionDelegate {
        var actions:CardTouchSurface?
        private var pulling = false
        private var direction:CGFloat = 1
        override init(frame:CGRect) {
            super.init(frame:frame)
            backgroundColor = .clear
            isAccessibilityElement=true
            accessibilityIdentifier="tabCard"
            accessibilityTraits = .button
            let pan=UIPanGestureRecognizer(target:self,action:#selector(moved(_:)))
            pan.maximumNumberOfTouches=1
            pan.delegate=self
            let tap=UITapGestureRecognizer(target:self,action:#selector(openCard))
            tap.require(toFail:pan)
            addGestureRecognizer(pan)
            addGestureRecognizer(tap)
            // Attach the press menu directly to the hit surface. A SwiftUI
            // contextMenu above this view can intercept ordinary taps.
            addInteraction(UIContextMenuInteraction(delegate:self))
        }
        func contextMenuInteraction(_ interaction:UIContextMenuInteraction,configurationForMenuAtLocation location:CGPoint) -> UIContextMenuConfiguration? {
            UIContextMenuConfiguration(identifier:nil,previewProvider:nil) { [weak self] _ in
                self?.actions?.menu()
            }
        }
        required init?(coder:NSCoder) {return nil}
        @objc private func openCard() {actions?.choose()}
        override func accessibilityActivate()->Bool {openCard();return true}
        override func gestureRecognizerShouldBegin(_ gesture:UIGestureRecognizer)->Bool {
            guard let pan=gesture as? UIPanGestureRecognizer else{return true}
            let velocity=pan.velocity(in:window)
            let startY=pan.location(in:self).y-pan.translation(in:self).y
            pulling=startY<52 && abs(velocity.y)>abs(velocity.x)*1.3
            direction=velocity.y<0 ? -1:1
            return pulling || abs(velocity.x)>abs(velocity.y)*1.3
        }
        func gestureRecognizer(_ gesture:UIGestureRecognizer,shouldBeRequiredToFailBy other:UIGestureRecognizer)->Bool {
            // Only own the top grabber and horizontal swipes. All other
            // vertical movement falls through to the grid scroll view.
            gesture is UIPanGestureRecognizer && other.view is UIScrollView
        }
        @objc private func moved(_ pan:UIPanGestureRecognizer) {
            let d=pan.translation(in:window)
            if pulling {
                switch pan.state {
                case .began,.changed:actions?.pull(direction*max(0,d.y*direction))
                case .ended:actions?.releasePull(max(0,d.y*direction),pan.velocity(in:window).y*direction)
                case .cancelled,.failed:actions?.releasePull(0,0)
                default:break
                }
                return
            }
            switch pan.state {
            case .began,.changed:actions?.drag(d.x)
            case .ended where abs(d.x)>abs(d.y)*1.3:
                actions?.finish(d.x,pan.velocity(in:window).x)
            case .ended,.cancelled,.failed:actions?.finish(0,0)
            default:break
            }
        }
    }
    func makeUIView(context:Context)->Surface {Surface(frame:.zero)}
    func updateUIView(_ view:Surface,context:Context) {
        view.actions=self
        view.accessibilityLabel=title
    }
}

private struct ActiveBounds:PreferenceKey {
    static var defaultValue:CGRect? {nil}
    static func reduce(value:inout CGRect?,nextValue:()->CGRect?) {value=nextValue() ?? value}
}
struct TabCard: View {
    @ObservedObject var page:Page
    let current:Bool
    let ru:Bool
    let width:CGFloat
    let stageSize:CGSize
    let choose:(CGRect)->Void
    let menu:()->UIMenu
    let close:()->Void
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var offset:CGFloat = 0
    @State private var closing=false
    @State private var crossed=false
    @AppStorage("touch") private var touchEnabled=true
    @State private var travel:CGFloat=0
    @State private var source=CGRect.zero
    @AppStorage("tiles") private var tiles23=true

    private var host:String { URL(string:page.location)?.host ?? "" }
    private var title:String {
        page.title.isEmpty ? (host.isEmpty ? (ru ? "Новая вкладка":"New tab") : host) : page.title
    }
    private func settle(_ distance:CGFloat,_ speed:CGFloat) {
        guard !closing else{return}
        crossed=false
        guard MirageGesture.dismisses(distance,width:width,speed:speed) else {
            withAnimation(reduce ? nil:.spring(response:0.24,dampingFraction:0.84)) {offset=0}
            return
        }
        closing=true
        if reduce {close();return}
        withAnimation(.easeOut(duration:0.18)) {offset=distance<0 ? -width*1.25:width*1.25}
        DispatchQueue.main.asyncAfter(deadline:.now()+0.18) {close()}
    }
    @ViewBuilder private var preview:some View {
        if page.secret {
            VStack(spacing:10) {
                Image(systemName:"lock.fill").font(.title2)
                Text(ru ? "Приватная":"Private").font(.caption.weight(.medium))
            }.foregroundStyle(.mint)
        } else if let image=page.thumbnail {
            Image(uiImage:image).resizable().scaledToFill()
                .frame(width:width,height:width*1.36,alignment:.top)
        } else if !host.isEmpty {
            VStack(spacing:12) {
                Image(systemName:"globe").font(.title2).foregroundStyle(.mint)
                Text(verbatim:host).font(.caption).lineLimit(2).padding(.horizontal,10)
            }
        } else {
            PulseBackground(still:true)
            VStack(alignment:.leading,spacing:width*0.045){
                HStack(spacing:4){
                    Image("Mark").resizable().scaledToFit().frame(width:width*0.085,height:width*0.085)
                    Text("VANTA").font(.system(size:width*0.05,weight:.semibold)).tracking(1)
                    Spacer()
                }
                if tiles23 {
                    VStack(alignment:.leading,spacing:width*0.045){
                        Text(ru ? "Избранное":"Favorites").font(.system(size:width*0.068,weight:.bold))
                        HStack(spacing:width*0.04){
                            ForEach([Color.blue,Color.red,Color(white:0.21),Color.indigo],id:\.self) {color in
                                RoundedRectangle(cornerRadius:width*0.04).fill(color.gradient)
                            }
                        }.frame(height:width*0.15)
                    }.padding(width*0.055).background(.white.opacity(0.13),in:RoundedRectangle(cornerRadius:width*0.085))
                }
                Spacer()
                Label(ru ? "Начать поиск":"Search the web",systemImage:"magnifyingglass")
                    .font(.system(size:width*0.053)).padding(.horizontal,10).padding(.vertical,6)
                    .background(.black.opacity(0.45),in:Capsule()).frame(maxWidth:.infinity)
            }.padding(width*0.06).padding(.bottom,width*0.1)
        }
    }
    var body:some View {
        let frame=GlideCard.rect(from:source,in:stageSize,travel:reduce || page.secret ? 0 : travel)
        let zoom=source.width>0 ? frame.width/source.width : 1
        let raised=zoom>1
        let shape=RoundedRectangle(cornerRadius:21,style:.continuous)
        ZStack {
            VStack(spacing:8) {
                ZStack {
                    Color(white:0.052)
                    preview
                }.frame(width:width,height:width*1.36)
                    .clipShape(shape)
                    .overlay(shape.strokeBorder(current ? Color(red:0.73,green:0.83,blue:1) : Color.white.opacity(0.18),lineWidth:current ? 2:1))
                HStack(spacing:5) {
                    Image(systemName:page.secret ? "lock.fill" : (host.isEmpty ? "square.grid.3x3.fill":"globe"))
                        .foregroundStyle(current ? Color.mint:Color.secondary)
                    Text(verbatim:title).lineLimit(1)
                }.font(.subheadline.weight(.medium)).frame(width:width)
                    .opacity(raised ? 0:1)
            }.accessibilityHidden(true)
        }.overlay(alignment:.top) {
            Capsule().fill(.white.opacity(0.8)).frame(width:34,height:4)
                .shadow(color:.black.opacity(0.65),radius:2).padding(.top,10).allowsHitTesting(false)
        }
        .scaleEffect(zoom,anchor:.topLeading)
        .offset(x:frame.minX-source.minX,y:frame.minY-source.minY)
        .overlay {
            GeometryReader { proxy in
                Color.clear.preference(key:ActiveBounds.self,value:current ? CGRect(origin:proxy.frame(in:.named("tabStage")).origin,size:CGSize(width:width,height:width*1.36)) : nil)
                CardTouchSurface(title:(ru ? "Перейти на вкладку, ":"Switch to ")+title,
                    choose:{
                        let rect=proxy.frame(in:.named("tabStage"))
                        choose(CGRect(origin:rect.origin,size:CGSize(width:width,height:width*1.36)))
                    },drag:{ distance in
                        let ready=MirageGesture.dismisses(distance,width:width,speed:0)
                        if ready && !crossed && touchEnabled { UISelectionFeedbackGenerator().selectionChanged() }
                        crossed=ready
                        offset=distance
                    },finish:settle,pull:{ distance in
                        guard !reduce,!page.secret else{return}
                        if travel==0 {
                            source=CGRect(origin:proxy.frame(in:.named("tabStage")).origin,
                                          size:CGSize(width:width,height:width*1.36))
                        }
                        travel=distance
                    },releasePull:{distance,speed in
                        if MirageGesture.opens(distance,velocity:speed) {
                            let rect=CGRect(origin:proxy.frame(in:.named("tabStage")).origin,
                                            size:CGSize(width:width,height:width*1.36))
                            choose(GlideCard.rect(from:rect,in:stageSize,travel:reduce || page.secret ? 0:travel))
                        } else {
                            withAnimation(reduce ? nil:.interactiveSpring(response:0.23,dampingFraction:0.9)){travel=0}
                        }
                    },menu:menu)
            }
        }
        .overlay(alignment:.topTrailing) {
            Button(action:close) {
                Image(systemName:"xmark").font(.system(size:12,weight:.bold))
                    .frame(width:25,height:25).background(.black.opacity(0.67),in:Circle()).overlay(Circle().strokeBorder(.white.opacity(0.23)))
                    .frame(width:44,height:44).contentShape(Rectangle())
            }.accessibilityLabel((ru ? "Закрыть вкладку, ":"Close tab, ")+title)
                .opacity(raised ? 0:1).allowsHitTesting(!raised)
        }
        .scaleEffect(reduce ? 1 : 1-min(0.055,abs(offset)/width*0.095),anchor:.top)
        .offset(x:offset)
        .zIndex(travel != 0 ? 2:0)
        .opacity(1-min(1,pow(Double(abs(offset)/width),1.35)))
        .allowsHitTesting(!closing)
    }
}

struct TabIndex:View {
    @ObservedObject var session:Session
    let ru:Bool
    let stageSize:CGSize
    @State private var query=""
    @State private var searching=false
    @FocusState private var focus:Bool
    let select:(Page,CGRect)->Void
    private func dismiss(){session.grid=false}
    @Environment(\.accessibilityReduceMotion) private var reduce
    @Environment(\.scenePhase) private var phase
    @State private var confirmClose=false
    private var isPrivate:Bool {session.active.secret}
    private var countLabel:String {
        let n=session.tabs.filter{!$0.secret}.count
        if !ru {return n==1 ? "1 tab":"\(n) tabs"}
        if (11...14).contains(n%100) {return "\(n) вкладок"}
        if n%10==1 {return "\(n) вкладка"}
        return (2...4).contains(n%10) ? "\(n) вкладки":"\(n) вкладок"
    }
    private func changeMode(_ secret:Bool) {
        guard secret != isPrivate else{return}
        focus=false
        query=""
        searching=false
        session.mode(secret)
    }
    private func add() {
        session.open(secret:isPrivate,group:session.active.group)
        dismiss()
    }
    private func circle(_ name:String,accent:Bool=false)->some View {
        Image(systemName:name).font(.system(size:19,weight:.semibold))
            .frame(width:46,height:46)
            .glassSurface(Circle(),tint:accent ? Color.blue.opacity(0.82):Color.white.opacity(0.09))
            .foregroundStyle(Color.white)
    }
    private var header:some View {
        HStack {
            Button {searching.toggle();query="";focus=searching} label:{
                circle(searching ? "xmark":"magnifyingglass")
            }.accessibilityLabel(searching ? (ru ? "Отмена":"Cancel") : (ru ? "Поиск вкладок":"Search tabs"))
            if searching {
                TextField(ru ? "Название, адрес или группа":"Title, address or group",text:$query)
                    .focused($focus).textInputAutocapitalization(.never).autocorrectionDisabled()
                    .submitLabel(.search).font(.subheadline)
            } else { Spacer() }
            if !isPrivate && !searching {
                Button {session.showTrails=true} label:{circle("point.3.connected.trianglepath.dotted")}
                    .accessibilityLabel("Trails").accessibilityIdentifier("openTrails")
            }
            if !isPrivate && !searching && !session.closed.isEmpty {
                Button {session.reopen();dismiss()} label:{circle("arrow.uturn.backward")}
                    .accessibilityLabel(ru ? "Отменить закрытие":"Undo close")
            }
            Menu {
                Button {session.pin(session.active)} label:{
                    Label(session.active.pinned ? (ru ? "Открепить":"Unpin tab"):(ru ? "Закрепить":"Pin tab"),systemImage:"pin")
                }
                Button {session.reopen();dismiss()} label:{
                    Label(ru ? "Вернуть вкладку":"Reopen closed tab",systemImage:"arrow.uturn.backward")
                }.disabled(isPrivate || session.closed.isEmpty)
                Button(role:.destructive){confirmClose=true} label:{
                    Label(ru ? "Закрыть все вкладки":"Close all tabs",systemImage:"trash")
                }
                Button(action:add) {Label(ru ? "Новая вкладка":"New tab",systemImage:"plus")}
                Button {changeMode(!isPrivate)} label:{
                    Label(isPrivate ? (ru ? "Обычные вкладки":"Regular tabs") : (ru ? "Приватные вкладки":"Private tabs"),systemImage:"lock")
                }
            } label:{circle("ellipsis")}.accessibilityLabel(ru ? "Ещё":"More")
        }
    }
    private var dock:some View {
        HStack(spacing:7) {
            Button(action:add) {circle("plus")}.accessibilityLabel(ru ? "Новая вкладка":"New tab").accessibilityIdentifier("gridNewTab")
            Picker(ru ? "Режим":"Mode",selection:Binding(get:{isPrivate},set:changeMode)) {
                Text(ru ? "Приватные":"Private").tag(true)
                Text(countLabel).tag(false)
            }.pickerStyle(.segmented).padding(5).glassSurface(Capsule())
            Button { dismiss() } label:{circle("checkmark",accent:true)}.accessibilityLabel(ru ? "Готово":"Done")
        }.prismGroup().frame(maxWidth:430)
    }
    private func tabMenu(_ page: Page) -> UIMenu {
        let label=page.pinned ? (ru ? "Открепить":"Unpin tab"):(ru ? "Закрепить":"Pin tab")
        var actions=[UIAction(title:label,image:UIImage(systemName:page.pinned ? "pin.slash":"pin")){_ in session.pin(page)}]
        if let url=URL(string:page.location),Address.valid(url) {
            actions.append(UIAction(title:ru ? "Дублировать":"Duplicate",image:UIImage(systemName:"plus.square.on.square")){_ in
                guard session.grid, session.active.secret==page.secret, session.tabs.contains(where:{$0===page}) else{return}
                session.open(url,secret:page.secret,group:page.group,parent:page)
                dismiss()
            })
            if !page.secret {
                actions.append(UIAction(title:ru ? "Открыть в Flow":"Open in Flow",image:UIImage(systemName:"rectangle.inset.filled")){_ in
                    guard session.grid,!session.active.secret else{return}
                    session.preview(url);dismiss()
                })
            }
        }
        actions.append(UIAction(title:ru ? "Закрыть вкладку":"Close tab",image:UIImage(systemName:"xmark"),attributes:.destructive){_ in session.close(page)})
        return UIMenu(children:actions)
    }
    var matches:[Page] {
        let needle=query.trimmingCharacters(in:.whitespacesAndNewlines)
        return session.visibleTabs.filter { page in
            let name=page.title.isEmpty && page.location.isEmpty ? (ru ? "Новая вкладка":"New tab") : page.title
            return needle.isEmpty || [name,page.location,page.group].contains(where:{$0.localizedCaseInsensitiveContains(needle)})
        }
    }
    var body:some View {
        VStack(spacing:10) {
            header.padding(.horizontal,16)
            GeometryReader { geo in
                let columns=max(2,min(5,Int(geo.size.width/206)))
                let width=max(1,(geo.size.width-32-CGFloat(columns-1)*14)/CGFloat(columns))
                ScrollViewReader { reader in
                    ScrollView {
                        LazyVGrid(columns:Array(repeating:GridItem(.fixed(width),spacing:14),count:columns),spacing:18) {
                            ForEach(matches) { page in
                                TabCard(page:page,current:session.active===page,ru:ru,width:width,stageSize:stageSize,choose:{
                                    rect in focus=false;select(page,rect)
                                },menu:{tabMenu(page)},close:{
                                    withAnimation(reduce ? nil:.easeInOut(duration:0.22)) {session.close(page)}
                                })
                                .draggable(page.id.uuidString)
                                .dropDestination(for:String.self){ids,_ in
                                    withAnimation(reduce ? nil:.easeInOut(duration:0.22)){
                                        session.move(ids.first ?? "",to:page)
                                    }
                                }
                                .id(page.id)
                            }
                        }.padding(.vertical,4)
                        if matches.isEmpty {
                            Text(ru ? "Вкладок не найдено":"No matching tabs").foregroundStyle(.secondary)
                        }
                    }.scrollDismissesKeyboard(.interactively)
                        .onAppear {reader.scrollTo(session.active.id,anchor:.center)}
                        .onChange(of:isPrivate) {_ in reader.scrollTo(session.active.id,anchor:.center)}
                }
            }
            dock.padding(.horizontal,12)
        }.padding(.vertical,8).foregroundStyle(.white)
        .background { ZStack {PulseBackground(still:true);Color.black.opacity(0.52)}.ignoresSafeArea() }
        .confirmationDialog(ru ? "Закрыть все вкладки в этом режиме?":"Close every tab in this mode?",isPresented:$confirmClose,titleVisibility:.visible) {
            Button(ru ? "Закрыть все":"Close all",role:.destructive){session.closeMode();query=""}
        }
        // Keep the live browser mounted for the zoom, but never let its text
        // or controls show between the cards.
        .background(Color(white:0.038).ignoresSafeArea())
        .overlay { if isPrivate && phase != .active {Color.black.ignoresSafeArea()} }
        #if targetEnvironment(simulator)
        .onAppear {
            guard ProcessInfo.processInfo.arguments.contains("-VantaTabsQA") else{return}
            let signal=URL(fileURLWithPath:NSTemporaryDirectory()).appendingPathComponent("tabs-visible")
            try? Data("ready".utf8).write(to:signal,options:.atomic)
        }
        #endif
    }
}

// Keep WebKit at its final layout size throughout the transition. The mask
// reveals the page from the selected thumbnail without stretching text.
private struct TabReveal: ViewModifier {
    let source: CGRect?
    let size: CGSize
    let expanded: Bool
    func body(content: Content) -> some View {
        let start = source ?? CGRect(origin: .zero, size: size)
        let small = source != nil && !expanded
        let ratio = max(0.01, start.width / max(1, size.width))
        let scale = small ? ratio : 1
        let height = small ? min(size.height,start.height / ratio) : size.height
        content
            .mask(alignment: .top) {
                RoundedRectangle(cornerRadius: small ? 21 / ratio : 0, style: .continuous)
                    .frame(width:size.width,height:height)
            }
            .scaleEffect(scale,anchor:.topLeading)
            .offset(x:small ? start.minX:0,y:small ? start.minY:0)
    }
}

private struct OverviewButton: View {
    @ObservedObject var session:Session
    let ru:Bool
    var body:some View {
        let count=session.visibleTabs.count
        Button {
            session.peek=nil
            session.feedback()
            session.active.capture()
            session.grid=true
        } label:{
            Text(count>99 ? "99+" : String(count))
                .font(.system(size:13,weight:.semibold,design:.rounded))
                .monospacedDigit().minimumScaleFactor(0.72).lineLimit(1)
                .frame(width:22,height:22)
                .overlay(RoundedRectangle(cornerRadius:6).stroke(lineWidth:1.6))
                .frame(width:44,height:44).contentShape(Rectangle())
        }
        .accessibilityLabel(ru ? "Все вкладки":"All tabs")
        .accessibilityValue(String(count))
        .accessibilityIdentifier("tabOverview")
        .keyboardShortcut("o",modifiers:[.command,.shift])
        .accessibilityHidden(session.grid)
    }
}

struct Browser: View {
    @Environment(\.scenePhase) private var phase
    @AppStorage("oled") private var oled=false
    @StateObject private var session: Session
    init(window: RelayWindowSeed? = nil) {
        _session = StateObject(wrappedValue: Session(window:window))
    }
    @StateObject private var updates = MirageUpdates()
    @AppStorage("mirage.checkIPA") private var automatic = false
    @State private var pull = MiragePull()
    @AppStorage("ru") private var ru = Locale.preferredLanguages.first?.hasPrefix("ru") ?? false
    @Environment(\.accessibilityReduceMotion) private var quiet
    @State private var folding=false
    @State private var folded=false
    @State private var cardBounds:CGRect?
    @State private var stageWidth:CGFloat=1
    @State private var flight:CGRect?
    @State private var expanded=false
    private var tablet:Bool { UIDevice.current.userInterfaceIdiom == .pad }

    private func select(_ page:Page,_ rect:CGRect) {
        guard flight==nil,session.grid,session.active.secret==page.secret,
              session.tabs.contains(where:{$0===page}) else{return}
        if session.active===page {session.feedback()}
        session.switchTo(page)
        if quiet || rect.width<1 || page.secret {
            session.grid=false
            return
        }
        // The card stays in place during the first layout pass.
        expanded=false
        flight=rect
    }
    private var content:some View {
        VStack(spacing:0) {
            if tablet { strip }
            PageView(page:session.active,session:session,ru:$ru,pull:pull).id(session.active.id)
        }
        .background((oled ? Color.black:Color(red:0.038,green:0.045,blue:0.067)).ignoresSafeArea())
        .overlay {
            if let mini=session.peek,!session.active.secret {
                FlowPreview(page:mini,session:session).id(mini.id).transition(.scale(scale:0.9).combined(with:.opacity))
            }
        }
        .animation(quiet ? nil:.easeOut(duration:0.23),value:session.peek?.id)
    }
    private var stage:some View {
        GeometryReader { geo in
            ZStack(alignment:.topLeading) {
                content.frame(width:geo.size.width,height:geo.size.height)
                    .modifier(MiragePullSurface(pull:pull,quiet:quiet,height:geo.size.height,topBar:UserDefaults.standard.object(forKey:"addressTop") as? Bool ?? tablet))
                    .modifier(TabReveal(source:folding ? cardBounds:flight,size:geo.size,expanded:folding ? !folded:expanded))
                    .opacity(folding ? (folded ? 0:1):(flight != nil && !expanded ? 0.28:1))
                    .zIndex(flight==nil && !folding ? 0:2)
                    .allowsHitTesting(!session.grid)
                    .accessibilityElement(children:.contain)
                    .accessibilityHidden(session.grid)
                if session.grid {
                    TabIndex(session:session,ru:ru,stageSize:geo.size,select:select)
                        .frame(width:geo.size.width,height:geo.size.height)
                        .opacity(expanded ? 0:1)
                        .onPreferenceChange(ActiveBounds.self){rect in if !folded {cardBounds=rect}}
                        .allowsHitTesting(flight==nil && !folding)
                        .zIndex(1)
                        .transition(quiet ? .identity:.opacity.combined(with:.scale(scale:0.975)))
                }
            }
            .onAppear {stageWidth=geo.size.width}
            .onChange(of:geo.size.width) {stageWidth=$0}
            .coordinateSpace(name:"tabStage")
            .animation(quiet || flight != nil ? nil : .easeOut(duration:0.21),value:session.grid)
        }
        .task(id:flight) {
            guard let from=flight else{return}
            do {
                await Task.yield()
                guard !Task.isCancelled,session.grid,flight==from else{return}
                let remaining = min(1, max(0, 1 - from.width / max(1, stageWidth)))
                let duration = (0.15 + 0.15 * Double(remaining)) * LumenTiming.factor
                withAnimation(quiet ? nil:.timingCurve(0.20,0.78,0.22,1,duration:duration)){expanded=true}
                if !quiet {try await Task.sleep(nanoseconds:UInt64(duration*1_000_000_000))}
                guard flight==from else{return}
                var t=Transaction()
                t.disablesAnimations=true
                withTransaction(t){session.grid=false;flight=nil;expanded=false}
            } catch {return}
        }
        .onChange(of:session.grid){shown in
            if !shown {
                pull.reset(quiet:true)
                flight=nil;expanded=false;folding=false;folded=false;cardBounds=nil
            } else if !quiet && !session.active.secret {
                folding=true
            } else {pull.reset(quiet:true)}
        }
        .task(id:folding){
            guard folding else{return}
            do {
                // ScrollViewReader may first need to reveal a card outside the viewport.
                try await Task.sleep(nanoseconds:45_000_000)
                guard cardBounds != nil && !session.active.secret else {pull.reset(quiet:true);folding=false;return}
                withAnimation(.timingCurve(0.23,0.82,0.28,1,duration:0.30)){pull.distance=0;folded=true}
                try await Task.sleep(nanoseconds:305_000_000)
                folding=false;folded=false
            }catch{return}
        }
    }
    private var strip:some View {
            HStack(spacing: 6) {
                Image("Mark").resizable().scaledToFit().frame(width: 25).padding(.leading, 12)
                ScrollViewReader { reader in
                    ScrollView(.horizontal, showsIndicators: false) {
                        LazyHStack(spacing: 3) {
                            ForEach(session.visibleTabs) { tab in
                                TabPill(page: tab, session: session, ru: ru)
                                    .draggable(tab.id.uuidString)
                                    .dropDestination(for:String.self){ ids,_ in
                                        guard ids.count == 1,let value=ids.first else{return false}
                                        if let url=URL(string:value),Address.valid(url) {return session.dropLink(url,beside:tab)}
                                        return session.move(value,to:tab)
                                    }.id(tab.id)
                            }
                        }
                    }.frame(height:46)
                    .onAppear {reader.scrollTo(session.active.id,anchor:.center)}
                    .onChange(of: session.active.id) { id in
                        withAnimation(quiet ? nil:.easeOut(duration: 0.18)) { reader.scrollTo(id, anchor: .center) }
                    }
                }
                OverviewButton(session:session,ru:ru)
                Button { session.open(secret:session.active.secret,group:session.active.group) } label: {
                    Image(systemName: "plus").frame(width: 44, height: 44)
                }.accessibilityLabel(ru ? "Новая вкладка" : "New tab").accessibilityIdentifier("newTab").keyboardShortcut("t").accessibilityHidden(session.grid)
                .dropDestination(for:URL.self){urls,_ in
                    guard urls.count == 1,let url=urls.first else{return false}
                    return session.dropLink(url,beside:session.active)
                }
            }.padding(.top, 4)
    }
    private var updatesAllowed:Bool {automatic && phase == .active && !session.active.secret}
    #if targetEnvironment(simulator)
    private func showInboxFixture() {
        guard let read=GlideMark(kind:"resume",value:"{\"url\":\"https://www.nasa.gov/international-space-station/\",\"ratio\":0.68,\"seconds\":0}"),
              let watch=GlideMark(kind:"resume",value:"{\"url\":\"https://science.nasa.gov/mission/webb/\",\"ratio\":0.21,\"seconds\":184}")
        else {preconditionFailure("Invalid test marks")}
        session.link.inbox=[read,watch]
        session.showConnect=true
    }
    #endif
    var body:some View {
        stage
        .environmentObject(updates)
        .task(id:updatesAllowed) {
            guard updatesAllowed else{return}
            await updates.check(automatic:true)
        }
        .onChange(of:session.active.id) {_ in pull.reset(quiet:true)}
        .task {
            while !Task.isCancelled {
                do {try await Task.sleep(nanoseconds:30_000_000_000)} catch {return}
                session.trim()
            }
        }
        .onReceive(NotificationCenter.default.publisher(for:UIApplication.didReceiveMemoryWarningNotification)){_ in session.trim(true)}
        .onChange(of:phase) { state in
            if state == .active {
                session.bookmarks=UserDefaults.standard.stringArray(forKey:"bookmarks") ?? []
                session.history=UserDefaults.standard.stringArray(forKey:"history") ?? []
            }
            if state == .background && session.active.secret && UserDefaults.standard.bool(forKey:"bio") {
                session.grid=false
                session.mode(false)
            }
        }
        .overlay {if session.active.secret && phase != .active {Color.black.ignoresSafeArea()}}
        #if targetEnvironment(simulator)
        .task {
            if ProcessInfo.processInfo.arguments.contains("-VantaInboxQA") {
                showInboxFixture()
                return
            }
            if ProcessInfo.processInfo.arguments.contains("-VantaImageQA") {
                let image=UIGraphicsImageRenderer(size:CGSize(width:240,height:240)).pngData { ctx in
                    UIColor.systemIndigo.setFill()
                    ctx.fill(CGRect(x:0,y:0,width:240,height:240))
                    UIColor.white.setFill()
                    ctx.fill(CGRect(x:72,y:72,width:96,height:96))
                }
                let base=URL(string:"https://photo.invalid/")!
                session.active.location=base.absoluteString
                let html="<meta name='viewport' content='width=device-width'><body style='margin:0'><img alt='VANTA test image' style='display:block;width:70%;height:auto;margin:40px auto' src='data:image/png;base64,"+image.base64EncodedString()+"'>"
                session.active.web.loadHTMLString(html,baseURL:base)
                return
            }
            // The disposable simulator takes the start screenshot first.
            // Keep the same process alive so a slow relaunch cannot capture SpringBoard.
            guard ProcessInfo.processInfo.arguments.contains("-VantaTabsQA") else { return }
            UserDefaults.standard.set(tablet ? 98:92,forKey:"continuum.sky")
            let temp=URL(fileURLWithPath:NSTemporaryDirectory())
            let signal=temp.appendingPathComponent("show-tabs")
            try? Data("ready".utf8).write(to:temp.appendingPathComponent("home-visible"),options:.atomic)
            for _ in 0..<480 {
                if Task.isCancelled {return}
                if FileManager.default.fileExists(atPath:signal.path) {
                    try? FileManager.default.removeItem(at:signal)
                    let original=session.active
                    original.addressDraft="pending search"
                    session.open()
                    let second=session.active
                    precondition(second.addressDraft == nil)
                    precondition(!session.dropLink(URL(string:"file:///not-a-link")!,beside:second))
                    precondition(!session.dropLink(URL(string:"https://name:pass@example.org")!,beside:second))
                    session.switchTo(original)
                    precondition(original.addressDraft=="pending search")
                    original.addressDraft=nil
                    session.switchTo(second)
                    session.pin(second)
                    precondition(session.visibleTabs.first===second && second.pinned)
                    session.pin(second)
                    precondition(session.move(second.id.uuidString,to:original))
                    session.open()
                    session.close(session.active)
                    session.reopen()
                    precondition(session.visibleTabs.count==3)
                    session.grid=true
                    for _ in 0..<400 {
                        if FileManager.default.fileExists(atPath:temp.appendingPathComponent("show-trails").path) {
                            let probe=Session(window:RelayWindowSeed(url:nil))
                            let root=probe.active
                            root.location="https://example.com/"
                            let child=Page(),leaf=Page(),hidden=Page(secret:true)
                            child.parentID=root.id;child.location="https://example.org/one"
                            leaf.parentID=child.id;leaf.location="https://example.net/two"
                            hidden.location="https://private.invalid"
                            for page in [child,leaf,hidden] {probe.append(page,activate:false)}
                            precondition(probe.trail().map(\.level)==[0,1,2])
                            let raw=probe.encodeTrail(root.id) ?? ""
                            precondition(!raw.contains("private") && RelayNode.decode(raw)?.map(\.parent)==[-1,0,1])
                            probe.closeTrail(child.id)
                            precondition(probe.tabs.count==2 && probe.closedBranch.count==2)
                            probe.restoreTrail()
                            precondition(probe.trail().map(\.level)==[0,1,2])
                            probe.active=hidden
                            precondition(probe.trail().isEmpty && probe.encodeTrail(root.id)==nil)
                            probe.closeTrail(root.id)
                            precondition(probe.tabs.count==4)
                            let pages=session.visibleTabs
                            pages[0].title=ru ? "Космическая станция":"Space station"
                            pages[1].title=ru ? "Экспедиции":"Expeditions"
                            pages[0].location="https://www.nasa.gov/international-space-station/"
                            pages[1].location="https://www.nasa.gov/"
                            pages[1].parentID=pages[0].id
                            pages[2].parentID=pages[1].id
                            session.showTrails=true
                            for _ in 0..<240 {
                                if FileManager.default.fileExists(atPath:temp.appendingPathComponent("show-inbox").path) {
                                    session.showTrails=false
                                    session.grid=false
                                    do {try await Task.sleep(nanoseconds:1_000_000_000)} catch {return}
                                    showInboxFixture()
                                    break
                                }
                                do {try await Task.sleep(nanoseconds:500_000_000)} catch {return}
                            }
                            return
                        }
                        do {try await Task.sleep(nanoseconds:500_000_000)} catch {return}
                    }
                    return
                }
                try? await Task.sleep(nanoseconds:500_000_000)
            }
        }
        #endif
        .onOpenURL { url in
            if url.scheme=="vanta",url.host=="search",!session.active.secret,!session.showConnect {
                session.grid=false
                session.open()
                session.searchTarget=session.active.id
                return
            }
            guard url.scheme=="vanta",url.host=="pair",!session.active.secret,!session.showTrails else{return}
            if session.showConnect {
                // A Share action can already have opened Link before the user
                // switches to Camera. Never displace a live or pending session.
                if session.link.host.isEmpty && session.link.code.isEmpty && !session.link.busy {
                    session.link.code=url.absoluteString
                }
                return
            }
            session.link.disconnect()
            session.link.code=url.absoluteString
            session.showConnect=true
        }
        .sheet(isPresented:$session.showTrails, onDismiss:{
            if session.sendRoot != nil && !session.active.secret {session.showConnect=true}
            else {session.sendRoot=nil}
        }) { RelayTrails(session:session, ru:ru) }
        .sheet(isPresented:$session.showConnect,onDismiss:{session.sendRoot=nil;session.sharingURL=nil}) {
            ConnectSheet(session:session,link:session.link,ru:ru)
        }
    }
}

private struct NeighborPreview:View {
    let page:Page
    let ru:Bool
    var body:some View {
        VStack(spacing:8) {
            if page.secret {
                Image(systemName:"lock.fill").frame(height:70)
            } else if let image=page.thumbnail {
                Image(uiImage:image).resizable().scaledToFill().frame(width:202,height:102,alignment:.top)
                    .clipped().clipShape(RoundedRectangle(cornerRadius:12))
            } else {Image("Mark").resizable().scaledToFit().frame(height:56)}
            Text(page.secret ? (ru ? "Приватная":"Private") : (page.title.isEmpty ? "VANTA":page.title))
                .font(.subheadline.weight(.semibold)).lineLimit(1).frame(width:202)
        }.padding(9).background(.regularMaterial,in:RoundedRectangle(cornerRadius:20))
            .shadow(color:.black.opacity(0.3),radius:14)
    }
}
private struct PrismDownloadRow: View {
    let file:GlideDownload
    var body: some View {
        HStack(spacing:12) {
            Image(systemName:file.image ? "photo":"doc")
                .frame(width:40,height:40).background(.secondary.opacity(0.12),in:RoundedRectangle(cornerRadius:12))
            VStack(alignment:.leading,spacing:4) {
                Text(verbatim:file.name).lineLimit(1).truncationMode(.middle)
                HStack {
                    Text(ByteCountFormatter.string(fromByteCount:Int64(file.bytes),countStyle:.file))
                    if let date=file.date { Text(date,style:.date) }
                }.font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
        }.padding(.vertical,4)
    }
}

// The glass and its rim never participate in hit testing. Keep a single
// material behind each group, including on earlier iOS and iPadOS versions.
private enum LumenTiming {
    static var factor:Double {
        switch UserDefaults.standard.object(forKey:"lumen.timing") as? Int {
        case 0: return 0.75
        case 2: return 1.24
        default: return 1
        }
    }
}

private struct GlassSurface<S: InsettableShape>: ViewModifier {
    @Environment(\.accessibilityReduceTransparency) private var solid
    @Environment(\.colorSchemeContrast) private var contrast
    @AppStorage("glide.material") private var material=3
    @AppStorage("eco") private var eco=false
    let shape: S
    let tint: Color
    let active: Bool

    @ViewBuilder private func surface(_ content: Content) -> some View {
        if solid || eco || contrast == .increased || material==2 {
            content.background(Color(white: material==2 ? 0.07:0.12), in: shape)
        } else if material==1 {
            content.background(tint, in: shape).background(.thickMaterial,in: shape)
        } else {
            #if compiler(>=6.2)
            if #available(iOS 26.0, *) {
                if material==3 {
                    content.background(Color.black.opacity(active ? 0.30:0.20),in:shape)
                        .glassEffect(.clear.tint(tint).interactive(),in:shape)
                } else {
                    content.glassEffect(.regular.tint(tint), in: shape)
                }
            } else {
                content.background(tint, in: shape).background(.ultraThinMaterial, in: shape)
            }
            #else
            content.background(tint, in: shape).background(.ultraThinMaterial, in: shape)
            #endif
        }
    }

    func body(content: Content) -> some View {
        let light = LinearGradient(
            colors: [.white.opacity(material==2 ? 0.22:0.48), .white.opacity(0.12), .white.opacity(0.045), .white.opacity(material==2 ? 0.14:0.32)],
            startPoint: .topLeading, endPoint: .bottomTrailing)
        return surface(content)
            .overlay {
                if material==3 && !solid && !eco && contrast != .increased {
                    shape.fill(LinearGradient(stops:[
                        .init(color:.white.opacity(active ? 0.23:0.16),location:0),
                        .init(color:.white.opacity(0.018),location:0.36),
                        .init(color:.clear,location:0.7),
                        .init(color:.cyan.opacity(0.11),location:1)
                    ],startPoint:.topLeading,endPoint:.bottomTrailing))
                    .allowsHitTesting(false)
                }
                shape.strokeBorder(light, lineWidth: contrast == .increased ? 2 : 1)
                    .allowsHitTesting(false)
                if active {
                    shape.strokeBorder(Color.mint.opacity(0.85), lineWidth: 2)
                        .allowsHitTesting(false)
                }
            }
    }
}

private extension View {
    func glassSurface<S: InsettableShape>(_ shape: S, tint: Color = .white.opacity(0.05),
                                         active: Bool = false) -> some View {
        modifier(GlassSurface(shape: shape, tint: tint, active: active))
    }
}

private extension View {
    @ViewBuilder func prismGroup() -> some View {
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) {
            GlassEffectContainer(spacing: 6) { self }
        } else { self }
        #else
        self
        #endif
    }
}

private struct GlideLinkPreview:View {
    let host:String
    let url:URL
    let ru:Bool
    var body:some View {
        VStack(alignment:.leading,spacing:12) {
            Label(ru ? "Адрес ссылки":"Link destination",systemImage:"link")
                .font(.caption.weight(.medium)).foregroundStyle(.secondary)
            Text(verbatim:host).font(.title3.weight(.semibold))
                .lineLimit(2).truncationMode(.middle)
            Text(verbatim:url.absoluteString).font(.footnote).foregroundStyle(.secondary)
                .lineLimit(2).truncationMode(.middle)
        }.padding(18).frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.leading)
            .background(.regularMaterial).preferredColorScheme(.dark)
    }
}

private final class GlideSendActivity: UIActivity {
    static let identifier=UIActivity.ActivityType(rawValue:"io.github.aqsyloo.vanta.send")
    let ru:Bool
    init(ru:Bool) {self.ru=ru;super.init()}
    override var activityType:UIActivity.ActivityType? {Self.identifier}
    override var activityTitle:String? {ru ? "На ПК через VANTA Link":"Send to PC via VANTA Link"}
    override var activityImage:UIImage? {UIImage(systemName:"paperplane")}
    override func canPerform(withActivityItems items:[Any])->Bool {
        guard let url=items.first as? URL else{return false}
        return RelayNode.safe(url.absoluteString)
    }
    override func perform(){activityDidFinish(true)}
}

private struct GlideShareSheet:UIViewControllerRepresentable {
    let url:URL
    let ru:Bool
    let finish:(Bool)->Void
    func makeUIViewController(context:Context)->UIActivityViewController {
        let vc=UIActivityViewController(activityItems:[url],applicationActivities:[GlideSendActivity(ru:ru)])
        vc.completionWithItemsHandler={type,success,_,_ in
            finish(success && type==GlideSendActivity.identifier)
        }
        return vc
    }
    func updateUIViewController(_ controller:UIActivityViewController,context:Context){}
}

struct PageView: View {
    @ObservedObject var page: Page
    @ObservedObject var session: Session
    @Binding var ru: Bool
    let pull: MiragePull
    @EnvironmentObject private var updates:MirageUpdates
    @State private var address = ""
    @GestureState private var tracking=false
    @State private var invalid = false
    @GestureState private var swipe:CGFloat=0
    @AppStorage("obsidianShortcut") private var shortcut=0
    @AppStorage("leftOverview") private var leftOverview=false
    @Environment(\.accessibilityReduceMotion) private var quietMotion
    @Environment(\.supportsMultipleWindows) private var supportsWindows
    @Environment(\.openWindow) private var openWindow
    @State private var showDownloads=false
    @State private var sharing=false
    @State private var shareURL:URL?
    @State private var viaLink=false
    @State private var noVideo=false
    @State private var showPulse = false
    @State private var showLibrary = false
    @FocusState private var focus: Bool
    @Environment(\.horizontalSizeClass) private var size

    private func tr(_ a: String, _ b: String) -> String { ru ? a : b }
    private func control(_ icon: String, _ label: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { Image(systemName: icon).frame(width: 44, height: 44) }.accessibilityLabel(label)
    }
    @AppStorage("glass") var glass=0.56
    @AppStorage("addressTop") private var addressTop = UIDevice.current.userInterfaceIdiom == .pad
    @AppStorage("compactPhoneBar") private var compactBar=true
    private var phone:Bool {UIDevice.current.userInterfaceIdiom != .pad}
    private var inline:Bool {phone && compactBar && !addressTop}
    private var backButton: some View {
        control("chevron.left",tr("Назад","Back")) { page.web.goBack() }
            .disabled(!page.back)
    }
    private var addButton:some View {
        control("plus",tr("Новая вкладка","New tab")){
            session.open(secret:page.secret,group:page.group)
        }.accessibilityIdentifier("newTab").keyboardShortcut("t").accessibilityHidden(session.grid)
    }
    private var libraryButton:some View {
        control("book",tr("Закладки","Bookmarks")){showLibrary=true}.disabled(page.secret)
    }
    @ViewBuilder private var shareButton:some View {
        if !page.secret,RelayNode.safe(page.location) {
            control("square.and.arrow.up",tr("Поделиться","Share")){beginShare()}
        }else if let url=URL(string:page.location),["http","https"].contains(url.scheme ?? "") {
            ShareLink(item:url) {Image(systemName:"square.and.arrow.up").frame(width:44,height:44)}
                .accessibilityLabel(tr("Поделиться","Share"))
        }else{
            control("square.and.arrow.up",tr("Поделиться","Share")){}.disabled(true)
        }
    }
    private func beginShare() {
        guard !page.secret,RelayNode.safe(page.location),let url=URL(string:page.location) else{return}
        viaLink=false
        shareURL=url
        sharing=true
    }
    private var overview:some View {
        OverviewButton(session:session,ru:ru).contextMenu {
            Button {session.open(secret:page.secret,group:page.group)} label:{
                Label(tr("Новая вкладка","New tab"),systemImage:"plus")
            }
            Button {session.mode(!page.secret)} label:{
                Label(page.secret ? tr("Обычные вкладки","Regular tabs"):tr("Приватные вкладки","Private tabs"),systemImage:"lock")
            }
            Button(role:.destructive){session.close(page)} label:{
                Label(tr("Закрыть вкладку","Close tab"),systemImage:"xmark")
            }
        }
    }
    @ViewBuilder private var quickControl:some View {
        if shortcut==1 {libraryButton}
        else if shortcut==2 {
            control("square.grid.2x2",tr("Инструменты","Tools")){showPulse=true}
        } else if shortcut==3 && !page.secret {
            control("arrow.down.circle",tr("Загрузки","Downloads")){showDownloads=true}
        } else if shortcut==4 && !page.secret {
            control("point.3.connected.trianglepath.dotted","Trails"){session.showTrails=true}
        } else if shortcut==5 && !page.secret {
            control("link","VANTA Link"){session.showConnect=true}
        } else if page.location.isEmpty && !page.back {addButton}
        else {backButton}
    }
    private func fullScreen() {
        // Keep playback in WebKit. A protected or cross-origin embedded player
        // can decline fullscreen, in which case leave its own controls intact.
        let script="""
        const videos = Array.from(document.querySelectorAll('video'));
        const video = videos.find(v=>!v.paused && !v.ended) || videos.find(v=>v.readyState > 0);
        if (!video) return false;
        if (document.fullscreenElement || video.webkitDisplayingFullscreen) return true;
        if (video.webkitSupportsFullscreen && video.webkitEnterFullscreen) {
            video.webkitEnterFullscreen();
            return true;
        }
        if (video.requestFullscreen) { await video.requestFullscreen(); return true; }
        return false;
        """
        page.web.callAsyncJavaScript(script,arguments:[:],in:nil,in:.defaultClient) { result in
            if case .success(let value)=result,value as? Bool == true {return}
            noVideo=true
        }
    }
    private func seek23(_ delta:Int){
        let script="(()=>{const v=[...document.querySelectorAll('video')].find(x=>!x.paused)||document.querySelector('video');if(v&&Number.isFinite(v.duration))v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+(\(delta))))})()"
        page.web.evaluateJavaScript(script,in:nil,in:.defaultClient,completionHandler:nil)
    }
    @ViewBuilder private var mirageMenu:some View {
        if !page.secret {
            if !phone && supportsWindows {
                Button {openWindow(value:RelayWindowSeed(url:page.location))} label:{
                    Label(tr("Открыть в новом окне","Open in new window"),systemImage:"macwindow.badge.plus")
                }.keyboardShortcut("n")
            }
            Button {session.showTrails=true} label:{Label("Trails",systemImage:"point.3.connected.trianglepath.dotted")}
            Button {session.showConnect=true} label:{Label("VANTA Link",systemImage:"link")}
            Button {showDownloads=true} label:{Label(tr("Загрузки","Downloads"),systemImage:"arrow.down.circle")}
        }
        if !page.secret,let release=updates.available {
            Link(destination:release.notes) {
                Label(tr("Обновить на GitHub","Update on GitHub")+" · "+release.tag_name,systemImage:"arrow.down.circle.fill")
            }
        }
        Button {page.compact=false;session.searchTarget=page.id} label:{
            Label(tr("Изменить адрес","Edit address"),systemImage:"pencil")
        }.keyboardShortcut("l")
        Button {session.mode(!page.secret)} label:{
            Label(page.secret ? tr("Обычные вкладки","Regular tabs"):tr("Приватные вкладки","Private tabs"),systemImage:page.secret ? "square.on.square":"lock.fill")
        }
    }
    private var pageMenu:some View {
        Menu {
            mirageMenu
            if shortcut != 0 && inline {backButton}
            if !page.location.isEmpty {
                Menu {
                    Button {fullScreen()} label:{Label(tr("Видео на весь экран","Full screen video"),systemImage:"arrow.up.left.and.arrow.down.right")}
                    Button {seek23(-10)} label:{Label(tr("Назад на 10 с","Back 10 seconds"),systemImage:"gobackward.10")}
                    Button {seek23(10)} label:{Label(tr("Вперёд на 10 с","Forward 10 seconds"),systemImage:"goforward.10")}
                } label:{Label(tr("Видео","Video"),systemImage:"play.rectangle")}
            }
            Button {showPulse=true} label:{Label(tr("Настройки и инструменты","Settings and tools"),systemImage:"gearshape")}
            Button {showLibrary=true} label:{Label(tr("Закладки","Bookmarks"),systemImage:"book")}.disabled(page.secret)
            Button {session.toggle(page.location)} label:{
                let marked=session.bookmarks.contains(page.location)
                Label(marked ? tr("Убрать из избранного","Remove favorite"):tr("В избранное","Add favorite"),systemImage:marked ? "star.slash":"star")
            }.disabled(page.location.isEmpty || page.secret)
            if !page.secret,RelayNode.safe(page.location) {
                Button(action:beginShare){Label(tr("Поделиться","Share"),systemImage:"square.and.arrow.up")}
            } else if let url=URL(string:page.location),["https","http"].contains(url.scheme ?? ""){
                ShareLink(item:url) {Label(tr("Поделиться","Share"),systemImage:"square.and.arrow.up")}
            }
            Button {page.web.goForward()} label:{Label(tr("Вперёд","Forward"),systemImage:"chevron.right")}.disabled(!page.forward)
            Button {session.open(secret:page.secret,group:page.group)} label:{
                Label(tr("Новая вкладка","New tab"),systemImage:"plus")
            }
            Button {ru.toggle()} label:{Label(ru ? "English":"Русский",systemImage:"globe")}
        } label:{
            Image(systemName:inline ? "ellipsis":"doc.text").frame(width:44,height:44)
                .contentShape(Rectangle())
                .overlay(alignment:.topTrailing){
                    if !page.secret && updates.available != nil {
                        Circle().fill(.mint).frame(width:7,height:7).padding(7).allowsHitTesting(false)
                    }
                }
        }.accessibilityLabel(tr("Меню страницы","Page menu")).accessibilityIdentifier("pageMenu")
    }
    private var tools:some View {
        HStack(spacing:0){
            backButton
            Spacer(minLength:0)
            control("chevron.right",tr("Вперёд","Forward")){page.web.goForward()}.disabled(!page.forward)
            Spacer(minLength:0)
            shareButton
            Spacer(minLength:0)
            libraryButton
            Spacer(minLength:0)
            if phone {overview}
        }.frame(maxWidth:phone ? 490:198)
    }
    private var addressBar: some View {
        HStack(spacing:7) {
            if !focus {
                if inline {
                    Group {
                        if leftOverview {overview}
                        else {quickControl}
                    }.glassSurface(Circle())
                } else if !phone && size == .regular {tools}
            }
            HStack(spacing:0){
                if !inline && !focus {pageMenu}
                else if page.secret || page.location.isEmpty || focus {
                    Image(systemName:page.secret ? "lock.fill":"magnifyingglass").font(.footnote)
                        .foregroundStyle(.secondary).padding(.leading,12).padding(.trailing,6)
                }
                TextField(inline ? tr("Поиск","Search"):tr("Поиск или адрес","Search or enter an address"),text:Binding(
                    get:{address},set:{ value in
                        address=value
                        if focus {page.addressDraft = value == page.location ? nil : value}
                    }))
                    .keyboardType(.webSearch).textInputAutocapitalization(.never).autocorrectionDisabled()
                    .focused($focus).submitLabel(.go).font(.subheadline)
                    .multilineTextAlignment(focus ? .leading:.center)
                    .padding(.leading,inline && !focus && !page.secret && !page.location.isEmpty ? 14:0)
                    .frame(maxWidth:.infinity,minHeight:46)
                    .contentShape(Rectangle())
                    .foregroundStyle(!focus && !address.isEmpty ? Color.clear : Color.primary)
                    .overlay {
                        if !focus && !address.isEmpty {
                            Text(verbatim:URL(string:page.location)?.host ?? address)
                              .font(.subheadline.weight(.medium)).lineLimit(1).truncationMode(.middle)
                              .allowsHitTesting(false).accessibilityHidden(true)
                        }
                    }
                    .accessibilityIdentifier("addressField")
                    .onSubmit {
                        if let url=Address.resolve(address){page.visit(url);focus=false}
                        else {invalid=true}
                    }
                if focus {
                    control("xmark.circle.fill",tr("Очистить","Clear")){address="";page.addressDraft=""}
                } else {
                    control(page.loading ? "xmark":"arrow.clockwise",tr("Обновить или остановить","Reload or stop")){
                        if page.loading {page.web.stopLoading()}
                        else if page.failed,let target=URL(string:page.location){page.visit(target)}
                        else {page.web.reload()}
                    }.disabled(page.location.isEmpty).opacity(page.location.isEmpty ? 0.3:1)
                }
            }
            .glassSurface(Capsule(), tint:page.accent.opacity((1-glass)*0.20), active:focus)
            .shadow(color:.black.opacity(0.18),radius:9,y:4)
            .simultaneousGesture(DragGesture(minimumDistance:15,coordinateSpace:.global)
                .updating($tracking){_,held,_ in held=true}
                .updating($swipe){g,value,_ in
                    let t=g.translation
                    if !focus && abs(t.width)>abs(t.height)*1.5 {value=t.width}
                }.onChanged { g in
                    guard !focus,!quietMotion,!page.secret,!session.grid else{return}
                    let d=g.translation
                    let distance = -d.height>abs(d.width)*1.3 ? max(0,-d.height) : 0
                    let next=min(210,distance)+max(0,distance-210)*0.16
                    if next != pull.distance {pull.distance=next}
                }.onEnded{g in
                    let t=g.translation
                    guard !focus else {pull.reset(quiet:quietMotion);return}
                    let projected = -g.predictedEndTranslation.height
                    if -t.height>max(36,abs(t.width)*1.3) && projected>0 && (-t.height>72 || projected>110) {
                        session.peek=nil;page.capture();session.feedback();session.grid=true
                    } else {
                        pull.reset(quiet:quietMotion)
                        let step=GlideAddress.step(t,projected:g.predictedEndTranslation.width)
                        if step != 0 {session.step(step)}
                    }
                })
            if focus {
                HStack(spacing:0){
                    if phone {overview}
                    control("checkmark",tr("Готово","Done")){page.addressDraft=nil;focus=false}
                        .accessibilityIdentifier("cancelAddress")
                }.glassSurface(Capsule())
            }else if inline {
                HStack(spacing:0){
                    if leftOverview {
                        quickControl
                    } else {overview}
                    pageMenu
                }
                    .glassSurface(Capsule())
            }
        }
        .prismGroup()
        .padding(.horizontal,phone ? 10 : 18).padding(.vertical,7)
        .frame(maxWidth:1240)
        .font(.system(size:18,weight:.medium))
        .animation(quietMotion ? nil:.easeOut(duration:0.16),value:focus)
    }
    private var compactAddress:some View {
        HStack(spacing:4) {
            Button {
                session.feedback()
                page.compact=false
            } label:{
                Label(URL(string:page.location)?.host ?? "VANTA",
                      systemImage:page.secret ? "lock.fill":(addressTop ? "chevron.down":"chevron.up"))
                    .font(.subheadline.weight(.medium)).lineLimit(1).truncationMode(.middle)
                    .padding(.leading,16).frame(maxWidth:.infinity,minHeight:44)
                    .contentShape(Rectangle())
            }.accessibilityHint(tr("Развернуть панель","Expand toolbar"))
            if phone {overview}
        }
        .buttonStyle(.plain)
        .frame(maxWidth:phone ? 320:400)
        .glassSurface(Capsule(), tint:page.accent.opacity(0.10))
        .padding(.vertical,4)
        .simultaneousGesture(DragGesture(minimumDistance:15,coordinateSpace:.global)
            .updating($swipe){g,value,_ in
                let t=g.translation
                if !focus && abs(t.width)>abs(t.height)*1.5 {value=t.width}
            }.onEnded { g in
            guard !focus,!session.grid else {return}
            let d=g.translation
            let step=GlideAddress.step(d,projected:g.predictedEndTranslation.width)
            if step != 0 {session.step(step)}
            else if abs(d.height)>max(42,abs(d.width)*1.5) {page.compact=false}
        })
        .transition(.opacity)
    }
    private var collapsed:Bool {page.compact && !focus && !page.location.isEmpty && !page.failed}
    var body: some View {
        VStack(spacing: 0) {
            if addressTop {
                if collapsed {compactAddress}
                else {addressBar.transition(.move(edge:.top).combined(with:.opacity))}
            }
            FlowIsland(page:page,ru:ru,fullScreen:fullScreen,openDownloads:{showDownloads=true})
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
                WebSurface(page: page).padding(.bottom,-8)
                    .offset(x:quietMotion ? 0 : 55 * tanh(swipe / 148))
                    .animation(quietMotion || swipe != 0 ? nil:.interactiveSpring(response:0.25,dampingFraction:0.92),value:swipe)
            }
            if !collapsed {
                if !addressTop {
                    addressBar.transition(.move(edge:.bottom).combined(with:.opacity))
                }
                if !inline && !focus && (phone || size != .regular) {
                    tools.padding(.bottom,3).padding(.horizontal,6)
                        .glassSurface(Capsule())
                        .shadow(color:.black.opacity(0.22),radius:10,y:4)
                        .padding(.horizontal,10).padding(.bottom,3)
                        .transition(.move(edge:.bottom).combined(with:.opacity))
                }
            } else if !addressTop {compactAddress}
        }
        .background {
            if page.location.isEmpty {PulseBackground(still:session.grid || showPulse || showLibrary || showDownloads || session.showTrails || session.showConnect).ignoresSafeArea()}
        }
        .overlay(alignment:addressTop ? .top:.bottom) {
            if swipe != 0, let next=session.adjacent(swipe<0 ? 1:-1) {
                NeighborPreview(page:next,ru:ru)
                    .padding(.vertical,collapsed ? 56:74)
                    .offset(x:quietMotion ? 0 : (swipe<0 ? 1 : -1)*max(0,78-abs(swipe)*0.82))
                    .opacity(quietMotion ? 1 : min(1,Double(abs(swipe))/52))
                    .allowsHitTesting(false)
            }
        }
        .animation(quietMotion ? nil : .timingCurve(0.22,0.82,0.3,1,duration:0.19),value:collapsed)
        .onAppear { if !focus { address = page.location } }
        .task(id:session.searchTarget){
            if session.searchTarget==page.id {focus=true;session.searchTarget=nil}
        }
        .onChange(of: page.location) { value in if !focus { address = value } }
        .onChange(of:focus) { editing in
            address = editing ? (page.addressDraft ?? page.location) : page.location
        }
        .onChange(of:session.grid){shown in if shown {focus=false}}
        .onChange(of:page.compact){small in if small && focus {page.compact=false}}
        .onChange(of:tracking){held in if !held && !session.grid {pull.reset(quiet:quietMotion)}}
        .alert(tr("Укажите адрес HTTPS", "Enter an HTTPS address"), isPresented: $invalid) {
            Button("OK") {}
        }
        .alert(tr("Изображение","Image"),isPresented:Binding(get:{page.inlinePhoto != nil},set:{if !$0 {page.inlinePhoto=nil}}),presenting:page.inlinePhoto) { data in
            Button(tr("Сохранить в Фото","Save to Photos")) {page.saveInline(data,ru:ru)}
            Button(tr("Отмена","Cancel"),role:.cancel){}
        }
        .alert(page.photoStatus,isPresented:Binding(get:{!page.photoStatus.isEmpty},set:{if !$0 {page.photoStatus=""}})) {
            Button("OK"){}
        }
        .sheet(isPresented:$showPulse) {PulseSettings(session:session,page:page,ru:$ru)}
        .sheet(isPresented:$sharing,onDismiss:{
            defer {shareURL=nil}
            guard viaLink,let url=shareURL,!page.secret,session.active===page else{return}
            session.sharingURL=url
            session.showConnect=true
        }) {
            if let url=shareURL {
                GlideShareSheet(url:url,ru:ru) {send in
                    viaLink=send
                    sharing=false
                }
            }
        }
        .sheet(isPresented:$showDownloads) {
            NavigationStack {
                RelayDownloads(ru:ru).toolbar { Button(tr("Готово","Done")){showDownloads=false} }
            }
        }
        .alert(tr("Запустите видео на странице и повторите.","Start a video on this page and try again."),isPresented:$noVideo){Button("OK"){}}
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


struct GlideDownload:Identifiable,Equatable {
    let id:URL
    let bytes:Int
    let date:Date?
    let image:Bool
    var name:String {id.lastPathComponent}

    static func scan(_ folder:URL) -> [Self] {
        let keys:Set<URLResourceKey>=[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey,.contentModificationDateKey]
        let files=(try? FileManager.default.contentsOfDirectory(at:folder,includingPropertiesForKeys:Array(keys),options:.skipsHiddenFiles)) ?? []
        return files.compactMap { url -> Self? in
            guard let details=try? url.resourceValues(forKeys:keys),details.isRegularFile==true,details.isSymbolicLink != true else{return nil}
            let image=UTType(filenameExtension:url.pathExtension)?.conforms(to:.image) ?? false
            return Self(id:url,bytes:details.fileSize ?? 0,date:details.contentModificationDate,image:image)
        }.sorted { ($0.date ?? .distantPast) > ($1.date ?? .distantPast) }
    }
}

final class Downloads: NSObject, ObservableObject, WKDownloadDelegate {
    static let shared = Downloads()
    @Published var transfers = [ObjectIdentifier:String]()
    @Published var files = [GlideDownload]()
    private var scanID=UUID()
    private var scanTask:DispatchWorkItem?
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
        let token=UUID(),folder=dir
        scanID=token
        scanTask?.cancel()
        let job=DispatchWorkItem { [weak self] in
            let rows=GlideDownload.scan(folder)
            DispatchQueue.main.async { [weak self] in
                guard let self,self.scanID==token else{return}
                let active=Set(self.paths.values)
                let next=rows.filter{!active.contains($0.id)}
                if self.files != next {self.files=next}
            }
        }
        scanTask=job
        DispatchQueue.global(qos:.utility).asyncAfter(deadline:.now()+0.06,execute:job)
    }
    func destination(_ proposed:String)->URL {
        let safe=String((proposed as NSString).lastPathComponent.filter { $0.isLetter || $0.isNumber || "-_. ".contains($0) }.prefix(48))
        return dir.appendingPathComponent(String(UUID().uuidString.prefix(8))+"-"+safe)
    }
    func download(_ download:WKDownload,decideDestinationUsing response:URLResponse,suggestedFilename:String,completionHandler:@escaping(URL?)->Void) {
        let id=ObjectIdentifier(download), dest=destination(suggestedFilename)
        failed=false;transfers[id]=suggestedFilename; jobs[id]=download; paths[id]=dest
        completionHandler(dest)
    }
    func fraction(_ id:ObjectIdentifier)->Double {jobs[id]?.progress.fractionCompleted ?? 0}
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

private let continuumNames = ["Helix","Tidal Glass","Blue Hour","Copper Dunes","Opaline","Echo Chamber","Solaris","Viridian","Prism","Vesper Drive","Cloud Atlas","Silica","Bloom","Cinder","Highline","Frost Moon","Alloy","Orbitals","Lanterns","Cathedral","Aurora Borealis","Singularity","Earth at Night","Rain on Glass","Mercury Pool","Totality","Polar Night","Carina","Rose Titanium","Abyss","Iris","Jade Rings","Ember","Petal","Ion","Prismatic Sand","Afterglow","Inkfall","Chromatic Tide","Eventide","Ice Arches","Dawn Lake","Signal Rain","Rose Quartz","Halo Drift","Eclipse Bay","Ion Veil","Solar Loom","Black Pearl","Lunar Path","Mercury Arc","Pearl Lens","Blue Chrome","Penumbra","Quiet Orbit","Dark Meridian","Amber Fold","Rose Veil","Midnight Satin","Arctic Curtain","Jade Crown","Violet Drift","Ionic","Azure Fold","Celadon","Rosewater","Citrus","Iridescence","Umbra","Kepler","Saturn Blue","Pale Sun","Marsrise","Equinox","Mist Lake","Northern Fjord","Coral Dawn","Silent Peaks","Salt Flats","Last Light","Cobalt","Burnished Gold","Ice Petals","Malachite","Amethyst","Silk Road","Silver Wake","Moon Jelly","Indigo Current","Solar Wind","Sea Glass","After Midnight","Caustic","Petal Glass","Polar Arc","Obsidian Tide","Verdigris","Dune Line","Selene","Twin Suns","Ion Transit","Pearl Drift","Event Silk","Midnight Iris"]
private struct WallpaperGallery: View {
    @Binding var selected:Int
    let title:String
    let ru:Bool
    @AppStorage("glide.rotation") private var rotation=0
    @AppStorage("glide.speed") private var speed=1.0
    @AppStorage("glide.dim") private var dim=true
    @AppStorage("glide.anchor") private var anchor=0
    @Environment(\.accessibilityReduceMotion) var quiet
    @Environment(\.dismiss) private var dismiss
    private let collections=["Liquid","Void","Silk","Aurora"]
    @State private var range=0
    private var choices:[Int] {
        if range>0 {
            let first=50+(range-1)*3
            return Array(first..<(first+3))
        }
        return Array(92..<continuumNames.count)+Array(0..<92)
    }
    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:12) {
                Picker(ru ? "Смена обоев":"Rotation",selection:$rotation) {
                    Text(ru ? "Выкл.":"Off").tag(0)
                    Text(ru ? "6 часов":"6 hours").tag(1)
                    Text(ru ? "Каждый час":"Hourly").tag(2)
                }.pickerStyle(.segmented)
                 .onChange(of:rotation){_ in anchor=Calendar.current.component(.hour,from:Date())}
                HStack {
                    Label(ru ? "Движение":"Motion",systemImage:"waveform.path")
                    Slider(value:$speed,in:0.25...1.5,step:0.25)
                        .accessibilityLabel(ru ? "Скорость движения":"Motion speed")
                    Text(speed,format:.number.precision(.fractionLength(2))).monospacedDigit()
                }.disabled(quiet)
                Toggle(ru ? "Затемнять яркие обои":"Dim bright scenes",isOn:$dim)
                Picker(ru ? "Коллекция":"Collection",selection:$range) {
                    Text(ru ? "Все":"All").tag(0)
                    ForEach(collections.indices,id:\.self) { i in Text(collections[i]).tag(i+1) }
                }.pickerStyle(.segmented)
            }.padding(.horizontal)
            LazyVGrid(columns:[GridItem(.adaptive(minimum:138),spacing:12)],spacing:18) {
                ForEach(choices,id:\.self) { i in
                    Button {
                        selected=i
                        anchor=Calendar.current.component(.hour,from:Date())
                        dismiss()
                    } label: {
                        VStack(alignment:.leading,spacing:7) {
                            Image("mini"+String(i+1)).resizable().aspectRatio(16.0/9,contentMode:.fit)
                                .clipShape(RoundedRectangle(cornerRadius:16,style:.continuous))
                                .overlay {
                                    RoundedRectangle(cornerRadius:16,style:.continuous)
                                        .strokeBorder(selected==i ? Color.primary : Color.secondary.opacity(0.24),lineWidth:selected==i ? 2 : 1)
                                }.accessibilityHidden(true)
                            HStack {
                                Text(continuumNames[i]).font(.subheadline.weight(.medium))
                                Spacer(minLength:0)
                                if selected==i { Image(systemName:"checkmark.circle.fill").accessibilityHidden(true) }
                            }
                        }
                    }.buttonStyle(.plain)
                    .accessibilityAddTraits(selected==i ? .isSelected : [])
                }
            }.padding()
        }.navigationTitle(title).navigationBarTitleDisplayMode(.inline)
    }
}

private struct LumenLookPreview: View {
    let look:LumenLook
    let ru:Bool
    let done:()->Void
    var body: some View {
        VStack(alignment:.leading,spacing:10) {
            Image("scene"+String(look.index+1)).resizable().scaledToFill()
                .frame(height:108).clipShape(RoundedRectangle(cornerRadius:18))
            Text(continuumNames[look.index]+" · "+LumenLook.names[look.finish])
            Button(ru ? "Применить и остановить смену обоев":"Apply and stop wallpaper rotation"){
                let d=UserDefaults.standard
                d.set(look.index,forKey:"continuum.sky")
                d.set(look.finish,forKey:"glide.material")
                d.set(0,forKey:"glide.rotation")
                done()
            }.buttonStyle(.borderedProminent)
            Button(ru ? "Отклонить":"Dismiss",action:done).buttonStyle(.borderless)
        }
    }
}

struct PulseBackground: View {
    var still=false
    @AppStorage("continuum.sky") private var index=92
    @AppStorage("glide.rotation") private var rotation=0
    @AppStorage("glide.anchor") private var anchor=0
    @AppStorage("glide.speed") private var speed=1.0
    @AppStorage("glide.dim") private var dim=true
    @State private var hour=Calendar.current.component(.hour,from:Date())
    @AppStorage("eco") private var eco=false
    @Environment(\.accessibilityReduceMotion) var reduce
    @Environment(\.scenePhase) var phase
    var body: some View {
        let paused=still || eco || ProcessInfo.processInfo.isLowPowerModeEnabled || reduce || phase != .active
        let current=GlideScene.index(base:index,count:continuumNames.count,hour:(hour-anchor+24)%24,rotation:rotation)
        let image="scene"+String(current+1)
        let shade:Double = dim && [0,1,7,9,10,19,23,26,28,30,35,39,40,43,47,50,51,52,56,57,59,60,61,92,93,94,97,99,101].contains(current) ? 0.21:0.05
        let rate=max(0.25,min(1.5,speed))
        GeometryReader { proxy in
            let size=proxy.size
            TimelineView(.animation(minimumInterval:1.0/24,paused:paused)) { clock in
                let t=paused ? 0 : (clock.date.timeIntervalSinceReferenceDate*rate).truncatingRemainder(dividingBy:120)*Double.pi/60
                ZStack {
                    Image(image).resizable().scaledToFill()
                        .frame(width:size.width,height:size.height)
                        .id(current).transition(.opacity)
                        .scaleEffect(paused ? 1 : 1.055)
                        .offset(x:sin(t*3)*size.width*0.021,y:sin(t*2)*size.height*0.017)
                    if !paused {
                        Canvas { context,s in
                            for j in 1...40 {
                                let f=Double(j)
                                let point=CGPoint(x:(0.5+0.5*cos(f*53+t))*s.width,y:(0.5+0.5*sin(f*19+t))*s.height)
                                context.fill(Path(ellipseIn:CGRect(origin:point,size:CGSize(width:1.8,height:1.8))),
                                    with:.color(.white.opacity(0.26+0.22*sin(t*4+f))))
                            }
                        }
                    }
                    LinearGradient(colors:[.black.opacity(0.48),.black.opacity(shade),.black.opacity(0.62)],startPoint:.top,endPoint:.bottom)
                }.frame(width:size.width,height:size.height).clipped()
                    .animation(paused ? nil : .easeInOut(duration:0.36),value:current)
            }
        }.allowsHitTesting(false).accessibilityHidden(true)
        .task(id:rotation>0 && !still && phase == .active) {
            guard rotation>0,!still,phase == .active else{return}
            while !Task.isCancelled {
                let now=Date()
                hour=Calendar.current.component(.hour,from:now)
                let end=Calendar.current.dateInterval(of:.hour,for:now)?.end ?? now.addingTimeInterval(3600)
                do {try await Task.sleep(nanoseconds:UInt64(max(1,end.timeIntervalSince(now))*1_000_000_000))}
                catch {return}
            }
        }
    }
}

private struct SilkTile:View {
    let link:String
    let size:CGFloat
    private var domain:String {URL(string:link)?.host?.replacingOccurrences(of:"www.",with:"") ?? ""}
    private var icon:(String,Color,String) {
        switch domain {
        case "github.com":return ("chevron.left.forwardslash.chevron.right",Color(white:0.19),"GitHub")
        case "youtube.com":return ("play.fill",Color(red:0.94,green:0.08,blue:0.19),"YouTube")
        case "wikipedia.org":return ("book.fill",.indigo,"Wikipedia")
        case "google.com":return ("magnifyingglass",.blue,"Google")
        default:return ("",.teal,domain)
        }
    }
    var body:some View {
        VStack(spacing:7){
            ZStack{
                RoundedRectangle(cornerRadius:size*0.25,style:.continuous).fill(icon.1.gradient)
                if icon.0.isEmpty { Text(String(domain.prefix(1)).uppercased()) }
                else {Image(systemName:icon.0)}
            }
            .font(.system(size:size*0.42,weight:.semibold))
            .frame(width:size,height:size)
            .overlay(RoundedRectangle(cornerRadius:size*0.25).strokeBorder(.white.opacity(0.25)))
            .shadow(color:.black.opacity(0.22),radius:7,y:3)
            Text(verbatim:icon.2).font(.caption.weight(.medium)).lineLimit(1).minimumScaleFactor(0.78)
        }.foregroundStyle(.white).frame(maxWidth:.infinity)
    }
}
private let silkSites=["https://www.google.com","https://www.youtube.com","https://github.com","https://wikipedia.org"]
struct Launchpad:View {
    @ObservedObject var page:Page
    @ObservedObject var session:Session
    var ru:Bool
    @AppStorage("tiles") private var tiles=true
    @AppStorage("silkRecent") private var recent=false
    @AppStorage("continuum.sky") private var sky=92
    @AppStorage("silkWord") private var brand=true
    @State private var customize=false
    let search:()->Void
    private var links:[String] {Array((session.bookmarks.isEmpty ? silkSites : session.bookmarks).prefix(12))}
    private func open(_ link:String){
        if let url=URL(string:link),Address.valid(url){page.visit(url)}
    }
    private func sites(_ columns:Int)->some View {
        VStack(alignment:.leading,spacing:18){
            Text(ru ? "Избранное":"Favorites").font(.title2.bold())
            LazyVGrid(columns:Array(repeating:GridItem(.flexible(),spacing:6),count:columns),spacing:20){
                ForEach(links,id:\.self){link in
                    Button {open(link)} label:{SilkTile(link:link,size:columns>4 ? 62:54)}
                    .contextMenu {
                        Button {if let url=URL(string:link),Address.valid(url){session.open(url)}} label:{
                            Label(ru ? "Открыть в новой вкладке":"Open in new tab",systemImage:"plus.square")
                        }
                        if session.bookmarks.contains(link){
                            Button(role:.destructive){session.toggle(link)} label:{Label(ru ? "Удалить":"Remove",systemImage:"trash")}
                        }
                    }
                }
            }
        }
        .padding(.horizontal,16).padding(.vertical,19)
        .glassSurface(RoundedRectangle(cornerRadius:29,style:.continuous),tint:.black.opacity(0.14))
    }
    private var history:some View {
        VStack(alignment:.leading,spacing:12) {
            Text(ru ? "Недавние":"Recently visited").font(.title3.bold())
            ForEach(Array(session.history.prefix(3)),id:\.self){link in
                Button {open(link)} label:{
                    HStack {Image(systemName:"clock");Text(verbatim:URL(string:link)?.host ?? link).lineLimit(1);Spacer();Image(systemName:"arrow.up.right")}
                        .frame(minHeight:40)
                }
            }
        }.padding(16).glassSurface(RoundedRectangle(cornerRadius:25),tint:.black.opacity(0.25))
    }
    var body:some View {
        GeometryReader { geo in
            let wide=geo.size.width>650
            ScrollView {
                VStack(spacing:18) {
                    if brand || page.secret {
                        HStack(spacing:10) {
                            Image("Mark").resizable().scaledToFit().frame(width:31,height:31)
                            Text(page.secret ? (ru ? "ПРИВАТНАЯ":"PRIVATE") : "VANTA").font(.system(size:20,weight:.semibold,design:.rounded)).tracking(3)
                            Spacer()
                            if page.secret {Image(systemName:"lock.fill")}
                        }.padding(.horizontal,5)
                    }
                    if !page.secret && tiles {sites(wide && links.count>4 ? 6:4)}
                    if recent && !page.secret && !session.history.isEmpty {history}
                    Spacer(minLength:24)
                    Button(action:search) {
                        Label(ru ? "Начать поиск":"Search the web",systemImage:"magnifyingglass")
                            .font(.subheadline.weight(.medium)).padding(.horizontal,20).frame(minHeight:44)
                    }.glassSurface(Capsule())
                    Button {customize=true} label:{
                        Label(ru ? "Изменить":"Edit",systemImage:"slider.horizontal.3")
                            .font(.subheadline.weight(.semibold)).padding(.horizontal,18).frame(minHeight:44)
                    }.glassSurface(Capsule(),tint:.black.opacity(0.2))
                }.foregroundStyle(.white).frame(maxWidth:700,minHeight:max(240,geo.size.height-74))
                .padding(.horizontal,16).padding(.top,wide ? 40:24).padding(.bottom,22)
                .frame(maxWidth:.infinity)
            }
        }.sheet(isPresented:$customize) {
            NavigationStack {
                Form {
                    Toggle(ru ? "Логотип":"Show logo",isOn:$brand)
                    if !page.secret {
                        Toggle(ru ? "Избранное":"Favorites",isOn:$tiles)
                        Toggle(ru ? "Недавние сайты":"Recently visited",isOn:$recent)
                    }
                    NavigationLink(ru ? "Обои":"Wallpaper"){WallpaperGallery(selected:$sky,title:ru ? "Обои":"Wallpaper",ru:ru)}
                }.navigationTitle(ru ? "Стартовая страница":"Start Page")
                .toolbar {Button(ru ? "Готово":"Done"){customize=false}}
            }
        }
    }
}

struct Article:Codable,Identifiable {
    let id:String
    let title:String
    let text:String
    private static let file=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("reading.json")
    static func load()->[Article] {
        guard let data=try? Data(contentsOf:file) else{return []}
        return (try? JSONDecoder().decode([Article].self,from:data)) ?? []
    }
    @discardableResult static func save(_ items:[Article])->Bool {
        do {
            try FileManager.default.createDirectory(at:file.deletingLastPathComponent(),withIntermediateDirectories:true)
            try JSONEncoder().encode(items).write(to:file,options:[.atomic,.completeFileProtection])
            return true
        } catch {return false}
    }
}
struct ReaderView:View {
    let article:Article
    @ObservedObject var session:Session
    let ru:Bool
    let secret:Bool
    @Environment(\.dismiss) var dismiss
    @State private var error=false
    var body:some View {
        NavigationStack {
            ScrollView {
                VStack(alignment:.leading,spacing:22){
                    Text(verbatim:article.title).font(.title.bold())
                    Text(verbatim:article.text).font(.system(.title3,design:.serif)).lineSpacing(7)
                }.frame(maxWidth:680,alignment:.leading).padding(24).textSelection(.enabled)
            }.toolbar {
                if !secret {
                    Button(session.offline.contains(where:{$0.id==article.id}) ? (ru ? "Обновить копию":"Update copy"):(ru ? "Сохранить":"Save offline")){
                        var items=session.offline.filter{$0.id != article.id}
                        items.insert(article,at:0)
                        if Article.save(items){session.offline=items;dismiss()} else {error=true}
                    }
                }
                Button(ru ? "Готово":"Done"){dismiss()}
            }.alert(ru ? "Не удалось сохранить":"Could not save",isPresented:$error){Button("OK"){}}
        }
    }
}

struct PulseSettings:View {
    @ObservedObject var session:Session
    @ObservedObject var page:Page
    @Binding var ru:Bool
    @AppStorage("continuum.sky") private var sky=92
    @AppStorage("shield") private var shield=true
    @AppStorage("engine") private var engine=0
    @State private var group=""
    @State private var translation=false
    @AppStorage("tiles") private var tiles=true
    @AppStorage("touch") private var touch=true
    @AppStorage("eco") private var eco=false
    @AppStorage("bio") private var bio=false
    @State private var article:Article?
    @State private var readError=false
    @State private var fetching=false
    @State private var extra=UserDefaults.standard.string(forKey:"blockList") ?? ""
    @Environment(\.dismiss) var dismiss
    func tr(_ en:String,_ rs:String)->String { ru ? rs : en }
    var body:some View {
        NavigationStack {
            List {
                if !page.secret {MirageUpdateSettings(ru:ru)}
                EclipsePreferences(page:page,session:session,ru:ru)
                Section("VANTA  /  LUMEN  2.0.0  RC") {
                    Button {
                        dismiss()
                        session.mode(!page.secret)
                    } label: {
                        Label(page.secret ? tr("Normal tabs","Обычные вкладки") : tr("Private tabs","Приватные вкладки"),systemImage:page.secret ? "eye":"eye.slash")
                    }
                    readingTools
                    if !page.secret {
                        Button { dismiss(); DispatchQueue.main.asyncAfter(deadline:.now()+0.38) { session.showConnect=true } } label: { Label("VANTA Link 4.1",systemImage:"qrcode") }
                        Button { translation=true } label: { Label(tr("Translate page","Перевести страницу"),systemImage:"character.bubble") }.disabled(page.location.isEmpty)
                        history
                        NavigationLink {RelayDownloads(ru:ru)} label: {Label(tr("Downloads","Загрузки"),systemImage:"arrow.down.circle")}
                    }
                }
                Section(tr("Tabs","Вкладки")) {
                    Button(page.pinned ? tr("Unpin tab","Открепить вкладку"):tr("Pin tab","Закрепить вкладку")) {session.pin(page)}
                    if !page.secret && !session.closed.isEmpty {
                        Button(tr("Reopen closed tab","Вернуть закрытую вкладку")){dismiss();session.reopen()}
                    }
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
                    preferences
                    Toggle(tr("Block ads and trackers","Блокировать рекламу и трекеры"),isOn:$shield)
                        .onChange(of:shield){ _ in session.tabs.forEach{$0.refreshRules()} }
                    Picker(tr("Search","Поиск"),selection:$engine) {
                        ForEach(0..<3,id:\.self){ i in Text(["DuckDuckGo","Google","Bing"][i]).tag(i) }
                    }
                    NavigationLink {
                        WallpaperGallery(selected:$sky,title:tr("Wallpaper","Обои"),ru:ru)
                    } label: {
                        LabeledContent(tr("Wallpaper","Обои"), value:continuumNames[min(continuumNames.count-1,max(0,sky))])
                    }
                    Toggle("Русский",isOn:$ru)
                }
            }.navigationTitle(tr("Menu","Меню")).navigationBarTitleDisplayMode(.inline)
                .toolbar { Button(tr("Done","Готово")){dismiss()} }.onAppear {group=page.group}
                .sheet(item:$article){ item in ReaderView(article:item,session:session,ru:ru,secret:page.secret) }
                .alert(tr("No readable text","Нет текста для чтения"),isPresented:$readError){Button("OK"){}}
                .alert(tr("Biometrics unavailable","Биометрия недоступна"),isPresented:$session.lockError){Button("OK"){}}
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
    @ViewBuilder private var preferences:some View {
        Toggle(tr("Show favorites on Home","Избранное на главной"),isOn:$tiles)
        Toggle(tr("Haptics","Тактильная отдача"),isOn:$touch)
        Toggle(tr("Energy saver","Энергосбережение"),isOn:$eco)
        Toggle(tr("Lock private tabs","Биометрия для приватных вкладок"),isOn:Binding(get:{bio},set:{ value in
            session.authenticate {bio=value}
        }))
        NavigationLink(tr("Blocked hosts","Заблокированные домены")) {
            Form {
                Text(tr("Add third-party hosts, one per line. Reload the page after applying.","Сторонние домены по одному на строку. После применения обновите страницу."))
                TextEditor(text:$extra).frame(minHeight:160).textInputAutocapitalization(.never).autocorrectionDisabled()
                Button(tr("Apply","Применить")){
                    let names=Page.hosts(extra)
                    extra=names.joined(separator:"\n")
                    UserDefaults.standard.set(extra,forKey:"blockList")
                    Page.filter=nil
                    Page.prepare { session.tabs.forEach{$0.refreshRules()} }
                }.disabled(Page.compiling)
            }
        }
    }
    @ViewBuilder private var readingTools:some View {
        Button {
            fetching=true
            let url=page.location
            page.web.evaluateJavaScript("((document.querySelector('article,main') || document.body)?.innerText || '').slice(0,200000)") { value,_ in
                fetching=false
                guard let text=value as? String,!text.isEmpty,url==page.location else{readError=true;return}
                article=Article(id:url,title:page.title.isEmpty ? url:page.title,text:text)
            }
        } label:{Label(tr("Reader","Чтение"),systemImage:"text.book.closed")}
        .disabled(page.location.isEmpty || fetching || page.failed)
        if !page.secret {
            NavigationLink {
                List {
                    ForEach(session.offline) { item in
                        Button(item.title){article=item}.lineLimit(2)
                    }.onDelete { indexes in
                        session.offline.remove(atOffsets:indexes)
                        Article.save(session.offline)
                    }
                }.navigationTitle(tr("Offline reading","Без интернета"))
            } label:{Label(tr("Offline reading","Без интернета"),systemImage:"arrow.down.doc")}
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
}

private struct RelayDownloads:View {
    let ru:Bool
    @ObservedObject var downloads=Downloads.shared
    @State private var downloadFilter=""
    @State private var filter=0
    @State private var selecting=false
    @State private var selected=Set<URL>()
    @State private var deleteError=false
    private func tr(_ en:String,_ rs:String) -> String {ru ? rs:en}
    private var shown:[GlideDownload] {
        downloads.files.filter { file in
            (filter==0 || (filter==1)==file.image) &&
            (downloadFilter.isEmpty || file.name.localizedCaseInsensitiveContains(downloadFilter))
        }
    }
    @ViewBuilder private func row(_ file:GlideDownload)->some View {
        if selecting {
            Button {
                if !selected.insert(file.id).inserted {selected.remove(file.id)}
            } label:{
                HStack(spacing:12) {
                    Image(systemName:selected.contains(file.id) ? "checkmark.circle.fill":"circle")
                    PrismDownloadRow(file:file)
                }
            }.accessibilityAddTraits(selected.contains(file.id) ? .isSelected:[])
        } else {
            ShareLink(item:file.id){
                HStack {
                    PrismDownloadRow(file:file)
                    Image(systemName:"square.and.arrow.up")
                }
            }.swipeActions(allowsFullSwipe:false) {
                Button(role:.destructive){
                    do {try FileManager.default.removeItem(at:file.id)}
                    catch {deleteError=true}
                    downloads.refresh()
                } label:{Image(systemName:"trash")}
            }
        }
    }
    @ViewBuilder private var completed:some View {
        let matches=shown
        if !downloads.files.isEmpty {
            Section {
                Picker(tr("Type","Тип"),selection:$filter) {
                    Text(tr("All","Все")).tag(0)
                    Text(tr("Images","Фото")).tag(1)
                    Text(tr("Other","Другие")).tag(2)
                }.pickerStyle(.segmented)
                if matches.isEmpty {Text(tr("No matches","Ничего не найдено")).foregroundStyle(.secondary)}
                ForEach(matches) { file in row(file) }
            } header:{
                HStack {
                    Text(tr("Saved","Сохранено")+" · "+String(matches.count))
                    Spacer()
                    Button(selecting ? tr("Cancel","Отмена"):tr("Select","Выбрать")) {
                        selecting.toggle()
                        selected.removeAll()
                    }.buttonStyle(.borderless)
                }
            }
        } else if downloads.transfers.isEmpty {
            VStack(spacing:14) {
                Image(systemName:"arrow.down.circle").font(.largeTitle).foregroundStyle(Color.accentColor)
                Text(tr("No downloads yet","Нет загрузок")).font(.headline)
                Text(tr("Saved pages and files from VANTA Link appear here.","Здесь появятся загрузки и файлы из VANTA Link."))
                    .font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
            }.frame(maxWidth:.infinity).padding(.vertical,36).listRowBackground(Color.clear)
        }
    }
    var body:some View {
            List {
                if downloads.failed {Text(tr("A download failed","Не удалось загрузить файл"))}
                ForEach(Array(downloads.transfers.keys),id:\.self){ k in
                    VStack(alignment:.leading,spacing:8) {
                        HStack {Text(downloads.transfers[k] ?? "").lineLimit(1);Spacer();Button(tr("Cancel","Отмена")){downloads.stop(k)}.buttonStyle(.borderless)}
                        TimelineView(.periodic(from:.now,by:0.5)){ _ in
                            let progress=downloads.fraction(k)
                            if progress>0 {
                                ProgressView(value:min(1,progress)) {
                                    Text(min(1,progress),format:.percent.precision(.fractionLength(0))).font(.caption.monospacedDigit())
                                }
                            } else {ProgressView()}
                        }
                    }
                }
                completed
            }.navigationTitle(tr("Downloads","Загрузки")).searchable(text:$downloadFilter,prompt:tr("Find a file","Найти файл")).onAppear{downloads.refresh()}
            .safeAreaInset(edge:.bottom) {
                if selecting && !selected.isEmpty {
                    ShareLink(items:downloads.files.map(\.id).filter{selected.contains($0)}) {
                        Label(tr("Share","Поделиться")+" · "+String(selected.count),systemImage:"square.and.arrow.up")
                            .font(.body.weight(.medium)).frame(minHeight:46).padding(.horizontal,18)
                    }.glassSurface(Capsule()).padding(8)
                }
            }
            .onChange(of:downloads.files){items in selected.formIntersection(items.map(\.id))}
            .alert(tr("Could not remove the file","Не удалось удалить файл"),isPresented:$deleteError){Button("OK"){}}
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

// The lifetime of the security scope and partial download follows the request chain.
private final class PartFile19 {
    let source:URL
    let size:Int
    let writing:Bool
    let scoped:Bool
    var offset=0
    var handle:FileHandle?
    init?(_ url:URL,receiving:Int?=nil) {
        source=url
        writing=receiving != nil
        scoped=receiving==nil && url.startAccessingSecurityScopedResource()
        size=receiving ?? ((try? url.resourceValues(forKeys:[.fileSizeKey]).fileSize) ?? -1)
        guard size>8388608 && size<=104857600 else{return nil}
        if writing {
            guard FileManager.default.createFile(atPath:url.path,contents:nil) else{return nil}
            handle=try? FileHandle(forWritingTo:url)
        } else {handle=try? FileHandle(forReadingFrom:url)}
        if handle==nil {return nil}
    }
    deinit{
        try? handle?.close()
        if scoped {source.stopAccessingSecurityScopedResource()}
        if writing {try? FileManager.default.removeItem(at:source)}
    }
}
final class PulseLink:ObservableObject {
    @Published var code=""
    @Published var state=""
    @Published var host=""
    @Published var busy=false
    @Published var offer:[String:Any]=[:]
    @Published var events=[String]()
    @Published var transfer:Progress?
    @Published var text=""
    @Published var remoteTabs=[String]()
    @Published var receivedTabs=[String]()
    @Published var inbox=[GlideMark]()
    @Published private(set) var peer:String?
    @Published private(set) var paired=false
    private var pollTask:URLSessionDataTask?
    private var generation=UUID()
    private var device=UUID().uuidString
    private let recognition:String = {
        let id=UserDefaults.standard.string(forKey:"connect.id") ?? UUID().uuidString
        UserDefaults.standard.set(id,forKey:"connect.id")
        return id
    }()
    var identifier:String { String(device.prefix(6)) }
    func stopPoll() {
        if let pollTask {generation=UUID();pollTask.cancel();self.pollTask=nil}
    }
    func hideListing() {
        stopPoll()
        guard !host.isEmpty else{return}
        // Clear this device’s listing, including when a manual upload is busy.
        // Ignore the response so closing Link cannot refresh a hidden view.
        request("poll",passive:true,clearOnly:true)
    }
    func disconnect() {
        stopPoll();remoteTabs=[];receivedTabs=[]
        peer=nil;paired=false
        events=[];transfer=nil;device=UUID().uuidString;host="";code="";state="";offer=[:];text="";busy=false
    }
    func request(_ op:String,kind:String="",title:String="",data:String="",passive:Bool=false,tabs:[String]=[],clearOnly:Bool=false,advance:@escaping()->Void={},sent:@escaping()->Void={},received:@escaping([String:Any])->Void={_ in}) {
        if (busy && !clearOnly) || (passive && pollTask != nil) {return}
        stopPoll()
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
        if data.utf8.count>11200000 {state="limit";return}
        let client=device,token=UUID()
        if !clearOnly {generation=token}
        var req=URLRequest(url:url)
        req.httpMethod="POST"
        req.setValue("application/json",forHTTPHeaderField:"Content-Type")
        var packet:[String:Any]=["client":client,"recognition":recognition,"name":"VANTA · Apple","key":key,"op":op,"kind":kind,"title":String(title.prefix(96)),"data":data,"seq":offer["seq"] as? Int ?? 0]
        if op=="poll" {packet["tabs"]=clearOnly ? [] : RelayNode.displayTabs(tabs)}
        req.httpBody=try? JSONSerialization.data(withJSONObject:packet,options:.withoutEscapingSlashes)
        let config=URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest=12;config.httpCookieStorage=nil;config.urlCache=nil
        let net=URLSession(configuration:config,delegate:PairTrust(pin),delegateQueue:nil)
        if !passive {busy=true;host=ip}
        let task=net.dataTask(with:req){ bytes,response,_ in
            defer {net.finishTasksAndInvalidate()}
            if clearOnly {return}
            DispatchQueue.main.async {
                guard client==self.device,token==self.generation else{return}
                self.pollTask=nil
                if !passive {self.busy=false;self.transfer=nil}
                guard let http=response as? HTTPURLResponse,http.statusCode==200,http.url==url,
                      let bytes,bytes.count<11500000,let packet=(try? JSONSerialization.jsonObject(with:bytes)) as? [String:Any] else { self.state="error";self.remoteTabs=[];self.offer=[:];self.paired=false;self.peer=nil;return }
                let state=packet["state"] as? String ?? "error"
                if self.state != state {self.state=state}
                if op=="poll" {
                    if self.paired != (state=="paired") {self.paired=(state=="paired")}
                    let hint=state=="paired" ? GlidePeer.validated(packet["peer"] as? String) : nil
                    if self.peer != hint {self.peer=hint}
                    let urls=state=="paired" ? RelayNode.displayTabs(packet["tabs"] as? [String] ?? []) : []
                    if urls != self.remoteTabs {self.remoteTabs=urls}
                }
                let next=packet["offer"] as? [String:Any] ?? [:]
                if (self.offer["seq"] as? Int) != (next["seq"] as? Int) { self.offer=next }
                if op=="send", kind=="part", self.state=="continue" {advance();return}
                if op=="send", self.state=="sent" { self.record("↑",kind);sent() }
                if op=="take",state=="paired",let p=packet["payload"] as? [String:Any] {
                    if kind != "part" || self.offer.isEmpty {self.record("↓",p["kind"] as? String ?? "")}
                    received(p)
                }
            }
        }
        if passive && !clearOnly {pollTask=task}
        if op=="send" || op=="take" { transfer=task.progress }
        task.resume()
    }
    private func record(_ direction:String,_ kind:String){
        let now=Date().formatted(date:.omitted,time:.shortened)
        events=Array((["\(direction)  \(kind)  ·  \(now)"]+events).prefix(10))
    }
}

struct ConnectSheet:View {
    @ObservedObject var session:Session
    @ObservedObject var link:PulseLink
    @Environment(\.dismiss) var dismiss
    var ru:Bool
    @State private var note=""
    @State private var groupLinks:[String]=[]
    @State private var groupName=""
    @Environment(\.scenePhase) private var phase
    @State private var parents=[Int]()
    @State private var sharing=false
    @AppStorage("glide.desktopHints") private var hints=""
    @State private var sharedSent=false
    private var remembered:[String] {
        hints.split(separator:",").compactMap{GlidePeer.validated(String($0))}
    }
    private var foreground:Bool {phase == .active && !link.host.isEmpty && !session.active.secret && !file}
    private var listing:[String] {
        guard sharing, foreground else{return []}
        return Array(session.tabs.lazy.filter { !$0.secret && RelayNode.safe($0.location) }.prefix(50).map(\.location))
    }
    private func remember(_ urls:[String]) {
        guard !session.active.secret else{return}
        link.receivedTabs=Array((urls+link.receivedTabs.filter{!urls.contains($0)}).prefix(50))
    }
    private func stopListing() {
        link.stopPoll()
        if sharing {link.hideListing()}
        sharing=false
        link.remoteTabs=[]
    }
    private func disconnect() {
        stopListing()
        groupLinks=[]
        parents=[]
        link.disconnect()
        sharedSent=false
    }
    private func forget(_ peer:String) {
        hints=remembered.filter{$0 != peer}.joined(separator:",")
        if link.peer==peer {disconnect()}
        session.feedback()
    }
    private func openMark(_ mark:GlideMark) {
        guard !session.active.secret,let url=URL(string:mark.address),RelayNode.safe(mark.address) else{return}
        dismiss()
        session.grid=false
        session.open(url)
        if let position=mark.position {session.active.resumePosition=(url.absoluteString,position.ratio,position.seconds)}
        link.inbox.removeAll{$0.id==mark.id}
    }
    @ViewBuilder private var inboxSection:some View {
        if !session.active.secret,!link.inbox.isEmpty {
            Section {
                ForEach(link.inbox) { mark in
                    Button {openMark(mark)} label:{
                        HStack(spacing:12) {
                            Image(systemName:mark.position==nil ? "link":"bookmark.fill")
                                .frame(width:36,height:36).background(Color.accentColor.opacity(0.13),in:Circle())
                            VStack(alignment:.leading,spacing:4) {
                                Text(verbatim:URL(string:mark.address)?.host ?? mark.address)
                                    .font(.body.weight(.medium)).lineLimit(1).truncationMode(.middle)
                                Text(verbatim:mark.address).lineLimit(1).font(.caption).foregroundStyle(.secondary)
                                if let position=mark.position {
                                    ProgressView(value:position.ratio)
                                    if position.seconds>0 {
                                        Text(verbatim:String(format:"%d:%02d",Int(position.seconds)/60,Int(position.seconds)%60))
                                            .font(.caption.monospacedDigit())
                                    }
                                }
                            }
                            Spacer(minLength:0)
                            Text(mark.date,style:.time).font(.caption).foregroundStyle(.secondary)
                        }.padding(.vertical,4)
                    }.accessibilityIdentifier("glideInboxItem")
                    .swipeActions {
                        Button(role:.destructive){link.inbox.removeAll{$0.id==mark.id}} label:{Image(systemName:"trash")}
                    }
                }
            } header:{Text(tr("Inbox","Входящие")+" · "+String(link.inbox.count))} footer:{
                Text(tr("Up to 50 links in this window. Open one to remove it, or swipe to discard.","До 50 ссылок в этом окне. Откройте ссылку или смахните для удаления."))
            }
        }
    }
    @ViewBuilder private var peerSection:some View {
        if !session.active.secret {
            if let peer=link.peer,link.paired,!remembered.contains(peer) {
                Button {
                    hints=GlidePeer.adding(peer,to:remembered).joined(separator:",")
                    session.feedback()
                } label:{Label(tr("Remember this PC","Запомнить этот ПК"),systemImage:"desktopcomputer")}
            }
            if !remembered.isEmpty {
                Section {
                    ForEach(remembered,id:\.self){ peer in
                        let online=foreground && link.paired && peer==link.peer
                        HStack(spacing:12) {
                            Image(systemName:online ? "checkmark.circle.fill":"desktopcomputer")
                                .foregroundStyle(online ? Color.mint:Color.secondary)
                            VStack(alignment:.leading,spacing:3) {
                                Text(verbatim:"PC · "+String(peer.prefix(8)).uppercased())
                                Text(online ? tr("Connected","Подключено"):tr("Not connected","Нет подключения"))
                                    .font(.caption).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Button(tr("Forget","Забыть"),role:.destructive){forget(peer)}.buttonStyle(.borderless)
                        }
                    }
                } header:{Text(tr("Known computers","Знакомые компьютеры"))} footer:{
                    Text(tr("A fresh QR code and approval are required every time. Forgetting a connected PC closes this session.","Для каждого подключения нужны новый QR-код и подтверждение. «Забыть» также отключит этот ПК."))
                }
            }
        }
    }
    @ViewBuilder private var shareSection:some View {
        if let url=session.sharingURL,!session.active.secret,RelayNode.safe(url.absoluteString) {
            Section(tr("From Share","Из меню «Поделиться»")) {
                Text(verbatim:url.absoluteString).font(.callout).lineLimit(3).truncationMode(.middle)
                Button {
                    guard link.paired,!link.busy else{return}
                    link.request("send",kind:"link",title:url.host ?? "VANTA",data:url.absoluteString,sent:{sharedSent=true})
                } label:{Label(tr("Send this link","Отправить ссылку"),systemImage:"paperplane.fill")}
                    .disabled(!link.paired || sharedSent)
                if sharedSent {Label(tr("Sent","Отправлено"),systemImage:"checkmark.circle")}
            }
        }
    }
    private func tabList(_ title:String,_ tabs:[String]) -> some View {
        DisclosureGroup(title+" · "+String(tabs.count)) {
            ForEach(Array(tabs.enumerated()),id:\.offset) { _,raw in
                Button {
                    if !session.active.secret,let url=URL(string:raw),RelayNode.safe(raw) {
                        dismiss();session.grid=false;session.open(url)
                    }
                } label:{
                    VStack(alignment:.leading,spacing:4) {
                        Text(verbatim:URL(string:raw)?.host ?? "").font(.body.weight(.medium))
                        Text(verbatim:raw).lineLimit(2).font(.caption).foregroundStyle(.secondary)
                    }
                }
            }
        }
    }
    @ViewBuilder private var relaySection:some View {
        if !session.active.secret && !link.host.isEmpty && ["paired","sent","busy","limit"].contains(link.state) {
            Section {
                Toggle(tr("Show my tabs","Показывать мои вкладки"),isOn:$sharing)
                    .onChange(of:sharing) { _ in
                        guard foreground else{return}
                        link.stopPoll()
                        link.request("poll",passive:true,tabs:listing)
                    }
                if !link.remoteTabs.isEmpty {tabList(tr("On Windows","На компьютере"),link.remoteTabs)}
                if !link.receivedTabs.isEmpty {tabList(tr("Received tabs","Полученные вкладки"),link.receivedTabs)}
            } header:{ Text(tr("Live tabs","Открытые вкладки")) } footer:{ Text(tr("Shares up to 50 regular HTTPS tabs with this PC only while Link is open.","На этом ПК будет видно до 50 обычных HTTPS-вкладок, только пока открыт Link.")) }
        }
    }
    @ViewBuilder private var branchAction:some View {
        let root=session.sendRoot ?? session.active.id
        if let page=session.tabs.first(where:{$0.id==root && !$0.secret}),!page.location.isEmpty {
            let count=session.trail(root).count
            Button {
                guard !session.active.secret,let data=session.encodeTrail(root) else {link.state="limit";return}
                link.request("send",kind:"trail",title:page.title,data:data)
            } label:{
                VStack(alignment:.leading,spacing:4) {
                    Label(tr("Send branch","Отправить ветку")+" · "+String(count),systemImage:"point.3.connected.trianglepath.dotted")
                    Text(verbatim:page.title.isEmpty ? page.location : page.title).lineLimit(1).font(.caption)
                }
            }.disabled(count>50)
        }
    }
    private func sendPosition(){
        let page=session.active, target=link.identifier
        let address=page.location
        guard !page.secret,let url=URL(string:address),Address.valid(url) else{return}
        page.web.evaluateJavaScript("[Math.max(0,Math.min(1,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))),document.querySelector('video')?.currentTime||0]",in:nil,in:.defaultClient) { result in
            guard target==link.identifier,session.active===page,page.location==address,!page.secret else{return}
            guard case .success(let value)=result,let values=value as? [NSNumber],values.count==2,
                  let bytes=try? JSONSerialization.data(withJSONObject:["url":address,"ratio":values[0],"seconds":values[1]] as [String:Any]) else{link.state="error";return}
            link.request("send",kind:"resume",title:page.title,data:String(decoding:bytes,as:UTF8.self))
        }
    }
    private func pushPart(_ file:PartFile19) {
        guard !session.active.secret && !link.busy else{return}
        let at=file.offset,target=link.identifier
        link.busy=true
        DispatchQueue.global(qos:.utility).async {
            let count=min(1048576,file.size-at)
            let data=(try? file.handle?.read(upToCount:count)) ?? Data()
            let encoded=data.base64EncodedString()
            DispatchQueue.main.async {
                guard target==link.identifier else{return}
                link.busy=false
                guard !session.active.secret, data.count==count else {link.state="error";return}
                file.offset+=count
                link.request("send",kind:"part",title:file.source.lastPathComponent,
                    data:"\(file.size):\(at):"+encoded,advance:{
                        if file.offset<file.size {pushPart(file)}
                    })
            }
        }
    }
    private func pullPart(_ file:PartFile19,_ seq:Int,_ name:String) {
        guard !session.active.secret,link.offer["seq"] as? Int == seq else{link.state="error";return}
        link.request("take",kind:"part",data:String(file.offset),received:{packet in
            guard packet["seq"] as? Int == seq,packet["offset"] as? Int == file.offset,
                  packet["size"] as? Int == file.size,packet["kind"] as? String == "part",
                  let data=packet["data"] as? String,let bytes=Data(base64Encoded:data),
                  bytes.count==min(1048576,file.size-file.offset),let handle=file.handle else{link.state="error";return}
            do{
                try handle.write(contentsOf:bytes)
                file.offset+=bytes.count
                if file.offset<file.size {pullPart(file,seq,name);return}
                try handle.close()
                file.handle=nil
                try FileManager.default.moveItem(at:file.source,to:Downloads.shared.destination(name))
                Downloads.shared.refresh()
                link.text=tr("Saved to Downloads","Сохранено в загрузках")
            }catch{link.state="error"}
        })
    }
    private func acceptOffer(_ expected:Int,later:Bool=false){
        guard !session.active.secret,link.offer["seq"] as? Int == expected,let kind=link.offer["kind"] as? String else{return}
        if kind != "large" {
            link.request("take",received:{ item in
                guard item["seq"] as? Int == expected,item["kind"] as? String == kind,!session.active.secret else{link.state="error";return}
                accept(item,later:later)
            })
            return
        }
        let temp=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        guard let size=link.offer["size"] as? Int,let seq=link.offer["seq"] as? Int,
              let file=PartFile19(temp,receiving:size) else {link.state="limit";return}
        pullPart(file,seq,link.offer["title"] as? String ?? "file")
    }
    private func sendFiles(_ urls:[URL]){
        guard (1...6).contains(urls.count),!session.active.secret,!link.busy else{link.state="limit";return}
        let target=link.identifier
        link.busy=true
        DispatchQueue.global(qos:.userInitiated).async {
            let file=urls.count==1 ? PartFile19(urls[0]):nil
            let data=file==nil ? Self.readFiles(urls):nil
            DispatchQueue.main.async {
                guard target==link.identifier else{return}
                link.busy=false
                if let file {pushPart(file);return}
                guard !session.active.secret,let data else{link.state="limit";return}
                link.request("send",kind:urls.count==1 ? "file":"files",title:urls.count==1 ? urls[0].lastPathComponent:"Files",data:data)
            }
        }
    }
    nonisolated private static func readFiles(_ urls:[URL])->String? {
        var batch=[[String:String]]()
        var left=8388608
        for url in urls {
            let access=url.startAccessingSecurityScopedResource()
            defer {if access {url.stopAccessingSecurityScopedResource()}}
            guard let file=try? FileHandle(forReadingFrom:url) else{return nil}
            defer {try? file.close()}
            guard let bytes=try? file.read(upToCount:left+1),bytes.count<=left else{return nil}
            left-=bytes.count
            batch.append(["title":String(url.lastPathComponent.prefix(96)),"data":bytes.base64EncodedString()])
        }
        if batch.count==1{return batch[0]["data"]}
        guard let bytes=try? JSONSerialization.data(withJSONObject:batch,options:.withoutEscapingSlashes) else{return nil}
        return String(decoding:bytes,as:UTF8.self)
    }
    private var outgoing:[String] {
        let group=session.active.group
        return session.tabs.filter { page in
            guard !page.secret,group.isEmpty || page.group==group,let url=URL(string:page.location) else {return false}
            return Address.valid(url)
        }.map { $0.location }
    }
    private func addGroup(){
        guard !session.active.secret else {return}
        var ids = [UUID]()
        for (index, link) in groupLinks.enumerated() {
            let page=Page()
            if parents.indices.contains(index),ids.indices.contains(parents[index]) {page.parentID=ids[parents[index]]}
            ids.append(page.id)
            page.group=groupName
            page.location=link
            page.title=URL(string:link)?.host ?? ""
            page.pending=true
            session.append(page,activate:false)
        }
        session.save()
        remember(groupLinks)
        groupLinks=[];parents=[]
    }
    @State private var file=false
    func tr(_ en:String,_ rs:String)->String{ru ? rs:en}
    var status:String {
        switch link.state {
        case "paired":return tr("Connected","Подключено")
        case "pending":return tr("Approve the device on Windows.","Подтвердите устройство на ПК.")
        case "sent":return tr("Waiting for the recipient","Ожидание получателя")
        case "busy":return tr("Another item is pending","Есть непринятая передача")
        case "limit":return tr("Transfer unavailable or over the limit","Передача недоступна или превышен лимит")
        case "":return tr("Only pair with your own PC.","Подключайтесь только к своему ПК.")
        default:return tr("Check the pairing link and Wi-Fi.","Проверьте ссылку и Wi-Fi.")
        }
    }
    func accept(_ item:[String:Any],later:Bool=false) {
        guard !session.active.secret,let kind=item["kind"] as? String,let raw=item["data"] as? String else{return}
        switch kind {
        case "text":link.text=raw
        case "resume","link":
            guard let mark=GlideMark(kind:kind,value:raw) else {link.state="error";return}
            if later || phase != .active || UIApplication.shared.applicationState != .active || !session.showConnect {
                link.inbox=mark.prepending(to:link.inbox)
                session.feedback()
            } else {
                remember([mark.address])
                openMark(mark)
            }
        case "trail":
            guard let nodes=RelayNode.decode(raw) else{link.state="limit";return}
            groupName=String((item["title"] as? String ?? "").prefix(36))
            if groupName.isEmpty { groupName="Trails" }
            parents=nodes.map(\.parent)
            groupLinks=nodes.map(\.url)
        case "group":
            guard !session.active.secret,let links=try? JSONDecoder().decode([String].self,from:Data(raw.utf8)),
                  (1...50).contains(links.count),links.allSatisfy({ URL(string:$0).map(Address.valid) == true }) else {return}
            let title=item["title"] as? String ?? ""
            groupName=title.isEmpty ? tr("Tab group","Группа вкладок") : String(title.prefix(36))
            parents=[];groupLinks=links
        case "marks":
            if let list=try? JSONDecoder().decode([String].self,from:Data(raw.utf8)){
                for s in list.prefix(500) { if let u=URL(string:s),Address.valid(u),!session.bookmarks.contains(s){session.toggle(s)} }
            }
        case "file":
            if let bytes=Data(base64Encoded:raw),bytes.count<=8388608 {
                do {try bytes.write(to:Downloads.shared.destination(item["title"] as? String ?? "file"),options:.withoutOverwriting);Downloads.shared.refresh();link.text=tr("Saved to Downloads","Сохранено в загрузках")}
                catch {link.state="error"}
            }
        default: break
        }
    }
    var body:some View {
        NavigationStack {
            List {
                inboxSection
                shareSection
                Section("Wi-Fi  /  \(link.host)") {
                    if !link.host.isEmpty { Text("ID  ·  \(link.identifier)").font(.headline.monospaced()) }
                    if link.host.isEmpty {
                        Text(tr("Scan the QR code in VANTA on Windows with Camera, or paste its link here.","Отсканируйте QR-код в VANTA на ПК камерой или вставьте ссылку."))
                        if let ip=URLComponents(string:link.code)?.queryItems?.first(where:{$0.name=="ip"})?.value {Text(verbatim:ip)}
                        SecureField("vanta://pair",text:$link.code).textInputAutocapitalization(.never).autocorrectionDisabled()
                    }
                    Text(status)
                    if let progress=link.transfer { ProgressView(progress) }
                    if !link.events.isEmpty {
                        DisclosureGroup(tr("This session","За сеанс")){
                            ForEach(Array(link.events.enumerated()),id:\.offset){ _,event in Text(verbatim:event).font(.caption.monospacedDigit())}
                        }
                    }
                    Button(link.host.isEmpty ? tr("Connect","Подключиться"):tr("Refresh","Обновить")){if !session.active.secret{link.request("poll",tabs:listing)}}
                    if !link.host.isEmpty {
                        Button(tr("Disconnect","Отключиться"),role:.destructive){disconnect()}
                    }
                }
                relaySection
                peerSection
                if !groupLinks.isEmpty && !session.active.secret {
                    Section(groupName) {
                        ForEach(Array(groupLinks.enumerated()),id:\.offset) { index,url in
                            HStack {if parents.indices.contains(index),parents[index]>=0 {Image(systemName:"arrow.turn.down.right")};Text(verbatim:url).font(.caption)}
                        }
                        Button(tr("Add tabs","Добавить вкладки")){addGroup()}
                        Button(tr("Cancel","Отмена"),role:.cancel){groupLinks=[]}
                    }
                }
                if let seq=link.offer["seq"] as? Int, groupLinks.isEmpty {
                    Section(tr("Incoming","Входящая передача")) {
                        Text(link.offer["title"] as? String ?? "VANTA").lineLimit(3)
                        Text((link.offer["kind"] as? String ?? "")+" · "+String(link.offer["size"] as? Int ?? 0)+" B")
                        let resume=["link","resume"].contains(link.offer["kind"] as? String ?? "")
                        Button(resume ? tr("Accept and open","Принять и открыть"):tr("Accept","Принять")){acceptOffer(seq)}
                        if resume {
                            Button {acceptOffer(seq,later:true)} label:{
                                Label(tr("Save for later","Отложить"),systemImage:"tray.and.arrow.down")
                            }
                        }
                        Button(tr("Decline","Отклонить"),role:.destructive){if link.offer["seq"] as? Int == seq {link.request("reject")}}
                    }
                }
                if let look=LumenLook(link.text), !session.active.secret {
                    LumenLookPreview(look:look,ru:ru){link.text=""}
                } else if !link.text.isEmpty {
                    Text(link.text).textSelection(.enabled)
                    Button(tr("Copy","Копировать")){UIPasteboard.general.string=link.text}
                }
                if !link.host.isEmpty && ["paired","sent","busy","limit"].contains(link.state) && !session.active.secret {
                    Section(tr("Send to Windows","На компьютер")) {
                        Button(tr("Current tab","Текущая вкладка")){
                            link.request("send",kind:"link",title:session.active.title,data:session.active.location)
                        }.disabled(session.active.location.isEmpty)
                        Button(tr("Include reading or video position","Передать с позицией чтения или видео")){sendPosition()}
                            .disabled(session.active.location.isEmpty)
                        branchAction
                        let pages=outgoing
                        if !pages.isEmpty {
                            DisclosureGroup(session.active.group.isEmpty ? tr("Regular tabs","Обычные вкладки") : session.active.group) {
                                ForEach(pages.indices,id:\.self) { index in Text(verbatim:pages[index]).font(.caption) }
                                Button(pages.count>50 ? tr("Limit of 50 tabs","Максимум 50 вкладок") : tr("Send group","Отправить группу")){
                                    if let data=try? JSONEncoder().encode(pages) {
                                        link.request("send",kind:"group",title:session.active.group,data:String(decoding:data,as:UTF8.self))
                                    }
                                }.disabled(pages.count>50)
                            }
                        }
                        Button {
                            let d=UserDefaults.standard
                            let scene=(d.object(forKey:"continuum.sky") as? Int ?? 92)+1
                            let material=d.object(forKey:"glide.material") as? Int ?? 3
                            link.request("send",kind:"text",title:"Lumen",data:"VANTA:L4:\(scene):\(material)")
                        } label: {Label(tr("Share appearance","Передать оформление"),systemImage:"paintpalette")}
                        TextField(tr("Text","Текст"),text:$note)
                        Button(tr("Paste from clipboard","Вставить из буфера")){note=UIPasteboard.general.string ?? ""}
                        Button(tr("Send text","Отправить текст")){link.request("send",kind:"text",title:"Text",data:note)}.disabled(note.isEmpty)
                        Button(tr("Bookmarks","Закладки")){
                            if let data=try? JSONEncoder().encode(Array(session.bookmarks.prefix(500))) {link.request("send",kind:"marks",title:"Bookmarks",data:String(decoding:data,as:UTF8.self))}
                        }
                        Button(tr("File · 100 MiB or batch · 8 MiB","Файл до 100 МиБ или пакет до 8 МиБ")){file=true}
                    }
                }
            }.disabled(link.busy || session.active.secret).navigationTitle("VANTA Link 4.1").navigationBarTitleDisplayMode(.inline)
                .toolbar { Button(tr("Done","Готово")){dismiss()}.accessibilityIdentifier("closeLink") }
                .fileImporter(isPresented:$file,allowedContentTypes:[.data],allowsMultipleSelection:true) { value in
                    if case let .success(urls)=value {sendFiles(urls)}
                }
        }
        .task(id:foreground) {
            guard foreground else {stopListing();return}
            while !Task.isCancelled {
                do {try await Task.sleep(nanoseconds:3_000_000_000)} catch {return}
                guard !Task.isCancelled,foreground else{return}
                if ["pending","paired","sent","busy","limit"].contains(link.state) {
                    link.request("poll",passive:true,tabs:listing)
                }
            }
        }
        .onDisappear {stopListing()}
        #if targetEnvironment(simulator)
        .onAppear {
            if ProcessInfo.processInfo.arguments.contains("-VantaTabsQA"),link.inbox.count==2 {
                try? Data("ready".utf8).write(to:URL(fileURLWithPath:NSTemporaryDirectory()).appendingPathComponent("inbox-visible"))
            }
        }
        #endif
        .privacySensitive()
        .overlay {if phase != .active {Color.black.ignoresSafeArea()}}
    }
}
private struct VaultRecord:Codable {
    var login="", password="", notes=""
}
private struct EclipseVault:View {
    let page:Page
    let ru:Bool
    let origin:String
    @State private var entry=VaultRecord()
    @State private var auth:LAContext?
    @State private var status=""
    @Environment(\.scenePhase) private var phase
    func tr(_ a:String,_ b:String)->String {ru ? b:a}
    var key:[String:Any] {
        [kSecClass as String:kSecClassGenericPassword,kSecAttrService as String:"VANTA.Eclipse.Vault",kSecAttrAccount as String:SHA256.hash(data:Data(origin.utf8)).map{String(format:"%02x",$0)}.joined()]
    }
    func lock(){
        auth?.invalidate()
        auth=nil
        entry=VaultRecord()
        status=""
    }
    var failure:String { tr("Check biometrics and device passcode.","Проверьте биометрию и код устройства.") }
    func unlock(){
        let ctx=LAContext()
        ctx.localizedFallbackTitle=""
        ctx.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,localizedReason:"VANTA Vault · "+origin){ok,_ in
            DispatchQueue.main.async {
                guard ok,phase == .active else {status=failure;return}
                var query=key
                query[kSecUseAuthenticationContext as String]=ctx
                query[kSecReturnData as String]=true
                var ref:CFTypeRef?
                let result=SecItemCopyMatching(query as CFDictionary,&ref)
                if result==errSecSuccess,let bytes=ref as? Data,let record=try? JSONDecoder().decode(VaultRecord.self,from:bytes){entry=record}
                else if result != errSecItemNotFound {status=failure;return}
                auth=ctx
                status=""
            }
        }
    }
    func save(){
        guard let ctx=auth,let data=try? JSONEncoder().encode(entry),let access=SecAccessControlCreateWithFlags(nil,kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly,.biometryCurrentSet,nil) else {status=failure;return}
        var query=key
        query[kSecUseAuthenticationContext as String]=ctx
        var item=query
        item[kSecValueData as String]=data
        item[kSecAttrAccessControl as String]=access
        var code=SecItemAdd(item as CFDictionary,nil)
        if code==errSecDuplicateItem {code=SecItemUpdate(query as CFDictionary,[kSecValueData as String:data] as CFDictionary)}
        if code==errSecSuccess {lock();status=tr("Saved","Сохранено")} else {status=failure}
    }
    func fill(){
        guard !page.secret,page.origin==origin else {return}
        let script="""
        if(location.origin!==expected || window!==top)return false;
        const live=e=>e && e.offsetWidth && e.offsetHeight && !e.disabled && !e.readOnly;
        const p=[...document.querySelectorAll('input[type=password]')].find(live);
        if(!p?.form || p.autocomplete==='new-password'||new URL(p.form.action).origin!==expected)return false;
        const u=[...p.form.querySelectorAll('input[type=email],input[type=text],input:not([type])')].find(live);
        p.value=pass;if(u)u.value=user;
        for(const e of [u,p])e?.dispatchEvent(new Event('input',{bubbles:true}));
        return true;
        """
        page.web.callAsyncJavaScript(script,arguments:["expected":origin,"pass":entry.password,"user":entry.login],in:nil,in:.defaultClient){ result in
            if case .success(let filled)=result,filled as? Bool==true {lock(); status=tr("Filled","Заполнено")}
            else {status=tr("No matching login form","Нет подходящей формы входа")}
        }
    }
    var body:some View {
        Form {
            Text(origin).font(.callout.monospaced())
            if auth == nil {
                Button(tr("Unlock with biometrics","Открыть по биометрии"),action:unlock)
            } else {
                TextField(tr("Login","Логин"),text:$entry.login).textInputAutocapitalization(.never).autocorrectionDisabled()
                SecureField(tr("Password","Пароль"),text:$entry.password)
                Button(tr("Generate password","Создать пароль")){
                    let alphabet=Array("abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%_-")
                    entry.password=String((0..<24).map{_ in alphabet.randomElement()!})
                }
                TextField(tr("Private notes","Защищённые заметки"),text:$entry.notes,axis:.vertical).autocorrectionDisabled()
                Button(tr("Save and lock","Сохранить и закрыть"),action:save)
                Button(tr("Fill on this site","Заполнить на этом сайте"),action:fill).disabled(entry.password.isEmpty)
                Button(tr("Delete record","Удалить запись"),role:.destructive){
                    guard let ctx=auth else{return}
                    var query=key
                    query[kSecUseAuthenticationContext as String]=ctx
                    if SecItemDelete(query as CFDictionary)==errSecSuccess{lock()}else{status=failure}
                }
            }
            Text(status)
        }.navigationTitle("Vault").privacySensitive()
        .onDisappear{lock()}.onChange(of:phase){ if $0 == .background {lock()} }
        .overlay{if phase != .active {Color.black.ignoresSafeArea()}}
    }
}

private struct FlowIsland:View {
    @ObservedObject var page:Page
    @ObservedObject var downloads=Downloads.shared
    @AppStorage("gameEnd") var end=0.0
    @State var playing=false
    @State var isVideo=false
    @State var media=""
    @State var now=Date()
    @State var progress=0.0
    @Environment(\.scenePhase) var phase
    @Environment(\.accessibilityReduceMotion) var reduce
    let ru:Bool
    let fullScreen:()->Void
    let openDownloads:()->Void
    private var downloading:Bool {!page.secret && !downloads.transfers.isEmpty}
    var body:some View {
        VStack {
            if end>0 || downloading || !media.isEmpty {
                HStack(spacing:12){
                    if end>0 {
                        Button {end=0} label:{
                            let n=max(0,Int(ceil(end-now.timeIntervalSince1970)))
                            Label(n==0 ? (ru ? "Время!" : "Time!") : String(format:"%02d:%02d",n/60,n%60),systemImage:"timer")
                        }
                    }
                    if downloading {
                        Button(action:openDownloads) {
                            Label(progress>0 ? "\(Int(progress*100))%" : (ru ? "Загрузка" : "Downloading"),systemImage:"arrow.down.circle")
                        }
                    }
                    if !media.isEmpty {
                        Button {page.web.evaluateJavaScript("(()=>{const media=Array.from(document.querySelectorAll('audio,video'));const m=media.find(m=>!m.paused)||media.find(m=>m.currentTime>0&&!m.ended);if(m){if(m.paused)m.play();else m.pause()}})()",in:nil,in:.defaultClient,completionHandler:nil)} label:{
                            HStack {
                                Image(systemName:playing ? "pause.fill":"play.fill")
                                Text(media).lineLimit(1)
                                TimelineView(.animation(minimumInterval:1/30,paused:reduce || !playing || phase != .active)){clock in
                                    HStack(spacing:2){
                                        ForEach(0..<6,id:\.self){i in
                                            Capsule().frame(width:2,height:playing ? 10+6*sin(clock.date.timeIntervalSinceReferenceDate*9+Double(i)*2):4)
                                        }
                                    }.frame(height:18)
                                }
                            }
                        }
                    }
                    if isVideo && !media.isEmpty {
                        Button(action:fullScreen) {
                            Image(systemName:"arrow.up.left.and.arrow.down.right").frame(width:44,height:44)
                        }.accessibilityLabel(ru ? "Видео на весь экран":"Full screen video")
                    }
                }.font(.caption.bold().monospacedDigit()).padding(.horizontal,16).frame(minHeight:44)
                    .glassSurface(Capsule()).padding(6)
                    .transition(.scale(scale:0.93).combined(with:.opacity))
            }
        }.animation(reduce ? nil:.easeOut(duration:0.18),value:media.isEmpty)
        .task(id:phase == .active && (end>0 || downloading || !page.location.isEmpty)){
            guard phase == .active && (end>0 || downloading || !page.location.isEmpty) else{media="";isVideo=false;return}
            while !Task.isCancelled {
                if end>0 {now=Date()}
                if let id=downloads.transfers.keys.first {progress=downloads.fraction(id)}
                if !page.location.isEmpty && !page.loading && !page.secret {
                    let script="(()=>{const list=Array.from(document.querySelectorAll('audio,video'));const e=list.find(m=>!m.paused)||list.find(m=>m.currentTime>0&&!m.ended);return e?[e.paused?'0':'1',e.tagName,(navigator.mediaSession?.metadata?.title||document.title||'Media').slice(0,80)]:[]})()"
                    let value:Any? = await withCheckedContinuation { continuation in
                        page.web.evaluateJavaScript(script,in:nil,in:.defaultClient) { result in
                            continuation.resume(returning:try? result.get())
                        }
                    }
                    guard !Task.isCancelled else{return}
                    let data=value as? [String] ?? []
                    playing=data.first=="1"
                    isVideo=data.count==3 && data[1]=="VIDEO"
                    media=data.last ?? ""
                } else {media=""}
                do{try await Task.sleep(nanoseconds:end>0 || downloading ? 900_000_000:2_500_000_000)}catch{return}
            }
        }
    }
}

private struct FlowPreview:View {
    @ObservedObject var page:Page
    @ObservedObject var session:Session
    @State private var offset=CGSize.zero
    @State private var anchor=CGSize.zero
    @Environment(\.accessibilityReduceMotion) private var quiet
    var body:some View {
        GeometryReader { geo in
            let w=min(520,geo.size.width*(geo.size.width>720 ? 0.46:0.81)), h=min(620,geo.size.height*0.58)
            VStack(spacing:0){
                HStack {
                    Image(systemName:"line.3.horizontal")
                    Text(URL(string:page.location)?.host ?? "Flow").font(.caption).lineLimit(1)
                    Spacer()
                    Button {if let u=URL(string:page.location),Address.valid(u){session.peek=nil;session.open(u)}} label:{Image(systemName:"arrow.up.right.square").frame(width:40,height:44)}
                    Button {session.peek=nil} label:{Image(systemName:"xmark").frame(width:40,height:44)}
                }.padding(.horizontal,12).contentShape(Rectangle())
                .gesture(DragGesture(coordinateSpace:.global).onChanged{g in
                    offset=CGSize(width:max(w-geo.size.width,min(0,anchor.width+g.translation.width)),height:max(0,min(geo.size.height-h,anchor.height+g.translation.height)))
                }.onEnded{ g in
                    let x:CGFloat=geo.size.width+offset.width-w/2 < geo.size.width/2 ? w-geo.size.width:0
                    anchor=CGSize(width:x,height:offset.height)
                    withAnimation(quiet ? nil:.easeOut(duration:0.2)){offset=anchor}
                })
                WebSurface(page:page)
            }.frame(width:w,height:h).background(.regularMaterial).clipShape(RoundedRectangle(cornerRadius:24))
            .overlay(RoundedRectangle(cornerRadius:24).stroke(.white.opacity(0.25)))
            .shadow(radius:20).position(x:geo.size.width-w/2+max(w-geo.size.width,offset.width),y:h/2+min(geo.size.height-h,offset.height))
            .onChange(of:geo.size){ _ in offset = .zero; anchor = .zero }
        }
    }
}
private struct EclipsePreferences:View {
    @ObservedObject var page:Page
    @ObservedObject var session:Session
    let ru:Bool
    @AppStorage("lumen.timing") private var timing=1
    @AppStorage("glass") var glass=0.56
    @AppStorage("glide.material") private var material=3
    @AppStorage("oled") var oled=false
    @AppStorage("gameEnd") var end=0.0
    @AppStorage("addressTop") private var addressTop = UIDevice.current.userInterfaceIdiom == .pad
    @AppStorage("compactPhoneBar") private var compactBar=true
    @AppStorage("leftOverview") private var leftTabs=false
    @AppStorage("obsidianShortcut") private var shortcut=0
    @AppStorage("cookies") var cookies=false
    @Environment(\.dismiss) var dismiss
    var body:some View {
        Section("Liquid Glass"){
            Picker(ru ? "Материал":"Material",selection:$material) {
                Text("Crystal").tag(0)
                Text("Frost").tag(1)
                Text("Obsidian").tag(2)
                Text("Diamond").tag(3)
            }.pickerStyle(.segmented)
            Picker(ru ? "Переходы":"Tab motion",selection:$timing){
                Text(ru ? "Быстро":"Fast").tag(0)
                Text(ru ? "Плавно":"Smooth").tag(1)
                Text(ru ? "Мягко":"Gentle").tag(2)
            }.pickerStyle(.segmented)
            if UIDevice.current.userInterfaceIdiom == .phone && compactBar && !addressTop {
                Picker(ru ? "Быстрая кнопка":"Quick button", selection:$shortcut) {
                    Text(ru ? "Новая или назад":"New or back").tag(0)
                    Text(ru ? "Закладки":"Bookmarks").tag(1)
                    Text(ru ? "Инструменты":"Tools").tag(2)
                    Text(ru ? "Загрузки":"Downloads").tag(3)
                    Text("Trails").tag(4)
                    Text("VANTA Link").tag(5)
                }
            }
            if UIDevice.current.userInterfaceIdiom == .phone && compactBar && !addressTop {Toggle(ru ? "Вкладки слева":"Tabs on the left",isOn:$leftTabs)}
            if UIDevice.current.userInterfaceIdiom == .pad {
                Toggle(ru ? "Адресная строка сверху":"Address bar at the top",isOn:$addressTop)
            } else {
                Picker(ru ? "Панель вкладок":"Tab bar",selection:Binding(
                    get:{addressTop ? 2 : (compactBar ? 0:1)},
                    set:{choice in addressTop=choice==2;compactBar=choice==0}
                )){
                    Text(ru ? "Компактная":"Compact").tag(0)
                    Text(ru ? "Снизу":"Bottom").tag(1)
                    Text(ru ? "Сверху":"Top").tag(2)
                }
            }
            Toggle("OLED",isOn:$oled)
            Label(ru ? "Прозрачность":"Transparency",systemImage:"circle.lefthalf.filled")
            Slider(value:$glass,in:0.1...0.9)
            Button(end>0 ? (ru ? "Остановить таймер":"Stop timer") : (ru ? "Игровой таймер · 25 мин":"Game timer · 25 min")){
                end=end>0 ? 0 : Date().timeIntervalSince1970+1500
                dismiss()
            }
            if !page.secret && !page.origin.isEmpty {
                NavigationLink("Vault"){EclipseVault(page:page,ru:ru,origin:page.origin)}
                Button(ru ? "Открыть в мини-окне":"Open in Flow"){
                    if let u=URL(string:page.location){session.preview(u);dismiss()}
                }
                Toggle("Shield · "+page.origin,isOn:Binding(get:{page.protectedSite},set:{enabled in
                    UserDefaults.standard.set(!enabled,forKey:"except:"+page.origin)
                    page.refreshRules()
                    page.web.reload()
                }))
            }
            Toggle(ru ? "Отклонять cookies · поддерживаемые сайты":"Reject optional cookies · supported sites",isOn:$cookies)
        }
    }
}

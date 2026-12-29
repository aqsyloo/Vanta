import Foundation

enum Action35:String,CaseIterable,Identifiable {
    case clean,citation,inspect
    var id:String { rawValue }
    static let api=1
    static let pinsKey="apps35"
    var key:String { "extension35."+rawValue }
    static func web(_ raw:String)->URLComponents? {
        guard raw.utf8.count<=8192,raw.range(of:#"(?i)^https?://[^/?#@\\\s]+([/?#].*)?$"#,options:.regularExpression) != nil,
              raw.rangeOfCharacter(from:.whitespacesAndNewlines)==nil,!raw.contains("\\"),
              let c=URLComponents(string:raw),let host=c.host,!host.isEmpty,c.user==nil,c.password==nil,c.url != nil else{return nil}
        return c
    }
    static func origin(_ raw:String)->String? {
        guard let c=web(raw),c.scheme?.lowercased()=="https",let host=c.url?.host?.lowercased(),host.contains("."),
              c.port==nil || c.port==443 else{return nil}
        return "https://"+host+"/"
    }
    static func apps(_ raw:[String])->[String] {
        var result=[String]()
        for item in raw {
            if let site=origin(item),!result.contains(site){result.append(site)}
            if result.count==8 {break}
        }
        return result
    }
    static func foreign(_ lang:String,ru:Bool)->Bool {
        let code=lang.lowercased().prefix(while:{$0 != "-" && $0 != "_"})
        return (2...3).contains(code.count) && code.allSatisfy{$0.isASCII && $0.isLetter} && code != "und" && String(code) != (ru ? "ru":"en")
    }
    func run(_ raw:String,title:String,grant:Int)->String? {
        guard grant==Self.api,let c=Self.web(raw),let host=c.host else{return nil}
        let domain=host+(c.port.map{":"+String($0)} ?? "")
        switch self {
        case .clean:
            let hash=raw.firstIndex(of:"#") ?? raw.endIndex
            guard let q=raw[..<hash].firstIndex(of:"?") else{return raw}
            let parts=raw[raw.index(after:q)..<hash].split(separator:"&",omittingEmptySubsequences:false)
            let keep=parts.filter { field in
                let name=String(field.prefix(while:{$0 != "="}))
                return (name.removingPercentEncoding ?? name).lowercased().range(of:"^(utm_[a-z0-9_]+|gclid|dclid|fbclid|msclkid|yclid|mc_cid|mc_eid)$",options:.regularExpression)==nil
            }
            return String(raw[..<q])+(keep.isEmpty ? "":"?"+keep.joined(separator:"&"))+String(raw[hash...])
        case .citation:
            let trimmed=title.trimmingCharacters(in:.whitespacesAndNewlines)
            var label=""
            for ch in (trimmed.isEmpty ? domain:trimmed).prefix(200) {
                if "\\[]<>`*_".contains(ch){label.append("\\")}
                label.append(ch.isWhitespace ? " ":ch)
            }
            let target=raw.replacingOccurrences(of:"<",with:"%3C").replacingOccurrences(of:">",with:"%3E")
            return "["+label+"](<"+target+">)"
        case .inspect:
            var names=[String]()
            for field in c.queryItems ?? [] {
                if !names.contains(field.name){names.append(field.name)}
                if names.count==20 {break}
            }
            let line=(c.scheme ?? "").uppercased()+"  ·  "+domain
            let path=c.percentEncodedPath.isEmpty ? "/":c.percentEncodedPath
            return [line,path,names.joined(separator:"  ·  ")].filter{!$0.isEmpty}.joined(separator:"\n")
        }
    }
}

enum Range34 {
    static let unit=4*1024*1024
    static let limit=16*1024*1024*1024
    static func parse(_ raw:String)->URL? {
        guard raw.utf8.count<=4096,!raw.contains("\\"),!raw.contains(where:{$0.isWhitespace}),
              let u=URL(string:raw),u.scheme=="https",u.user==nil,u.password==nil,u.port==nil,
              u.query==nil,u.fragment==nil,u.path.count>1,
              let name=u.host?.lowercased(),name.contains("."),!name.hasSuffix("."),!name.contains(":"),
              let end=name.split(separator:".").last,!end.allSatisfy({$0.isNumber}),
              !["internal","localhost","local","home","lan"].contains(String(end)) else{return nil}
        return u
    }
    static func length(_ header:String?,_ tag:String?)->Int? {
        guard let header,header.hasPrefix("bytes 0-0/"),let size=Int(header.dropFirst(10)),
              size>0,size<=limit,let tag,(2...256).contains(tag.utf8.count),
              tag.first=="\"",tag.last=="\"",tag.utf8.dropFirst().dropLast().allSatisfy({$0==33 || (35...126).contains($0)}) else{return nil}
        return size
    }
    static func span(_ index:Int,_ size:Int)->ClosedRange<Int> {
        (index*unit)...(min(size,(index+1)*unit)-1)
    }
}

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


// The wire tree is in pre-order. Never repair malformed indices from another device.
struct RelayNode: Codable, Equatable {
    let url: String
    let parent: Int

    static func safe(_ raw:String) -> Bool {
        guard raw.utf8.count <= 8192, !raw.contains("\\"),
              raw.rangeOfCharacter(from:.whitespacesAndNewlines) == nil,
              raw.rangeOfCharacter(from:.controlCharacters) == nil,
              let u=URL(string:raw),u.scheme?.lowercased()=="https",
              u.host?.isEmpty == false,u.user == nil,u.password == nil else{return false}
        return true
    }
    static func valid(_ nodes:[Self]) -> Bool {
        (1...50).contains(nodes.count) && nodes.enumerated().allSatisfy { i,node in
            node.parent >= -1 && node.parent < i && safe(node.url)
        }
    }
    static func decode(_ text:String) -> [Self]? {
        guard text.utf8.count <= 524288,
              let rows=try? JSONSerialization.jsonObject(with:Data(text.utf8)) as? [[String:Any]],
              (1...50).contains(rows.count), rows.allSatisfy({ row in
                  guard row.count==2,let n=row["parent"] as? NSNumber else{return false}
                  return ["i","q","s","l"].contains(String(cString:n.objCType))
              }),let nodes=try? JSONDecoder().decode([Self].self,from:Data(text.utf8)),valid(nodes) else{return nil}
        return nodes
    }
    static func encode(_ nodes:[Self]) -> String? {
        let encoder=JSONEncoder()
        encoder.outputFormatting = [.withoutEscapingSlashes]
        guard valid(nodes), let bytes=try? encoder.encode(nodes),bytes.count <= 524288 else{return nil}
        return String(decoding:bytes,as:UTF8.self)
    }
    static func displayTabs(_ input:[String]) -> [String] {
        guard input.count <= 50,input.reduce(0,{$0+$1.utf8.count}) <= 524288,input.allSatisfy(safe) else{return []}
        return input
    }
}
enum HyperTabs {
    static func leftCount(_ count: Int) -> Int {
        let n = max(0, count)
        return n / 2 + n % 2
    }
    static func chipWidth(available: CGFloat, count: Int) -> CGFloat {
        let slots = min(max(1, leftCount(count)), max(1, Int(available / 112)))
        return max(108, min(196, available / CGFloat(slots) - 4))
    }
}
// Portable tab projects use the same schema as Windows and Android. A Link 4.1
// peer receives an inert text message with an explicit project header.
struct Portable33: Codable {
    static let header = "VANTA:W1:"
    static let limit = 524288
    struct Entry: Codable, Identifiable {
        let id:Int
        let url:String
        let folder:String
        let pin:Bool
        var valid:Bool {
            guard id > 0, id <= 9007199254740991, folder.utf16.count <= 32, url.utf16.count <= 4096,
                url.lowercased().hasPrefix("https://"),
                !url.contains("\\"), !url.contains("?"), !url.contains("#"),
                !url.unicodeScalars.contains(where: {CharacterSet.whitespacesAndNewlines.contains($0)}),
                let u=URLComponents(string:url), let host=u.host, !host.isEmpty,
                u.user == nil, u.password == nil, (u.port ?? 443) <= 65535 else {return false}
            let authority=url.dropFirst(8).prefix(while:{$0 != "/"})
            guard !authority.contains("@"), !authority.contains("%") else {return false}
            return !(url+folder).unicodeScalars.contains { scalar in
                scalar.value < 32 || (0x202a...0x202e).contains(scalar.value) || (0x2066...0x2069).contains(scalar.value)
            }
        }
    }
    var format="vanta.workspace"
    var version=1
    var pages=[Entry]()
    var panes=[Int]()
    var x=0.5
    var y=0.5
    var wall = -1
    var valid:Bool {
        let ids=Set(pages.map(\.id))
        return format=="vanta.workspace" && version==1 && !pages.isEmpty && pages.count<=64 &&
            pages.allSatisfy(\.valid) && ids.count==pages.count && panes.count<=4 &&
            Set(panes).count==panes.count && Set(panes).isSubset(of:ids) && x.isFinite && y.isFinite
    }
    mutating func collect(_ url:String, folder:String, pin:Bool, secret:Bool){
        guard !secret, pages.count<64 else{return}
        let entry=Entry(id:pages.count+1,url:url,folder:folder,pin:pin)
        if entry.valid {pages.append(entry)}
    }
    static func parse(_ data:Data)->Self?{
        guard data.count <= limit, var p=try? JSONDecoder().decode(Self.self,from:data), p.valid else{return nil}
        p.x=max(0.2,min(0.8,p.x));p.y=max(0.2,min(0.8,p.y))
        if !(1...104).contains(p.wall) {p.wall = -1}
        return p
    }
    static func incoming(_ text:String)->Self?{
        guard text.hasPrefix(header),text.utf8.count<=262144 else{return nil}
        return parse(Data(text.dropFirst(header.count).utf8))
    }
    var data:Data?{
        let encoder=JSONEncoder()
        encoder.outputFormatting=[.withoutEscapingSlashes]
        guard valid,let bytes=try? encoder.encode(self),bytes.count<=Self.limit else{return nil}
        return bytes
    }
    var message:String?{
        guard let bytes=data,bytes.count+Self.header.utf8.count<=262144 else{return nil}
        return Self.header+String(decoding:bytes,as:UTF8.self)
    }
    func subset(_ ids:Set<Int>)->Self {
        var next=self
        next.pages.removeAll{!ids.contains($0.id)}
        next.panes.removeAll{!ids.contains($0)}
        return next
    }
    func matches(_ live:[String])->[Int:Int]{
        var used=Set<Int>(), found=[Int:Int]()
        for page in pages {
            if let i=live.indices.first(where:{!used.contains($0) && live[$0]==page.url}){
                used.insert(i);found[page.id]=i
            }
        }
        return found
    }
}

// A single text item. No background access to the system pasteboard.
enum Clip40 {
    static let header="VANTA:C1:"
    private static let reject=try? NSRegularExpression(pattern:#"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u202A-\u202E\u2066-\u2069]|\p{Cs}|-----BEGIN [\w ]*PRIVATE KEY|(?:gh[pousr]_|github_pat_|sk-)[a-zA-Z0-9_-]{16,}|(?:pass(?:word)?|пароль|secret|access_token|authorization|apikey|api_key|token|key|signature)\s*[:=]|bearer\s+\S+|https?://[^\s/]*@|vanta://pair|^\s*(?:\d[ -]?){4,8}\s*$"#,options:.caseInsensitive)
    static func allowed(_ s:String) -> Bool {
        guard let reject=reject, s.utf16.count<=4096,
              !s.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else{return false}
        return reject.firstMatch(in:s,range:NSRange(s.startIndex...,in:s))==nil
    }
    static func encode(_ s:String) -> String { allowed(s) ? header+s : "" }
    static func decode(_ raw:String) -> String? {
        guard raw.hasPrefix(header) else{return nil}
        let value=String(raw.dropFirst(header.count))
        return allowed(value) ? value : nil
    }
}

enum Prisma42 {
    static func host(_ raw:String)->String? {
        guard raw.utf8.count<=4096, raw.hasPrefix("https://"),
              raw.utf8.allSatisfy({$0<128}) else{return nil}
        let pieces=raw.dropFirst(8).split(separator:"/",maxSplits:1,omittingEmptySubsequences:false)
        guard pieces.count==2, !pieces[1].isEmpty, pieces[0].count<=253 else{return nil}
        let name=pieces[0].lowercased()
        let labels=name.split(separator:".",omittingEmptySubsequences:false)
        guard labels.count>1, let suffix=labels.last, suffix.contains(where:{$0.isLetter}),
              !["home","local","lan","internal","localhost"].contains(String(suffix)) else{return nil}
        for label in labels {
            guard (1...63).contains(label.count), label.first != "-",label.last != "-",
                  label.allSatisfy({$0.isNumber || $0.isLetter || $0=="-"}) else{return nil}
        }
        guard pieces[1].allSatisfy({$0.isNumber || $0.isLetter || "/-._~".contains($0)}),
              !pieces[1].split(separator:"/").contains(where:{$0=="." || $0==".."}) else{return nil}
        return name
    }
    static func withdrawal(_ packet:[String:Any])->Int? {
        guard packet["withdraw42"] as? Bool == true,
              let receipt=packet["receipt42"] as? [String:Any],receipt["kind"] as? String == "prisma",
              let seq=receipt["seq"] as? Int, seq>0,
              let status=receipt["status"] as? String, ["pending","review"].contains(status) else{return nil}
        return seq
    }
    static func receipt(_ value:[String:Any]?,ru:Bool)->String {
        guard let value,let seq=value["seq"] as? Int,seq>0,let status=value["status"] as? String else{return ""}
        let text:String
        switch status {
        case "pending":text=ru ? "Ожидает решения на ПК":"Waiting for PC"
        case "review":text=ru ? "Проверка адреса на ПК":"In review on PC"
        case "received":text=ru ? "Получено на ПК":"Received on PC"
        case "cancelled":text=ru ? "Запрос отозван":"Request withdrawn"
        case "declined":text=ru ? "Отклонено на ПК":"Declined on PC"
        case "sending":text=ru ? "Передаётся в очередь":"Adding to queue"
        case "vanta":text=ru ? "В очереди VANTA · на паузе":"In VANTA queue · paused"
        case "prism":text=ru ? "Задание принято Prism":"Prism accepted the job"
        case "duplicate":text=ru ? "Уже в очереди ПК":"Already queued on PC"
        case "failed":text=ru ? "Не добавлено. Проверьте очередь ПК.":"Not added. Check the PC queue."
        case "unknown":text=ru ? "Нет подтверждения. Проверьте ПК.":"No confirmation. Check the PC."
        default:return ""
        }
        let name=(value["kind"] as? String)=="prisma" ? "Prisma":"Link"
        return "\(name) · #\(seq) · \(text)"
    }
}

enum Budget41 {
    static func seconds(eco:Bool,gaming:Bool,limit:Int,index:Int)->Int {
        if gaming || ([2,4,8].contains(limit) && index>=limit) { return 30 }
        return eco ? 60 : 300
    }
}

// Keep thumbnail allocation proportional to the screen, including tall split views.
enum Light31 {
    static func launchSeconds(resuming:Bool)->Double { resuming ? 0.65 : 3.5 }
    static func previewPixels(width:Double,height:Double,scale:Double,lean:Bool)->Double {
        guard width>0, height>0, scale>0 else {return 0}
        let cap:Double=lean ? 256 : (width>600 ? 512 : 336)
        return min(width*scale,cap,768*width/height)
    }
}

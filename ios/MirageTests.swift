import Foundation
import CoreGraphics

@main
struct MirageTests {
    static func main() throws {
        precondition(LumenLook("VANTA:L4:104:3")?.index==103)
        precondition(LumenLook("VANTA:L4:105:3")==nil)
        precondition(LumenLook("VANTA:L4:0:1")==nil && LumenLook("VANTA:L4:28:4")==nil)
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
        let root=RelayNode(url:"https://example.com/",parent:-1)
        let child=RelayNode(url:"https://example.org/article?q=relay",parent:0)
        let nodes=[root,child,RelayNode(url:"https://example.net/",parent:1),root]
        guard let data=RelayNode.encode(nodes) else{preconditionFailure("Missing trail data")}
        precondition(RelayNode.decode(data)==nodes)
        precondition(RelayNode.decode("[]")==nil)
        precondition(RelayNode.decode(String(repeating:" ",count:524288)+data)==nil)
        precondition(RelayNode.decode("[{\"url\":\"https://example.com\",\"parent\":false}]")==nil)
        precondition(RelayNode.decode("[{\"url\":\"https://example.com\",\"parent\":-1,\"private\":true}]")==nil)
        precondition(RelayNode.encode([child])==nil)
        precondition(RelayNode.encode([root,RelayNode(url:root.url,parent:1)])==nil)
        precondition(RelayNode.encode([root,RelayNode(url:root.url,parent:-2)])==nil)
        precondition(RelayNode.encode(Array(repeating:root,count:50)) != nil)
        precondition(RelayNode.encode(Array(repeating:root,count:51))==nil)
        for unsafe in ["http://example.com","https://u:p@example.com","https://","file:///etc/hosts",
                       "https://example.com/\n","https://foo\\bar","https://example.com/"+String(repeating:"a",count:8192)] {
            precondition(!RelayNode.safe(unsafe))
            precondition(RelayNode.encode([root,RelayNode(url:unsafe,parent:0)])==nil)
            precondition(RelayNode.displayTabs([root.url,unsafe]).isEmpty)
        }
        precondition(RelayNode.displayTabs([root.url]) == [root.url])
        precondition(RelayNode.displayTabs(Array(repeating:root.url,count:51)).isEmpty)
        let article=GlideMark(kind:"resume",value:"{\"url\":\"https://example.org/\",\"ratio\":0.45,\"seconds\":35}")
        precondition(article?.position?.ratio==0.45 && article?.position?.seconds==35)
        for invalid in ["{\"url\":\"http://example.org/\",\"ratio\":0.4,\"seconds\":5}",
                        "{\"url\":\"https://example.org/\",\"ratio\":-1,\"seconds\":5}",
                        "{\"url\":\"https://example.org/\",\"ratio\":0.5,\"seconds\":604801}",
                        "{\"url\":\"https://example.org/\",\"ratio\":true,\"seconds\":0}"] {
            precondition(GlideMark(kind:"resume",value:invalid)==nil)
        }
        precondition(GlideMark(kind:"link",value:"https://abc:123@example.org/")==nil)
        precondition(GlideMark(kind:"text",value:"https://example.org/")==nil)
        var inbox=[GlideMark]()
        for i in 0..<60 {
            guard let mark=GlideMark(kind:"link",value:"https://example.org/\(i)") else{preconditionFailure("Invalid URL")}
            inbox=mark.prepending(to:inbox)
        }
        precondition(inbox.count==50 && inbox.last?.address=="https://example.org/10")
        let first=inbox[0]
        inbox=first.prepending(to:inbox)
        precondition(inbox.count==50 && inbox[0]==first && inbox[1].address=="https://example.org/58")
        let known=String(repeating:"d0",count:32)
        precondition(GlidePeer.adding(known,to:[known])==[known])
        precondition(GlidePeer.validated(known.uppercased())==nil)
        precondition(GlidePeer.validated(known+"f")==nil && GlidePeer.validated(nil)==nil)
        precondition(GlidePeer.validated(String(repeating:"z",count:64))==nil)
        precondition(GlideScene.index(base:61,count:62,hour:6,rotation:1)==0)
        precondition(GlideScene.index(base:60,count:62,hour:3,rotation:2)==1)
        precondition(GlideScene.index(base:2,count:62,hour:23,rotation:0)==2)
        precondition(GlideAddress.step(CGSize(width:-40,height:4),projected:-122)==1)
        precondition(GlideAddress.step(CGSize(width:76,height:0),projected:76) == -1)
        precondition(GlideAddress.step(CGSize(width:76,height:0),projected:44)==0)
        precondition(GlideAddress.step(CGSize(width:73,height:65),projected:100)==0)
        precondition(GlideAddress.step(CGSize(width:18,height:1),projected:125)==0)
        let card=CGRect(x:18,y:95,width:170,height:230)
        let stage=CGSize(width:390,height:850)
        precondition(GlideCard.rect(from:card,in:stage,travel:0)==card)
        let drag=GlideCard.rect(from:card,in:stage,travel:125)
        let far=GlideCard.rect(from:card,in:stage,travel:450)
        precondition(drag.width>card.width && far.width>drag.width && far.width<stage.width)
        precondition(abs(far.midX-stage.width/2)<0.001 && abs(far.midY-stage.height/2)<0.001)
        print("Glide inbox, peer hints, gallery, card geometry, Relay transfers, updates, gestures and shortcuts OK")
    }
}

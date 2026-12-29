import Foundation
import CoreGraphics

@main
struct MirageTests {
    static func main() throws {
        precondition(Budget41.seconds(eco:false,gaming:false,limit:0,index:9)==300)
        precondition(Budget41.seconds(eco:false,gaming:true,limit:0,index:0)==30)
        precondition(Budget41.seconds(eco:true,gaming:false,limit:2,index:1)==60)
        precondition(Budget41.seconds(eco:true,gaming:false,limit:2,index:2)==30)
        let review:[String:Any]=["kind":"prisma","seq":6,"status":"review"]
        precondition(Prisma42.withdrawal(["receipt42":review])==nil)
        precondition(Prisma42.withdrawal(["withdraw42":true,"receipt42":review])==6)
        precondition(Prisma42.withdrawal(["withdraw42":true,"receipt42":["kind":"prisma","seq":6,"status":"sending"]])==nil)
        precondition(Prisma42.host("https://example.org/design/Origin.zip")=="example.org")
        for raw in ["https://site.local/f","http://example.org/a","https://127.0.0.1/p","https://example.org/../a",
                    "https://foo.org/a?auth","https://foo.org/a#token","https://a@b.org/a","https://foo.org/a%20b","https://a.org:443/b","https://foo.org/"] {
            precondition(Prisma42.host(raw)==nil)
        }
        precondition(Prisma42.receipt(["kind":"prisma","seq":6,"status":"vanta"],ru:true).contains("на паузе"))
        precondition(Prisma42.receipt(["seq":6,"status":"invalid"],ru:false).isEmpty)
        let c40="  VANTA · Палитра 🌌\n#A8F4DE\n"
        precondition(Clip40.encode(c40)=="VANTA:C1:"+c40 && Clip40.decode("VANTA:C1:"+c40)==c40)
        for v in ["","  ","key=12345","пароль=пароль","vanta://pair","Bearer test","123456",String(repeating:"a",count:4097),"https://u:p@a.org/"] {
            precondition(Clip40.decode(Clip40.header+v)==nil)
        }
        let input35="https://docs.example.org/page?%75tm_source=a&tag=c%2Bd&tag=b+e&FBCLID=a#here"
        for tool in Action35.allCases {
            for grant in [-2,-1,0,2] {precondition(tool.run(input35,title:"",grant:grant)==nil)}
            for url in ["https://user@a.org/","javascript:hi","file:///tmp/b","https:///a.org","https://@a.org/"] {
                precondition(tool.run(url,title:"",grant:1)==nil)
            }
        }
        precondition(Action35.clean.run(input35,title:"",grant:1)=="https://docs.example.org/page?tag=c%2Bd&tag=b+e#here")
        precondition(Action35.citation.run("https://a.org/",title:"A [B]",grant:1)=="[A \\[B\\]](<https://a.org/>)")
        precondition(Action35.inspect.run(input35,title:"",grant:1)=="HTTPS  ·  docs.example.org\n/page\nutm_source  ·  tag  ·  FBCLID")
        precondition(Action35.apps([input35,input35,"http://example.org/","https://test.org:8090/"])==["https://docs.example.org/"])
        precondition(!Action35.foreign("RU-ru",ru:true) && Action35.foreign("fr-CA",ru:false))
        precondition(Range34.parse("https://example.org/a.zip") != nil)
        for raw in ["https://example.org/a?token=abc","file:///tmp/b","https://127.0.0.1/test","https://user@example.com/file"] {
            precondition(Range34.parse(raw)==nil)
        }
        precondition(Range34.length("bytes 0-0/512","\"tag\"")==512)
        precondition(Range34.length("bytes 0-0/512","W/\"weak\"")==nil)
        precondition(Range34.span(1,Range34.unit+3).count==3)
        var project33=Portable33()
        project33.collect("https://example.org/a",folder:"Дизайн",pin:true,secret:false)
        project33.collect("https://example.org/a",folder:"Вторая",pin:false,secret:false)
        project33.collect("https://example.org/?q=a",folder:"",pin:false,secret:false)
        project33.collect("https://example.org/private",folder:"",pin:false,secret:true)
        project33.panes=[1,2]
        precondition(project33.pages.count==2)
        precondition(project33.matches(["https://example.org/a"])==[1:0])
        precondition(project33.subset([2]).panes==[2])
        precondition(Portable33.incoming(project33.message!)?.pages.first?.folder=="Дизайн")
        precondition(Portable33.incoming("VANTA:W1:{}")==nil)
        project33.panes=[1,1]
        precondition(!project33.valid)
        for n in 0...100 {
            let left = HyperTabs.leftCount(n)
            precondition(left == n-left || left == n-left+1)
            precondition((108...196).contains(HyperTabs.chipWidth(available: 162, count: n)))
        }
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
        precondition(Light31.launchSeconds(resuming:true)<1 && Light31.launchSeconds(resuming:false)==3.5)
        precondition(Light31.previewPixels(width:390,height:810,scale:3,lean:false)==336)
        precondition(Light31.previewPixels(width:1024,height:769,scale:2,lean:false)==512)
        precondition(Light31.previewPixels(width:1024,height:769,scale:2,lean:true)==256)
        precondition(Light31.previewPixels(width:300,height:1200,scale:2,lean:false)==192)
        precondition(Light31.previewPixels(width:156,height:240,scale:1,lean:false)==156)
        precondition(Light31.previewPixels(width:0,height:500,scale:2,lean:false)==0)
        print("Light preview sizing and session launch checks passed")
        print("Glide inbox, peer hints, gallery, card geometry, Relay transfers, updates, gestures and shortcuts OK")
    }
}

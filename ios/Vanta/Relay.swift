import SwiftUI
import WebKit

struct RelayWindowSeed: Codable, Hashable {
    var id = UUID()
    let url: String?
}
struct RelaySnapshot {
    let id: UUID
    let parent: UUID?
    let url, title, group: String
    let pinned: Bool
    init(_ p: Page) {
        id=p.id; parent=p.parentID; url=p.location; title=p.title
        group=p.group; pinned=p.pinned
    }
}
struct RelayRow: Identifiable {
    let page: Page
    let level: Int
    var id: UUID { page.id }
}
extension Session {
    func trail(_ root:UUID? = nil) -> [RelayRow] {
        guard !active.secret else{return []}
        let pages = tabs.filter { !$0.secret }
        let children = Dictionary(grouping:pages,by:\.parentID)
        var seen = Set<UUID>()
        var result = [RelayRow]()
        let roots: [Page]
        if let root { roots = pages.filter { $0.id == root } }
        else { roots = (children[nil] ?? []) + pages }
        for page in roots where !seen.contains(page.id) {
            var stack = [RelayRow(page:page,level:0)]
            while let row = stack.popLast() {
                guard seen.insert(row.id).inserted else {continue}
                result.append(row)
                for child in (children[row.id] ?? []).reversed() {
                    stack.append(RelayRow(page:child,level:row.level+1))
                }
            }
        }
        return result
    }
    func encodeTrail(_ root:UUID) -> String? {
        let rows = trail(root)
        guard rows.count <= 50 else{return nil}
        var indexes = [UUID:Int]()
        let nodes = rows.enumerated().map { index,row -> RelayNode in
            let parent = row.page.parentID.flatMap { indexes[$0] } ?? -1
            indexes[row.id] = index
            return RelayNode(url:row.page.location,parent:parent)
        }
        return RelayNode.encode(nodes)
    }
    func closeTrail(_ root:UUID) {
        let branch = trail(root).map(\.page)
        guard let first=branch.first else{return}
        closedBranch=branch.map(RelaySnapshot.init)
        let removed=Set(branch.map(\.id))
        tabs.removeAll { removed.contains($0.id) }
        for p in branch {
            p.clearPreview(); p.addressDraft=nil; p.newTab=nil
            p.releaseSurface()
        }
        if removed.contains(active.id) {
            if let next=tabs.first(where:{$0.id==first.parentID && !$0.secret}) ?? tabs.last(where:{!$0.secret}) {
                switchTo(next)
            } else {open()}
        }
        feedback(); save()
    }
    func restoreTrail() {
        guard !active.secret,!closedBranch.isEmpty else{return}
        var ids = [UUID:UUID]()
        for row in closedBranch {
            let p = Page()
            p.parentID = row.parent.flatMap { id in
                ids[id] ?? tabs.first(where:{!$0.secret && $0.id==id})?.id
            }
            p.group=row.group;p.pinned=row.pinned;p.title=row.title
            if RelayNode.safe(row.url) { p.location=row.url;p.pending=true }
            ids[row.id]=p.id
            append(p,activate:false)
        }
        tabs=tabs.filter(\.pinned)+tabs.filter{!$0.pinned}
        closedBranch=[]
        feedback();save()
    }
}
struct RelayTrails: View {
    @ObservedObject var session: Session
    let ru: Bool
    @Environment(\.dismiss) private var dismiss
    @State private var closing: UUID?
    @State private var confirm=false
    func tr(_ en:String,_ rs:String) -> String {ru ? rs:en}

    private func title(_ p:Page) -> String {
        if !p.title.isEmpty {return p.title}
        return URL(string:p.location)?.host ?? tr("New tab","Новая вкладка")
    }
    private func cell(_ row: RelayRow) -> some View {
        let p = row.page
        return HStack(spacing:8) {
            Button {
                session.switchTo(p)
                session.grid=false
                dismiss()
            } label:{
                HStack(spacing:10) {
                    Image(systemName: row.level > 0 ? "arrow.turn.down.right" : "point.3.connected.trianglepath.dotted")
                        .foregroundStyle(row.level > 0 ? Color.secondary:Color.accentColor)
                        .frame(width:22)
                    VStack(alignment:.leading,spacing:4) {
                        Text(verbatim:title(p)).font(.body.weight(.medium)).lineLimit(1)
                        if let host=URL(string:p.location)?.host {
                            Text(verbatim:host).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                        }
                    }
                    Spacer(minLength:0)
                    if session.active===p {Image(systemName:"checkmark.circle.fill").foregroundStyle(Color.accentColor)}
                }.padding(.leading,CGFloat(min(row.level,4))*12)
                    .frame(minHeight:48).contentShape(Rectangle())
            }.buttonStyle(.plain)
             .accessibilityValue(tr("Level ","Уровень ")+String(row.level+1))
            Menu {
                Button {
                    session.sendRoot=p.id
                    dismiss()
                } label:{Label(tr("Send branch","Отправить ветку"),systemImage:"paperplane")}
                .disabled(p.location.isEmpty)
                Button(role:.destructive) {
                    closing=p.id;confirm=true
                } label:{Label(tr("Close branch","Закрыть ветку"),systemImage:"xmark.circle")}
            } label:{Image(systemName:"ellipsis.circle").frame(width:44,height:44)}
                .accessibilityLabel(tr("Branch actions","Действия с веткой"))
        }
    }
    var body: some View {
        NavigationStack {
            List {
                if !session.active.secret {
                    if !session.closedBranch.isEmpty {
                        Button { session.restoreTrail() } label:{
                            Label(tr("Restore branch","Вернуть ветку")+" · "+String(session.closedBranch.count),systemImage:"arrow.uturn.backward")
                        }.accessibilityIdentifier("restoreTrail")
                    }
                    Section {
                        ForEach(session.trail()) { row in cell(row) }
                    } footer:{
                        Text(tr("Open a link in a new tab to grow a branch. You can send the branch to a paired device or close it together.","Откройте ссылку в новой вкладке, чтобы создать ветку. Ветку можно отправить на связанное устройство или закрыть целиком."))
                    }
                }
            }
            .navigationTitle("Trails")
            .toolbar { Button(tr("Done","Готово")){dismiss()}.accessibilityIdentifier("closeTrails") }
            .confirmationDialog(tr("Close the whole branch?","Закрыть ветку целиком?"),isPresented:$confirm,titleVisibility:.visible) {
                if let id=closing {
                    Button(tr("Close branch","Закрыть ветку")+" · "+String(session.trail(id).count),role:.destructive) { session.closeTrail(id) }
                }
            } message: {Text(tr("Includes pinned descendants. You can restore the last branch.","Включая закреплённые вкладки. Последнюю ветку можно вернуть."))}
        }
        #if targetEnvironment(simulator)
        .onAppear {
            if ProcessInfo.processInfo.arguments.contains("-VantaTabsQA") {
                try? Data().write(to:URL(fileURLWithPath:NSTemporaryDirectory()).appendingPathComponent("trails-visible"))
            }
        }
        #endif
    }
}

import SwiftUI
import WidgetKit

struct SearchEntry: TimelineEntry { let date:Date }

struct SearchProvider: TimelineProvider {
    func placeholder(in context:Context) -> SearchEntry {SearchEntry(date:Date())}
    func getSnapshot(in context:Context,completion:@escaping(SearchEntry)->Void){completion(placeholder(in:context))}
    func getTimeline(in context:Context,completion:@escaping(Timeline<SearchEntry>)->Void){
        completion(Timeline(entries:[placeholder(in:context)],policy:.never))
    }
}
struct SearchTile:View {
    var sky:some View {
        LinearGradient(colors:[Color(red:0.04,green:0.21,blue:0.23),Color(red:0.06,green:0.07,blue:0.12),Color(red:0.14,green:0.08,blue:0.21)],startPoint:.topLeading,endPoint:.bottomTrailing)
    }
    var body:some View {
        let ru=Locale.preferredLanguages.first?.hasPrefix("ru") ?? false
        let content=VStack(alignment:.leading,spacing:14){
            Text("VANTA").font(.headline.weight(.bold)).tracking(3)
            HStack(spacing:8){
                Image(systemName:"magnifyingglass").foregroundStyle(.mint)
                Text(ru ? "Поиск":"Search").font(.subheadline)
                Spacer(minLength:0)
            }.padding(12).background(.white.opacity(0.13),in:Capsule())
        }.foregroundStyle(.white).widgetURL(URL(string:"vanta://search"))
        if #available(iOSApplicationExtension 17.0,*) {
            content.containerBackground(for:.widget){sky}
        }else{ZStack{sky;content.padding(12)}}
    }
}
@main struct SearchWidget:Widget {
    var body:some WidgetConfiguration {
        StaticConfiguration(kind:"VantaSearch",provider:SearchProvider()){_ in SearchTile()}
            .configurationDisplayName("VANTA")
            .description(Locale.preferredLanguages.first?.hasPrefix("ru") == true ? "Быстрый поиск":"Quick search")
            .supportedFamilies([.systemSmall,.systemMedium])
    }
}

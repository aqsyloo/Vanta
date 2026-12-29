package io.github.aqsyloo.vanta;

/** Runs without the Android emulator or a network connection. */
public final class MirageTest {
    private static int checked;
    private static void expect(boolean ok, String label) {
        if (!ok) throw new AssertionError(label);
        checked++;
    }
    public static void main(String[] args) {
        expect(Mirage.lightCacheKiB(true)==4096,"low-memory cache");
        expect(Mirage.lightCacheKiB(false)==8192,"standard cache");
        expect(Mirage.lightWidth(false,false)==336,"phone preview");
        expect(Mirage.lightWidth(false,true)==512,"tablet preview");
        expect(Mirage.lightWidth(true,true)==256,"eco preview");
        expect(Mirage.launchMillis(true)==650,"resume animation");
        expect(Mirage.launchMillis(false)==3500,"first launch animation");
        for(int count=0;count<=100;count++){
            int left=Mirage.leftCount(count),right=count-left;
            expect(left==right||left==right+1,"symmetric strip");
            int dp=Mirage.chipWidth(158,count);
            expect(dp>=108 && dp<=196,"touch width");
        }
        expect(Mirage.chipWidth(172,4)==172,"no partial chip on phones");
        expect(Mirage.leftCount(4)==2&&Mirage.leftCount(3)==2,"logo stays in the middle");
        expect(Mirage.addressStep(-80,8,-1200,2)==1,"short directional swipe");
        expect(Mirage.addressStep(76,0,0,1)==-1,"deliberate horizontal drag");
        expect(Mirage.addressStep(160,6,-520,2)==0,"reversing cancels");
        expect(Mirage.addressStep(73,65,800,1)==0,"diagonal");
        expect(Mirage.addressStep(20,1,1000,1)==0,"short edit tap");
        expect(Relay.appearance("VANTA:L4:104:3")[0]==103,"last scene");
        expect(Relay.appearance("VANTA:L4:4:4")==null && Relay.appearance("VANTA:L4:105:0")==null,"reject unknown looks");
        String current="v1.16.0", next="v1.16.1";
        String file="Vanta-Glide-1.16.1-Android.apk";
        String link=Mirage.RELEASES+"download/"+next+"/"+file;
        expect(Mirage.eligible(current,next,false,false,file,link,"uploaded",1000),"valid APK");
        expect(!Mirage.eligible(current,next,true,false,file,link,"uploaded",1000),"draft");
        expect(!Mirage.eligible(current,next,false,true,file,link,"uploaded",1000),"preview");
        expect(!Mirage.eligible(current,next,false,false,file,link,"open",1000),"partial");
        expect(!Mirage.eligible(current,next,false,false,file,link,"uploaded",0),"empty");
        expect(!Mirage.eligible(current,next,false,false,file,link+"?next=1","uploaded",10),"query");
        expect(!Mirage.eligible(current,next,false,false,file,link.replace("aqsyloo","other"),"uploaded",10),"wrong repo");
        expect(!Mirage.eligible(current,next,false,false,"Vanta-Setup-x64.exe",link,"uploaded",10),"Windows update");
        expect(!Mirage.eligible(current,"v2.0.0",false,false,file,link,"uploaded",10),"old APK");
        expect(Mirage.newer("v1.14.10","v1.14.9"),"numeric patch comparison");
        expect(Mirage.newer("v1.15.0","v1.14.99"),"minor comparison");
        expect(Mirage.newer("v2.0.0","v1.99.99"),"major comparison");
        for (String invalid:new String[]{current,"v1.13.99","v1.15","v1.15.0-rc.1","v02.0.0","v1.14.99999999999","v2.0.0/",""})
            expect(!Mirage.newer(invalid,current),"invalid or outdated "+invalid);
        expect(!Mirage.due(90000000,0,false,false),"disabled");
        expect(!Mirage.due(90000000,0,true,true),"private");
        expect(!Mirage.due(90000000,80000000,true,false),"interval");
        expect(Mirage.due(90000000,0,true,false),"due");
        // Pixel 6 overview and the two 310 ms swipes in check-emulator.sh.
        for(int direction:new int[]{-1,1}){
            float x=direction<0?800:279;
            for(int step:new int[]{1,8,17,45,95,320}){
                Mirage.ScreenMotion speed=new Mirage.ScreenMotion(x,698,0);
                for(int time=step;time<310;time+=step)
                    speed.sample(x+direction*411*time/310f,698,time);
                speed.sample(x+direction*411,698,310);
                expect(Mirage.dismiss(direction*411,0,484,speed.vx,2.625f),"swipe "+direction+" at "+step+" ms");
                expect(direction*speed.vx>=0,"consistent velocity "+direction+" at "+step+" ms");
            }
            expect(!Mirage.dismiss(direction*87,0,484,direction*281,2.625f),"small swipe");
            expect(!Mirage.dismiss(direction*411,390,484,direction*1325,2.625f),"diagonal");
            Mirage.ScreenMotion reverse=new Mirage.ScreenMotion(x,698,0);
            reverse.sample(x+direction*320,698,140);
            reverse.sample(x+direction*380,698,190);
            reverse.sample(x+direction*195,698,244);
            expect(direction*reverse.vx<0,"reversed velocity");
            expect(!Mirage.dismiss(direction*195,0,484,reverse.vx,2.625f),"intentional reversal");
        }
        expect(Mirage.progress(-4,100)==0 && Mirage.progress(200,100)==1 && Mirage.progress(50,100)==.5f,"tracking bounds");
        expect(Mirage.commit(101,200,0,1),"distance");
        expect(Mirage.commit(31,200,780,1),"flick");
        expect(!Mirage.commit(101,200,-720,1),"reversal");
        expect(!Mirage.commit(12,200,930,1),"noise");
        expect(!Mirage.commit(36,200,0,1),"short drag");
        expect("https://x.test/a?x=a%20b&y=3#id".equals(Mirage.cleanLink("https://x.test/a?x=a%20b&gclid=2&y=3&utm_campaign=test#id")),"preserve order and encoding");
        expect("https://x.test/a#q".equals(Mirage.cleanLink("https://x.test/a?FBCLID=A#q")),"clean query");
        expect("https://x.test/#?utm_id=2".equals(Mirage.cleanLink("https://x.test/#?utm_id=2")),"fragment");
        expect(Mirage.shortcut("@GITHUB").equals("https://github.com/search?q="),"case-insensitive shortcut");
        expect(Mirage.shortcut("@other")==null,"unknown engine");
        int[] parents={3,-1,0,1,1,-1};
        expect(Relay.walk(parents,-1).equals(java.util.List.of(1,3,0,2,4,5)),"ordered forest despite pinning");
        expect(Relay.walk(parents,3).equals(java.util.List.of(3,0,2)),"close selected branch only");
        expect(Relay.walk(new int[]{1,0,-1},-1).equals(java.util.List.of(2)),"ignore cycle on restore");
        expect(Relay.walk(new int[]{0,-1,100},-1).equals(java.util.List.of(0,1,2)),"detached roots");
        int[] deep=new int[10000];
        for(int n=0;n<deep.length;n++)deep[n]=n-1;
        expect(Relay.walk(deep,0).size()==deep.length,"deep trail, no recursion");
        String url="https://example.org";
        expect(Relay.entry(url,-1,0)&&Relay.entry(url,0,1)&&Relay.entry(url,48,49),"valid trail entries");
        for(Object parent:new Object[]{null,-2,"-1",1.0,2,3,Boolean.FALSE})
            expect(!Relay.entry(url,parent,2),"invalid parent "+parent);
        expect(!Relay.entry(url,0,0)&&!Relay.entry(url,-1,50),"no self-parent or overflow");
        for(String bad:new String[]{"","file:///tmp/test","http://example.org","https://guest@example.org","https://example.org:65536","https://bad\\host.org","https:///empty","https://foo%40bar.org",url+"/"+"я".repeat(4096)})
            expect(!Relay.entry(bad,-1,0),"invalid address");
        String limit="я".repeat(262144);
        expect(Relay.fits(limit)&&!Relay.fits(limit+"!"),"UTF-8 byte budget");
        expect(Relay.dock("543210").equals("543210"),"custom toolbar order");
        for(String order:new String[]{null,"","0123456","012344","123456"})
            expect(Relay.dock(order).equals("012345"),"keep every button accessible");
        expect(Relay.follow(60,40,1)==0 && Relay.follow(-60,40,0)==-40 && Relay.follow(20,40,.5f)==15,"finger tracking converges");
        String token="af".repeat(32);
        expect(Relay.peer("paired",token).equals(token),"confirmed device label");
        expect(Relay.peer("pending",token).isEmpty() && Relay.peer("error",token).isEmpty(),"unconfirmed peers");
        for(String bad:new String[]{"",null,"fa",token+"a","zz".repeat(32)})
            expect(Relay.peer("paired",bad).isEmpty(),"invalid peer");
        expect(Relay.sharedLink(" "+url+" ").equals(url),"explicit shared address");
        for(String bad:new String[]{"http://example.org","https://guest@example.org",url+" "+url,"vanta://pair",null})
            expect(Relay.sharedLink(bad).isEmpty(),"reject untrusted share");
        expect(Relay.position(.6,100) && Relay.position(1,604800),"valid reading position");
        expect(!Relay.position(-1,0) && !Relay.position(1,Double.NaN) && !Relay.position(0,604801),"invalid reading position");
        expect(Relay.scene(61,1,0,1,62)==0 && Relay.scene(61,24,1,2,62)==0,"wrap artwork schedule");
        expect(Relay.scene(0,6,0,5,62)==0 && Relay.scene(0,6,0,6,62)==1,"six-hour schedule");
        expect(Relay.scene(22,0,33,23,62)==22 && Relay.scene(99,0,33,23,62)==61,"manual wallpaper");
        expect(Relay.shade(255,true)>Relay.shade(0,true) && Relay.shade(255,false)==82,"adaptive readability");
        System.out.println("Glide checks passed: "+checked);
    }
}

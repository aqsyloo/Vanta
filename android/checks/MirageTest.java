package io.github.aqsyloo.vanta;

/** Runs without the Android emulator or a network connection. */
public final class MirageTest {
    private static int checked;
    private static void expect(boolean ok, String label) {
        if (!ok) throw new AssertionError(label);
        checked++;
    }
    public static void main(String[] args) {
        String current="v1.14.0", next="v1.14.1";
        String file="Vanta-Mirage-1.14.1-Android.apk";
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
        System.out.println("Mirage checks passed: "+checked);
    }
}

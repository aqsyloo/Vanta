package io.github.aqsyloo.vanta;

import java.util.regex.Pattern;

/** Pure decision rules shared by input handlers, the update client and the local JVM smoke test. */
final class Mirage {
    static int lightCacheKiB(boolean lowRam) {return (lowRam ? 4 : 8)*1024;}
    static int lightWidth(boolean eco, boolean wide) {return eco ? 256 : wide ? 512 : 336;}
    static int launchMillis(boolean restoring) {return restoring ? 650 : 3500;}
    static int leftCount(int count) {return Math.max(0,count)/2 + Math.max(0,count)%2;}
    static int chipWidth(int available, int count) {
        int perSide=Math.min(Math.max(1,leftCount(count)),Math.max(1,available/108));
        return Math.max(108,Math.min(196,available/perSide));
    }
    private Mirage() {}
    static final String RELEASES = "https://github.com/aqsyloo/Vanta/releases/";
    private static final Pattern TAG = Pattern.compile("v(0|[1-9][0-9]{0,4})\\.(0|[1-9][0-9]{0,4})\\.(0|[1-9][0-9]{0,4})");
    private static final Pattern APK = Pattern.compile("Vanta-[A-Za-z0-9_-]+-[0-9.]+-Android\\.apk");

    static String shortcut(String key) {
        switch(key.toLowerCase(java.util.Locale.ROOT)){
            case "@youtube":return "https://www.youtube.com/results?search_query=";
            case "@steam":return "https://store.steampowered.com/search/?term=";
            case "@github":return "https://github.com/search?q=";
            default:return null;
        }
    }

    static String cleanLink(String url) {
        int start=url.indexOf('?'), hash=url.indexOf('#');
        if(start<0 || (hash>=0 && hash<start))return url;
        String query=url.substring(start+1,hash<0?url.length():hash);
        StringBuilder out=new StringBuilder(url.substring(0,start));
        boolean first=true;
        for(String pair:query.split("&",-1)){
            String key=pair.split("=",2)[0].toLowerCase(java.util.Locale.ROOT);
            if(key.startsWith("utm_")||key.equals("gclid")||key.equals("fbclid")||key.equals("yclid"))continue;
            out.append(first?'?':'&').append(pair);
            first=false;
        }
        if(hash>=0)out.append(url.substring(hash));
        return out.toString();
    }

    static boolean newer(String tag, String current) {
        if (tag == null || !TAG.matcher(tag).matches() || !TAG.matcher(current).matches()) return false;
        String[] next = tag.substring(1).split("\\."), before = current.substring(1).split("\\.");
        for (int i = 0; i < 3; i++) {
            int diff = Integer.parseInt(next[i]) - Integer.parseInt(before[i]);
            if (diff != 0) return diff > 0;
        }
        return false;
    }

    static boolean eligible(String current, String tag, boolean draft, boolean preview,
                            String name, String url, String state, long size) {
        return !draft && !preview && newer(tag,current) && "uploaded".equals(state) && size > 0
            && name != null && APK.matcher(name).matches() && name.endsWith("-"+tag.substring(1)+"-Android.apk")
            && (RELEASES+"download/"+tag+"/"+name).equals(url);
    }

    static boolean due(long now, long checked, boolean enabled, boolean privateMode) {
        return enabled && !privateMode && (now < checked || now - checked >= 86400000L);
    }

    // Never estimate release velocity in card coordinates: translation follows the
    // finger and can turn dropped or batched move events into a false reversal.
    static final class ScreenMotion {
        private float baseX,baseY,anchorX,anchorY;
        private long baseTime,anchorTime;
        float vx,vy;

        ScreenMotion(float x,float y,long time){
            baseX=anchorX=x; baseY=anchorY=y; baseTime=anchorTime=time;
        }

        void sample(float rawX,float rawY,long time){
            // Keep the previous interval instead of differentiating the last
            // two samples, which can be delivered only a millisecond apart.
            if(time-anchorTime>=40){
                baseTime=anchorTime; baseX=anchorX; baseY=anchorY;
                anchorTime=time; anchorX=rawX; anchorY=rawY;
            }
            long dt=time-baseTime;
            if(dt<=0)return;
            vx=dt>160?0:(rawX-baseX)*1000f/dt;
            vy=dt>160?0:(rawY-baseY)*1000f/dt;
        }
    }

    // The projected travel is in dp, matching the compact and full iOS bar.
    static int addressStep(float x,float y,float velocity,float density){
        float dx=x/density,dy=y/density;
        float projected=dx+velocity/density*.14f;
        if(Math.abs(dx)<=Math.max(32,1.5f*Math.abs(dy)) || dx*projected<=0 ||
                Math.abs(projected)<Math.abs(dx)-14 ||
                (Math.abs(dx)<60 && Math.abs(projected)<108))return 0;
        return dx<0?1:-1;
    }

    static boolean dismiss(float dx,float dy,float width,float vx,float density) {
        return Math.abs(dx)>Math.abs(dy)*1.25f
            && commit(Math.abs(dx),width,Math.signum(dx)*vx,density);
    }

    // Distance and release velocity use the same signed direction. A reversal cancels the gesture.
    static boolean commit(float distance, float travel, float velocity, float density) {
        return velocity > -500*density && (distance >= travel*.38f ||
            (distance >= 26*density && velocity > 700*density));
    }

    static float progress(float offset, float travel) {
        return Math.max(0, Math.min(1, offset/Math.max(1,travel)));
    }
}

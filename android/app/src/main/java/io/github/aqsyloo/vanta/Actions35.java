package io.github.aqsyloo.vanta;

import java.net.URI;
import java.net.URLDecoder;
import java.util.*;

final class Actions35 {
    static final int API=1;
    static final String PINS="apps35";
    enum Tool { CLEAN, CITATION, INSPECT }
    static String key(Tool t){return "extension35."+t.name();}
    static URI web(String raw){
        try{
            if(raw==null||raw.length()>8192||!raw.matches("(?i)https?://[^/?#@\\\\\\s]+([/?#].*)?"))return null;
            URI u=URI.create(raw);
            return u.getHost()!=null && u.getRawUserInfo()==null ?u:null;
        }catch(IllegalArgumentException ex){return null;}
    }
    static int accent36(String raw,int fallback){
        if(raw==null||!raw.matches("\"#[0-9a-fA-F]{6}\""))return fallback;
        return 0xff000000|Integer.parseInt(raw.substring(2,8),16);
    }
    static boolean period36(int from,int to,int minute){
        if(from==to||from<0||to<0||from>=1440||to>=1440||minute<0||minute>=1440)return false;
        return from<to ? minute>=from&&minute<to : minute>=from||minute<to;
    }
    static String domains36(String raw){
        Set<String> names=new LinkedHashSet<>();
        for(String s:raw.toLowerCase(Locale.ROOT).split("[\\s,]+")){
            URI u=web(s.contains("://")?s:"https://"+s);
            if(u==null||!u.getHost().contains("."))continue;
            String h=u.getHost().replaceFirst("\\.$","");
            if(h.contains("."))names.add(h);
            if(names.size()>=64)break;
        }
        return String.join(" ",names);
    }
    static boolean blocked36(String url,String names){
        URI u=web(url);if(u==null||names.isEmpty())return false;
        String host=u.getHost().toLowerCase(Locale.ROOT).replaceFirst("\\.$","");
        for(String name:names.split(" "))if(!name.isEmpty()&&(host.equals(name)||host.endsWith("."+name)))return true;
        return false;
    }
    static String origin(String raw){
        URI u=web(raw);
        if(u==null||!"https".equalsIgnoreCase(u.getScheme())||!u.getHost().contains(".")||
           (u.getPort()!=-1&&u.getPort()!=443))return "";
        return "https://"+u.getHost().toLowerCase(Locale.ROOT)+"/";
    }
    static ArrayList<String> pins(String raw){
        ArrayList<String> rows=new ArrayList<>();
        for(String url:raw.split("\n")){
            String site=origin(url);
            if(!site.isEmpty()&&!rows.contains(site))rows.add(site);
            if(rows.size()==8)break;
        }
        return rows;
    }
    static boolean foreign(String lang,boolean ru){
        String code=lang.split("[-_]",2)[0].toLowerCase(Locale.ROOT);
        return code.matches("[a-z]{2,3}")&&!code.equals("und")&&!code.equals(ru?"ru":"en");
    }
    private static String name(String query){
        String key=query.split("=",2)[0];
        try{return URLDecoder.decode(key,"UTF-8");}catch(Exception bad){return key;}
    }
    static String run(Tool tool,int grant,String raw,String title){
        if(grant!=API)return "";
        URI u=web(raw);
        if(u==null)return "";
        if(tool==Tool.CITATION){
            String label=title.trim().isEmpty()?u.getRawAuthority():title.trim();
            label=label.substring(0,Math.min(label.length(),200)).replaceAll("\\s+"," ");
            StringBuilder escaped=new StringBuilder();
            for(char c:label.toCharArray()){
                if("\\[]<>`*_".indexOf(c)>=0)escaped.append('\\');
                escaped.append(c);
            }
            return "["+escaped+"](<"+raw+">)";
        }
        String query=u.getRawQuery();
        if(tool==Tool.INSPECT){
            Set<String> names=new LinkedHashSet<>();
            if(query!=null)for(String part:query.split("&")){
                names.add(name(part));
                if(names.size()>=20)break;
            }
            return u.getScheme().toUpperCase(Locale.ROOT)+"  ·  "+u.getRawAuthority()+"\n"+
                (u.getRawPath().isEmpty()?"/":u.getRawPath())+(names.isEmpty()?"":"\n"+String.join("  ·  ",names));
        }
        if(tool!=Tool.CLEAN||query==null)return raw;
        List<String> fields=new ArrayList<>();
        for(String part:query.split("&",-1))
            if(!name(part).matches("(?i)utm_[a-z0-9_]+|gclid|dclid|fbclid|msclkid|yclid|mc_cid|mc_eid"))fields.add(part);
        return raw.substring(0,raw.indexOf('?'))+(fields.isEmpty()?"":"?"+String.join("&",fields))+
              (u.getRawFragment()==null?"":"#"+u.getRawFragment());
    }
}

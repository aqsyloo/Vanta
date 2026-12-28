package io.github.aqsyloo.vanta;

import org.json.*;
import java.util.*;
import java.io.*;
import java.net.URI;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

// Portable, inert data only. Decoding must never create a WebView or open a page.
final class Workspace33 {
    static final int LIMIT=524288, WIRE=262144;
    static final String HEADER="VANTA:W1:", KEY="hyperglass.timeline";
    static final class Entry {
        final long id;
        final String url,folder;
        final boolean pin;
        Entry(long id,String url,String folder,boolean pin){
            this.id=id;this.url=url;this.folder=folder;this.pin=pin;
        }
    }
    private static final Pattern controls=Pattern.compile("[\\x00-\\x1f\\u202a-\\u202e\\u2066-\\u2069]");
    static boolean portable(String url,String folder){
        if(url==null||url.length()>4096||folder==null||folder.length()>32||
            controls.matcher(folder).find()||controls.matcher(url).find())return false;
        try{
            URI u=new URI(url);
            return "https".equalsIgnoreCase(u.getScheme())&&u.getHost()!=null&&u.getRawUserInfo()==null&&
                u.getRawQuery()==null&&u.getRawFragment()==null&&u.getPort()<=65535;
        }catch(Exception invalid){return false;}
    }
    final ArrayList<Entry> pages=new ArrayList<>();
    final ArrayList<Long> panes=new ArrayList<>();
    int skipped,wall=-1;
    double x=.5,y=.5;
    void collect(String url,String folder,boolean pin,boolean secret){
        if(secret||url==null||url.isEmpty())return;
        if(!portable(url,folder)||pages.size()>=64){skipped++;return;}
        pages.add(new Entry(pages.size()+1,url,folder,pin));
    }
    private static long integer(Object value)throws JSONException{
        if(!(value instanceof Number))throw new JSONException("Number expected");
        double n=((Number)value).doubleValue();
        if(Math.abs(n)>9007199254740991L||n!=(long)n)throw new JSONException("Invalid integer");
        return (long)n;
    }
    static Workspace33 decode(String text)throws JSONException{
        boolean wire=text.startsWith(HEADER);
        if(text.getBytes(StandardCharsets.UTF_8).length>(wire?WIRE:LIMIT))throw new JSONException("Too large");
        JSONTokener tok=new JSONTokener(wire?text.substring(HEADER.length()):text);
        JSONObject root=new JSONObject(tok);
        if(tok.nextClean()!=0||!"vanta.workspace".equals(root.get("format"))||integer(root.get("version"))!=1)
            throw new JSONException("Unknown format");
        JSONArray list=root.getJSONArray("pages"),layout=root.getJSONArray("panes");
        if(list.length()==0||list.length()>64||layout.length()>4)throw new JSONException("Invalid size");
        Workspace33 result=new Workspace33();
        HashSet<Long> ids=new HashSet<>();
        for(int i=0;i<list.length();i++){
            JSONObject row=list.getJSONObject(i);
            long id=integer(row.get("id"));
            if(id<1||!ids.add(id)||!(row.get("pin") instanceof Boolean)||!(row.get("folder") instanceof String)||
                !(row.get("url") instanceof String)||!portable(row.getString("url"),row.getString("folder")))
                throw new JSONException("Invalid tab");
            result.pages.add(new Entry(id,row.getString("url"),row.getString("folder"),row.getBoolean("pin")));
        }
        for(int i=0;i<layout.length();i++){
            long id=integer(layout.get(i));
            if(!ids.contains(id)||result.panes.contains(id))throw new JSONException("Invalid layout");
            result.panes.add(id);
        }
        if(!(root.get("x") instanceof Number)||!(root.get("y") instanceof Number))throw new JSONException("Invalid ratio");
        result.x=Math.min(.8,Math.max(.2,root.getDouble("x")));
        result.y=Math.min(.8,Math.max(.2,root.getDouble("y")));
        long wall=integer(root.get("wall"));
        if(wall>=1&&wall<=104)result.wall=(int)wall;
        return result;
    }
    String encode(boolean[] selected,boolean wire)throws JSONException{
        HashMap<Long,Integer> remap=new HashMap<>();
        JSONArray list=new JSONArray(),layout=new JSONArray();
        for(int i=0;i<pages.size();i++){
            if(selected!=null&&!selected[i])continue;
            Entry e=pages.get(i);int id=list.length()+1;
            remap.put(e.id,id);
            list.put(new JSONObject().put("id",id).put("url",e.url).put("folder",e.folder).put("pin",e.pin));
        }
        if(list.length()==0)throw new JSONException("Empty project");
        for(long id:panes)if(remap.containsKey(id))layout.put(remap.get(id));
        String text=(wire?HEADER:"")+new JSONObject().put("format","vanta.workspace").put("version",1)
            .put("pages",list).put("panes",layout).put("x",x).put("y",y).put("wall",wall).toString();
        if(text.getBytes(StandardCharsets.UTF_8).length>(wire?WIRE:LIMIT))throw new JSONException("Too large");
        return text;
    }
    // A live tab can satisfy only one entry, even when the URL is repeated.
    int[] matches(List<String> live){
        int[] match=new int[pages.size()];Arrays.fill(match,-1);
        boolean[] used=new boolean[live.size()];
        for(int i=0;i<match.length;i++){
            for(int j=0;j<live.size();j++)if(!used[j]&&pages.get(i).url.equals(live.get(j))){
                used[j]=true;match[i]=j;break;
            }
        }
        return match;
    }
    static String read(InputStream input)throws IOException{
        ByteArrayOutputStream data=new ByteArrayOutputStream();
        byte[] buffer=new byte[8192];
        for(int n;(n=input.read(buffer))!=-1;){
            if(data.size()+n>LIMIT)throw new IOException("Too large");
            data.write(buffer,0,n);
        }
        return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(data.toByteArray())).toString();
    }
}

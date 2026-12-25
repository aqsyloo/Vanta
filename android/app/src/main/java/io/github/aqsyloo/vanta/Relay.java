package io.github.aqsyloo.vanta;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;

/** Shared constraints for the Android Trails tree and the Link 2 wire format. */
final class Relay {
    static final int MAX_TABS=50, MAX_BYTES=524288;

    static int[] appearance(String value) {
        if(value==null || !value.matches("VANTA:L4:(?:[1-9]|[1-9][0-9]|10[0-4]):[0-3]"))return null;
        String[] parts=value.split(":");
        return new int[]{Integer.parseInt(parts[2])-1,Integer.parseInt(parts[3])};
    }

    static boolean fits(String data){
        return data!=null && data.length()<=MAX_BYTES && data.getBytes(StandardCharsets.UTF_8).length<=MAX_BYTES;
    }
    static boolean entry(String url,Object parent,int index){
        if(index<0 || index>=MAX_TABS || !(parent instanceof Integer n) || n< -1 || n>=index)return false;
        try{
            if(url==null || url.length()>8192 || url.getBytes(StandardCharsets.UTF_8).length>8192)return false;
            URI u=URI.create(url);
            return "https".equalsIgnoreCase(u.getScheme()) && u.getHost()!=null &&
                    u.getUserInfo()==null && u.getPort()<=65535 && !u.getRawAuthority().contains("%");
        }catch(IllegalArgumentException|NullPointerException bad){return false;}
    }

    // Display order may change independently from the tree after pinning or dragging.
    // Always visit parents first, even for an imported or reordered forest.
    static List<Integer> walk(int[] parents,int root){
        int count=parents.length;
        ArrayList<ArrayList<Integer>> children=new ArrayList<>(count+1);
        for(int i=0;i<=count;i++)children.add(new ArrayList<>());
        for(int i=0;i<count;i++){
            int p=parents[i];
            children.get(p>=0 && p<count && p!=i?p:count).add(i);
        }
        ArrayDeque<Integer> pending=new ArrayDeque<>();
        pending.push(root<0?count:root);
        boolean[] seen=new boolean[count+1];
        ArrayList<Integer> order=new ArrayList<>();
        while(!pending.isEmpty()){
            int node=pending.pop();
            if(node>count || seen[node])continue;
            seen[node]=true;
            if(node<count)order.add(node);
            ArrayList<Integer> branch=children.get(node);
            for(int i=branch.size()-1;i>=0;i--)pending.push(branch.get(i));
        }
        return order;
    }
    static String dock(String saved){
        if(saved==null || saved.length()!=6)return "012345";
        for(char key='0';key<='5';key++)if(saved.indexOf(key)<0)return "012345";
        return saved;
    }
    static float follow(float delta,float limit,float progress){
        return Math.max(-limit,Math.min(limit,delta))*(1-progress*progress);
    }
    // Recognition is a local label. Only a fresh paired session can set it.
    static String peer(String state,String hint){
        return "paired".equals(state) && hint!=null && hint.matches("[0-9a-f]{64}") ? hint : "";
    }

    static String sharedLink(String text){
        if(text==null || text.length()>8192)return "";
        String candidate=text.trim();
        return entry(candidate,-1,0) ? candidate : "";
    }
    static boolean position(double ratio,double seconds){
        return Double.isFinite(ratio) && ratio>=0 && ratio<=1 &&
            Double.isFinite(seconds) && seconds>=0 && seconds<=604800;
    }
    static int scene(int chosen,int hours,int day,int hour,int count){
        if(count<=1)return 0;
        int base=Math.max(0,Math.min(chosen,count-1));
        if(hours!=1 && hours!=6 && hours!=24)return base;
        return Math.floorMod(base+(day*24+hour)/hours,count);
    }
    static int shade(int luminance,boolean adaptive){
        return adaptive ? Math.max(66,Math.min(160,48+luminance*45/100)) : 82;
    }
}

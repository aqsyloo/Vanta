package io.github.aqsyloo.vanta;

import java.util.Locale;
import org.json.JSONObject;

final class Prisma42 {
    private Prisma42(){}
    static String host(String url){
        if(url==null||url.length()>4096||!url.startsWith("https://"))return "";
        int slash=url.indexOf('/',8);
        if(slash<9||slash==url.length()-1)return "";
        String host=url.substring(8,slash).toLowerCase(Locale.ROOT);
        String[] parts=host.split("\\.",-1);
        if(host.length()>253||parts.length<2)return "";
        for(String label:parts)if(!label.matches("[a-z0-9-]{1,63}")||label.startsWith("-")||label.endsWith("-"))return "";
        String suffix=parts[parts.length-1];
        if(!suffix.matches(".*[a-z].*")||suffix.matches("localhost|home|lan|local|internal"))return "";
        String path=url.substring(slash+1);
        if(!path.matches("[A-Za-z0-9/_.~-]+"))return "";
        for(String segment:path.split("/"))if(segment.equals(".")||segment.equals(".."))return "";
        return host;
    }
    static long withdrawal(JSONObject packet){
        JSONObject r=packet.optJSONObject("receipt42");
        if(!packet.optBoolean("withdraw42")||r==null||!"prisma".equals(r.optString("kind")))return 0;
        String s=r.optString("status");
        return "pending".equals(s)||"review".equals(s)?Math.max(0,r.optLong("seq")):0;
    }
    static String receipt(JSONObject r, boolean ru){
        if(r==null||r.optLong("seq")<=0)return "";
        String label=switch(r.optString("status")){
            case "pending"->ru?"Ожидает решения на ПК":"Waiting for PC";
            case "review"->ru?"Проверка адреса на ПК":"In review on PC";
            case "received"->ru?"Получено на ПК":"Received on PC";
            case "cancelled"->ru?"Запрос отозван":"Request withdrawn";
            case "declined"->ru?"Отклонено на ПК":"Declined on PC";
            case "sending"->ru?"Передаётся в очередь":"Adding to queue";
            case "vanta"->ru?"В очереди VANTA · на паузе":"In VANTA queue · paused";
            case "prism"->ru?"Задание принято Prism":"Prism accepted the job";
            case "duplicate"->ru?"Уже в очереди ПК":"Already queued on PC";
            case "failed"->ru?"Не добавлено. Проверьте очередь ПК.":"Not added. Check the PC queue.";
            case "unknown"->ru?"Нет подтверждения. Проверьте ПК.":"No confirmation. Check the PC.";
            default->"";
        };
        return label.isEmpty()?"":("prisma".equals(r.optString("kind"))?"Prisma":"Link")+"   ·   #"+r.optLong("seq")+"   ·   "+label;
    }
}

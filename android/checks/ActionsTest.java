package io.github.aqsyloo.vanta;
import java.util.*;
import static io.github.aqsyloo.vanta.Actions35.*;
public class ActionsTest {
    static int checks;
    static void same(Object a,Object b){if(!Objects.equals(a,b))throw new AssertionError(a+" != "+b);checks++;}
    public static void main(String[] args){
        String url="https://docs.example.org/page?%75tm_source=a&tag=c%2Bd&tag=b+e&FBCLID=a#here";
        for(Tool t:Tool.values()){
            for(int v:new int[]{0,-1,-2,2})same(run(t,v,url,"Title"),"");
            for(String s:Arrays.asList("file:///C:/test","https://u@a.org/","javascript:hi","https://@a.org/","https:///a.org","https://a.org\\b",null))
                same(run(t,1,s,"Title"),"");
        }
        same(run(Tool.CLEAN,1,url,""),"https://docs.example.org/page?tag=c%2Bd&tag=b+e#here");
        same(run(Tool.INSPECT,1,url,""),"HTTPS  ·  docs.example.org\n/page\nutm_source  ·  tag  ·  FBCLID");
        same(run(Tool.CITATION,1,"https://a.org/","A [B]"),"[A \\[B\\]](<https://a.org/>)");
        same(pins(url+"\nhttps://docs.example.org/\nhttp://test.org/\nhttps://site.org:8090/a\nhttps://other.org/test"),Arrays.asList("https://docs.example.org/","https://other.org/"));
        same(foreign("RU-ru",true),false);same(foreign("und",true),false);same(foreign("fr-CA",false),true);
        same(origin("https://localhost/a"),"");
        same(accent36("\"#aa7E13\"",0),0xffaa7e13);
        same(accent36("\"#ffffff;\"",77),77);
        same(accent36(null,11),11);
        same(accent36("\"#ffxyz0\"",3),3);
        same(domains36("example.org, https://EXAMPLE.org./a foo.invalid"),"example.org foo.invalid");
        same(domains36("a https://user@phishing.com"),"");
        same(blocked36(url,"example.org"),true);
        same(blocked36("https://FAKEexample.org/","example.org"),false);
        same(blocked36("https://example.org./","example.org"),true);
        same(period36(1380,420,0),true);same(period36(1380,420,420),false);
        same(period36(1380,420,1380),true);same(period36(0,0,20),false);
        same(period36(540,600,540),true);same(period36(540,600,600),false);
        System.out.println("Actions35 checks passed: "+checks);
    }
}

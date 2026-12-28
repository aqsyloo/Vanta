package io.github.aqsyloo.vanta;

import com.sun.net.httpserver.*;
import java.util.*;
import java.io.*;
import java.net.*;
import java.nio.file.*;
import java.security.*;
import java.util.concurrent.atomic.*;
import java.util.concurrent.*;

public final class TransferTest {
    static int checks;
    static void check(boolean b){if(!b)throw new AssertionError(checks);checks++;}
    public static void main(String[] args)throws Exception{
        for(String url:new String[]{"file:///a","http://test.org/a","https://127.0.0.1/a","https://example.org/a?token=abc",
                "https://example.org/#","https://user@example.org/path","https://home.local/abc"}){
            try{Transfer34.parse(url);throw new AssertionError(url);}catch(IOException ok){checks++;}
        }
        byte[] body=new byte[(int)Transfer34.BLOCK+2000];new Random(321).nextBytes(body);
        HttpServer server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
        ExecutorService exec=Executors.newCachedThreadPool();server.setExecutor(exec);
        AtomicInteger hits=new AtomicInteger();
        AtomicReference<String> version=new AtomicReference<>("\"v1\"");
        server.createContext("/ranges",x->{
            try(x){
                String range=x.getRequestHeaders().getFirst("Range");
                String[] parts=range.substring(6).split("-");
                int a=Integer.parseInt(parts[0]),b=Integer.parseInt(parts[1]);
                if(b>0){
                    hits.incrementAndGet();
                    if(!version.get().equals(x.getRequestHeaders().getFirst("If-Match"))){x.sendResponseHeaders(412,-1);return;}
                }
                x.getResponseHeaders().set("ETag",version.get());
                x.getResponseHeaders().set("Content-Range","bytes "+a+"-"+b+"/"+body.length);
                x.sendResponseHeaders(206,b-a+1);
                x.getResponseBody().write(body,a,b-a+1);
            }
        });
        server.createContext("/all",x->{try(x){x.sendResponseHeaders(200,3);x.getResponseBody().write(new byte[]{1,2,3});}});
        server.start();
        Path tmp=Files.createTempDirectory("vanta-android-");
        try{
            String prefix="http://127.0.0.1:"+server.getAddress().getPort();
            File dir=tmp.resolve("parallel").toFile();check(dir.mkdir());
            Transfer34.Job task=new Transfer34.Job(dir,new URL(prefix+"/ranges"),4,0);
            task.run();check(task.workers==2);check(hits.get()==2);
            check(Arrays.equals(body,Files.readAllBytes(task.output().toPath())));
            check(task.hash.equals(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(body))));
            dir=tmp.resolve("single").toFile();check(dir.mkdir());
            task=new Transfer34.Job(dir,new URL(prefix+"/all"),4,0);task.run();check(task.workers==1);check(task.total==3);
            dir=tmp.resolve("resume").toFile();check(dir.mkdir());URL source=new URL(prefix+"/ranges");
            task=new Transfer34.Job(dir,source,2,0);
            Properties p=new Properties();p.setProperty("url",source.toString());p.setProperty("size",body.length+"");p.setProperty("tag",version.get());
            Transfer34.store(task.meta(),p);
            Files.write(task.block(0).toPath(),Arrays.copyOf(body,(int)Transfer34.BLOCK));
            version.set("\"v2\"");
            try{task.run();throw new AssertionError();}catch(Transfer34.Changed ok){checks++;}
            check(!task.output().exists());version.set("\"v1\"");
            new Transfer34.Job(dir,source,2,0).run();check(hits.get()==3);
            check(Arrays.equals(body,Files.readAllBytes(task.output().toPath())));
            task.rate=256;long time=System.nanoTime();task.pace(65536);check(System.nanoTime()-time>=245000000L);
            Transfer34 q=new Transfer34(tmp.resolve("jobs").toFile());
            q.add("https://example.org/file",4,1024,true);q.add("https://example.org/list",2,256,true);
            var recovered=new Transfer34(q.base).list();check(recovered.size()==2);
            check(recovered.stream().allMatch(j->j.state.equals("paused")));
            try{q.add("https://example.org/file",4,1024,true);throw new AssertionError();}catch(IOException ok){checks++;}
            System.out.println("VANTA Direct Android checks passed: "+checks);
        }finally{
            server.stop(0);exec.shutdownNow();
            try(var entries=Files.walk(tmp)){for(Path p:entries.sorted(Comparator.reverseOrder()).toList())Files.delete(p);}
        }
    }
}

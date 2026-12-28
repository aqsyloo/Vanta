package io.github.aqsyloo.vanta;

import java.io.*;
import java.util.*;
import java.net.*;
import java.nio.file.*;
import java.security.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import static java.nio.file.StandardCopyOption.*;

/** Jobs and verified ranges live only in the application's private storage.
 * The system picker handles explicit exports. Never pass WebView cookies. */
final class Transfer34 {
    static final long BLOCK=4L*1024*1024,MAX=16L*1024*1024*1024;
    private static Transfer34 shared;
    static synchronized Transfer34 get(File files){
        if(shared==null)shared=new Transfer34(new File(files,"direct34"));
        return shared;
    }
    static URL parse(String input)throws Exception{
        URI u=new URI(input);
        String h=u.getHost();
        if(input.length()>4096||!"https".equals(u.getScheme())||u.getRawUserInfo()!=null||
            h==null||!h.contains(".")||h.endsWith(".")||h.contains(":")||
            h.toLowerCase(Locale.ROOT).matches(".*\\.(localhost|local|home|lan|internal|[0-9]+)")||
            u.getPort()!=-1||u.getQuery()!=null||u.getFragment()!=null||u.getRawPath().length()<=1)
            throw new IOException("invalid");
        return u.toURL();
    }
    final File base;
    private final ArrayList<Job> jobs=new ArrayList<>();
    private boolean running;
    Transfer34(File base){
        this.base=base;
        File[] children=base.listFiles();
        if(children==null)return;
        Arrays.sort(children,Comparator.comparingLong(File::lastModified));
        for(File d:children)if(d.getName().matches("[a-f0-9-]{36}"))try{
            Properties p=read(new File(d,"job"));
            Job j=new Job(d,parse(p.getProperty("url")),Integer.parseInt(p.getProperty("lanes")),Integer.parseInt(p.getProperty("rate")));
            if(j.output().isFile()){j.state="done";j.total=j.output().length();j.done.set(j.total);j.hash=p.getProperty("sha","");}
            else if(j.meta().exists()){
                j.total=Long.parseLong(read(j.meta()).getProperty("size"));
                if(j.total<0||j.total>MAX)continue;
                for(int n=0;n*BLOCK<j.total;n++)j.done.addAndGet(j.block(n).length());
            }
            jobs.add(j);
        }catch(Exception invalid){ /* ignore incomplete manifests */ }
    }
    static Properties read(File file)throws IOException{
        Properties p=new Properties();
        try(FileInputStream f=new FileInputStream(file)){p.load(f);}return p;
    }
    static void store(File file,Properties p)throws IOException{
        File tmp=new File(file.getParentFile(),file.getName()+".tmp");
        try(FileOutputStream f=new FileOutputStream(tmp)){p.store(f,null);f.getFD().sync();}
        Files.move(tmp.toPath(),file.toPath(),REPLACE_EXISTING,ATOMIC_MOVE);
    }
    synchronized ArrayList<Job> list(){return new ArrayList<>(jobs);}
    synchronized Job add(String url,int lanes,int rate,boolean later)throws Exception{
        URL source=parse(url);
        if(jobs.size()>=16)throw new IOException("limit");
        for(Job j:jobs)if(j.source.toString().equals(url)&&!j.state.equals("done"))throw new IOException("duplicate");
        File dir=new File(base,UUID.randomUUID().toString());
        if(!dir.mkdirs())throw new IOException("disk");
        Job j=new Job(dir,source,lanes,rate);
        j.save();jobs.add(j);
        if(!later)command(j,"resume");
        return j;
    }
    synchronized void bulk38(boolean pause){
        if(!pause)for(Job j:jobs)if(j.state.equals("stopping"))return;
        for(Job j:jobs){
            if(pause && j.state.equals("active")){j.state="stopping";j.stop=true;}
            else if(pause && j.state.equals("queued"))j.state="paused";
            else if(!pause && j.state.equals("paused"))j.state="queued";
        }
        next();
    }
    synchronized void command(Job j,String action){
        if(!jobs.contains(j))return;
        if(action.equals("pause")){
            if(j.state.equals("active")){j.state="stopping";j.stop=true;}
            else if(j.state.equals("queued"))j.state="paused";
        }else if(!j.active()){
            if(action.equals("resume")&&(j.state.equals("paused")||j.state.equals("error")))j.state="queued";
            if(action.equals("first")&&j.state.equals("queued")){jobs.remove(j);jobs.add(0,j);}
            if(action.equals("remove")){
                File[] parts=j.dir.listFiles();if(parts!=null)for(File f:parts)f.delete();
                if(j.dir.delete())jobs.remove(j);
            }
        }
        next();
    }
    private synchronized void next(){
        if(running)return;
        for(Job j:jobs)if(j.state.equals("queued")){
            running=true;j.state="active";j.stop=false;j.done.set(0);j.tick=0;
            new Thread(()->{
                String status;
                try{j.run();status="done";}
                catch(Exception e){status=j.stop?"paused":e instanceof Changed?"changed":"error";}
                synchronized(this){running=false;j.state=status;next();}
            },"VANTA Direct").start();
            return;
        }
    }
    static final class Changed extends IOException {}
    static final class Job {
        final URL source;
        final File dir;
        final int lanes;
        final AtomicLong done=new AtomicLong();
        volatile long total;
        volatile int rate,workers;
        volatile boolean stop;
        volatile String state="paused",hash="";
        private long tick;
        Job(File dir,URL url,int lanes,int rate){
            this.dir=dir;source=url;this.lanes=lanes==2||lanes==4?lanes:1;
            this.rate=rate==256||rate==1024||rate==4096?rate:0;
        }
        String name(){
            String raw=source.getPath();
            String leaf=raw.substring(raw.lastIndexOf('/')+1).replaceAll("[^a-zA-Z0-9._-]","_").replaceAll("^\\.+|\\.+$","");
            return leaf.isEmpty()?"download.bin":leaf.substring(0,Math.min(100,leaf.length()));
        }
        File output(){return new File(dir,"complete");}
        File meta(){return new File(dir,"version");}
        File block(int i){return new File(dir,Integer.toString(i));}
        boolean active(){return state.equals("active")||state.equals("stopping");}
        synchronized void save()throws IOException{
            Properties p=new Properties();
            p.setProperty("url",source.toString());p.setProperty("lanes",""+lanes);p.setProperty("rate",""+rate);
            p.setProperty("sha",hash);store(new File(dir,"job"),p);
        }
        void check()throws IOException{if(stop||Thread.currentThread().isInterrupted())throw new InterruptedIOException();}
        void pace(int n)throws Exception{
            int cap=rate;if(cap==0)return;
            long deadline;
            synchronized(this){long now=System.nanoTime();deadline=tick=Math.max(now,tick)+n*1000000000L/(cap*1024L);}
            while(deadline>System.nanoTime()){check();Thread.sleep(Math.min(50,Math.max(1,(deadline-System.nanoTime())/1000000)));}
        }
        HttpURLConnection open(long a,long b,String tag)throws IOException{
            HttpURLConnection c=(HttpURLConnection)source.openConnection();
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            c.setConnectTimeout(12000);c.setReadTimeout(30000);c.setRequestProperty("Accept-Encoding","identity");
            if(a>=0)c.setRequestProperty("Range","bytes="+a+"-"+b);
            if(tag!=null)c.setRequestProperty("If-Match",tag);
            return c;
        }
        void copy(HttpURLConnection c,File tmp,long expected)throws Exception{
            String encoding=c.getContentEncoding();
            if(expected>MAX||encoding!=null&&!"identity".equalsIgnoreCase(encoding))throw new IOException();
            byte[] buf=new byte[32768];long bytes=0;
            try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(tmp)){
                int n;
                while((n=in.read(buf))!=-1){
                    check();bytes+=n;if(bytes>MAX||expected>=0&&bytes>expected)throw new IOException();
                    pace(n);out.write(buf,0,n);done.addAndGet(n);
                }
                if(expected>=0&&expected!=bytes)throw new IOException();
                out.getFD().sync();
            }
        }
        void part(int i,String tag)throws Exception{
            long a=BLOCK*i,b=Math.min(total,a+BLOCK)-1;
            if(block(i).length()==b-a+1){done.addAndGet(b-a+1);return;}
            HttpURLConnection c=open(a,b,tag);
            try{
                if(c.getResponseCode()==412)throw new Changed();
                if(c.getResponseCode()!=206)throw new IOException();
                if(!tag.equals(c.getHeaderField("ETag"))||!("bytes "+a+"-"+b+"/"+total).equals(c.getHeaderField("Content-Range")))throw new Changed();
                File tmp=new File(dir,i+".tmp");copy(c,tmp,b-a+1);
                Files.move(tmp.toPath(),block(i).toPath(),ATOMIC_MOVE,REPLACE_EXISTING);
            }finally{c.disconnect();}
        }
        void run()throws Exception{
            check();
            HttpURLConnection c=open(0,0,null);
            String tag;
            int count=1;
            boolean ranges;
            try{
                int code=c.getResponseCode();
                if(code!=200&&code!=206)throw new IOException();
                tag=c.getHeaderField("ETag");String r=c.getHeaderField("Content-Range");
                ranges=code==206&&tag!=null&&tag.matches("\"[!#-~]{0,254}\"")&&r!=null&&r.matches("bytes 0-0/[1-9][0-9]{0,10}");
                if(!ranges){
                    if(meta().exists())throw new Changed();
                    if(code!=200){c.disconnect();c=open(-1,0,null);if(c.getResponseCode()!=200)throw new IOException();}
                    workers=1;total=c.getContentLengthLong();
                    copy(c,new File(dir,"single"),total);total=done.get();
                }else{
                    total=Long.parseLong(r.substring(r.indexOf('/')+1));
                    if(total<=0||total>MAX)throw new IOException();
                    Properties p=new Properties();p.setProperty("tag",tag);p.setProperty("size",""+total);p.setProperty("url",source.toString());
                    if(meta().exists()){if(!read(meta()).equals(p))throw new Changed();}
                    else store(meta(),p);
                    count=(int)((total+BLOCK-1)/BLOCK);workers=Math.min(count,lanes);
                }
            }finally{c.disconnect();}
            if(ranges){
                final int size=count;AtomicInteger cursor=new AtomicInteger();
                AtomicReference<Exception> error=new AtomicReference<>();
                ArrayList<Thread> tasks=new ArrayList<>();
                for(int t=0;t<workers;t++){
                    Thread worker=new Thread(()->{
                        try{int i;while(error.get()==null&&(i=cursor.getAndIncrement())<size){check();part(i,tag);}}
                        catch(Exception e){error.compareAndSet(null,e);}
                    });
                    tasks.add(worker);worker.start();
                }
                for(Thread task:tasks)task.join();
                if(error.get()!=null)throw error.get();
            }
            MessageDigest sha=MessageDigest.getInstance("SHA-256");
            File tmp=new File(dir,"output.tmp");
            try(FileOutputStream file=new FileOutputStream(tmp);DigestOutputStream out=new DigestOutputStream(file,sha)){
                byte[] buf=new byte[65536];
                for(int i=0;i<count;i++)try(FileInputStream in=new FileInputStream(ranges?block(i):new File(dir,"single"))){
                    int n;while((n=in.read(buf))!=-1){check();out.write(buf,0,n);}
                }
                file.getFD().sync();
            }
            if(tmp.length()!=total)throw new IOException();
            StringBuilder hex=new StringBuilder();for(byte b:sha.digest())hex.append(String.format(Locale.ROOT,"%02x",b&255));
            hash=hex.toString();save();
            Files.move(tmp.toPath(),output().toPath(),ATOMIC_MOVE);
            for(int i=0;i<count;i++)block(i).delete();
            meta().delete();new File(dir,"single").delete();
        }
    }
}

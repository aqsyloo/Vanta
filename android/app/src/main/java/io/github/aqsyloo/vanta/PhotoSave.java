package io.github.aqsyloo.vanta;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Base64InputStream;
import android.widget.Toast;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

// No broad storage permissions. Write only our pending row, or the document chosen by the user.
final class PhotoSave {
    static final int REQUEST=654;
    private static final long LIMIT=32L*1024*1024;
    private final Activity host;
    private final AtomicBoolean busy=new AtomicBoolean();
    private File pending;

    PhotoSave(Activity activity){host=activity;}
    private String tr(String en,String ru){
        return host.getSharedPreferences("phantom",0).getBoolean("ru",
            java.util.Locale.getDefault().getLanguage().equals("ru"))?ru:en;
    }
    private void note(String msg){
        if(!host.isFinishing()&&!host.isDestroyed())
            Toast.makeText(host,msg,Toast.LENGTH_SHORT).show();
    }
    private void finish(File file,boolean ok){
        if(file!=null)file.delete();
        busy.set(false);
        host.runOnUiThread(()->note(ok?tr("Image saved","Изображение сохранено"):
            tr("Could not save this image","Не удалось сохранить изображение")));
    }
    private static void copy(InputStream in,OutputStream out) throws IOException{
        if(in==null || out==null)throw new IOException();
        byte[] chunk=new byte[32768];
        long count=0;
        for(int n;(n=in.read(chunk))!=-1;){
            count+=n;
            if(count>LIMIT)throw new IOException();
            out.write(chunk,0,n);
        }
        if(count==0)throw new IOException();
    }
    private static void fetch(String source,File file) throws IOException{
        try(OutputStream out=new FileOutputStream(file)){
            if(source.startsWith("data:image/")){
                int comma=source.indexOf(',');
                if(source.length()>6*1024*1024||comma<12||comma>120||!source.substring(0,comma).endsWith(";base64"))
                    throw new IOException();
                try(InputStream in=new Base64InputStream(new ByteArrayInputStream(
                        source.substring(comma+1).getBytes(StandardCharsets.US_ASCII)),Base64.DEFAULT)){
                    copy(in,out);
                }
                return;
            }
            URL url=new URL(source);
            for(int i=0;i<5;i++){
                if(!"https".equals(url.getProtocol())||url.getUserInfo()!=null||url.getHost().isEmpty())
                    throw new IOException();
                HttpURLConnection c=(HttpURLConnection)url.openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(12000);
                c.setReadTimeout(18000);
                c.setUseCaches(false);
                try{
                    int code=c.getResponseCode();
                    if(code>=300&&code<400){
                        String next=c.getHeaderField("Location");
                        if(next==null)throw new IOException();
                        url=new URL(url,next);
                        continue;
                    }
                    if(code!=200||c.getContentLengthLong()>LIMIT)throw new IOException();
                    try(InputStream in=c.getInputStream()){copy(in,out);}
                    return;
                }finally{c.disconnect();}
            }
            throw new IOException();
        }
    }
    private static String extension(String mime) throws IOException{
        if(mime==null)throw new IOException();
        switch(mime){
            case "image/png":return ".png";
            case "image/jpeg":return ".jpg";
            case "image/gif":return ".gif";
            case "image/webp":return ".webp";
            case "image/heif":return ".heif";
            case "image/avif":return ".avif";
            default:throw new IOException();
        }
    }
    private void write(File file,Uri uri) throws IOException{
        try(InputStream in=new FileInputStream(file);
            OutputStream out=host.getContentResolver().openOutputStream(uri,"wt")){
            copy(in,out);
        }
    }
    private void publish(File file,String name,String mime) throws IOException{
        ContentResolver resolver=host.getContentResolver();
        ContentValues meta=new ContentValues();
        meta.put(MediaStore.Images.Media.DISPLAY_NAME,name);
        meta.put(MediaStore.Images.Media.MIME_TYPE,mime);
        meta.put(MediaStore.Images.Media.RELATIVE_PATH,Environment.DIRECTORY_PICTURES+"/VANTA");
        meta.put(MediaStore.Images.Media.IS_PENDING,1);
        Uri uri=resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,meta);
        if(uri==null)throw new IOException();
        boolean ok=false;
        try{
            write(file,uri);
            meta.clear();
            meta.put(MediaStore.Images.Media.IS_PENDING,0);
            if(resolver.update(uri,meta,null,null)!=1)throw new IOException();
            ok=true;
        }finally{
            if(!ok)resolver.delete(uri,null,null);
        }
    }
    void save(String source){
        if(source==null||source.isEmpty()){note(tr("No image available","Изображение недоступно"));return;}
        if(!busy.compareAndSet(false,true)){note(tr("Already saving","Уже сохраняется"));return;}
        new Thread(()->{
            File file=null;
            try{
                file=File.createTempFile("photo-",".part",host.getCacheDir());
                fetch(source,file);
                BitmapFactory.Options opts=new BitmapFactory.Options();
                opts.inJustDecodeBounds=true;
                BitmapFactory.decodeFile(file.getPath(),opts);
                if(opts.outWidth<1||opts.outHeight<1)throw new IOException();
                String mime=opts.outMimeType;
                String name="VANTA-"+UUID.randomUUID()+extension(mime);
                if(Build.VERSION.SDK_INT>=29){
                    publish(file,name,mime);
                    finish(file,true);
                }else{
                    File ready=file;
                    host.runOnUiThread(()->{
                        try{
                            if(host.isFinishing()||host.isDestroyed()){finish(ready,false);return;}
                            pending=ready;
                            host.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                                .addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE,name),REQUEST);
                        }catch(RuntimeException e){pending=null;finish(ready,false);}
                    });
                }
            }catch(IOException|RuntimeException e){finish(file,false);}
        },"VANTA Photo").start();
    }
    void result(Uri uri){
        File file=pending;pending=null;
        if(file==null)return;
        if(uri==null){file.delete();busy.set(false);return;}
        new Thread(()->{
            try{write(file,uri);finish(file,true);}
            catch(IOException|RuntimeException e){finish(file,false);}
        },"VANTA Document").start();
    }
}

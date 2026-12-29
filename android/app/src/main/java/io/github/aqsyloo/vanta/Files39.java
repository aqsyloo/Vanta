package io.github.aqsyloo.vanta;

import android.content.ContentResolver;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import java.io.*;
import java.util.*;
import java.util.zip.ZipFile;

final class Files39 {
    static final int PICK=390;
    static final class Entry {
        final Uri uri;
        final String name,mime;
        final long size;
        final int flags;
        Entry(Uri uri,String name,String mime,long size,int flags){
            this.uri=uri;this.name=name;this.mime=mime;this.size=size;this.flags=flags;
        }
        boolean movable(){return (flags&Document.FLAG_SUPPORTS_MOVE)!=0;}
        boolean archive(){return name.toLowerCase(Locale.ROOT).matches(".+\\.(zip|zip64|jar|epub)");}
    }
    static final class Folder {
        final Uri tree,root;
        final String name;
        final ArrayList<Entry> entries=new ArrayList<>();
        boolean limited;
        Folder(Uri tree,Uri root,String name){this.tree=tree;this.root=root;this.name=name;}
    }
    static boolean plain(String name){
        return name!=null&&!name.isEmpty()&&!name.equals(".")&&!name.equals("..")&&
            !name.matches("(?s).*[\\\\/\\x00-\\x1f\\u202a-\\u202e\\u2066-\\u2069].*");
    }
    private static String display(ContentResolver cr,Uri uri) throws IOException {
        try(Cursor c=cr.query(uri,new String[]{Document.COLUMN_DISPLAY_NAME},null,null,null)){
            if(c==null||!c.moveToFirst()||c.isNull(0))throw new IOException();
            return c.getString(0);
        }
    }
    static Folder load(ContentResolver cr,Uri tree)throws IOException {
        if(tree==null||!"content".equals(tree.getScheme())||!DocumentsContract.isTreeUri(tree))throw new IOException();
        String id=DocumentsContract.getTreeDocumentId(tree);
        Uri root=DocumentsContract.buildDocumentUriUsingTree(tree,id);
        Folder f=new Folder(tree,root,display(cr,root));
        String[] cols={Document.COLUMN_DOCUMENT_ID,Document.COLUMN_DISPLAY_NAME,Document.COLUMN_MIME_TYPE,Document.COLUMN_SIZE,Document.COLUMN_FLAGS};
        try(Cursor c=cr.query(DocumentsContract.buildChildDocumentsUriUsingTree(tree,id),cols,null,null,null)){
            if(c==null)throw new IOException();
            while(c.moveToNext()){
                if(f.entries.size()>=2000){f.limited=true;break;}
                String name=c.getString(1),mime=c.getString(2);
                if(!plain(name)||mime==null||Document.MIME_TYPE_DIR.equals(mime))continue;
                f.entries.add(new Entry(DocumentsContract.buildDocumentUriUsingTree(tree,c.getString(0)),name,mime,c.isNull(3)?-1:c.getLong(3),c.getInt(4)));
            }
        }
        f.entries.sort(Comparator.comparing(e->e.name.toLowerCase(Locale.ROOT)));return f;
    }
    static void copy(InputStream input,OutputStream output,long size,long cap)throws IOException{
        if(input==null||output==null||size>cap)throw new IOException();
        byte[] buffer=new byte[128*1024];
        long count=0;
        for(int n;(n=input.read(buffer))!=-1;){
            if(Thread.currentThread().isInterrupted()||n>cap-count)throw new IOException();
            output.write(buffer,0,n);count+=n;
        }
        if(size>=0&&count!=size)throw new IOException();
    }
    static boolean conflict(Folder dir,Entry e){
        for(Entry item:dir.entries)if(item.name.equalsIgnoreCase(e.name))return true;
        return false;
    }
    static void transfer(ContentResolver cr,Folder from,Entry entry,Folder dest,boolean move)throws Exception {
        if(!from.entries.contains(entry)||!plain(entry.name)||!entry.name.equals(display(cr,entry.uri)))throw new IOException("changed");
        Folder fresh=load(cr,dest.tree);
        if(fresh.limited)throw new IOException("limit");
        if(from.tree.equals(dest.tree)||conflict(fresh,entry))throw new IOException("collision");
        if(move){
            if(!entry.movable()||!Objects.equals(from.tree.getAuthority(),dest.tree.getAuthority()))throw new IOException("move");
            if(DocumentsContract.moveDocument(cr,entry.uri,from.root,dest.root)==null)throw new IOException("move");
        }else{
            try(InputStream in=cr.openInputStream(entry.uri)){
                if(in==null)throw new IOException();
                Uri created=DocumentsContract.createDocument(cr,dest.root,entry.mime,entry.name);
                if(created==null||created.equals(entry.uri))throw new IOException();
                try(OutputStream out=cr.openOutputStream(created,"w")){copy(in,out,entry.size,Long.MAX_VALUE);}
                catch(Exception failure){
                    try{DocumentsContract.deleteDocument(cr,created);}catch(Exception ignored){}
                    throw failure;
                }
            }
        }
    }
    static List<String> listZip(InputStream in,long size,File cache)throws IOException {
        File tmp=File.createTempFile("vanta39-",".zip",cache);
        try{
            try(OutputStream out=new FileOutputStream(tmp)){copy(in,out,size,128L*1024*1024);}
            try(ZipFile zip=new ZipFile(tmp)){
                if(zip.size()>10000)throw new IOException("limit");
                List<String> names=new ArrayList<>();
                Enumeration<? extends java.util.zip.ZipEntry> all=zip.entries();
                while(all.hasMoreElements()){
                    String name=all.nextElement().getName();
                    names.add(name.substring(0,Math.min(name.length(),512)).replaceAll("[\\x00-\\x1f\\u202a-\\u202e\\u2066-\\u2069]","�"));
                }
                return names;
            }
        }finally{tmp.delete();}
    }
}

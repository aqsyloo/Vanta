package io.github.aqsyloo.vanta;

import android.net.Uri;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.cert.*;
import javax.net.ssl.*;
import org.json.JSONObject;

// A private, single-request SSL context. WebView always uses platform trust.
final class PulseTransport {
    static JSONObject exchange(Uri link,JSONObject body,java.util.function.IntConsumer progress)throws Exception {
        if(!"vanta".equals(link.getScheme()) || !"pair".equals(link.getHost()))throw new IOException();
        String ip=link.getQueryParameter("ip"),pin=link.getQueryParameter("pin"),key=link.getQueryParameter("key");
        int port=Integer.parseInt(link.getQueryParameter("port"));
        if(!ip.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}") || port<1024 || port>65535 ||
            !pin.matches("[0-9a-f]{64}") || !key.matches("[0-9a-f]{64}"))throw new IOException();
        String[] parts=ip.split("\\.");byte[] address=new byte[4];
        for(int i=0;i<4;i++)address[i]=(byte)Integer.parseInt(parts[i]);
        InetAddress local=InetAddress.getByAddress(address);
        if(!local.isSiteLocalAddress() || !ip.equals(local.getHostAddress()))throw new IOException();
        SSLContext ssl=SSLContext.getInstance("TLS");
        ssl.init(null,new TrustManager[]{new X509TrustManager(){
            public X509Certificate[] getAcceptedIssuers(){return new X509Certificate[0];}
            public void checkClientTrusted(X509Certificate[] c,String a)throws CertificateException{throw new CertificateException();}
            public void checkServerTrusted(X509Certificate[] c,String a)throws CertificateException{
                try{
                    byte[] hash=MessageDigest.getInstance("SHA-256").digest(c[0].getEncoded());
                    StringBuilder hex=new StringBuilder();
                    for(byte b:hash)hex.append(String.format(java.util.Locale.ROOT,"%02x",b&255));
                    if(!pin.contentEquals(hex))throw new CertificateException();
                }catch(GeneralSecurityException e){throw new CertificateException(e);}
            }
        }},null);
        HttpsURLConnection c=(HttpsURLConnection)new URL("https://"+ip+":"+port+"/pulse").openConnection(Proxy.NO_PROXY);
        try{
            c.setSSLSocketFactory(ssl.getSocketFactory());c.setHostnameVerifier((host,session)->ip.equals(host));
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(6000);c.setReadTimeout(12000);
            c.setDoOutput(true);c.setRequestMethod("POST");c.setRequestProperty("Content-Type","application/json");
            byte[] out=body.put("key",key).toString().replace("\\/","/").getBytes(StandardCharsets.UTF_8);
            if(out.length>11500000)return new JSONObject().put("state","limit");
            c.setFixedLengthStreamingMode(out.length);
            try(OutputStream stream=c.getOutputStream()){
                for(int pos=0;pos<out.length;){
                    int count=Math.min(131072,out.length-pos);stream.write(out,pos,count);pos+=count;
                    if(!"take".equals(body.optString("op")))progress.accept(100*pos/out.length);
                }
            }
            try(InputStream in=c.getInputStream();ByteArrayOutputStream data=new ByteArrayOutputStream()){
                int total=c.getContentLength(),reported=0;
                byte[] buf=new byte[32768];int n;
                while((n=in.read(buf))!=-1){if(data.size()+n>11500000)throw new IOException();data.write(buf,0,n);
                    if("take".equals(body.optString("op"))&&total>0&&data.size()-reported>=131072){
                        reported=data.size();progress.accept(100*reported/total);
                    }
                }
                return new JSONObject(data.toString("UTF-8"));
            }
        }finally{c.disconnect();}
    }
}

package io.github.aqsyloo.vanta;

import android.app.*;
import android.content.*;
import android.hardware.biometrics.BiometricPrompt;
import android.os.*;
import android.security.keystore.*;
import android.util.Base64;
import android.view.*;
import android.webkit.WebView;
import android.widget.*;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

final class EclipseVault {
    private final Activity host;
    private final SharedPreferences store;
    private final boolean ru;
    private final String origin,name;
    private final WebView web;
    private Dialog current;
    private CancellationSignal cancel;
    private boolean closed;
    static String site(String url){
        try{
            URI u=new URI(url);
            if(!"https".equalsIgnoreCase(u.getScheme()) || u.getUserInfo()!=null || u.getHost()==null)return "";
            return "https://"+u.getHost().toLowerCase(java.util.Locale.ROOT)+(u.getPort()<0||u.getPort()==443?"":":"+u.getPort());
        }catch(Exception e){return "";}
    }
    EclipseVault(Activity a,boolean ru,WebView web){
        this.host=a;this.ru=ru;this.web=web;origin=site(web.getUrl());
        store=a.getSharedPreferences("eclipse-vault",Context.MODE_PRIVATE);
        name="vanta."+java.util.UUID.nameUUIDFromBytes(origin.getBytes(StandardCharsets.UTF_8));
    }
    private String tr(String en,String rs){return ru?rs:en;}
    private void note(String s){Toast.makeText(host,s,Toast.LENGTH_SHORT).show();}
    private void error(){note(tr("Check device biometrics or reset this record","Проверьте биометрию или удалите запись"));}
    void lock(){
        closed=true;
        if(cancel!=null)cancel.cancel();
        if(current!=null)current.dismiss();
    }
    private KeyStore keys() throws Exception{
        KeyStore k=KeyStore.getInstance("AndroidKeyStore");k.load(null);return k;
    }
    void open(){
        if(origin.isEmpty() || Build.VERSION.SDK_INT<28){note(tr("Requires HTTPS and Android 9+","Нужны HTTPS и Android 9+"));return;}
        AlertDialog.Builder b=new AlertDialog.Builder(host).setTitle("Vault").setMessage(origin)
            .setPositiveButton(store.contains(name)?tr("Unlock","Открыть"):tr("New record","Создать"),(d,i)->{
                if(store.contains(name))authorize(null);else edit(new JSONArray());
            });
        if(store.contains(name))b.setNegativeButton(tr("Delete","Удалить"),(d,i)->{
            new AlertDialog.Builder(host).setMessage(tr("Delete this record permanently?","Удалить запись безвозвратно?"))
            .setPositiveButton(android.R.string.ok,(dlg,j)->{try{keys().deleteEntry(name);store.edit().remove(name).apply();}catch(Exception e){error();}})
            .setNegativeButton(android.R.string.cancel,null).show();
        });
        current=b.show();
    }
    private void authorize(byte[] data){
        try {
            KeyStore k=keys();
            if(!k.containsAlias(name) && data!=null){
                KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");
                g.init(new KeyGenParameterSpec.Builder(name,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256).setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true).build());
                g.generateKey();
            }
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            Key key=k.getKey(name,null);
            String[] parts=store.getString(name,"").split(":");
            if(data!=null)cipher.init(Cipher.ENCRYPT_MODE,key);
            else cipher.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,Base64.decode(parts[0],Base64.NO_WRAP)));
            cancel=new CancellationSignal();
            new BiometricPrompt.Builder(host).setTitle("VANTA Vault").setSubtitle(origin)
                .setNegativeButton(host.getString(android.R.string.cancel),host.getMainExecutor(),(d,i)->{})
                .build().authenticate(new BiometricPrompt.CryptoObject(cipher),cancel,host.getMainExecutor(),
                new BiometricPrompt.AuthenticationCallback(){
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result){
                        if(closed || host.isDestroyed() || host.isFinishing())return;
                        try{
                            Cipher c=result.getCryptoObject().getCipher();
                            c.updateAAD(origin.getBytes(StandardCharsets.UTF_8));
                            if(data!=null){
                                String encoded=Base64.encodeToString(c.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(c.doFinal(data),Base64.NO_WRAP);
                                store.edit().putString(name,encoded).apply();
                                note(tr("Saved","Сохранено"));
                            }else edit(new JSONArray(new String(c.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8)));
                        }catch(Exception e){error();}
                    }
                    public void onAuthenticationError(int code,CharSequence error){if(!closed)note(error.toString());}
                });
        }catch(Exception e){error();}
    }
    private void edit(JSONArray values){
        LinearLayout l=new LinearLayout(host);l.setOrientation(LinearLayout.VERTICAL);
        l.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        int p=(int)(host.getResources().getDisplayMetrics().density*20);
        l.setPadding(p,p,p,p);
        EditText login=new EditText(host),pass=new EditText(host),notes=new EditText(host);
        login.setHint(tr("Login","Логин"));pass.setHint(tr("Password","Пароль"));notes.setHint(tr("Private notes","Защищённые заметки"));
        pass.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
        int n=0;
        for(EditText f:new EditText[]{login,pass,notes}){
            f.setText(values.optString(n++,""));f.setSaveEnabled(false);f.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);l.addView(f);
        }
        Button gen=new Button(host);gen.setText(tr("Generate password","Создать пароль"));
        gen.setOnClickListener(v->{byte[] random=new byte[18];new SecureRandom().nextBytes(random);pass.setText(Base64.encodeToString(random,Base64.NO_WRAP|Base64.URL_SAFE));});
        l.addView(gen);
        ScrollView scroll=new ScrollView(host);scroll.addView(l);
        current=new AlertDialog.Builder(host).setTitle(origin).setView(scroll)
            .setPositiveButton(tr("Save","Сохранить"),(d,i)->authorize(new JSONArray().put(login.getText().toString()).put(pass.getText().toString()).put(notes.getText().toString()).toString().getBytes(StandardCharsets.UTF_8)))
            .setNeutralButton(tr("Fill","Заполнить"),(d,i)->fill(login.getText().toString(),pass.getText().toString()))
            .setNegativeButton(android.R.string.cancel,null).create();
        current.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        current.show();
    }
    private void fill(String login,String password){
        if(!web.isShown()||!origin.equals(site(web.getUrl()))||password.isEmpty())return;
        web.evaluateJavascript("(()=>{if(window!==top||window.origin!=="+JSONObject.quote(origin)+"||location.origin!=="+JSONObject.quote(origin)+")return false;"+
            "const live=e=>e.offsetWidth&&e.offsetHeight&&!e.disabled&&!e.readOnly;const p=[...document.querySelectorAll('input[type=password]')].find(live);"+
            "if(!p?.form||p.autocomplete==='new-password'||new URL(p.form.action).origin!==location.origin)return false;"+
            "const u=[...p.form.querySelectorAll('input[type=email],input[type=text],input:not([type])')].find(live);"+
            "p.value="+JSONObject.quote(password)+";if(u)u.value="+JSONObject.quote(login)+";for(const e of [p,u])e?.dispatchEvent(new Event('input',{bubbles:true}));return true})()",
            ok->note("true".equals(ok)?tr("Filled","Заполнено"):tr("No matching login form","Нет подходящей формы входа")));
    }
}
